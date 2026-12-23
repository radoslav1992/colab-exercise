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
  /** Whether the lesson was finished the first time without a hint or a shown answer. Set once, when it is finished. */
  perfect?: boolean
  /** XP this lesson has earned (the rules are in src/learn/game.ts). It only grows, and a restart keeps it. */
  xp?: number
}

/** How many steps a day somebody aims for, and when they chose it: the newest choice wins a merge. */
export interface DailyGoal {
  steps: number
  at: number
}

/**
 * A step that comes back for review (/review) because the learner needed a hint or the answer:
 * tomorrow at first, then further apart each time it is solved without help.
 */
export interface ReviewItem {
  /** Reviews in a row solved without help. A hint or the answer puts it back to 0. */
  streak: number
  /** The day it is due, "YYYY-MM-DD". */
  due: string
  /** When it was added or last reviewed: the newer copy wins a merge. */
  at: number
}

/** How a day's puzzle was solved. */
export interface DailyResult {
  help: 'none' | 'hint' | 'answer'
  /** Runs that were not right yet. */
  tries: number
  at: number
}

export interface CourseProgress {
  version: 1
  /** By the lesson's name (its address is /lesson/<name>). */
  lessons: Record<string, LessonProgress>
  /** When all progress was last erased (0 = never). The copy with the newest reset wins a merge whole. */
  resetAt: number
  /**
   * What the streak, the daily goal and the daily quests are worked out from (shared/game.ts).
   * All three are left out while they are empty, so progress from before they existed is still whole.
   */
  /** Steps solved per day, "YYYY-MM-DD" (the learner's own calendar) to a count. A merge keeps the larger count. */
  activity?: Record<string, number>
  goal?: DailyGoal
  /** Daily quests that were completed, day to their names (sorted). Their XP counts, so they are never taken back. */
  quests?: Record<string, string[]>
  /** Steps to review: "<lesson>/<step>" to when each comes back. */
  reviews?: Record<string, ReviewItem>
  /** Daily puzzles that were solved, by their day. */
  daily?: Record<string, DailyResult>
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
  /** Days kept in the activity log and in the list of completed quests: the newest ones (four years). */
  days: 1500,
  /** The largest count for one day, and the most quests for one day. */
  stepsPerDay: 2000,
  /** The most XP one lesson can hold: far above what its steps and bonuses can earn. */
  xpPerLesson: 5000,
  questsPerDay: 12,
  /** Steps on the review list. */
  reviews: 3000,
} as const

/** Days until a step comes back, by how many reviews in a row went without help. After the last of them it is learned. */
export const REVIEW_DAYS = [1, 3, 7, 16, 35] as const

/** The daily goals somebody can choose, in steps a day. */
export const DAILY_GOALS = [3, 5, 10, 20] as const
export const DEFAULT_GOAL = 5

const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/
const STEP_ID = /^[a-z0-9][a-z0-9-]{0,39}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const REVIEW_KEY = /^[a-z0-9][a-z0-9-]{0,59}\/[a-z0-9][a-z0-9-]{0,39}$/
const HELP = ['none', 'hint', 'answer'] as const
const QUEST_ID = /^[a-z0-9][a-z0-9-]{0,23}$/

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
  // Finished without help on either device is finished without help.
  if (a.perfect || b.perfect) out.perfect = true
  else if (a.perfect === false || b.perfect === false) out.perfect = false
  if (a.xp !== undefined || b.xp !== undefined) out.xp = Math.max(a.xp ?? 0, b.xp ?? 0)
  return out
}

/** The newest `limit` days of a log, by the day's name. */
function newestDays<T>(log: Record<string, T>, limit: number): Record<string, T> {
  const days = Object.keys(log).sort()
  if (days.length <= limit) return log
  return Object.fromEntries(days.slice(-limit).map((day) => [day, log[day]]))
}

/** The newer review of a step. The rest only settles ties, so that every device picks the same one. */
function newerReview(a: ReviewItem | undefined, b: ReviewItem | undefined): ReviewItem {
  if (!a) return b!
  if (!b) return a
  if (a.at !== b.at) return a.at > b.at ? a : b
  if (a.streak !== b.streak) return a.streak < b.streak ? a : b
  return a.due <= b.due ? a : b
}

/** A puzzle solved on two devices: the first time counts. */
function firstDaily(a: DailyResult | undefined, b: DailyResult | undefined): DailyResult {
  if (!a) return b!
  if (!b) return a
  const rank = (r: DailyResult) => [r.at, HELP.indexOf(r.help), r.tries]
  const [x, y] = [rank(a), rank(b)]
  const at = x.findIndex((n, i) => n !== y[i])
  return at < 0 || x[at] < y[at] ? a : b
}

type Extras = Pick<CourseProgress, 'activity' | 'goal' | 'quests' | 'reviews' | 'daily'>

const keysOf = (a: object = {}, b: object = {}): string[] => [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()

/** The extras of two copies, combined: the larger count of each day, every completed quest and puzzle, the newest goal and reviews. */
function mergeExtras(a: CourseProgress, b: CourseProgress): Extras {
  const out: Extras = {}
  if (a.activity || b.activity) {
    const activity: Record<string, number> = {}
    for (const day of [...new Set([...Object.keys(a.activity ?? {}), ...Object.keys(b.activity ?? {})])].sort()) {
      activity[day] = Math.max(a.activity?.[day] ?? 0, b.activity?.[day] ?? 0)
    }
    out.activity = newestDays(activity, PROGRESS_LIMITS.days)
  }
  if (a.quests || b.quests) {
    const quests: Record<string, string[]> = {}
    for (const day of [...new Set([...Object.keys(a.quests ?? {}), ...Object.keys(b.quests ?? {})])].sort()) {
      quests[day] = [...new Set([...(a.quests?.[day] ?? []), ...(b.quests?.[day] ?? [])])].sort().slice(0, PROGRESS_LIMITS.questsPerDay)
    }
    out.quests = newestDays(quests, PROGRESS_LIMITS.days)
  }
  const ga = a.goal
  const gb = b.goal
  const goal = !ga ? gb : !gb ? ga : gb.at > ga.at || (gb.at === ga.at && gb.steps > ga.steps) ? gb : ga
  if (goal) out.goal = goal
  if (a.reviews || b.reviews) out.reviews = Object.fromEntries(keysOf(a.reviews, b.reviews).map((key) => [key, newerReview(a.reviews?.[key], b.reviews?.[key])]))
  if (a.daily || b.daily) out.daily = newestDays(Object.fromEntries(keysOf(a.daily, b.daily).map((day) => [day, firstDaily(a.daily?.[day], b.daily?.[day])])), PROGRESS_LIMITS.days)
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
  return { version: 1, lessons, resetAt: a.resetAt, ...mergeExtras(a, b) }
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
      ...(l.perfect !== undefined && { perfect: l.perfect }),
      ...(l.xp !== undefined && { xp: l.xp }),
    }
  }
  const sorted = <T>(log: Record<string, T>) => Object.fromEntries(Object.keys(log).sort().map((day) => [day, log[day]]))
  return JSON.stringify({
    version: 1,
    lessons,
    resetAt: p.resetAt,
    ...(p.activity && { activity: sorted(p.activity) }),
    ...(p.goal && { goal: { steps: p.goal.steps, at: p.goal.at } }),
    ...(p.quests && { quests: sorted(p.quests) }),
    ...(p.reviews && { reviews: Object.fromEntries(Object.entries(sorted(p.reviews)).map(([key, r]) => [key, { streak: r.streak, due: r.due, at: r.at }])) }),
    ...(p.daily && { daily: Object.fromEntries(Object.entries(sorted(p.daily)).map(([day, r]) => [day, { help: r.help, tries: r.tries, at: r.at }])) }),
  })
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
    if (typeof raw.perfect === 'boolean' && completedAt) lesson.perfect = raw.perfect
    if (typeof raw.xp === 'number') lesson.xp = count(raw.xp, PROGRESS_LIMITS.xpPerLesson)
    lessons[slug] = lesson
  }
  const out: CourseProgress = { version: 1, lessons, resetAt: count(input.resetAt, 1e14) }
  if (isRecord(input.activity)) {
    const activity: Record<string, number> = {}
    for (const [day, raw] of entries(input.activity, PROGRESS_LIMITS.days * 2)) {
      const steps = count(raw, PROGRESS_LIMITS.stepsPerDay)
      if (DAY.test(day) && steps > 0) activity[day] = steps
    }
    if (Object.keys(activity).length) out.activity = newestDays(activity, PROGRESS_LIMITS.days)
  }
  if (isRecord(input.quests)) {
    const quests: Record<string, string[]> = {}
    for (const [day, raw] of entries(input.quests, PROGRESS_LIMITS.days * 2)) {
      if (!DAY.test(day) || !Array.isArray(raw)) continue
      const ids = [...new Set(raw.filter((id): id is string => typeof id === 'string' && QUEST_ID.test(id)))].sort().slice(0, PROGRESS_LIMITS.questsPerDay)
      if (ids.length) quests[day] = ids
    }
    if (Object.keys(quests).length) out.quests = newestDays(quests, PROGRESS_LIMITS.days)
  }
  if (isRecord(input.goal) && (DAILY_GOALS as readonly number[]).includes(input.goal.steps as number)) {
    out.goal = { steps: input.goal.steps as number, at: count(input.goal.at, 1e14) }
  }
  if (isRecord(input.reviews)) {
    const reviews: Record<string, ReviewItem> = {}
    for (const [key, raw] of entries(input.reviews, PROGRESS_LIMITS.reviews)) {
      if (!REVIEW_KEY.test(key) || !isRecord(raw) || typeof raw.due !== 'string' || !DAY.test(raw.due)) continue
      reviews[key] = { streak: count(raw.streak, REVIEW_DAYS.length), due: raw.due, at: count(raw.at, 1e14) }
    }
    if (Object.keys(reviews).length) out.reviews = reviews
  }
  if (isRecord(input.daily)) {
    const daily: Record<string, DailyResult> = {}
    for (const [day, raw] of entries(input.daily, PROGRESS_LIMITS.days * 2)) {
      if (!DAY.test(day) || !isRecord(raw) || !HELP.includes(raw.help as DailyResult['help'])) continue
      daily[day] = { help: raw.help as DailyResult['help'], tries: count(raw.tries, 1000), at: count(raw.at, 1e14) }
    }
    if (Object.keys(daily).length) out.daily = newestDays(daily, PROGRESS_LIMITS.days)
  }
  return out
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
  const out: CourseProgress = { ...p, lessons }
  for (const draft of drafts) {
    delete out.lessons[draft.slug].code[draft.id]
    if (size(out) <= maxBytes) break
  }
  return out
}
