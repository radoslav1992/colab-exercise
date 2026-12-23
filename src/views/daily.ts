/** The puzzle of the day (/daily): one function to write, the same for everybody, harder towards the weekend. */
import { completeDaily, getProgress } from '../learn/store.ts'
import { dailyStreak, dayKey, shiftDay } from '../learn/game.ts'
import { findLesson } from '../learn/content.ts'
import { puzzleOf } from '../learn/tasks.ts'
import { starterOf, type Task } from '../../shared/tasks.ts'
import { link } from '../router.ts'
import { Bench, drafts, HelpBox, levelTag, markdown, tag, taskText } from '../ui/bench.ts'
import { button, el } from '../ui/dom.ts'
import { plural, puzzleWeek } from '../ui/practice.ts'
import type { View } from './notebook.ts'

const DATE = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' })
const dateOf = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** A link to the lesson that teaches a task. */
export function lessonLink(slug: string): HTMLElement | null {
  const lesson = findLesson(slug)
  return lesson ? link({ view: 'lesson', slug }, lesson.title) : null
}

/** The line people paste into a chat: how it went, and nothing about the answer. */
export function shareText(day: string, task: Task, result: { help: string; tries: number }, streak: number): string {
  const how = result.help === 'answer' ? 'I looked at the answer today' : `Solved in ${plural(result.tries + 1, 'run')}${result.help === 'none' ? ' without a hint' : ' with a hint'}`
  return `Mind to Code puzzle, ${new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' }).format(dateOf(day))}: ${task.title} (${task.level})\n${how}.${streak > 1 ? ` ${streak} days in a row.` : ''}\nhttps://mindtocode.com/daily`
}

export class DailyView implements View {
  private readonly bench: Bench
  readonly root: HTMLElement
  private readonly day = dayKey()
  private readonly task = puzzleOf(this.day)
  private readonly helpBox: HelpBox
  private readonly result = el('section', { class: 'complete-card', hidden: true })
  private tries = 0

  constructor() {
    document.title = 'Puzzle of the day · Mind to Code'
    const key = `daily:${this.day}`
    this.bench = new Bench({ crumbs: [[{ view: 'practice' }, 'Practice']], here: 'Puzzle of the day', onRun: () => void this.run(), onChange: (code) => drafts.set(key, code) })
    this.root = this.bench.root
    this.bench.title.textContent = this.task.title
    this.bench.tags.append(tag(DATE.format(dateOf(this.day))), levelTag(this.task.level))
    this.helpBox = new HelpBox(this.task.hints, this.task.solution, this.bench)
    this.bench.text.append(...taskText(this.task), this.helpBox.root, this.result, this.yesterday())
    this.bench.foot.append(el('p', { class: 'lesson-save-note' }, ['Everybody gets the same puzzle. It is easier at the start of the week and harder at the weekend.']))
    this.bench.open(drafts.get(key) ?? starterOf(this.task))
    if (getProgress().daily?.[this.day]) this.showResult(0)
  }

  private yesterday(): HTMLElement {
    const task = puzzleOf(shiftDay(this.day, -1))
    return el('details', { class: 'intro yesterday' }, [
      el('summary', {}, [`Yesterday’s answer: ${task.title}`]),
      el('div', { class: 'intro-body' }, [markdown(task.text, ''), el('pre', { class: 'step-answer-code' }, [el('code', {}, [task.solution])]), markdown(task.why, '')]),
    ])
  }

  private run(): Promise<void> {
    return this.bench.work('Running…', async () => {
      if (!(await this.bench.tryOut(this.task)) || this.bench.destroyed) return
      const verdict = await this.bench.check(this.task)
      if (!verdict || this.bench.destroyed) return
      if (!verdict.ok) {
        this.tries += 1
        this.bench.say('no', verdict.message)
        return
      }
      const first = !getProgress().daily?.[this.day]
      const xp = completeDaily(this.day, this.helpBox.help, this.tries)
      this.bench.say('ok', xp ? `**Correct.** +${xp} XP` : '**Correct.**')
      if (first) this.showResult(xp)
      this.result.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }

  private showResult(xp: number): void {
    const progress = getProgress()
    const result = progress.daily?.[this.day]
    if (!result) return
    const streak = dailyStreak(progress.daily, this.day)
    const said = el('p', { class: 'share-said' })
    said.setAttribute('role', 'status')
    const copy = button('Copy your result', () => {
      navigator.clipboard.writeText(shareText(this.day, this.task, result, streak)).then(
        () => (said.textContent = 'Copied. It does not give the answer away.'),
        () => (said.textContent = 'This browser did not let the page copy.'),
      )
    }, 'button primary')
    const lesson = lessonLink(this.task.lesson)
    this.result.replaceChildren(
      el('h2', {}, ['Solved for today']),
      ...(xp ? [el('ul', { class: 'xp-lines' }, [el('li', {}, [el('span', {}, [result.help === 'none' ? 'No hint, no answer' : 'With a hint']), el('span', {}, [`+${xp} XP`])])])] : []),
      markdown(this.task.why, 'recap'),
      puzzleWeek(progress),
      el('p', { class: 'form-buttons complete-actions' }, [copy, link({ view: 'practice' }, 'More practice', 'button')]),
      said,
      ...(lesson ? [el('p', { class: 'bench-lesson' }, ['The lesson behind it: ', lesson])] : []),
    )
    this.result.hidden = false
    this.helpBox.root.hidden = true
  }

  destroy(): void {
    this.bench.destroy()
  }
}
