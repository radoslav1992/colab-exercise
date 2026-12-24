/**
 * A paper: tasks one after the other, answered once each, without a word about what is right until
 * the end. The skills test and the exams are papers. "Run" shows what the code prints; "Hand in"
 * goes on to the next task.
 */
import { exampleCall, hasGap, starterOf, type OpenTask, type TaskInfo } from '../../shared/tasks.ts'
import { link, type Route } from '../router.ts'
import { Bench, drafts, levelTag, tag, taskText } from './bench.ts'
import { button, el } from './dom.ts'
import { icon } from './icons.ts'

export interface PaperOptions {
  crumbs: Array<[Route, string]>
  here: string
  /** Tasks in the paper. */
  total: number
  /** Where drafts are kept: one paper's are not another's. */
  draftKey: string
  note: string
  /** The learner is done with a task. `empty`: they left it out. Resolves when the next task is on the bench. Rejects with a message to show. */
  onAnswer(bench: Bench, task: OpenTask, empty: boolean): Promise<void>
  /** Stop here. */
  finishLabel: string
  onFinish(): void
}

export class Paper {
  readonly bench: Bench
  private readonly dots = el('ol', { class: 'paper-dots' })
  private readonly handButton: HTMLButtonElement
  private task: OpenTask | null = null
  private index = 0
  /** The code that stopped with an error when it was handed in: a second press hands it in all the same. */
  private warned: string | null = null

  constructor(private readonly options: PaperOptions) {
    this.bench = new Bench({
      crumbs: options.crumbs,
      here: options.here,
      onRun: () => void this.run(),
      onChange: (code) => this.task && drafts.set(this.key(), code),
    })
    this.bench.runButton.classList.remove('primary')
    this.handButton = button('Hand in', () => void this.hand(false), 'button primary')
    this.bench.actions.append(this.handButton, button('Leave empty', () => void this.hand(true), 'button ghost'))
    this.dots.setAttribute('aria-hidden', 'true')
    this.bench.head.append(this.dots)
    this.bench.foot.append(el('p', { class: 'lesson-save-note' }, [options.note]), button(options.finishLabel, () => options.onFinish(), 'button small'))
  }

  private key(): string {
    return `${this.options.draftKey}:${this.task?.id ?? ''}`
  }

  show(task: OpenTask, index: number): void {
    this.task = task
    this.index = index
    this.warned = null
    const { bench } = this
    bench.title.textContent = task.title
    bench.tags.replaceChildren(tag(`Task ${index + 1} of ${this.options.total}`), levelTag(task.level))
    this.dots.replaceChildren(...Array.from({ length: this.options.total }, (_, i) => el('li', { class: i < index ? 'is-done' : i === index ? 'is-now' : '' })))
    this.handButton.textContent = index + 1 < this.options.total ? 'Hand in and go on' : 'Hand in and finish'
    bench.text.replaceChildren(...taskText(task))
    bench.text.scrollTo({ top: 0 })
    bench.open(drafts.get(this.key()) ?? starterOf(task))
  }

  /** Run the code to see what it prints. Whether it is right, only the end says. */
  private run(): Promise<void> {
    const { bench, task } = this
    return bench.work('Running…', async () => {
      if (!task || !(await bench.tryOut(task)) || bench.destroyed) return
      if (bench.silent) bench.say('info', `Your code ran and printed nothing. Add \`print(${exampleCall(task)})\` at the end to see what it returns.`)
    })
  }

  private hand(empty: boolean): Promise<void> {
    const { bench, task } = this
    if (!task) return Promise.resolve()
    if (!empty && hasGap(bench.code)) {
      bench.say('info', 'There is still a `...` to replace. Without an answer, choose “Leave empty”.')
      return Promise.resolve()
    }
    return bench.work('Handing in…', async () => {
      const at = this.index
      if (!empty && this.warned !== bench.code && !(await bench.tryOut(task))) {
        if (bench.destroyed) return
        this.warned = bench.code
        bench.say('error', 'Your code stops with an error, so it cannot be right yet. Change it, or press the button again to hand it in as it is.')
        return
      }
      const key = this.key()
      try {
        await this.options.onAnswer(bench, task, empty)
      } catch (error) {
        if (!bench.destroyed && this.index === at) bench.say('error', `${error instanceof Error ? error.message : 'That did not work.'} Your answer is still here.`)
        return
      }
      drafts.set(key, null)
    })
  }

  destroy(): void {
    this.bench.destroy()
  }
}

/** How every task went, with the lesson to go back to for those that were not right. */
export function outcomeList(tasks: TaskInfo[], outcomes: string, lessonName: (slug: string) => string): HTMLElement {
  const WORDS: Record<string, string> = { c: 'Right', w: 'Not right', s: 'Left empty' }
  return el(
    'ol',
    { class: 'outcomes' },
    tasks.map((task, i) => {
      const letter = outcomes[i] ?? 's'
      return el('li', { class: letter === 'c' ? 'is-right' : 'is-wrong' }, [
        el('span', { class: 'outcome-mark' }, [icon(letter === 'c' ? 'check' : 'cross'), el('span', { class: 'visually-hidden' }, [WORDS[letter]])]),
        el('strong', {}, [task.title]),
        letter === 'c' ? null : el('span', {}, [letter === 's' ? 'Left empty. Lesson: ' : 'Lesson: ', link({ view: 'lesson', slug: task.lesson }, lessonName(task.lesson))]),
      ])
    }),
  )
}
