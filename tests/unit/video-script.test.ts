import { describe, expect, it } from 'vitest'
import agentLoop from '../../scripts/video/agent-loop/video.ts'
import loops from '../../scripts/video/loops/video.ts'
import tour from '../../scripts/video/tour/video.ts'
import { alignWords, narrationOf, phrasesOf, plain, planOf, tokensOf, type VideoScript, type Word } from '../../scripts/video/script.ts'

const speak = (text: string, from = 0): Word[] => text.split(' ').map((word, i) => ({ text: word, start: from + i * 0.3, end: from + i * 0.3 + 0.25 }))

describe('the script of a lesson video', () => {
  it('shows one thing and says another, and keeps directions to the voice out of the captions', () => {
    expect(tokensOf('[curious] Fill {day|day}, then {60 seconds|sixty seconds}. [pause]')).toEqual([
      { text: 'Fill', spoken: ['Fill'] },
      { text: 'day,', spoken: ['day'] },
      { text: 'then', spoken: ['then'] },
      { text: '60 seconds.', spoken: ['sixty', 'seconds'] },
    ])
    expect(plain('Sixty,')).toBe(plain('60'))
  })

  it('times words that were heard differently from their neighbours, and refuses another text', () => {
    const heard = speak('press run and look at teh output of the loop')
    const words = alignWords('press run and look at the output of the loop'.split(' '), heard)
    expect(words[5].start).toBeGreaterThanOrEqual(heard[4].end)
    expect(words[5].end).toBeLessThanOrEqual(heard[6].start)
    expect(() => alignWords('this is quite another text about something else'.split(' '), heard)).toThrow(/does not match/)
  })

  it('cuts captions at commas and pauses, into lines that fit', () => {
    const lines = phrasesOf(speak('One tool call, then the answer that the model gives to the person who asked it'), 24)
    expect(lines[0].words.map((w) => w.text).join(' ')).toBe('One tool call,')
    for (const line of lines) expect(line.words.map((w) => w.text).join(' ').length).toBeLessThanOrEqual(24)
    for (const [i, line] of lines.entries()) if (i) expect(line.start).toBeGreaterThanOrEqual(lines[i - 1].start)
  })

  it('starts an action with the word it waits for', () => {
    const script: VideoScript = {
      lesson: 'loops', title: 'T', description: '', hook: { ask: [], code: '' },
      beats: [{ say: 'Hello there.', scene: 'hook' }, { say: 'Now press Run.', scene: 'lesson', run: true, on: 'Run' }, { say: 'Bye.', scene: 'outro' }],
    }
    const heard = speak('Hello there. Now press Run. Bye.')
    const plan = planOf(script, heard, 30)
    expect(plan.shots.map((s) => s.scene)).toEqual(['hook', 'lesson', 'outro'])
    // A little before the word: a hand is quicker than the sentence about it.
    expect(plan.actions[0].at - plan.voice[0]).toBeCloseTo(heard[4].start - heard[0].start - 0.1, 3)
    expect(plan.shots.at(-1)!.end).toBe(plan.seconds)
  })

  it('gives every page of a tour a shot of its own, and refuses there what only a lesson can do', () => {
    const script: VideoScript = {
      lesson: 'loops', title: 'T', description: '', hook: { ask: [], code: '' },
      beats: [{ say: 'Hello there.', scene: 'hook' }, { say: 'The exam page.', open: '/exam', ring: 'h1' }, { say: 'Go down.', scroll: 300 }, { say: 'The test page.', open: '/test', page: { width: 900 } }, { say: 'Bye.', scene: 'outro' }],
    }
    const heard = speak('Hello there. The exam page. Go down. The test page. Bye.')
    const plan = planOf(script, heard, 30)
    expect(plan.shots.map((s) => s.page ?? s.scene)).toEqual(['hook', { open: '/exam' }, { open: '/test', width: 900 }, 'outro'])
    expect(plan.actions.map((a) => a.ring ?? a.scroll)).toEqual(['h1', 300])
    script.beats[2] = { say: 'Go down.', run: true }
    expect(() => planOf(script, heard, 30)).toThrow(/cannot be done on this page/)
  })

  it('is short enough for a minute, in every video', () => {
    for (const script of [loops, agentLoop, tour] as VideoScript[]) {
      expect(narrationOf(script).length).toBeLessThan(900)
      expect(narrationOf(script)).not.toMatch(/[—–{}|]/)
    }
  })
})
