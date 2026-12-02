/**
 * Progress in the self-paced course, as the browser keeps it and as an account stores it: types,
 * a check for anything that comes from outside, and a merge that gives the same result whichever
 * copy comes first and however often it is repeated. The server and the page both use this file,
 * so two devices and the server always agree on what the merged progress is.
 */

/** The code of one step and when it was last changed. */
export interface StepCode {
  text: string
  at: number
}

export interface LessonProgress {
  /** The steps that are done, by their id, in the order they were done. */
  steps: string[]
  /** Per step: the code that passed, for a step that is done; otherwise what was last typed. */
  code: Record<string, StepCode>
  /** Hints opened, and answers shown, since the lesson was started or restarted. */
  hints: number
  revealed: number
  startedAt?: number
  /** When every step was done for the first time. Kept when the lesson is restarted. */
  completedAt?: number
  /** When the lesson was last restarted. A merge drops steps and code from a copy that does not know of it. */
  restartedAt?: number
}

export interface CourseProgress {
  version: 1
  /** By the lesson's name (its address is /lesson/<name>). */
  lessons: Record<string, LessonProgress>
  /** When all progress was last erased (0 = never). The copy with the newest reset wins a merge whole. */
  resetAt: number
}

export const EMPTY_PROGRESS: CourseProgress = { version: 1, lessons: {}, resetAt: 0 }

export const emptyLesson = (): LessonProgress => ({ steps: [], code: {}, hints: 0, revealed: 0 })

export const PROGRESS_LIMITS = {
  lessons: 300,
  stepsPerLesson: 40,
  /** Characters of code kept for one step. */
  code: 20_000,
  /** The stored progress of one account, as JSON, in UTF-8 bytes. */
  bytes: 400_000,
} as const

const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/
const STEP_ID = /^[a-z0-9][a-z0-9-]{0,39}$/

// --- Merging --------------------------------------------------------------------------------------

function minDefined(a?: number, b?: number): number | undefined {
  if (a === undefined) return b
  if (b === undefined) return a
  return Math.min(a, b)
}

/** Which of two versions of a step's code to keep: the one from a copy where the step is done, then the newer, then (only to settle ties) the larger text. */
function betterCode(a: { code: StepCode; done: boolean }, b: { code: StepCode; done: boolean }): StepCode {
  if (a.done !== b.done) return a.done ? a.code : b.code
  if (a.code.at !== b.code.at) return a.code.at > b.code.at ? a.code : b.code
  return a.code.text >= b.code.text ? a.code : b.code
}

function mergeLesson(a: LessonProgress | undefined, b: LessonProgress | undefined): LessonProgress {
  if (!a) return b!
  if (!b) return a
  const ra = a.restartedAt ?? 0
  const rb = b.restartedAt ?? 0
  let steps: string[]
  let code: Record<string, StepCode>
  let hints: number
  let revealed: number
  if (ra !== rb) {
    // Only the copy that knows of the latest restart keeps its steps and code.
    const kept = ra > rb ? a : b
    steps = [...kept.steps]
    code = { ...kept.code }
    hints = kept.hints
    revealed = kept.revealed
  } else {
    // In a fixed order, so that both devices end up with the same list.
    steps = [...new Set([...a.steps, ...b.steps])].sort()
    code = {}
    for (const id of new Set([...Object.keys(a.code), ...Object.keys(b.code)])) {
      const ca = a.code[id]
      const cb = b.code[id]
      code[id] = !ca ? cb : !cb ? ca : betterCode({ code: ca, done: a.steps.includes(id) }, { code: cb, done: b.steps.includes(id) })
    }
    hints = Math.max(a.hints, b.hints)
    revealed = Math.max(a.revealed, b.revealed)
  }
  const out: LessonProgress = { steps, code, hints, revealed }
  const startedAt = minDefined(a.startedAt, b.startedAt)
  const completedAt = minDefined(a.completedAt, b.completedAt)
  if (startedAt !== undefined) out.startedAt = startedAt
  if (completedAt !== undefined) out.completedAt = completedAt
  if (ra || rb) out.restartedAt = Math.max(ra, rb)
  return out
}

/**
 * Combine two copies of somebody's progress. Steps that are done on either copy are done, a
 * lesson keeps its first completion, and code is kept from the copy where its step passed, or
 * else the newer one. The order of the two copies does not matter, and merging again changes nothing.
 */
export function mergeProgress(a: CourseProgress, b: CourseProgress): CourseProgress {
  if (a.resetAt !== b.resetAt) return a.resetAt > b.resetAt ? a : b
  const lessons: Record<string, LessonProgress> = {}
  for (const slug of [...new Set([...Object.keys(a.lessons), ...Object.keys(b.lessons)])].sort()) {
    lessons[slug] = mergeLesson(a.lessons[slug], b.lessons[slug])
  }
  return { version: 1, lessons, resetAt: a.resetAt }
}

/** Whether two copies hold the same progress, whatever the order of their keys. */
export function sameProgress(a: CourseProgress, b: CourseProgress): boolean {
  return canonical(a) === canonical(b)
}

/** Progress as JSON with its keys in a fixed order. */
export function canonical(p: CourseProgress): string {
  const lessons: Record<string, unknown> = {}
  for (const slug of Object.keys(p.lessons).sort()) {
    const l = p.lessons[slug]
    const code: Record<string, StepCode> = {}
    for (const id of Object.keys(l.code).sort()) code[id] = { text: l.code[id].text, at: l.code[id].at }
    lessons[slug] = {
      steps: [...l.steps].sort(),
      code,
      hints: l.hints,
      revealed: l.revealed,
      ...(l.startedAt !== undefined && { startedAt: l.startedAt }),
      ...(l.completedAt !== undefined && { completedAt: l.completedAt }),
      ...(l.restartedAt !== undefined && { restartedAt: l.restartedAt }),
    }
  }
  return JSON.stringify({ version: 1, lessons, resetAt: p.resetAt })
}

// --- Checking what comes from outside ---------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function count(value: unknown, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.min(Math.floor(value), max) : 0
}

function time(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 1e14 ? Math.floor(value) : undefined
}

/** Own keys only, never "__proto__" and its relatives, and not more than `limit` of them. */
function entries(object: Record<string, unknown>, limit: number): Array<[string, unknown]> {
  return Object.keys(object)
    .filter((key) => key !== '__proto__' && key !== 'constructor' && key !== 'prototype')
    .slice(0, limit)
    .map((key) => [key, object[key]])
}

/**
 * Progress from outside (the browser's storage, a request to the server, the server's answer)
 * with everything dropped that is not progress. Returns null if it is not progress at all.
 */
export function sanitizeProgress(input: unknown): CourseProgress | null {
  if (!isRecord(input) || input.version !== 1 || !isRecord(input.lessons)) return null
  const lessons: Record<string, LessonProgress> = {}
  for (const [slug, raw] of entries(input.lessons, PROGRESS_LIMITS.lessons)) {
    if (!SLUG.test(slug) || !isRecord(raw)) continue
    const steps = Array.isArray(raw.steps)
      ? [...new Set(raw.steps.filter((id): id is string => typeof id === 'string' && STEP_ID.test(id)))].slice(0, PROGRESS_LIMITS.stepsPerLesson)
      : []
    const code: Record<string, StepCode> = {}
    if (isRecord(raw.code)) {
      for (const [id, entry] of entries(raw.code, PROGRESS_LIMITS.stepsPerLesson)) {
        if (!STEP_ID.test(id) || !isRecord(entry) || typeof entry.text !== 'string') continue
        code[id] = { text: entry.text.slice(0, PROGRESS_LIMITS.code), at: count(entry.at, 1e14) }
      }
    }
    const lesson: LessonProgress = { steps, code, hints: count(raw.hints, 10_000), revealed: count(raw.revealed, 10_000) }
    const startedAt = time(raw.startedAt)
    const completedAt = time(raw.completedAt)
    const restartedAt = time(raw.restartedAt)
    if (startedAt) lesson.startedAt = startedAt
    if (completedAt) lesson.completedAt = completedAt
    if (restartedAt) lesson.restartedAt = restartedAt
    lessons[slug] = lesson
  }
  return { version: 1, lessons, resetAt: count(input.resetAt, 1e14) }
}

/**
 * The part of progress that goes to the server. If it would be too large, code that was typed
 * for steps that are not done yet is left out, the oldest first: it stays in the browser.
 */
export function fitForSync(p: CourseProgress, maxBytes: number = PROGRESS_LIMITS.bytes): CourseProgress {
  const size = (value: CourseProgress) => new TextEncoder().encode(JSON.stringify(value)).length
  if (size(p) <= maxBytes) return p
  const drafts: Array<{ slug: string; id: string; at: number }> = []
  for (const [slug, lesson] of Object.entries(p.lessons)) {
    for (const [id, code] of Object.entries(lesson.code)) if (!lesson.steps.includes(id)) drafts.push({ slug, id, at: code.at })
  }
  drafts.sort((a, b) => a.at - b.at || (a.slug + a.id < b.slug + b.id ? -1 : 1))
  const lessons: Record<string, LessonProgress> = {}
  for (const [slug, lesson] of Object.entries(p.lessons)) lessons[slug] = { ...lesson, code: { ...lesson.code } }
  const out: CourseProgress = { version: 1, lessons, resetAt: p.resetAt }
  for (const draft of drafts) {
    delete out.lessons[draft.slug].code[draft.id]
    if (size(out) <= maxBytes) break
  }
  return out
}
