// @vitest-environment jsdom
/** From a notebook to the times of its video. */
import { describe, expect, it } from 'vitest'
import type { Notebook } from '../notebook/ipynb.ts'
import { planVideo, scenesOf, type Scene } from './plan.ts'
import { paced, phrasesOf } from '../../shared/captions.ts'

const code = (source: string, outputs: unknown[] = [], tags: string[] = []) => ({ id: source.slice(0, 8), cell_type: 'code', source, outputs, execution_count: null, metadata: { tags } })
const text = (source: string) => ({ id: source.slice(0, 8), cell_type: 'markdown', source, outputs: [], execution_count: null, metadata: {} })
const book = (...cells: unknown[]) => ({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5 }) as unknown as Notebook
const printed = (out: string) => ({ output_type: 'stream', name: 'stdout', text: out })
const shown = (data: Record<string, unknown>) => ({ output_type: 'display_data', data, metadata: {} })
const scene = (over: Partial<Scene> = {}): Scene => ({ id: 'a', code: 'print(2 + 2)', shown: { kind: 'text', text: '4' }, notes: '', line: 'Two and two make four.', picked: true, ...over })

describe('the scenes of a notebook', () => {
  it('takes the title from the heading and a sentence from the text above a cell', () => {
    const { title, scenes } = scenesOf(book(text('# The **budget**\n\nWhere does [the money](x) go? More.'), code('print(1)', [printed('1\n')]), text('## Next'), code('x = 2'), code(' \n')))
    expect(title).toBe('The budget')
    expect(scenes.map((s) => [s.code, s.line])).toEqual([['print(1)', 'Where does the money go?'], ['x = 2', '']])
    expect(scenes[0].shown).toEqual({ kind: 'text', text: '1' })
    expect(scenes[1].shown).toBeNull()
  })

  it('picks the first five cells that are not checks', () => {
    const cells = [code('assert x', [], ['check']), ...Array.from({ length: 7 }, (_, i) => code(`x${i} = 1`))]
    expect(scenesOf(book(...cells)).scenes.map((s) => s.picked)).toEqual([false, true, true, true, true, true, false, false])
  })

  it('shows a picture before text, an error by its last line, and a table as columns', () => {
    const { scenes } = scenesOf(
      book(
        code('plot', [printed('drawing'), shown({ 'image/png': 'AA\nBB', 'text/plain': '<Figure>' })]),
        code('fail', [printed('before'), { output_type: 'error', ename: 'KeyError', evalue: "'x'", traceback: [] }]),
        code('table', [shown({ 'text/html': '<table><tr><th>name</th><th>n</th></tr><tr><td>rent</td><td>420</td></tr></table>', 'text/plain': 'x' })]),
        code('svg', [shown({ 'text/html': '<svg viewBox="0 0 20 10"><rect width="5" height="5"/></svg>' })]),
      ),
    )
    expect(scenes[0].shown).toEqual({ kind: 'picture', src: 'data:image/png;base64,AABB' })
    expect(scenes[1].shown).toEqual({ kind: 'error', text: "KeyError: 'x'" })
    expect(scenes[2].shown).toEqual({ kind: 'text', text: 'name  n\nrent  420' })
    const picture = scenes[3].shown as { src: string }
    expect(decodeURIComponent(picture.src)).toMatch(/xmlns="http:\/\/www\.w3\.org\/2000\/svg".*width="20" height="10"/)
  })
})

describe('the times', () => {
  it('puts the scenes one after the other: typed, run, read', () => {
    const plan = planVideo({ title: 'T', shape: 'wide', scenes: [scene(), scene({ code: 'x\n'.repeat(700), line: '', shown: null })] })
    const [a, b] = plan.times
    expect(a.start).toBe(plan.titleEnd)
    expect(a.type[1]).toBeLessThan(a.run)
    expect(a.run).toBeLessThan(a.end)
    expect(b.start).toBe(a.end)
    expect(b.type[1] - b.type[0]).toBeLessThanOrEqual(5)
    expect(plan.outroStart).toBe(b.end)
    expect(plan.captions.at(-1)!.end).toBeCloseTo(a.end)
    expect(plan.sounds.every((s) => s.at >= 0 && s.at < plan.seconds)).toBe(true)
  })

  it('stays about a minute and a half with eight long cells', () => {
    const long = scene({ code: 'value = 1\n'.repeat(40), line: 'word '.repeat(30).trim(), shown: { kind: 'text', text: 'x'.repeat(500) } })
    expect(planVideo({ title: 'T', shape: 'tall', scenes: new Array(8).fill(long) }).seconds).toBeLessThan(120)
  })

  it('follows the voice when there is one', () => {
    const words = ['Two', 'and', 'two', 'make', 'four.'].map((_, i) => ({ start: 10 + i, end: 10.8 + i }))
    const plan = planVideo({ title: 'T', shape: 'wide', scenes: [scene()] }, [{ start: 10, end: 14.8, words }])
    const { start, end } = plan.times[0]
    expect(plan.captions.flatMap((p) => p.words.map((w) => w.text)).join(' ')).toBe('Two and two make four.')
    expect(plan.captions.flatMap((p) => p.words)[1].start - plan.captions.flatMap((p) => p.words)[0].start).toBeCloseTo(1)
    expect(end - start).toBeGreaterThan(4.8)
    expect(plan.voice).toHaveLength(1)
    expect(plan.voice[0].at).toBeGreaterThan(start)
  })
})

describe('the captions', () => {
  it('keeps every word, in lines that fit, one after the other', () => {
    const said = 'This is a rather long sentence, and it does not fit in a single line of a phone.'
    const lines = phrasesOf(paced(said, 3), 25)
    expect(lines.flatMap((l) => l.words.map((w) => w.text)).join(' ')).toBe(said)
    expect(lines.every((l) => l.words.map((w) => w.text).join(' ').length <= 25)).toBe(true)
    for (let i = 1; i < lines.length; i++) expect(lines[i].start).toBeGreaterThanOrEqual(lines[i - 1].end - 1e-9)
    expect(phrasesOf(paced(''), 25)).toEqual([])
  })
})
