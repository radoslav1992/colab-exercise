/**
 * The game around the lessons, as on Cell by Cell: XP and levels, a streak, a daily goal, three
 * daily quests and badges. Everything here is worked out from the progress (shared/progress.ts),
 * so it is saved, synced and merged with it. Nothing in this file touches the page or the network.
 *
 * What is stored: the XP each lesson earned, the steps solved per day, the daily goal somebody
 * chose, and which quests they completed (quests award XP, so they must not change afterwards).
 * The streak, the level and the badges are never stored: they follow from those.
 */
import { DEFAULT_GOAL, REVIEW_DAYS, type CourseProgress, type DailyResult, type LessonProgress, type ReviewItem } from '../../shared/progress.ts'

// --- The course, as far as the game needs it ---------------------------------------------------------

export interface GameCourse {
  lessons: Array<{ slug: string; level: string; steps?: string[] }>
  tracks: Array<{ id: string; lessons: string[] }>
}

const NO_COURSE: GameCourse = { lessons: [], tracks: [] }
let registered: GameCourse = NO_COURSE

/** Called by src/learn/content.ts once the list of lessons is loaded. Before that, quests about lessons are not offered. */
export function setCourse(course: GameCourse): void {
  registered = course
}

export function knownCourse(): GameCourse {
  return registered
}

// --- XP ------------------------------------------------------------------------------------------------

export const XP = {
  /** A step solved without help, and one solved after a hint or a word from the tutor. */
  step: 10,
  stepWithHint: 6,
  /** A step done again in a lesson that is already finished: practice, not new progress. */
  practice: 2,
  /** Finishing a lesson for the first time, and the extra for doing so without any help. */
  lesson: 40,
  flawless: 20,
  /** The puzzle of the day, solved without help and after a hint. */
  daily: 20,
  dailyWithHint: 10,
} as const

export const QUEST_XP: Record<string, number> = {
  goal: 15,
  lesson: 15,
  'two-lessons': 30,
  flawless: 25,
  tricky: 20,
  'steps-10': 15,
  'steps-20': 25,
  'steps-30': 35,
}

/** How a step was solved, which decides what it earns. */
export type Help = 'none' | 'hint' | 'answer'

/** What a step earns. A step filled in from the shown answer earns nothing. */
export function stepXp(help: Help, lessonFinishedBefore: boolean): number {
  if (help === 'answer') return 0
  if (lessonFinishedBefore) return XP.practice
  return help === 'hint' ? XP.stepWithHint : XP.step
}

/** Whether a finished lesson counts as done without help. Progress from before the flag existed has the counters only. */
export function isPerfect(lesson: LessonProgress): boolean {
  return !!lesson.completedAt && (lesson.perfect ?? (lesson.hints === 0 && lesson.revealed === 0))
}

/**
 * The XP of one lesson. Progress from before XP was counted has none stored: it is then worked out
 * from what is known, at the full rate.
 */
export function lessonXp(lesson: LessonProgress): number {
  if (lesson.xp !== undefined) return lesson.xp
  return lesson.steps.length * XP.step + (lesson.completedAt ? XP.lesson + (isPerfect(lesson) ? XP.flawless : 0) : 0)
}

export const dailyXp = (help: Help): number => (help === 'none' ? XP.daily : help === 'hint' ? XP.dailyWithHint : 0)

export function totalXp(p: CourseProgress): number {
  let xp = 0
  for (const result of Object.values(p.daily ?? {})) xp += dailyXp(result.help)
  for (const lesson of Object.values(p.lessons)) xp += lessonXp(lesson)
  for (const ids of Object.values(p.quests ?? {})) for (const id of ids) xp += QUEST_XP[id] ?? 0
  return xp
}

// --- Levels --------------------------------------------------------------------------------------------

/** Total XP needed to reach a level: 0, 50, 150, 300, 500… (each level costs 50 more than the last). */
export function xpForLevel(level: number): number {
  return 25 * level * (level - 1)
}

export const RANKS: Array<{ level: number; title: string }> = [
  { level: 1, title: 'Blank Notebook' },
  { level: 3, title: 'Code Apprentice' },
  { level: 5, title: 'Loop Tamer' },
  { level: 7, title: 'Array Wrangler' },
  { level: 9, title: 'Model Trainer' },
  { level: 11, title: 'Transformer Tinkerer' },
  { level: 14, title: 'Agent Builder' },
  { level: 18, title: 'Code Sage' },
]

export function rankFor(level: number): string {
  let title = RANKS[0].title
  for (const rank of RANKS) if (level >= rank.level) title = rank.title
  return title
}

export interface LevelInfo {
  level: number
  rank: string
  xp: number
  /** XP at the start of this level and at the start of the next. */
  floor: number
  next: number
  /** 0 to 1: how far through this level. */
  progress: number
  nextRank: { level: number; title: string } | null
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1
  while (xpForLevel(level + 1) <= xp) level++
  const floor = xpForLevel(level)
  const next = xpForLevel(level + 1)
  return { level, rank: rankFor(level), xp, floor, next, progress: (xp - floor) / (next - floor), nextRank: RANKS.find((rank) => rank.level > level) ?? null }
}

// --- Days, the daily goal and the streak -----------------------------------------------------------------

/** A day in the learner's own calendar, as "YYYY-MM-DD". */
export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + delta))
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`
}

function startOfDay(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

export function stepsOn(p: CourseProgress, day = dayKey()): number {
  return p.activity?.[day] ?? 0
}

export function goalSteps(p: CourseProgress): number {
  return p.goal?.steps ?? DEFAULT_GOAL
}

export interface GoalInfo {
  steps: number
  goal: number
  met: boolean
}

export function dailyGoal(p: CourseProgress, day = dayKey()): GoalInfo {
  const steps = stepsOn(p, day)
  const goal = goalSteps(p)
  return { steps, goal, met: steps >= goal }
}

export interface StreakInfo {
  /** Days in a row with a step solved, ending today or yesterday. */
  current: number
  best: number
  /** Practised today, so the streak is safe until midnight. */
  safe: boolean
  /** A streak is running but today has no practice yet. */
  atRisk: boolean
}

/** Streaks are worked out from the activity log, so they merge cleanly across devices. */
export function streakInfo(p: CourseProgress, today = dayKey()): StreakInfo {
  const days = new Set(Object.keys(p.activity ?? {}).filter((day) => (p.activity?.[day] ?? 0) > 0))
  let best = 0
  for (const day of days) {
    if (days.has(shiftDay(day, -1))) continue
    let run = 1
    while (days.has(shiftDay(day, run))) run++
    best = Math.max(best, run)
  }
  // A streak holds until the end of the day after the last practice.
  let at: string | null = days.has(today) ? today : days.has(shiftDay(today, -1)) ? shiftDay(today, -1) : null
  let current = 0
  while (at && days.has(at)) {
    current++
    at = shiftDay(at, -1)
  }
  const safe = days.has(today)
  return { current, best, safe, atRisk: current > 0 && !safe }
}

// --- Review: steps that needed help come back ----------------------------------------------------------

export const reviewKey = (slug: string, stepId: string): string => `${slug}/${stepId}`

/** Still coming back: not yet solved without help as often in a row as REVIEW_DAYS has entries. */
export const reviewOpen = (item: ReviewItem): boolean => item.streak < REVIEW_DAYS.length

/** A step's record after a review, or when it is first put on the list (`helped`: a hint or the answer was used). */
export function nextReview(before: ReviewItem | undefined, helped: boolean, now = Date.now()): ReviewItem {
  const streak = helped ? 0 : Math.min((before?.streak ?? 0) + 1, REVIEW_DAYS.length)
  return { streak, due: shiftDay(dayKey(new Date(now)), REVIEW_DAYS[Math.min(streak, REVIEW_DAYS.length - 1)]), at: now }
}

/** The steps to review today, the longest overdue first, as "<lesson>/<step>". */
export function reviewsDue(p: CourseProgress, day = dayKey(), course: GameCourse = registered): string[] {
  const list = p.reviews ?? {}
  // A step that its lesson no longer has cannot be reviewed.
  const known = new Map(course.lessons.map((lesson) => [lesson.slug, lesson.steps]))
  const exists = (key: string) => {
    const [slug, step] = key.split('/')
    return known.size === 0 || (known.has(slug) && (known.get(slug)?.includes(step) ?? true))
  }
  return Object.keys(list)
    .filter((key) => reviewOpen(list[key]) && list[key].due <= day && exists(key))
    .sort((a, b) => (list[a].due + a < list[b].due + b ? -1 : 1))
}

/**
 * Lessons that were finished with help before the list existed: nothing says which step it was, so
 * each gives its last step once, where a lesson puts its ideas together.
 */
export function unlistedReviews(p: CourseProgress, course: GameCourse = registered): string[] {
  const listed = new Set(Object.keys(p.reviews ?? {}).map((key) => key.slice(0, key.indexOf('/'))))
  return course.lessons.map((lesson) => lesson.slug).filter((slug) => p.lessons[slug]?.completedAt && !isPerfect(p.lessons[slug]) && !listed.has(slug))
}

export const reviewCount = (p: CourseProgress, day = dayKey()): number => reviewsDue(p, day).length + unlistedReviews(p).length

// --- The puzzle of the day -----------------------------------------------------------------------------

/** Days in a row with the puzzle solved by the learner (the shown answer does not count), ending today or yesterday. */
export function dailyStreak(daily: Record<string, DailyResult> = {}, today = dayKey()): number {
  const solved = (day: string) => daily[day] !== undefined && daily[day].help !== 'answer'
  let day = solved(today) ? today : shiftDay(today, -1)
  let n = 0
  for (; solved(day); day = shiftDay(day, -1)) n++
  return n
}

const dailySolved = (p: CourseProgress): number => Object.values(p.daily ?? {}).filter((result) => result.help !== 'answer').length

// --- Daily quests ------------------------------------------------------------------------------------------

/** Lessons whose first completion happened on this day. */
function finishedOn(p: CourseProgress, day: string): Array<{ slug: string; lesson: LessonProgress }> {
  return Object.entries(p.lessons)
    .filter(([, lesson]) => lesson.completedAt && dayKey(new Date(lesson.completedAt)) === day)
    .map(([slug, lesson]) => ({ slug, lesson }))
}

interface QuestRule {
  title: string
  target: number
  /** How far along the quest is on this day. */
  value: (p: CourseProgress, day: string, course: GameCourse) => number
}

const levelOf = (course: GameCourse, slug: string) => course.lessons.find((lesson) => lesson.slug === slug)?.level

const QUESTS: Record<string, QuestRule> = {
  goal: { title: 'Hit your daily goal', target: 0, value: (p, day) => stepsOn(p, day) },
  lesson: { title: 'Finish a new lesson', target: 1, value: (p, day) => finishedOn(p, day).length },
  'two-lessons': { title: 'Finish 2 new lessons', target: 2, value: (p, day) => finishedOn(p, day).length },
  flawless: { title: 'Finish a lesson without hints', target: 1, value: (p, day) => finishedOn(p, day).filter(({ lesson }) => isPerfect(lesson)).length },
  tricky: {
    title: 'Finish an Intermediate or Advanced lesson',
    target: 1,
    value: (p, day, course) =>
      finishedOn(p, day).filter(({ slug }) => {
        const level = levelOf(course, slug)
        return level !== undefined && level !== 'Beginner'
      }).length,
  },
  'steps-10': { title: 'Solve 10 steps', target: 10, value: (p, day) => stepsOn(p, day) },
  'steps-20': { title: 'Solve 20 steps', target: 20, value: (p, day) => stepsOn(p, day) },
  'steps-30': { title: 'Solve 30 steps', target: 30, value: (p, day) => stepsOn(p, day) },
}

function questRule(id: string, p: CourseProgress): QuestRule | null {
  const rule = QUESTS[id]
  if (!rule) return null
  if (id === 'goal') return { ...rule, title: `Hit your daily goal (${goalSteps(p)} steps)`, target: goalSteps(p) }
  return rule
}

/** A small seeded random generator, so that everybody gets the same quests on the same day. */
function seeded(text: string): () => number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Today's quests: the daily goal plus two picked by the date. Quests about finishing lessons are
 * offered only while there are lessons left (counted at the start of the day, so the list does not
 * change as somebody works).
 */
export function questIdsFor(p: CourseProgress, day = dayKey(), course: GameCourse = registered): string[] {
  const dayStart = startOfDay(day)
  const left = course.lessons.filter((lesson) => {
    const done = p.lessons[lesson.slug]?.completedAt
    return !done || done >= dayStart
  })
  const pool: string[] = []
  if (left.length >= 1) pool.push('lesson', 'flawless')
  if (left.length >= 2) pool.push('two-lessons')
  if (left.some((lesson) => lesson.level !== 'Beginner')) pool.push('tricky')
  for (const n of [10, 20, 30]) if (n > goalSteps(p)) pool.push(`steps-${n}`)

  const random = seeded(`mind-to-code:${day}`)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  const picked = ['goal', ...pool.slice(0, 2)]
  // A quest that was completed today stays on the list even if the picks changed (a new goal, say).
  for (const id of p.quests?.[day] ?? []) if (!picked.includes(id) && QUESTS[id]) picked.push(id)
  return picked
}

export interface QuestStatus {
  id: string
  title: string
  value: number
  target: number
  xp: number
  done: boolean
}

export function questsFor(p: CourseProgress, day = dayKey(), course: GameCourse = registered): QuestStatus[] {
  const claimed = new Set(p.quests?.[day] ?? [])
  return questIdsFor(p, day, course).flatMap((id) => {
    const rule = questRule(id, p)
    if (!rule) return []
    const done = claimed.has(id)
    const value = done ? rule.target : Math.min(rule.value(p, day, course), rule.target)
    return [{ id, title: rule.title, value, target: rule.target, xp: QUEST_XP[id] ?? 0, done }]
  })
}

/** Mark the quests that are finished as completed, which awards their XP. Returns the same progress if nothing changed. */
export function claimQuests(p: CourseProgress, day = dayKey(), course: GameCourse = registered): CourseProgress {
  const claimed = new Set(p.quests?.[day] ?? [])
  const fresh = questIdsFor(p, day, course).filter((id) => {
    const rule = questRule(id, p)
    return rule && !claimed.has(id) && rule.value(p, day, course) >= rule.target
  })
  if (!fresh.length) return p
  return { ...p, quests: { ...p.quests, [day]: [...claimed, ...fresh].sort() } }
}

// --- Badges ------------------------------------------------------------------------------------------------

export type BadgeIcon = 'puzzle' | 'review' | 'steps' | 'cap' | 'flame' | 'bolt' | 'gem' | 'map' | 'rocket' | 'target' | 'calendar' | 'moon' | 'sun' | 'weekend' | 'crown'

export interface Achievement {
  id: string
  title: string
  icon: BadgeIcon
  /** What it takes for bronze, silver and gold; a single number is a badge without tiers. */
  tiers: number[]
  /** The sentence for a tier, given what it takes. */
  describe: (n: number) => string
  metric: (p: CourseProgress, course: GameCourse) => number
}

export const TIER_NAMES = ['Bronze', 'Silver', 'Gold'] as const

const completed = (p: CourseProgress) => Object.entries(p.lessons).filter(([, lesson]) => lesson.completedAt)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const finishedAtHour = (p: CourseProgress, test: (hour: number) => boolean) => (completed(p).some(([, lesson]) => test(new Date(lesson.completedAt!).getHours())) ? 1 : 0)

/** Steps solved ever. The activity log only grows; progress from before it existed has the steps of its lessons. */
function stepsEver(p: CourseProgress): number {
  const logged = Object.values(p.activity ?? {}).reduce((a, n) => a + n, 0)
  return Math.max(
    logged,
    Object.values(p.lessons).reduce((a, lesson) => a + lesson.steps.length, 0),
  )
}

/** A Saturday with practice followed by a Sunday with practice. */
function weekendRuns(p: CourseProgress): number {
  const activity = p.activity ?? {}
  for (const day of Object.keys(activity)) {
    if (!(activity[day] > 0)) continue
    const [y, m, d] = day.split('-').map(Number)
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 6) continue
    if (activity[shiftDay(day, 1)] > 0) return 1
  }
  return 0
}

const tracksDone = (p: CourseProgress, course: GameCourse) => course.tracks.filter((track) => track.lessons.length > 0 && track.lessons.every((slug) => p.lessons[slug]?.completedAt)).length

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-step', title: 'First run', icon: 'steps', tiers: [1], describe: () => 'Solve your first step.', metric: stepsEver },
  { id: 'lessons', title: 'Scholar', icon: 'cap', tiers: [1, 15, 50], describe: (n) => `Finish ${plural(n, 'lesson')}.`, metric: (p) => completed(p).length },
  { id: 'streak', title: 'On fire', icon: 'flame', tiers: [3, 7, 30], describe: (n) => `Practise ${n} days in a row.`, metric: (p) => streakInfo(p).best },
  { id: 'xp', title: 'XP collector', icon: 'bolt', tiers: [250, 1500, 5000], describe: (n) => `Earn ${n.toLocaleString('en')} XP.`, metric: (p) => totalXp(p) },
  { id: 'flawless', title: 'Flawless', icon: 'gem', tiers: [1, 10, 30], describe: (n) => `Finish ${plural(n, 'lesson')} without hints or answers.`, metric: (p) => completed(p).filter(([, lesson]) => isPerfect(lesson)).length },
  { id: 'tracks', title: 'Track master', icon: 'map', tiers: [1, 5, 12], describe: (n) => `Complete ${plural(n, 'track')}.`, metric: tracksDone },
  { id: 'big-day', title: 'Big day', icon: 'rocket', tiers: [10, 25, 50], describe: (n) => `Solve ${n} steps in one day.`, metric: (p) => Math.max(0, ...Object.values(p.activity ?? {})) },
  { id: 'quests', title: 'Quest hunter', icon: 'target', tiers: [1, 20, 60], describe: (n) => `Complete ${plural(n, 'daily quest')}.`, metric: (p) => Object.values(p.quests ?? {}).reduce((a, ids) => a + ids.length, 0) },
  { id: 'goals', title: 'Goal getter', icon: 'calendar', tiers: [3, 14, 50], describe: (n) => `Hit your daily goal on ${n} days.`, metric: (p) => Object.values(p.quests ?? {}).filter((ids) => ids.includes('goal')).length },
  { id: 'daily', title: 'Puzzler', icon: 'puzzle', tiers: [1, 10, 50], describe: (n) => `Solve ${plural(n, 'daily puzzle')}.`, metric: dailySolved },
  { id: 'reviews', title: 'It stuck', icon: 'review', tiers: [1, 10, 40], describe: (n) => `Learn ${plural(n, 'step')} for good in review.`, metric: (p) => Object.values(p.reviews ?? {}).filter((item) => !reviewOpen(item)).length },
  { id: 'night-owl', title: 'Night owl', icon: 'moon', tiers: [1], describe: () => 'Finish a lesson between 10 pm and 5 am.', metric: (p) => finishedAtHour(p, (h) => h >= 22 || h < 5) },
  { id: 'early-bird', title: 'Early bird', icon: 'sun', tiers: [1], describe: () => 'Finish a lesson between 5 and 8 am.', metric: (p) => finishedAtHour(p, (h) => h >= 5 && h < 8) },
  { id: 'weekend', title: 'Weekend warrior', icon: 'weekend', tiers: [1], describe: () => 'Practise on a Saturday and the Sunday after.', metric: weekendRuns },
  {
    id: 'graduate',
    title: 'Mind to Code graduate',
    icon: 'crown',
    tiers: [1],
    describe: () => 'Finish every lesson in the course.',
    metric: (p, course) => (course.lessons.length > 0 && course.lessons.every((lesson) => p.lessons[lesson.slug]?.completedAt) ? 1 : 0),
  },
]

export interface AchievementStatus {
  achievement: Achievement
  value: number
  /** How many tiers are earned (0: locked). */
  earned: number
  /** What the next tier takes, or null when every tier is earned. */
  next: number | null
}

export function achievementStatus(p: CourseProgress, course: GameCourse = registered): AchievementStatus[] {
  return ACHIEVEMENTS.map((achievement) => {
    const value = achievement.metric(p, course)
    const earned = achievement.tiers.filter((tier) => value >= tier).length
    return { achievement, value, earned, next: achievement.tiers[earned] ?? null }
  })
}

/** Every earned tier as "id:tier" (tiers count from 1). */
export function earnedBadges(p: CourseProgress, course: GameCourse = registered): Set<string> {
  const out = new Set<string>()
  for (const status of achievementStatus(p, course)) for (let tier = 1; tier <= status.earned; tier++) out.add(`${status.achievement.id}:${tier}`)
  return out
}

export function tierName(achievement: Achievement, tier: number): string | null {
  return achievement.tiers.length > 1 ? TIER_NAMES[tier - 1] : null
}

export const BADGE_COUNT = ACHIEVEMENTS.reduce((n, achievement) => n + achievement.tiers.length, 0)

// --- Rewards -----------------------------------------------------------------------------------------------

export type Reward =
  | { kind: 'quest'; id: string; title: string; xp: number }
  | { kind: 'goal'; goal: number; xp: number }
  | { kind: 'streak'; days: number }
  | { kind: 'badge'; id: string; title: string; tier: string | null; tierNumber: number; single: boolean; description: string; icon: BadgeIcon }
  | { kind: 'level'; level: number; rank: string; newRank: boolean }

/** What changed between two states that is worth a word, in the order to say it. */
export function rewardsBetween(before: CourseProgress, after: CourseProgress, day = dayKey(), course: GameCourse = registered): Reward[] {
  const out: Reward[] = []

  const was = new Set(before.quests?.[day] ?? [])
  for (const id of after.quests?.[day] ?? []) {
    if (was.has(id)) continue
    if (id === 'goal') {
      out.push({ kind: 'goal', goal: goalSteps(after), xp: QUEST_XP.goal })
      continue
    }
    const rule = questRule(id, after)
    if (rule) out.push({ kind: 'quest', id, title: rule.title, xp: QUEST_XP[id] ?? 0 })
  }

  if (stepsOn(before, day) === 0 && stepsOn(after, day) > 0) {
    const days = streakInfo(after, day).current
    if (days >= 2) out.push({ kind: 'streak', days })
  }

  const had = earnedBadges(before, course)
  for (const key of earnedBadges(after, course)) {
    if (had.has(key)) continue
    const [id, t] = key.split(':')
    const achievement = ACHIEVEMENTS.find((a) => a.id === id)!
    const tier = Number(t)
    out.push({
      kind: 'badge',
      id: key,
      title: achievement.title,
      tier: tierName(achievement, tier),
      tierNumber: tier,
      single: achievement.tiers.length === 1,
      description: achievement.describe(achievement.tiers[tier - 1]),
      icon: achievement.icon,
    })
  }

  const from = levelInfo(totalXp(before))
  const to = levelInfo(totalXp(after))
  if (to.level > from.level) out.push({ kind: 'level', level: to.level, rank: to.rank, newRank: to.rank !== from.rank })

  return out
}
