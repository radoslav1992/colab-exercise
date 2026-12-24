import { describe, expect, it } from 'vitest'
import { EMPTY_PROGRESS, mergeProgress, sameProgress, sanitizeProgress, type CourseProgress, type LessonProgress } from '../../shared/progress.ts'
import {
  ACHIEVEMENTS,
  achievementStatus,
  claimQuests,
  dailyGoal,
  dailyStreak,
  dayKey,
  earnedBadges,
  isPerfect,
  lessonXp,
  levelInfo,
  nextReview,
  questIdsFor,
  questsFor,
  QUEST_XP,
  rankFor,
  reviewCount,
  reviewsDue,
  rewardsBetween,
  shiftDay,
  stepXp,
  streakInfo,
  totalXp,
  unlistedReviews,
  XP,
  xpForLevel,
  type GameCourse,
} from './game.ts'

const course: GameCourse = {
  lessons: [
    { slug: 'first', level: 'Beginner' },
    { slug: 'second', level: 'Beginner' },
    { slug: 'hard', level: 'Advanced' },
  ],
  tracks: [
    { id: 'start', lessons: ['first', 'second'] },
    { id: 'deep', lessons: ['hard'] },
  ],
}

const DAY = '2026-12-19'
/** Noon of a day in the calendar the tests run in, so that it is the same day everywhere. */
const at = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12).getTime()
}

const lesson = (extra: Partial<LessonProgress> = {}): LessonProgress => ({ steps: [], code: {}, hints: 0, revealed: 0, ...extra })
const progress = (extra: Partial<CourseProgress> = {}): CourseProgress => ({ ...EMPTY_PROGRESS, ...extra })

describe('XP and levels', () => {
  it('pays less for a step solved with help, nothing for a shown answer, and little for practice', () => {
    expect(stepXp('none', false)).toBe(XP.step)
    expect(stepXp('hint', false)).toBe(XP.stepWithHint)
    expect(stepXp('answer', false)).toBe(0)
    expect(stepXp('none', true)).toBe(XP.practice)
    expect(stepXp('answer', true)).toBe(0)
  })

  it('works out the XP of progress from before XP was counted, and uses the stored number once there is one', () => {
    expect(lessonXp(lesson({ steps: ['a', 'b'] }))).toBe(2 * XP.step)
    expect(lessonXp(lesson({ steps: ['a', 'b'], completedAt: 5 }))).toBe(2 * XP.step + XP.lesson + XP.flawless)
    expect(lessonXp(lesson({ steps: ['a', 'b'], completedAt: 5, hints: 1 }))).toBe(2 * XP.step + XP.lesson)
    expect(lessonXp(lesson({ steps: [], completedAt: 5, xp: 77 }))).toBe(77)
    // The flag written when the lesson was finished wins over counters that a restart has cleared.
    expect(isPerfect(lesson({ completedAt: 5, perfect: false }))).toBe(false)
    expect(isPerfect(lesson({ completedAt: 5, hints: 3, perfect: true }))).toBe(true)
    expect(isPerfect(lesson({ hints: 0 }))).toBe(false)
  })

  it('adds the XP of the lessons and of the completed quests', () => {
    const p = progress({ lessons: { first: lesson({ xp: 60 }), second: lesson({ steps: ['a'] }) }, quests: { [DAY]: ['goal', 'lesson'], '2026-12-18': ['steps-10', 'no-such-quest'] } })
    expect(totalXp(p)).toBe(60 + XP.step + QUEST_XP.goal + QUEST_XP.lesson + QUEST_XP['steps-10'])
    expect(totalXp(EMPTY_PROGRESS)).toBe(0)
  })

  it('makes each level cost 50 XP more than the one before, and names the ranks', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 50, 150, 300, 500])
    expect(levelInfo(0)).toMatchObject({ level: 1, floor: 0, next: 50, progress: 0, rank: 'Blank Notebook' })
    expect(levelInfo(49).level).toBe(1)
    expect(levelInfo(50)).toMatchObject({ level: 2, floor: 50, next: 150, progress: 0 })
    expect(levelInfo(100).progress).toBeCloseTo(0.5)
    expect(levelInfo(150)).toMatchObject({ level: 3, rank: 'Code Apprentice', nextRank: { level: 5, title: 'Loop Tamer' } })
    expect(rankFor(99)).toBe('Code Sage')
    expect(levelInfo(xpForLevel(30)).nextRank).toBeNull()
  })
})

describe('days, the daily goal and the streak', () => {
  it('names a day in the local calendar and steps across months and years', () => {
    expect(dayKey(new Date(2026, 11, 19, 23, 59))).toBe('2026-12-19')
    expect(dayKey(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('aims for five steps a day until somebody chooses otherwise', () => {
    expect(dailyGoal(EMPTY_PROGRESS, DAY)).toEqual({ steps: 0, goal: 5, met: false })
    expect(dailyGoal(progress({ activity: { [DAY]: 5 } }), DAY)).toEqual({ steps: 5, goal: 5, met: true })
    expect(dailyGoal(progress({ activity: { [DAY]: 5 }, goal: { steps: 10, at: 1 } }), DAY)).toEqual({ steps: 5, goal: 10, met: false })
  })

  it('counts days in a row, keeps a streak alive until the end of the next day, and remembers the longest', () => {
    expect(streakInfo(EMPTY_PROGRESS, DAY)).toEqual({ current: 0, best: 0, safe: false, atRisk: false })
    const three = progress({ activity: { '2026-12-17': 2, '2026-12-18': 1, [DAY]: 4 } })
    expect(streakInfo(three, DAY)).toEqual({ current: 3, best: 3, safe: true, atRisk: false })
    // The next day, before any practice: still three, but at risk.
    expect(streakInfo(three, '2026-12-20')).toEqual({ current: 3, best: 3, safe: false, atRisk: true })
    // A day missed: the streak is over, the record stays.
    expect(streakInfo(three, '2026-12-21')).toEqual({ current: 0, best: 3, safe: false, atRisk: false })
    const broken = progress({ activity: { '2026-12-10': 1, '2026-12-11': 1, '2026-12-12': 1, '2026-12-13': 1, '2026-12-18': 1, [DAY]: 1, '2026-12-14': 0 } })
    expect(streakInfo(broken, DAY)).toMatchObject({ current: 2, best: 4 })
  })
})

describe('daily quests', () => {
  it('always offers the daily goal and two more, the same for everybody on a day', () => {
    const ids = questIdsFor(EMPTY_PROGRESS, DAY, course)
    expect(ids).toHaveLength(3)
    expect(ids[0]).toBe('goal')
    expect(questIdsFor(EMPTY_PROGRESS, DAY, course)).toEqual(ids)
    for (const id of ids) expect(QUEST_XP[id], id).toBeGreaterThan(0)
    // Over a month every kind of quest turns up.
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) for (const id of questIdsFor(EMPTY_PROGRESS, shiftDay(DAY, i), course)) seen.add(id)
    expect([...seen].sort()).toEqual(Object.keys(QUEST_XP).sort())
  })

  it('offers no quest about lessons once every lesson was finished before today, and none below the daily goal', () => {
    const done = progress({ lessons: Object.fromEntries(course.lessons.map((l) => [l.slug, lesson({ completedAt: at('2026-12-01') })])), goal: { steps: 20, at: 1 } })
    for (let i = 0; i < 20; i++) {
      const ids = questIdsFor(done, shiftDay(DAY, i), course)
      expect(ids).toEqual(['goal', 'steps-30'])
    }
    // Without the list of lessons (a page that has not loaded it) only the quests about steps are offered.
    expect(questIdsFor(EMPTY_PROGRESS, DAY, { lessons: [], tracks: [] }).every((id) => id === 'goal' || id.startsWith('steps-'))).toBe(true)
  })

  it('completes a quest when its target is reached, once, and keeps it on the list', () => {
    const day = DAY
    const fresh = progress({ activity: { [day]: 5 } })
    expect(questsFor(fresh, day, course)[0]).toMatchObject({ id: 'goal', title: 'Hit your daily goal (5 steps)', value: 5, target: 5, done: false, xp: QUEST_XP.goal })
    const claimed = claimQuests(fresh, day, course)
    expect(claimed.quests?.[day]).toContain('goal')
    expect(questsFor(claimed, day, course)[0].done).toBe(true)
    expect(claimQuests(claimed, day, course)).toBe(claimed)
    expect(claimQuests(EMPTY_PROGRESS, day, course)).toBe(EMPTY_PROGRESS)
    // Raising the goal afterwards does not take the quest back.
    const raised: CourseProgress = { ...claimed, goal: { steps: 20, at: 9 } }
    expect(questIdsFor(raised, day, course)).toContain('goal')
    expect(questsFor(raised, day, course).find((q) => q.id === 'goal')).toMatchObject({ done: true, value: 20, target: 20 })
    expect(totalXp(raised)).toBe(totalXp(claimed))
  })

  it('counts only lessons finished today, and "tricky" only for a lesson above Beginner', () => {
    // Find days whose picks include each quest about lessons, and check it against the same progress moved to that day.
    const seen = new Set<string>()
    for (let i = 0; i < 60 && seen.size < 4; i++) {
      const day = shiftDay(DAY, i)
      const beginnerOnly = progress({ lessons: { first: lesson({ completedAt: at(day), perfect: true }), second: lesson({ completedAt: at(shiftDay(day, -1)), perfect: true }) } })
      const withHard = progress({ lessons: { ...beginnerOnly.lessons, hard: lesson({ completedAt: at(day), perfect: false }) } })
      for (const id of questIdsFor(beginnerOnly, day, course)) {
        const one = questsFor(beginnerOnly, day, course).find((q) => q.id === id)!
        const two = questsFor(withHard, day, course).find((q) => q.id === id)
        if (id === 'lesson') expect([one.value, two?.value], `${id} on ${day}`).toEqual([1, 1])
        else if (id === 'two-lessons') expect([one.value, two?.value], `${id} on ${day}`).toEqual([1, 2])
        else if (id === 'flawless') expect([one.value, two?.value], `${id} on ${day}`).toEqual([1, 1])
        else if (id === 'tricky') expect([one.value, two?.value], `${id} on ${day}`).toEqual([0, 1])
        else continue
        seen.add(id)
      }
    }
    expect([...seen].sort()).toEqual(['flawless', 'lesson', 'tricky', 'two-lessons'])
  })
})

describe('review', () => {
  it('brings a step back later each time it is solved without help, and starts over with help', () => {
    let item = nextReview(undefined, true, at(DAY))
    expect(item).toEqual({ streak: 0, due: '2026-12-20', at: at(DAY) })
    const waits: string[] = []
    for (let i = 0; i < 5; i++) {
      item = nextReview(item, false, at(DAY))
      waits.push(item.due)
    }
    expect(waits).toEqual(['2026-12-22', '2026-12-26', '2027-01-04', '2027-01-23', '2027-01-23'])
    expect(reviewsDue(progress({ reviews: { 'first/a': item } }), '2030-01-01')).toEqual([])
    expect(nextReview(item, true, at(DAY)).streak).toBe(0)
  })

  it('lists what is due, the longest overdue first, and once a lesson that was finished with help before the list existed', () => {
    const item = (due: string) => ({ streak: 1, due, at: 1 })
    const p = progress({ reviews: { 'first/b': item(DAY), 'first/a': item('2026-12-01'), 'first/c': item('2026-12-20') }, lessons: { first: lesson({ completedAt: 1, hints: 1 }), second: lesson({ completedAt: 1, hints: 2 }), hard: lesson({ completedAt: 1 }) } })
    expect(reviewsDue(p, DAY)).toEqual(['first/a', 'first/b'])
    expect(unlistedReviews(p, course)).toEqual(['second'])
    expect(reviewCount(progress(), DAY)).toBe(0)
  })

  it('leaves out steps that a lesson no longer has', () => {
    const now = { lessons: [{ slug: 'first', level: 'Beginner' as const, steps: ['a'] }], tracks: [] }
    const item = { streak: 0, due: DAY, at: 1 }
    expect(reviewsDue(progress({ reviews: { 'first/a': item, 'first/gone': item, 'gone/a': item } }), DAY, now)).toEqual(['first/a'])
  })
})

describe('the puzzle of the day', () => {
  it('counts days in a row that were solved without the answer, and pays less for help', () => {
    const day = (help: 'none' | 'hint' | 'answer') => ({ help, tries: 0, at: 1 })
    const daily = { '2026-12-19': day('none'), '2026-12-18': day('hint'), '2026-12-17': day('answer'), '2026-12-16': day('none') }
    expect(dailyStreak(daily, '2026-12-19')).toBe(2)
    expect(dailyStreak(daily, '2026-12-20')).toBe(2)
    expect(dailyStreak(daily, '2026-12-21')).toBe(0)
    expect(totalXp(progress({ daily }))).toBe(2 * XP.daily + XP.dailyWithHint)
  })
})

describe('badges and rewards', () => {
  it('has a title, an icon and rising tiers for every badge', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    for (const a of ACHIEVEMENTS) {
      expect(a.tiers.length === 1 || a.tiers.length === 3, a.id).toBe(true)
      expect([...a.tiers].sort((x, y) => x - y), a.id).toEqual(a.tiers)
      for (const tier of a.tiers) expect(a.describe(tier), a.id).toMatch(/\.$/)
    }
  })

  it('earns nothing for empty progress, and the first badges for the first lesson', () => {
    expect(earnedBadges(EMPTY_PROGRESS, course).size).toBe(0)
    const p = progress({ lessons: { first: lesson({ steps: ['a', 'b'], completedAt: at(DAY), perfect: true, xp: 80 }) }, activity: { [DAY]: 2 } })
    const earned = earnedBadges(p, course)
    for (const key of ['first-step:1', 'lessons:1', 'flawless:1']) expect(earned, key).toContain(key)
    expect(earned).not.toContain('tracks:1')
    expect(earned).not.toContain('graduate:1')
    const all = progress({ lessons: Object.fromEntries(course.lessons.map((l) => [l.slug, lesson({ completedAt: at(DAY) })])) })
    expect(earnedBadges(all, course)).toContain('graduate:1')
    expect(achievementStatus(all, course).find((s) => s.achievement.id === 'tracks')).toMatchObject({ value: 2, earned: 1, next: 5 })
    // A Saturday and the Sunday after it.
    expect(earnedBadges(progress({ activity: { '2026-12-19': 1, '2026-12-20': 1 } }), course)).toContain('weekend:1')
    expect(earnedBadges(progress({ activity: { '2026-12-18': 1, '2026-12-19': 1 } }), course)).not.toContain('weekend:1')
  })

  it('says what a change earned: quests, the goal, a streak, badges and a new level', () => {
    const before = progress({ lessons: { first: lesson({ steps: ['a'], xp: 40 }) }, activity: { '2026-12-18': 4 } })
    const after = claimQuests(progress({ lessons: { first: lesson({ steps: ['a', 'b'], xp: 50 }) }, activity: { '2026-12-18': 4, [DAY]: 5 } }), DAY, course)
    const rewards = rewardsBetween(before, after, DAY, course)
    // The first completed quest is also the first tier of the badge for quests.
    expect(rewards.map((r) => r.kind)).toEqual(['goal', 'streak', 'badge', 'level'])
    expect(rewards[0]).toEqual({ kind: 'goal', goal: 5, xp: QUEST_XP.goal })
    expect(rewards[1]).toEqual({ kind: 'streak', days: 2 })
    expect(rewards[2]).toMatchObject({ kind: 'badge', id: 'quests:1', title: 'Quest hunter', tier: 'Bronze', single: false })
    expect(rewards[3]).toMatchObject({ kind: 'level', level: 2, newRank: false })
    expect(rewardsBetween(after, after, DAY, course)).toEqual([])
    const first = rewardsBetween(EMPTY_PROGRESS, progress({ lessons: { first: lesson({ steps: ['a'], xp: 10 }) }, activity: { [DAY]: 1 } }), DAY, course)
    expect(first).toEqual([{ kind: 'badge', id: 'first-step:1', title: 'First run', tier: null, tierNumber: 1, single: true, description: 'Solve your first step.', icon: 'steps' }])
  })
})

describe('the game in stored progress', () => {
  const a = progress({ lessons: { first: lesson({ steps: ['a'], xp: 10 }) }, activity: { [DAY]: 3, '2026-12-18': 1 }, quests: { [DAY]: ['goal'] }, goal: { steps: 3, at: 10 } })
  const b = progress({ lessons: { first: lesson({ steps: ['a', 'b'], xp: 20, completedAt: 9, perfect: true }) }, activity: { [DAY]: 2, '2026-12-17': 5 }, quests: { [DAY]: ['lesson'] }, goal: { steps: 10, at: 20 } })

  it('merges the same way whichever copy comes first, and again changes nothing', () => {
    const ab = mergeProgress(a, b)
    expect(sameProgress(ab, mergeProgress(b, a))).toBe(true)
    expect(sameProgress(mergeProgress(ab, a), ab)).toBe(true)
    expect(ab.activity).toEqual({ '2026-12-17': 5, '2026-12-18': 1, [DAY]: 3 })
    expect(ab.quests).toEqual({ [DAY]: ['goal', 'lesson'] })
    expect(ab.goal).toEqual({ steps: 10, at: 20 })
    expect(ab.lessons.first).toMatchObject({ xp: 20, perfect: true })
  })

  it('leaves progress from before the game as it was', () => {
    const old = progress({ lessons: { first: lesson({ steps: ['a'] }) } })
    const merged = mergeProgress(old, old)
    expect(Object.keys(merged).sort()).toEqual(['lessons', 'resetAt', 'version'])
    expect(Object.keys(sanitizeProgress(JSON.parse(JSON.stringify(old)))!).sort()).toEqual(['lessons', 'resetAt', 'version'])
    expect(merged.lessons.first.xp).toBeUndefined()
    expect(mergeProgress(old, a).activity).toEqual(a.activity)
  })

  it('keeps only what is a day, a count, a known goal and a quest name when it comes from outside', () => {
    const clean = sanitizeProgress({
      version: 1,
      lessons: { first: { steps: ['a'], xp: 1e9, perfect: true }, second: { steps: [], completedAt: 5, perfect: 'yes', xp: -4 } },
      resetAt: 0,
      activity: { [DAY]: 4.7, 'not-a-day': 3, '2026-12-18': -1, '2026-12-17': 1e9, __proto__: 5 },
      quests: { [DAY]: ['goal', 'goal', 7, '<script>', 'steps-10'], 'bad day': ['goal'], '2026-12-18': 'goal' },
      goal: { steps: 7, at: 5 },
    })!
    expect(clean.activity).toEqual({ [DAY]: 4, '2026-12-17': 2000 })
    expect(clean.quests).toEqual({ [DAY]: ['goal', 'steps-10'] })
    expect(clean.goal).toBeUndefined()
    // A flag about how a lesson was finished needs a finished lesson; XP is a count with a ceiling.
    expect(clean.lessons.first).toEqual({ steps: ['a'], code: {}, hints: 0, revealed: 0, xp: 5000 })
    expect(clean.lessons.second).toEqual({ steps: [], code: {}, hints: 0, revealed: 0, completedAt: 5, xp: 0 })
    expect(sanitizeProgress({ version: 1, lessons: {}, goal: { steps: 10, at: 3 } })!.goal).toEqual({ steps: 10, at: 3 })
  })
})
