/** The skills test (/test): twelve tasks, no account and no clock, and at the end where to start in the course. Nothing is sent anywhere. */
import { findLesson } from '../learn/content.ts'
import { TEST, testResult } from '../learn/tasks.ts'
import { link } from '../router.ts'
import { drafts } from '../ui/bench.ts'
import { button, el, fillWindow } from '../ui/dom.ts'
import { outcomeList, Paper } from '../ui/paper.ts'
import type { View } from './notebook.ts'

/** One letter per task that is done, kept for the tab: a reload goes on where it was. */
const KEY = 'test'

export class TestView implements View {
  readonly root = el('div', { class: 'view-switch' })
  private outcomes = drafts.get(KEY) ?? ''
  private paper: Paper | null = null

  constructor() {
    document.title = 'Skills test · Mind to Code'
    if (this.outcomes.length >= TEST.length) this.showResult()
    else this.showStart()
  }

  private page(...content: Array<Node | null>): void {
    this.paper?.destroy()
    this.paper = null
    fillWindow(false)
    this.root.replaceChildren(el('main', { class: 'page test-page', id: 'main' }, content))
  }

  private showStart(): void {
    const begun = this.outcomes.length
    this.page(
      el('h1', {}, ['Where should you start?']),
      el('p', { class: 'learn-lead' }, [`${TEST.length} small functions to write, from adding up a list to a tiny agent. At the end you see your level and which lessons to take.`]),
      el('ul', { class: 'plain-list' }, [
        el('li', {}, ['It takes 15 to 30 minutes. There is no clock and you need no account.']),
        el('li', {}, ['The tasks get harder. Stop whenever they are too hard: that is the answer the test is looking for.']),
        el('li', {}, ['Your answers stay in this browser.']),
      ]),
      el('p', { class: 'form-buttons' }, [
        button(begun ? `Go on with task ${begun + 1}` : 'Start the test', () => this.next(), 'button primary'),
        begun ? button('Start again', () => this.reset()) : null,
        link({ view: 'learn' }, 'Never programmed? Skip it and start with lesson 1', 'plain-link'),
      ]),
    )
  }

  private reset(): void {
    drafts.set(KEY, null)
    for (const task of TEST) drafts.set(`${KEY}:${task.id}`, null)
    this.outcomes = ''
    this.next()
  }

  private next(): void {
    const index = this.outcomes.length
    if (index >= TEST.length) return this.showResult()
    if (!this.paper) {
      this.paper = new Paper({
        crumbs: [[{ view: 'practice' }, 'Practice']],
        here: 'Skills test',
        total: TEST.length,
        draftKey: KEY,
        note: 'You see what was right at the end.',
        finishLabel: 'Stop here and see my level',
        onFinish: () => this.showResult(),
        onAnswer: async (bench, _task, empty) => {
          const task = TEST[this.outcomes.length]
          const verdict = empty ? null : await bench.check(task)
          if (bench.destroyed) return
          this.outcomes += empty ? 's' : verdict?.ok ? 'c' : 'w'
          drafts.set(KEY, this.outcomes)
          this.next()
        },
      })
      this.root.replaceChildren(this.paper.bench.root)
      fillWindow(true)
    }
    this.paper.show(TEST[index], index)
  }

  private showResult(): void {
    this.outcomes = this.outcomes.padEnd(TEST.length, 's')
    drafts.set(KEY, this.outcomes)
    const right = [...this.outcomes].map((letter) => letter === 'c')
    const result = testResult(right)
    const start = findLesson(result.start)
    this.page(
      el('p', { class: 'result-note' }, [`${right.filter(Boolean).length} of ${TEST.length} right`]),
      el('h1', {}, [result.level]),
      el('p', { class: 'learn-lead' }, [result.text]),
      el('p', { class: 'form-buttons' }, [start ? link({ view: 'lesson', slug: start.slug }, `Start with: ${start.title}`, 'button primary') : null, link({ view: 'learn' }, 'All lessons', 'button'), button('Take the test again', () => this.reset(), 'button ghost')]),
      el('h2', {}, ['Task by task']),
      outcomeList(TEST, this.outcomes, (slug) => findLesson(slug)?.title ?? slug),
    )
    window.scrollTo({ top: 0 })
  }

  destroy(): void {
    this.paper?.destroy()
    this.root.remove()
  }
}
