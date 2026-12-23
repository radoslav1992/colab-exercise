/** What there is to practise today, as the Learn and Practice pages show it. */
import type { CourseProgress } from '../../shared/progress.ts'
import { dailyStreak, dayKey, reviewCount, shiftDay } from '../learn/game.ts'
import { puzzleOf } from '../learn/tasks.ts'
import { link } from '../router.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** This week's puzzles, a square for each day, ticked by hand when it was solved. */
export function puzzleWeek(progress: CourseProgress): HTMLElement {
  const today = dayKey()
  const [y, m, d] = today.split('-').map(Number)
  const monday = shiftDay(today, -((new Date(y, m - 1, d).getDay() + 6) % 7))
  let solved = 0
  const days = LETTERS.map((letter, i) => {
    const day = shiftDay(monday, i)
    const result = progress.daily?.[day]
    const own = result !== undefined && result.help !== 'answer'
    if (own) solved += 1
    return el('li', { class: `${day === today ? 'is-today' : ''}${own ? ' is-solved' : ''}${day > today ? ' is-future' : ''}`.trim() }, [el('small', {}, [letter]), el('span', {}, [own ? icon('check') : ''])])
  })
  const list = el('ol', { class: 'puzzle-week' }, days)
  list.setAttribute('role', 'img')
  list.setAttribute('aria-label', `${plural(solved, 'puzzle')} solved this week`)
  return list
}

export function puzzleStreakText(progress: CourseProgress): string {
  const streak = dailyStreak(progress.daily)
  return streak > 1 ? `${streak} days in a row.` : ''
}

/** Two lines under "Today" on the Learn page: the puzzle, and the review list when something is due. */
export function practiceStrip(progress: CourseProgress): HTMLElement {
  const today = dayKey()
  const puzzle = puzzleOf(today)
  const due = reviewCount(progress)
  const done = progress.daily?.[today]
  const daily = link({ view: 'daily' }, '', 'practice-link')
  daily.append(icon(done ? 'check' : 'puzzle'), el('span', {}, [el('strong', {}, ['Puzzle of the day']), el('small', {}, [done ? `Solved: ${puzzle.title}` : `${puzzle.title}, ${puzzle.level.toLowerCase()}`])]))
  daily.classList.toggle('is-done', Boolean(done))
  const review = link({ view: 'review' }, '', 'practice-link')
  review.append(icon('restart'), el('span', {}, [el('strong', {}, ['Review']), el('small', {}, [due ? `${plural(due, 'step')} to do again today` : 'Nothing due today'])]))
  review.classList.toggle('is-due', due > 0)
  const more = link({ view: 'practice' }, '', 'practice-link')
  more.append(icon('award'), el('span', {}, [el('strong', {}, ['Tests and exams']), el('small', {}, ['Find your level, earn a certificate'])]))
  return el('nav', { class: 'practice-strip', ariaLabel: 'Practice' }, [daily, review, more])
}
