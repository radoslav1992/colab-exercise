/** The tasks a page may know with their answers: the daily puzzles and the skills test. The exams' come from the server. */
import DAILY_FILE from '../../tasks/daily.md?raw'
import TEST_FILE from '../../tasks/test.md?raw'
import { parseTasks, type Task } from '../../shared/tasks.ts'
import type { Level } from './types.ts'

export const DAILY: Task[] = parseTasks(DAILY_FILE)
export const TEST: Task[] = parseTasks(TEST_FILE)

/** Easier at the start of the week and harder at the end. By weekday, Monday first. */
const WEEK: Level[] = ['Beginner', 'Beginner', 'Intermediate', 'Intermediate', 'Intermediate', 'Advanced', 'Advanced']

/** Days since Monday, 5 January 1970, for a day in the calendar. */
const dayNumber = (day: string): number => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000) - 4

/** The puzzle of a day ("YYYY-MM-DD"): the same for everybody, and none comes back until all of its level have been. */
export function puzzleOf(day: string): Task {
  const n = dayNumber(day)
  const weekday = ((n % 7) + 7) % 7
  const level = WEEK[weekday]
  const perWeek = WEEK.filter((l) => l === level).length
  const pool = DAILY.filter((task) => task.level === level)
  const index = Math.floor(n / 7) * perWeek + WEEK.slice(0, weekday).filter((l) => l === level).length
  return pool[((index % pool.length) + pool.length) % pool.length]
}

export interface TestResult {
  level: 'New to Python' | Level
  /** What that means and where to start. */
  text: string
  /** The lesson to start with. */
  start: string
  /** Lessons for the tasks that were not right, in the order of the test. */
  lessons: string[]
}

/** What the answers to the skills test say. `right` has one entry per task of TEST. */
export function testResult(right: boolean[]): TestResult {
  const count = (level: Level) => TEST.filter((task, i) => task.level === level && right[i]).length
  const lessons = [...new Set(TEST.filter((_, i) => !right[i]).map((task) => task.lesson))]
  if (count('Beginner') < 3) return { level: 'New to Python', text: 'Start with the first lesson. It assumes nothing, and each lesson takes about ten minutes.', start: 'first-program', lessons }
  if (count('Intermediate') < 3) return { level: 'Beginner', text: 'You can write simple Python. Dictionaries, comprehensions and errors are next, and then you have what the lessons on AI need.', start: 'dictionaries', lessons }
  if (count('Advanced') < 2) return { level: 'Intermediate', text: 'Your Python is good enough for every lesson here. Start with how a model learns from data.', start: 'arrays', lessons }
  return { level: 'Advanced', text: 'You know your Python and the ideas behind language models. Go straight to transformers or to building agents.', start: 'attention-weights', lessons }
}
