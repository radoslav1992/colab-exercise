/** Progress in the lessons: the merge that two devices and the server share, and what is let in from outside. */
import { describe, expect, it } from 'vitest'
import { canonical, EMPTY_PROGRESS, fitForSync, mergeProgress, PROGRESS_LIMITS, sameProgress, sanitizeProgress, type CourseProgress, type LessonProgress } from './progress.ts'

const lesson = (fields: Partial<LessonProgress> = {}): LessonProgress => ({ steps: [], code: {}, hints: 0, revealed: 0, ...fields })
const progress = (lessons: Record<string, LessonProgress>, resetAt = 0): CourseProgress => ({ version: 1, lessons, resetAt })

describe('merging progress', () => {
  // Three devices that each did something else in the same lesson, and one that restarted it.
  const phone = progress({
    tokens: lesson({ steps: ['split'], code: { split: { text: 'words = text.split()', at: 10 }, vocabulary: { text: 'vocab = ...', at: 30 } }, hints: 1, startedAt: 5 }),
  })
  const laptop = progress({
    tokens: lesson({ steps: ['split', 'vocabulary'], code: { split: { text: 'words = text.split( )', at: 12 }, vocabulary: { text: 'vocab = sorted(set(words))', at: 20 } }, revealed: 1, startedAt: 8, completedAt: 90 }),
    softmax: lesson({ steps: ['exponentials'], code: { exponentials: { text: 'exps = np.exp(logits)', at: 40 } }, startedAt: 35 }),
  })
  const tablet = progress({ tokens: lesson({ code: { ids: { text: 'word_to_id = {}', at: 50 } }, startedAt: 2, completedAt: 70 }) })

  it('counts a step as done if it is done on either copy, and keeps the first start and the first completion', () => {
    const merged = mergeProgress(phone, laptop)
    expect(merged.lessons.tokens.steps).toEqual(['split', 'vocabulary'])
    expect(merged.lessons.tokens).toMatchObject({ hints: 1, revealed: 1, startedAt: 5, completedAt: 90 })
    expect(merged.lessons.softmax).toEqual(laptop.lessons.softmax)
    expect(mergeProgress(merged, tablet).lessons.tokens).toMatchObject({ startedAt: 2, completedAt: 70 })
  })

  it('keeps the code that passed over a newer draft of the same step, and otherwise the newer code', () => {
    const merged = mergeProgress(phone, laptop).lessons.tokens.code
    // "vocabulary" passed on the laptop; the phone's later draft of it does not replace that.
    expect(merged.vocabulary).toEqual({ text: 'vocab = sorted(set(words))', at: 20 })
    // "split" passed on both: the later of the two.
    expect(merged.split).toEqual({ text: 'words = text.split( )', at: 12 })
    const drafts = mergeProgress(progress({ a: lesson({ code: { s: { text: 'old', at: 1 } } }) }), progress({ a: lesson({ code: { s: { text: 'new', at: 2 } } }) }))
    expect(drafts.lessons.a.code.s.text).toBe('new')
  })

  it('gives the same result in any order, and merging again changes nothing', () => {
    const copies = [phone, laptop, tablet]
    const orders = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ]
    const results = orders.map((order) => canonical(order.map((i) => copies[i]).reduce(mergeProgress)))
    expect(new Set(results).size).toBe(1)
    // Grouped the other way round, too.
    expect(canonical(mergeProgress(phone, mergeProgress(laptop, tablet)))).toBe(results[0])
    const all = copies.reduce(mergeProgress)
    for (const copy of copies) expect(sameProgress(mergeProgress(all, copy), all)).toBe(true)
    expect(sameProgress(mergeProgress(all, all), all)).toBe(true)
    expect(sameProgress(mergeProgress(EMPTY_PROGRESS, phone), phone)).toBe(true)
  })

  it('keeps a restarted lesson restarted: the copy that does not know of the restart loses its steps and code', () => {
    const restarted = progress({ tokens: lesson({ steps: ['split'], code: { split: { text: 'again', at: 120 } }, startedAt: 100, restartedAt: 100, completedAt: 90 }) })
    for (const merged of [mergeProgress(laptop, restarted), mergeProgress(restarted, laptop)]) {
      expect(merged.lessons.tokens.steps).toEqual(['split'])
      expect(merged.lessons.tokens.code).toEqual({ split: { text: 'again', at: 120 } })
      // That it was finished before the restart is kept, and so are the other lessons.
      expect(merged.lessons.tokens).toMatchObject({ restartedAt: 100, completedAt: 90, revealed: 0 })
      expect(merged.lessons.softmax).toEqual(laptop.lessons.softmax)
    }
  })

  it('lets the copy with the newest reset win whole', () => {
    const afterReset = progress({ softmax: lesson({ steps: ['exponentials'] }) }, 500)
    expect(mergeProgress(laptop, afterReset)).toBe(afterReset)
    expect(mergeProgress(afterReset, laptop)).toBe(afterReset)
  })
})

describe('reviews and daily puzzles', () => {
  const review = (streak: number, at: number) => ({ streak, due: '2026-12-20', at })
  const a = { ...EMPTY_PROGRESS, reviews: { 'x/1': review(1, 5), 'x/2': review(0, 9) }, daily: { '2026-12-01': { help: 'none' as const, tries: 2, at: 5 } } }
  const b = { ...EMPTY_PROGRESS, reviews: { 'x/1': review(0, 7) }, daily: { '2026-12-01': { help: 'answer' as const, tries: 0, at: 4 }, '2026-12-02': { help: 'hint' as const, tries: 1, at: 6 } } }

  it('merge in any order: the newest review and the first solution of a day', () => {
    const merged = mergeProgress(a, b)
    expect(merged.reviews).toEqual({ 'x/1': review(0, 7), 'x/2': review(0, 9) })
    expect(merged.daily).toEqual({ '2026-12-01': b.daily['2026-12-01'], '2026-12-02': b.daily['2026-12-02'] })
    expect(canonical(mergeProgress(b, a))).toBe(canonical(merged))
    expect(canonical(mergeProgress(merged, a))).toBe(canonical(merged))
    expect(canonical(a)).not.toBe(canonical({ ...a, reviews: undefined }))
  })

  it('are checked like everything else from outside', () => {
    const clean = sanitizeProgress({ ...a, reviews: { ...a.reviews, 'no-step': review(1, 1), 'x/3': { streak: 99, due: '2026-12-20', at: 1 }, 'x/4': { streak: 1, due: 'soon', at: 1 } }, daily: { ...a.daily, today: a.daily['2026-12-01'], '2026-12-03': { help: 'magic', tries: 1, at: 1 } } })!
    expect(Object.keys(clean.reviews!)).toEqual(['x/1', 'x/2', 'x/3'])
    expect(clean.reviews!['x/3'].streak).toBe(5)
    expect(clean.daily).toEqual(a.daily)
  })
})

describe('progress from outside', () => {
  it('keeps what is progress and drops the rest', () => {
    const clean = sanitizeProgress({
      version: 1,
      resetAt: 7.9,
      lessons: {
        tokens: {
          steps: ['split', 'split', 'Not An Id', 42, 'vocabulary'],
          code: { split: { text: 'words = text.split()', at: 10 }, 'Bad Id': { text: 'x', at: 1 }, vocabulary: 'not an entry', ids: { text: 5 } },
          hints: 2.7,
          revealed: -1,
          startedAt: 5,
          completedAt: 'yesterday',
          restartedAt: 0,
          extra: 'ignored',
        },
        'Not A Lesson': { steps: [] },
        '../etc': { steps: [] },
        softmax: 'nope',
      },
      other: true,
    })
    expect(clean).toEqual({
      version: 1,
      resetAt: 7,
      lessons: { tokens: { steps: ['split', 'vocabulary'], code: { split: { text: 'words = text.split()', at: 10 } }, hints: 2, revealed: 0, startedAt: 5 } },
    })
  })

  it('is not fooled by "__proto__", and refuses what is not progress at all', () => {
    const hostile = JSON.parse('{"version":1,"lessons":{"__proto__":{"steps":["x"]},"constructor":{"steps":[]},"tokens":{"code":{"__proto__":{"text":"x","at":1}}}}}') as unknown
    const clean = sanitizeProgress(hostile)!
    expect(Object.keys(clean.lessons)).toEqual(['tokens'])
    expect(clean.lessons.tokens.code).toEqual({})
    expect(({} as Record<string, unknown>).steps).toBeUndefined()
    for (const junk of [null, 'progress', 42, [], {}, { version: 2, lessons: {} }, { version: 1 }, { version: 1, lessons: [] }]) expect(sanitizeProgress(junk), JSON.stringify(junk)).toBeNull()
  })

  it('caps the code of a step, the steps of a lesson and the number of lessons', () => {
    const many = Object.fromEntries(Array.from({ length: PROGRESS_LIMITS.lessons + 20 }, (_, i) => [`lesson-${i}`, { steps: Array.from({ length: 60 }, (_, j) => `s${j}`) }]))
    const clean = sanitizeProgress({ version: 1, lessons: { ...many, big: { code: { s: { text: 'x'.repeat(PROGRESS_LIMITS.code + 500), at: 1 } } } } })!
    expect(Object.keys(clean.lessons)).toHaveLength(PROGRESS_LIMITS.lessons)
    expect(clean.lessons['lesson-0'].steps).toHaveLength(PROGRESS_LIMITS.stepsPerLesson)
    const long = sanitizeProgress({ version: 1, lessons: { big: { code: { s: { text: 'x'.repeat(PROGRESS_LIMITS.code + 500), at: 1 } } } } })!
    expect(long.lessons.big.code.s.text).toHaveLength(PROGRESS_LIMITS.code)
  })

  it('leaves drafts out of what goes to the server when it would be too large, the oldest first, and never code that passed', () => {
    const draft = (at: number) => ({ text: 'x'.repeat(4000), at })
    const big = progress({
      a: lesson({ steps: ['done'], code: { done: draft(1), old: draft(2), newer: draft(9) } }),
      b: lesson({ code: { middle: draft(5) } }),
    })
    expect(fitForSync(big)).toBe(big)
    const fitted = fitForSync(big, 13_000)
    expect(Object.keys(fitted.lessons.a.code).sort()).toEqual(['done', 'newer'])
    expect(Object.keys(fitted.lessons.b.code)).toEqual(['middle'])
    expect(Object.keys(fitForSync(big, 5_000).lessons.a.code)).toEqual(['done'])
    // The copy in the browser is not touched.
    expect(Object.keys(big.lessons.a.code)).toEqual(['done', 'old', 'newer'])
  })
})
