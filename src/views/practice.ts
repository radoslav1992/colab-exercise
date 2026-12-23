/** Practice (/practice): everything besides the lessons, with what is waiting today first. */
import { EXAM, EXAM_KINDS, EXAMS } from '../../shared/exam.ts'
import { exampleCall } from '../../shared/tasks.ts'
import { dayKey, reviewCount, reviewOpen } from '../learn/game.ts'
import { getProgress, onProgress } from '../learn/store.ts'
import { puzzleOf, TEST } from '../learn/tasks.ts'
import { link } from '../router.ts'
import { el } from '../ui/dom.ts'
import { doodle } from '../ui/doodle.ts'
import { levelTag } from '../ui/bench.ts'
import { plural, puzzleStreakText, puzzleWeek } from '../ui/practice.ts'
import type { View } from './notebook.ts'

export class PracticeView implements View {
  readonly root = el('main', { class: 'page practice-page', id: 'main' })
  private readonly today = el('div', { class: 'practice-today' })
  private readonly stop: () => void

  constructor() {
    document.title = 'Practice · Mind to Code'
    const row = (title: string, text: string, action: Node) => el('li', { class: 'exam-row' }, [el('div', { class: 'exam-row-text' }, [el('h3', {}, [title]), el('p', {}, [text])]), el('div', { class: 'exam-row-actions' }, [action])])
    this.root.append(
      el('h1', {}, ['Practice ', el('span', { class: 'underlined' }, ['until it sticks', doodle('squiggle')])]),
      this.today,
      el('h2', {}, ['See where you stand']),
      el('ul', { class: 'exam-list' }, [
        row('Skills test', `${TEST.length} tasks, no clock and no account. It tells you your level and which lessons to take.`, link({ view: 'test' }, 'Take the test', 'button')),
        row('Exams', `${EXAM_KINDS.map((kind) => EXAMS[kind].title.replace(/ exam$/, '')).join(', ').replace(/, ([^,]*)$/, ' and $1')}: ${EXAM.tasks} tasks in ${EXAM.minutes} minutes each. A pass gives you a certificate, free.`, link({ view: 'exam' }, 'See the exams', 'button')),
        row('Certificates', 'For every track you finish and every exam you pass.', link({ view: 'certificates' }, 'Your certificates', 'button')),
      ]),
      el('h2', {}, ['When you are stuck']),
      el('ul', { class: 'exam-list' }, [
        row('Python errors explained', 'What each message means, with code that raises it and the same code put right.', link({ view: 'errors' }, 'Read the guide', 'button')),
        row('Playground', 'An empty notebook to try things in.', link({ view: 'playground' }, 'Open the playground', 'button')),
      ]),
    )
    this.draw()
    this.stop = onProgress(() => this.draw())
  }

  private draw(): void {
    const progress = getProgress()
    const day = dayKey()
    const puzzle = puzzleOf(day)
    const done = progress.daily?.[day]
    const due = reviewCount(progress)
    const items = Object.values(progress.reviews ?? {})
    const learned = items.filter((item) => !reviewOpen(item)).length
    const waiting = items.length - learned
    this.today.replaceChildren(
      el('section', { class: 'puzzle-card' }, [
        el('div', {}, [
          el('p', { class: 'hand-note' }, ['Puzzle of the day']),
          el('h2', {}, [puzzle.title]),
          el('ul', { class: 'lesson-tags' }, [levelTag(puzzle.level)]),
          el('pre', { class: 'puzzle-example' }, [el('code', {}, [`>>> ${exampleCall(puzzle)}\n${puzzle.gives}`])]),
          link({ view: 'daily' }, done ? 'See your result' : 'Solve it', `button${done ? '' : ' primary'}`),
        ]),
        el('div', { class: 'puzzle-card-week' }, [puzzleWeek(progress), el('p', {}, [puzzleStreakText(progress) || 'One a day, harder towards the weekend.'])]),
      ]),
      el('section', { class: 'review-card' }, [
        el('h2', {}, ['Review']),
        el('p', { class: 'review-count' }, [el('strong', {}, [String(due)]), ` ${due === 1 ? 'step' : 'steps'} due today`]),
        el('p', {}, [
          items.length || due
            ? `Steps you needed help with come back after 1, 3, 7, 16 and 35 days. ${waiting ? `${plural(waiting, 'step')} on the list` : 'The list is empty'}${learned ? `, ${learned} learned for good` : ''}.`
            : 'When you need a hint or the answer in a lesson, that step comes back here the next day.',
        ]),
        link({ view: 'review' }, due ? 'Start the review' : 'Open review', `button${due ? ' primary' : ''}`),
      ]),
    )
  }

  destroy(): void {
    this.stop()
    this.root.remove()
  }
}
