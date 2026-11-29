import { beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetLessonsOf, LESSONS_KEY, registerLessonStore, sendWaitingLessons } from './local.ts'

const entries = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => void entries.set(key, value),
  removeItem: (key: string) => void entries.delete(key),
})

const hold = (owner: string | null, dirty: boolean) => entries.set(LESSONS_KEY, JSON.stringify({ owner, dirty, progress: { version: 1, lessons: { tokens: { steps: ['split'] } }, resetAt: 0 } }))

describe('taking the progress in the lessons out of a browser', () => {
  beforeEach(() => entries.clear())

  it('removes what the account has when its owner signs out', () => {
    hold('ana', false)
    forgetLessonsOf('ana', false)
    expect(entries.has(LESSONS_KEY)).toBe(false)
  })

  it('keeps what the account never got, for the next sign-in, but not after the account was deleted', () => {
    hold('ana', true)
    forgetLessonsOf('ana', false)
    expect(entries.has(LESSONS_KEY)).toBe(true)
    forgetLessonsOf('ana', true)
    expect(entries.has(LESSONS_KEY)).toBe(false)
  })

  it('leaves alone what belongs to nobody or to somebody else', () => {
    hold(null, true)
    forgetLessonsOf('ana', true)
    expect(entries.has(LESSONS_KEY)).toBe(true)
    hold('ben', false)
    forgetLessonsOf('ana', true)
    expect(entries.has(LESSONS_KEY)).toBe(true)
  })

  it('does nothing, and does not throw, on an entry that is damaged or missing', () => {
    forgetLessonsOf('ana', true)
    entries.set(LESSONS_KEY, '{not json')
    expect(() => forgetLessonsOf('ana', true)).not.toThrow()
    entries.set(LESSONS_KEY, 'null')
    expect(() => forgetLessonsOf('ana', true)).not.toThrow()
  })

  it('before signing out, loads nothing when the account has everything', async () => {
    // Nothing is held, it is somebody else's, or the account has it: the store is not needed.
    await sendWaitingLessons('ana')
    hold('ben', true)
    await sendWaitingLessons('ana')
    hold('ana', false)
    await sendWaitingLessons('ana')
    expect(entries.size).toBe(1)
  })

  it('hands both jobs to the store once that is loaded, which holds the progress in memory too', async () => {
    hold('ana', false)
    const calls: unknown[] = []
    registerLessonStore({
      forget: (userId, everything) => void calls.push(['forget', userId, everything]),
      send: async () => void calls.push('send'),
    })
    await sendWaitingLessons('ana')
    forgetLessonsOf('ana', false)
    expect(calls).toEqual(['send', ['forget', 'ana', false]])
    expect(entries.has(LESSONS_KEY)).toBe(true)
  })
})
