/**
 * Progress in the lessons, in this browser: which steps are done and the code typed for each.
 * It is kept in localStorage, so the lessons work without an account. For somebody who is signed
 * in it is also saved to their account and merged with what other devices saved (shared/progress.ts).
 *
 * Whose progress the browser holds is remembered with it. Progress made before signing in joins
 * the account that signs in. Progress that belongs to one account is never merged into another:
 * on a shared computer the next person starts empty.
 */
import { api, ApiError } from '../api.ts'
import { currentUser, maybeSignedIn, onSessionChange } from '../session.ts'
import { DAILY_GOALS, EMPTY_PROGRESS, emptyLesson, fitForSync, mergeProgress, sameProgress, sanitizeProgress, type CourseProgress, type LessonProgress, type ReviewItem } from '../../shared/progress.ts'
import { claimQuests, dailyXp, dayKey, lessonXp, nextReview, reviewKey, rewardsBetween, stepXp, XP, type Help, type Reward } from './game.ts'
import { LESSONS_KEY as KEY, registerLessonStore } from './local.ts'

/** Where the progress on this page is saved, for the line that says so. */
export type SyncState = 'browser' | 'saving' | 'saved' | 'offline' | 'failed'

let progress: CourseProgress = EMPTY_PROGRESS
/** The account this browser's progress belongs to. Null: made without an account. */
let owner: string | null = null
/** There are changes the account does not have yet. */
let dirty = false
let syncState: SyncState = 'browser'
let syncError = ''
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

/** Called after every change to the progress or to where it is saved. Returns a function that stops the calls. */
export function onProgress(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function load(): void {
  try {
    const raw = localStorage.getItem(KEY)
    const saved = raw ? (JSON.parse(raw) as { owner?: unknown; dirty?: unknown; progress?: unknown }) : null
    progress = sanitizeProgress(saved?.progress) ?? EMPTY_PROGRESS
    owner = typeof saved?.owner === 'string' ? saved.owner : null
    dirty = saved?.dirty === true
  } catch {
    // Storage is blocked, or the entry is damaged: start empty. Progress then lasts until the page is closed.
    progress = EMPTY_PROGRESS
    owner = null
    dirty = false
  }
}

let persistTimer = 0

function persistNow(): void {
  window.clearTimeout(persistTimer)
  persistTimer = 0
  try {
    // A browser that holds nobody's progress has no entry at all.
    const nothing = owner === null && !dirty && progress.resetAt === 0 && Object.keys(progress.lessons).length === 0 && !progress.activity && !progress.goal && !progress.quests && !progress.reviews && !progress.daily
    if (nothing) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify({ owner, dirty, progress }))
  } catch {
    // Storage is blocked or full: the progress stays in memory, and in the account if there is one.
  }
}

/** Typing saves a moment later; a finished step saves at once. */
function persistSoon(): void {
  if (!persistTimer) persistTimer = window.setTimeout(persistNow, 400)
}

export function getProgress(): CourseProgress {
  return progress
}

export function lessonProgress(slug: string): LessonProgress {
  return progress.lessons[slug] ?? emptyLesson()
}

export function getSyncState(): { state: SyncState; error: string } {
  return { state: syncState, error: syncError }
}

function changed(important: boolean): void {
  dirty = true
  if (important) persistNow()
  else persistSoon()
  emit()
  scheduleSync(important ? 300 : 2500)
}

function change(slug: string, update: (lesson: LessonProgress) => LessonProgress, important: boolean): void {
  progress = { ...progress, lessons: { ...progress.lessons, [slug]: update(lessonProgress(slug)) } }
  changed(important)
}

// --- Rewards ---------------------------------------------------------------------------------------

const rewardListeners = new Set<(rewards: Reward[]) => void>()

/** Hear about quests, badges, streaks and new levels as they are earned in this tab. Returns a function that stops the calls. */
export function onRewards(listener: (rewards: Reward[]) => void): () => void {
  rewardListeners.add(listener)
  return () => rewardListeners.delete(listener)
}

/** Make a change the learner earned something with, then complete the quests it finished and say what was earned. */
function earn(make: () => CourseProgress): void {
  const before = progress
  const next = make()
  if (next === before) return
  progress = claimQuests(next)
  changed(true)
  const rewards = rewardsBetween(before, progress)
  if (rewards.length) for (const listener of rewardListeners) listener(rewards)
}

// --- What a learner does ---------------------------------------------------------------------------

export function startLesson(slug: string): void {
  if (lessonProgress(slug).startedAt) return
  change(slug, (l) => ({ ...l, startedAt: Date.now() }), false)
}

/** Keep what is typed for a step that is not done yet. */
export function saveCode(slug: string, stepId: string, text: string): void {
  const lesson = lessonProgress(slug)
  if (lesson.steps.includes(stepId) || lesson.code[stepId]?.text === text) return
  change(slug, (l) => ({ ...l, code: { ...l.code, [stepId]: { text, at: Date.now() } } }), false)
}

/** What finishing a step gave: its XP, and the bonuses if it was the lesson's last step, finished for the first time. */
export interface StepReward {
  step: number
  lesson: number
  flawless: number
}

/**
 * A step passed its check with this code. `total` is how many steps the lesson has: the last one
 * finishes it. `help` is how the learner got there: a step solved after a hint earns less, and one
 * filled in from the shown answer earns nothing and does not count for the daily goal or the streak.
 */
export function completeStep(slug: string, stepId: string, code: string, total: number, help: Help = 'none'): StepReward {
  const reward: StepReward = { step: 0, lesson: 0, flawless: 0 }
  earn(() => {
    const l = lessonProgress(slug)
    if (l.steps.includes(stepId)) return progress
    const now = Date.now()
    const steps = [...l.steps, stepId]
    reward.step = stepXp(help, Boolean(l.completedAt))
    const next: LessonProgress = { ...l, steps, code: { ...l.code, [stepId]: { text: code, at: now } }, startedAt: l.startedAt ?? now }
    if (steps.length >= total && !next.completedAt) {
      next.completedAt = now
      next.perfect = l.hints === 0 && l.revealed === 0
      reward.lesson = XP.lesson
      reward.flawless = next.perfect ? XP.flawless : 0
    }
    next.xp = lessonXp(l) + reward.step + reward.lesson + reward.flawless
    const day = dayKey(new Date(now))
    const activity = help === 'answer' ? progress.activity : practised(day)
    // A step that needed help comes back for review tomorrow.
    const key = reviewKey(slug, stepId)
    const reviews = help === 'none' ? progress.reviews : { ...progress.reviews, [key]: nextReview(progress.reviews?.[key], true, now) }
    return { ...progress, lessons: { ...progress.lessons, [slug]: next }, ...(activity && { activity }), ...(reviews && { reviews }) }
  })
  return reward
}

/** The activity log with one more step on this day. */
const practised = (day: string): Record<string, number> => ({ ...progress.activity, [day]: (progress.activity?.[day] ?? 0) + 1 })

/** A step was solved again in review. Returns when it comes back, and the XP it earned. */
export function completeReview(slug: string, stepId: string, help: Help): { item: ReviewItem; xp: number } {
  const now = Date.now()
  const key = reviewKey(slug, stepId)
  const item = nextReview(progress.reviews?.[key], help !== 'none', now)
  const xp = help === 'answer' ? 0 : XP.practice
  earn(() => {
    const l = lessonProgress(slug)
    return {
      ...progress,
      lessons: { ...progress.lessons, [slug]: { ...l, xp: lessonXp(l) + xp } },
      reviews: { ...progress.reviews, [key]: item },
      ...(help !== 'answer' && { activity: practised(dayKey(new Date(now))) }),
    }
  })
  return { item, xp }
}

/** The puzzle of `day` was solved. Only the first time counts. Returns the XP it earned. */
export function completeDaily(day: string, help: Help, tries: number): number {
  if (progress.daily?.[day]) return 0
  const now = Date.now()
  earn(() => ({
    ...progress,
    daily: { ...progress.daily, [day]: { help, tries, at: now } },
    ...(help !== 'answer' && { activity: practised(dayKey(new Date(now))) }),
  }))
  return dailyXp(help)
}

/** Choose how many steps a day to aim for. Lowering the goal can complete today's goal quest at once. */
export function setDailyGoal(steps: number): void {
  if (!(DAILY_GOALS as readonly number[]).includes(steps)) return
  earn(() => (progress.goal?.steps === steps ? progress : { ...progress, goal: { steps, at: Date.now() } }))
}

export function noteHint(slug: string): void {
  change(slug, (l) => ({ ...l, hints: l.hints + 1 }), false)
}

export function noteAnswerShown(slug: string): void {
  change(slug, (l) => ({ ...l, revealed: l.revealed + 1 }), false)
}

/** Start a lesson again from its first step. That it was finished before is kept. */
export function restartLesson(slug: string): void {
  change(
    slug,
    (l) => {
      const now = Date.now()
      const next: LessonProgress = { ...emptyLesson(), startedAt: now, restartedAt: now }
      if (l.completedAt) next.completedAt = l.completedAt
      // What the lesson earned stays earned; doing it again earns practice XP only.
      if (l.completedAt) next.perfect = l.perfect ?? (l.hints === 0 && l.revealed === 0)
      const xp = lessonXp(l)
      if (xp > 0) next.xp = xp
      return next
    },
    true,
  )
}

// --- The account -----------------------------------------------------------------------------------

let syncTimer = 0
let syncing: Promise<void> | null = null

function setSync(state: SyncState, error = ''): void {
  if (syncState === state && syncError === error) return
  syncState = state
  syncError = error
  emit()
}

function scheduleSync(delay: number): void {
  if (!currentUser()) return
  window.clearTimeout(syncTimer)
  syncTimer = window.setTimeout(() => void syncNow(), delay)
}

/**
 * Send this browser's progress to the account and take back the merge of both. One at a time: a
 * change made while a save is on its way is sent by the next one.
 */
export async function syncNow(): Promise<void> {
  const user = currentUser()
  if (!user) return
  if (syncing) {
    await syncing
    if (dirty) scheduleSync(300)
    return
  }
  window.clearTimeout(syncTimer)
  syncing = (async () => {
    setSync('saving')
    const sent = progress
    try {
      const answer = sanitizeProgress((await api.saveLessonProgress(fitForSync(sent))).progress)
      if (currentUser()?.id !== user.id) return
      // What was typed while the request was on its way is merged in, not lost.
      const merged = answer ? mergeProgress(progress, answer) : progress
      const changedMeanwhile = progress !== sent
      const different = !sameProgress(merged, progress)
      progress = merged
      owner = user.id
      dirty = changedMeanwhile
      persistNow()
      setSync('saved')
      if (different) emit()
    } catch (err) {
      // Offline, a server error, or another device saving at the very same moment (409): try again later.
      // A save that the server refuses (too large) is not repeated until something changes.
      const temporary = err instanceof ApiError && (err.temporary || err.status === 409)
      setSync(temporary ? 'offline' : 'failed', err instanceof ApiError ? err.message : '')
      if (temporary) scheduleSync(20_000)
    }
  })()
  try {
    await syncing
  } finally {
    syncing = null
  }
}

/** Somebody signed in or out, or the page just loaded: decide whose progress this browser shows. */
function adopt(): void {
  const user = currentUser()
  if (user) {
    if (owner !== null && owner !== user.id) {
      // Another account's leftovers: they are in that account, and are not this person's.
      progress = EMPTY_PROGRESS
      dirty = false
    }
    owner = user.id
    persistNow()
    emit()
    void syncNow()
  } else {
    window.clearTimeout(syncTimer)
    if (owner !== null && !dirty) {
      // Signed out, and everything is in the account: this browser forgets it.
      progress = EMPTY_PROGRESS
      owner = null
      persistNow()
    }
    // With changes the account never got, the progress stays here until the same person signs in again.
    setSync('browser')
    emit()
  }
}

let lastUser: string | null | undefined

function watchSession(): void {
  const id = currentUser()?.id ?? null
  // A browser that holds a session secret but has no user yet is still asking the server who it is
  // (or is offline): its progress stays as it is until that is known.
  if (id === null && maybeSignedIn()) return
  if (id === lastUser) return
  lastUser = id
  adopt()
}

if (typeof window !== 'undefined') {
  load()
  // Signing out and deleting the account (src/session.ts) take the progress out of this browser;
  // before signing out, what the account does not have yet is sent.
  registerLessonStore({
    forget(userId, everything) {
      if (owner !== userId || (dirty && !everything)) return
      window.clearTimeout(syncTimer)
      progress = EMPTY_PROGRESS
      owner = null
      dirty = false
      persistNow()
      emit()
    },
    async send() {
      if (persistTimer) persistNow()
      if (dirty) await syncNow()
    },
  })
  watchSession()
  onSessionChange(watchSession)
  // Leaving the page: write what is waiting, and send it if somebody is signed in.
  window.addEventListener('pagehide', () => {
    if (persistTimer) persistNow()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return
    if (persistTimer) persistNow()
    if (dirty && currentUser()) void syncNow()
  })
}
