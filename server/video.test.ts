/** The words of a video: what the model and the voice are asked, what may come back, and who may ask how often. */
import { describe, expect, it, vi } from 'vitest'
import { SESSION_HEADER } from '../shared/limits.ts'
import { VIDEO_LIMITS, VOICES_PER_USER } from '../shared/video.ts'
import { createApi, SESSION_COOKIE } from './app.ts'
import { asSqlDb, openDb } from './db.ts'
import type { TutorPrompt } from './tutor.ts'
import { elevenLabs, readLines, readStory, readStoryAsk, sentence, speakerFromSettings, speakLines, storyPrompt, type Speaker } from './video.ts'

const CELL = { code: 'print(2 + 2)', output: '4', notes: 'A sum.' }
const timed: Speaker = async (text) => ({ audio: 'AAAA', starts: [...text].map((_, i) => i / 10), ends: [...text].map((_, i) => (i + 1) / 10) })

describe('the sentences', () => {
  it('reads the cells, cut to the limits, and refuses none, too many or an empty one', () => {
    expect(readStoryAsk({ title: ' Sums ', cells: [{ ...CELL, code: 'x'.repeat(9_000) }] })).toMatchObject({ title: 'Sums', cells: [{ code: 'x'.repeat(VIDEO_LIMITS.code), output: '4' }] })
    expect(readStoryAsk({ title: '', cells: [] })).toBeNull()
    expect(readStoryAsk({ title: '', cells: new Array(VIDEO_LIMITS.scenes + 1).fill(CELL) })).toBeNull()
    expect(readStoryAsk({ title: '', cells: [{ ...CELL, code: '  ' }] })).toBeNull()
    expect(readStoryAsk({ title: '', cells: [null] })).toBeNull()
    expect(readStoryAsk(null)).toBeNull()
  })

  it('tells the model what is in each cell', () => {
    const { user } = storyPrompt({ title: 'A "sum"', cells: [CELL, { ...CELL, output: '', notes: '' }] })
    expect(user).toContain('<notebook title="A sum">')
    expect(user).toContain('<code>\nprint(2 + 2)\n</code>')
    expect(user).toContain('(no output)')
    expect(user).toContain('the title and 2 lines')
  })

  it('makes one plain line of whatever the model writes', () => {
    expect(sentence('**The mean** — of `x` — is\n12.', 160)).toBe('The mean, of x, is 12.')
    expect(sentence('See https://example.com now', 160)).toBe('See now')
    const long = sentence('word '.repeat(80), 160)
    expect(long.length).toBeLessThanOrEqual(160)
    expect(long.endsWith('word…')).toBe(true)
  })

  it('takes a story only with one line for each cell', () => {
    expect(readStory('Here: {"title": "Sums", "lines": ["One.", "Two."]}', 2)).toEqual({ title: 'Sums', lines: ['One.', 'Two.'] })
    expect(readStory('{"title": "Sums", "lines": ["One."]}', 2)).toBeNull()
    expect(readStory('{"title": "Sums", "lines": ["One.", 7]}', 2)).toBeNull()
    expect(readStory('{"title": ', 1)).toBeNull()
    expect(readStory('No.', 1)).toBeNull()
  })
})

describe('the voice', () => {
  it('reads all lines in one go and says when each word is heard', async () => {
    const spoken = await speakLines(timed, ['Two plus two.', 'Four!'])
    expect(spoken.lines[0].words).toHaveLength(3)
    expect(spoken.lines[0].words[1]).toEqual({ start: 0.4, end: 0.8 })
    // Thirteen letters and the break of two come before the second line.
    expect(spoken.lines[1]).toMatchObject({ start: 1.5, end: 2 })
    await expect(speakLines(async () => ({ audio: 'AAAA', starts: [0], ends: [1] }), ['Two.'])).rejects.toThrow('timed 1 characters')
  })

  it('needs a sentence in every line', () => {
    expect(readLines({ lines: ['One.', ' '] })).toBeNull()
    expect(readLines({ lines: [] })).toBeNull()
    expect(readLines({ lines: ['One.'] })).toEqual(['One.'])
  })

  it('asks ElevenLabs with the key in a header, and keeps what it says about the account out of the error', async () => {
    const calls: Array<[string, RequestInit]> = []
    const answers = [
      new Response(JSON.stringify({ audio_base64: 'AAAA', alignment: { character_start_times_seconds: [0], character_end_times_seconds: [0.2] } })),
      new Response('account 123 has no credits', { status: 401 }),
    ]
    const speak = elevenLabs('test-key', 'a voice', 'a-model', (async (url: string, init: RequestInit) => {
      calls.push([url, init])
      return answers.shift()!
    }) as unknown as typeof fetch)
    expect(await speak('A')).toEqual({ audio: 'AAAA', starts: [0], ends: [0.2] })
    expect(calls[0][0]).toContain('/text-to-speech/a%20voice/with-timestamps')
    expect(calls[0][0]).not.toContain('test-key')
    expect(calls[0][1].headers).toMatchObject({ 'xi-api-key': 'test-key' })
    expect(JSON.parse(calls[0][1].body as string)).toEqual({ text: 'A', model_id: 'a-model' })
    await expect(speak('A')).rejects.toThrow(/^ElevenLabs answered 401\.$/)
    expect(speakerFromSettings({})).toBeUndefined()
    expect(speakerFromSettings({ ELEVENLABS_API_KEY: 'test-key' })).toBeTypeOf('function')
  })
})

describe('the routes', () => {
  function world(options: { speak?: Speaker | null } = {}) {
    const asked: TutorPrompt[] = []
    const model = { text: '{"title": "Sums", "lines": ["Two and two."]}' }
    const api = createApi({
      db: asSqlDb(openDb(':memory:')),
      secureCookies: false,
      clientIp: () => '203.0.113.7',
      tutor: { ask: async (prompt) => (asked.push(prompt), { text: model.text }), model: 'test-model' },
      lessons: async () => null,
      speak: options.speak === null ? undefined : (options.speak ?? timed),
    })
    const state = { cookie: '', secret: '' }
    const call = async (method: string, path: string, body?: unknown) => {
      const res = await api.request(`http://lab.test/api${path}`, {
        method,
        headers: { host: 'lab.test', ...(method !== 'GET' && { 'content-type': 'application/json', origin: 'http://lab.test' }), ...(state.cookie && { cookie: state.cookie, [SESSION_HEADER]: state.secret }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const set = res.headers.get('set-cookie')
      if (set?.startsWith(`${SESSION_COOKIE}=`)) state.cookie = set.split(';')[0]
      const parsed = (await res.json()) as Record<string, any>
      if (typeof parsed.sessionSecret === 'string') state.secret = parsed.sessionSecret
      return { status: res.status, body: parsed }
    }
    const signUp = () => call('POST', '/auth/register', { email: 'vera@lab.test', password: 'a long password', name: 'Vera', role: 'student' })
    return { call, signUp, asked, model }
  }

  it('says what there is, and is for accounts only', async () => {
    const { call, signUp, asked } = world()
    expect((await call('GET', '/video')).body).toEqual({ story: true, voice: true, signedIn: false, stories: 0, voices: 0 })
    expect((await call('POST', '/video/story', { title: '', cells: [CELL] })).status).toBe(401)
    expect((await call('POST', '/video/voice', { lines: ['One.'] })).status).toBe(401)
    expect(asked).toHaveLength(0)
    await signUp()
    expect((await call('GET', '/video')).body).toMatchObject({ signedIn: true, voices: VOICES_PER_USER })
  })

  it('counts a story as a question to the tutor, and gives it back when the model fails', async () => {
    const { call, signUp, asked, model } = world()
    await signUp()
    const { stories } = (await call('GET', '/video')).body
    const good = await call('POST', '/video/story', { title: '', cells: [CELL] })
    expect(good).toMatchObject({ status: 200, body: { title: 'Sums', lines: ['Two and two.'], left: stories - 1 } })
    expect(JSON.stringify(asked)).not.toMatch(/\bvera\b/i)
    model.text = 'I would rather not.'
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect((await call('POST', '/video/story', { title: '', cells: [CELL] })).status).toBe(502)
    errors.mockRestore()
    expect((await call('GET', '/video')).body.stories).toBe(stories - 1)
    expect((await call('POST', '/video/story', { title: '', cells: [] })).status).toBe(400)
  })

  it('speaks a few times a day, and does not count a voice that failed', async () => {
    let broken = true
    const { call, signUp } = world({ speak: async (text) => (broken ? Promise.reject(new Error('ElevenLabs answered 500.')) : timed(text)) })
    await signUp()
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await call('POST', '/video/voice', { lines: ['One.'] })).toMatchObject({ status: 502, body: { left: VOICES_PER_USER } })
    errors.mockRestore()
    broken = false
    for (let n = 1; n <= VOICES_PER_USER; n++) expect(await call('POST', '/video/voice', { lines: ['One.'] })).toMatchObject({ status: 200, body: { audio: 'AAAA', left: VOICES_PER_USER - n } })
    expect((await call('POST', '/video/voice', { lines: ['One.'] })).status).toBe(429)
  })

  it('says so when there is no voice', async () => {
    const { call, signUp } = world({ speak: null })
    await signUp()
    expect((await call('GET', '/video')).body).toMatchObject({ voice: false, voices: 0 })
    expect((await call('POST', '/video/voice', { lines: ['One.'] })).status).toBe(503)
  })
})
