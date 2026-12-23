/**
 * The page on which one piece of code is written: what to do on the left, one cell to do it in on
 * the right, with the look of a lesson (src/views/lesson.ts). The puzzle of the day, review, the
 * skills test and the exams are built on it. It owns the editor and Python, and says what happened;
 * what a run means is up to the page that uses it.
 */
import type { EditorView } from '@codemirror/view'
import { checkCode, functionName, hasGap, outputsCode, readResult, type OpenTask, type Task } from '../../shared/tasks.ts'
import { explainError } from '../learn/errors.ts'
import type { Output } from '../notebook/ipynb.ts'
import { renderMarkdown } from '../notebook/markdown.ts'
import { link, type Route } from '../router.ts'
import { Runtime, type RuntimeState } from '../runtime/client.ts'
import type { RunError, Status } from '../runtime/protocol.ts'
import { button, el } from './dom.ts'
import { createEditor } from './editor.ts'
import { icon, type IconName } from './icons.ts'
import { renderOutput } from './output.ts'

/** Code that is still running after this long is stopped. Downloads (Python itself, NumPy) do not count. */
const TIME_LIMIT_MS = 15_000
const MAX_OUTPUT_CHARS = 100_000

export type FeedbackKind = 'ok' | 'no' | 'error' | 'info'

export function markdown(source: string, className: string): HTMLElement {
  const node = el('div', { class: `markdown ${className}` })
  node.innerHTML = renderMarkdown(source)
  return node
}

export function iconButton(name: IconName, label: string, onClick: () => void, className = 'button small'): HTMLButtonElement {
  const node = el('button', { type: 'button', class: className }, [icon(name), label])
  node.addEventListener('click', onClick)
  return node
}

/** What was typed for a task, kept for as long as the browser tab lives, so that a reload loses nothing. */
export const drafts = {
  get(key: string): string | null {
    try {
      return sessionStorage.getItem(`notebook-lab:draft:${key}`)
    } catch {
      return null
    }
  },
  set(key: string, text: string | null): void {
    try {
      if (text === null) sessionStorage.removeItem(`notebook-lab:draft:${key}`)
      else sessionStorage.setItem(`notebook-lab:draft:${key}`, text)
    } catch {
      // Blocked or full: the text is still in the editor.
    }
  },
}

export interface BenchOptions {
  crumbs: Array<[Route, string]>
  /** The name of this page, after the crumbs. */
  here: string
  /** Run was pressed (or Shift+Enter). */
  onRun(): void
  onChange?(code: string): void
}

export class Bench {
  readonly root = el('main', { class: 'lesson bench', id: 'main' })
  readonly title = el('h1')
  readonly tags = el('ul', { class: 'lesson-tags lesson-meta' })
  readonly head: HTMLElement
  /** The text on the left. */
  readonly text = el('div', { class: 'lesson-scroll bench-text' })
  readonly foot = el('footer', { class: 'lesson-foot' })
  readonly workTitle = el('h2', { class: 'work-title' }, ['Your code'])
  readonly bar: HTMLElement
  /** The buttons under the editor. Run is the first. */
  readonly actions = el('div', { class: 'cell-actions' })
  readonly runButton = el('button', { type: 'button', class: 'button primary step-run', title: 'Shift+Enter' })
  private readonly stopButton = iconButton('cross', 'Stop', () => this.stop(), 'button small')
  private readonly statusEl = el('p', { class: 'lesson-runtime' })
  private readonly editorHost = el('div', { class: 'step-editor cell-editor' })
  private readonly outputs = el('div', { class: 'step-outputs cell-outputs' })
  private readonly feedbackEl = el('div', { class: 'step-feedback' })
  private readonly runtime: Runtime
  private editor: EditorView | null = null
  private streamEl: HTMLElement | null = null
  private streamName = ''
  private printed = 0
  private timer = 0
  private tooLong = false
  private current = ''
  private runLabel = 'Run'
  busy = false
  destroyed = false

  constructor(private readonly options: BenchOptions) {
    const crumbs = el('p', { class: 'crumbs' })
    for (const [route, name] of options.crumbs) crumbs.append(link(route, name), el('span', { class: 'crumb-sep' }, ['›']))
    crumbs.append(el('span', { class: 'crumb-track' }, [options.here]))
    this.head = el('header', { class: 'lesson-head' }, [crumbs, this.title, this.tags])
    this.statusEl.setAttribute('role', 'status')
    this.feedbackEl.setAttribute('role', 'status')
    this.outputs.setAttribute('role', 'group')
    this.outputs.setAttribute('aria-label', 'Output')
    this.runButton.addEventListener('click', () => options.onRun())
    this.actions.append(this.runButton, this.stopButton)
    this.bar = el('header', { class: 'work-bar' }, [this.workTitle, this.statusEl])
    const cell = el('div', { class: 'work-cell is-current' }, [el('div', { class: 'cell-main' }, [this.editorHost, this.actions, this.feedbackEl, this.outputs])])
    this.root.append(
      el('section', { class: 'lesson-panel', ariaLabel: 'The task' }, [this.head, this.text, this.foot]),
      el('section', { class: 'lesson-work', ariaLabel: 'Your code' }, [el('div', { class: 'work-card' }, [this.bar, el('div', { class: 'work-scroll' }, [el('div', { class: 'work-cells' }, [cell])])])]),
    )
    this.runtime = new Runtime({ status: (status, state, detail) => this.showStatus(status, state, detail) })
    this.showStatus(null, 'stopped')
    this.drawButtons('')
  }

  get code(): string {
    return this.current
  }

  /** Put a new piece of work on the bench: its code in the editor, nothing said and nothing printed. */
  open(code: string, options: { readOnly?: boolean; runLabel?: string } = {}): void {
    this.current = code
    this.runLabel = options.runLabel ?? 'Run'
    this.editor?.destroy()
    this.editorHost.replaceChildren()
    this.editor = createEditor(this.editorHost, {
      doc: code,
      language: 'python',
      label: 'Your code',
      readOnly: options.readOnly ?? false,
      onChange: (doc) => {
        this.current = doc
        this.options.onChange?.(doc)
      },
      onRun: () => !options.readOnly && this.options.onRun(),
      onEscape: () => this.runButton.focus(),
    })
    this.actions.hidden = options.readOnly ?? false
    this.clear()
    this.drawButtons('')
  }

  /** Replace what is in the editor. */
  setCode(text: string): void {
    this.editor?.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: text } })
  }

  focus(): void {
    this.editor?.focus()
  }

  say(kind: FeedbackKind, text: string): void {
    this.feedbackEl.className = `step-feedback is-${kind}`
    this.feedbackEl.replaceChildren()
    if (!text) return
    if (kind === 'ok') this.feedbackEl.append(icon('check'))
    this.feedbackEl.append(markdown(text, 'step-feedback-text'))
  }

  clear(): void {
    this.outputs.replaceChildren()
    this.streamEl = null
    this.printed = 0
    this.say('info', '')
  }

  /** Do something with Python. One thing at a time; the buttons wait, and "Stop" is there. */
  async work(label: string, job: () => Promise<void>): Promise<void> {
    if (this.busy || this.destroyed) return
    this.busy = true
    this.drawButtons(this.runtime.state === 'ready' ? label : 'Starting Python…')
    try {
      await job()
    } finally {
      this.busy = false
      if (!this.destroyed) this.drawButtons('')
    }
  }

  private drawButtons(label: string): void {
    for (const node of this.actions.querySelectorAll('button')) node.disabled = this.busy && node !== this.stopButton
    this.stopButton.hidden = !this.busy
    this.runButton.replaceChildren(icon(this.busy ? 'spinner' : 'play'), label || this.runLabel)
  }

  private stop(): void {
    this.runtime.stop()
    this.say('info', 'Stopped. Python starts again with the next run.')
  }

  /** Whether the last run showed nothing at all. */
  get silent(): boolean {
    return this.outputs.childElementCount === 0
  }

  /** Whether Python still has in memory what ran before. */
  get pythonState(): RuntimeState {
    return this.runtime.state
  }

  private arm(): void {
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => {
      this.tooLong = true
      this.runtime.stop()
    }, TIME_LIMIT_MS)
  }

  private async timed(code: string, handlers: Parameters<Runtime['run']>[2]): Promise<RunError | null> {
    await this.runtime.start().catch(() => {})
    this.tooLong = false
    this.arm()
    const error = await this.runtime.run(code, 1, handlers)
    window.clearTimeout(this.timer)
    this.timer = 0
    return error && this.tooLong ? { ename: 'TooLong', evalue: '', traceback: [] } : error
  }

  /** Run code whose output nobody sees. */
  quiet(code: string): Promise<RunError | null> {
    return this.timed(code, { stream: () => {}, display: () => {} })
  }

  /** Run code and show what it prints. When it stops with an error, that is shown and explained too. Resolves to whether it went through. */
  async show(code: string): Promise<boolean> {
    this.clear()
    const error = await this.timed(code, { stream: (name, text) => this.stream(name, text), display: (output) => this.append(output) })
    if (error && !this.destroyed) this.explain(error)
    return !error
  }

  explain(error: RunError): void {
    if (error.ename === 'RuntimeRestarted') return
    if (error.ename === 'TooLong') return this.say('error', `Your code was still running after ${TIME_LIMIT_MS / 1000} seconds, so it was stopped. A \`while\` loop whose condition never becomes false is the usual reason.`)
    if (this.runtime.state === 'failed') return this.say('error', 'Python could not start. Check your connection and run it again.')
    this.append({ output_type: 'error', ename: error.ename, evalue: error.evalue, traceback: error.traceback })
    this.say('error', explainError(error.ename))
  }

  private stream(name: 'stdout' | 'stderr', text: string): void {
    if (this.printed > MAX_OUTPUT_CHARS) return
    this.printed += text.length
    if (this.printed > MAX_OUTPUT_CHARS) text = '\n[Output cut off here.]\n'
    if (!this.streamEl || this.streamName !== name) {
      this.streamEl = renderOutput({ output_type: 'stream', name, text: '' })
      this.streamName = name
      this.outputs.append(this.streamEl)
    }
    this.streamEl.textContent += text
  }

  private append(output: Output): void {
    this.streamEl = null
    this.outputs.append(renderOutput(output))
  }

  // --- Tasks (shared/tasks.ts) --------------------------------------------------------------------------

  /** Run one of the task's Python calls and read its result. */
  private async result(code: string): Promise<{ value: unknown } | { error: RunError }> {
    let printed = ''
    const error = await this.timed(code, { stream: (name, text) => void (name === 'stdout' && (printed += text)), display: () => {} })
    return error ? { error } : { value: readResult(printed) }
  }

  /** Run the learner's code for a task, as it stands. False when there is nothing to check: a gap, or an error. */
  async tryOut(task: OpenTask): Promise<boolean> {
    if (hasGap(this.code)) {
      this.clear()
      this.say('info', `Replace the \`...\` with your code. The last line then prints an example of what \`${functionName(task)}\` returns.`)
      return false
    }
    return this.show(this.code)
  }

  /** Compare the learner's function with the answer. Null when it could not be run to the end (that is shown). */
  async check(task: Task): Promise<{ ok: boolean; message: string } | null> {
    const result = await this.result(checkCode(task, this.code))
    if ('value' in result && result.value) return result.value as { ok: boolean; message: string }
    if ('error' in result) this.explain(result.error)
    return null
  }

  /** What the learner's function returns for every case, for the server to mark. */
  async results(task: OpenTask): Promise<unknown[]> {
    const result = await this.result(outputsCode(task, this.code))
    if ('value' in result && Array.isArray(result.value)) return result.value as unknown[]
    return task.cases.map(() => ({ error: 'error' in result ? result.error.ename : 'NoResult' }))
  }

  private showStatus(status: Status | null, state: RuntimeState, detail = ''): void {
    // A download is not the learner's code taking long.
    if (this.timer && status && ['loading', 'package', 'download'].includes(status.kind)) this.arm()
    let text = `${status?.text ?? 'Starting Python'}…`
    if (state === 'failed') text = `Python could not start: ${detail}`
    else if (state === 'stopped') text = 'Python runs in this browser tab.'
    else if (status?.kind === 'idle') text = 'Python is ready.'
    this.statusEl.dataset.runtime = state === 'failed' ? 'failed' : status?.kind === 'idle' ? 'idle' : state === 'stopped' ? 'stopped' : 'loading'
    this.statusEl.textContent = text
  }

  destroy(): void {
    this.destroyed = true
    window.clearTimeout(this.timer)
    this.runtime.dispose()
    this.editor?.destroy()
    this.editor = null
    this.root.remove()
  }
}

export const tag = (text: string, className = ''): HTMLElement => el('li', { class: `tag ${className}`.trim() }, [text])
export const levelTag = (level: string): HTMLElement => tag(level, `level-${level.toLowerCase()}`)

/** The task in words, with its example. */
export function taskText(task: OpenTask): HTMLElement[] {
  const call = `${functionName(task)}(${task.cases[0]})`
  return [
    markdown(task.text, 'step-text'),
    el('div', { class: 'task-example' }, [el('span', {}, ['For example']), el('pre', {}, [el('code', {}, [call])]), el('span', {}, ['gives back']), el('pre', {}, [el('code', {}, [task.gives])])]),
  ]
}

/**
 * Hints one at a time, then the answer: the same help as under a step of a lesson. `help` says how
 * much of it was used.
 */
export class HelpBox {
  readonly root: HTMLElement
  help: 'none' | 'hint' | 'answer' = 'none'
  private shown = 0
  private readonly list = el('ol', { class: 'step-hints', hidden: true })
  private readonly answer = el('div', { class: 'step-answer', hidden: true })
  private readonly hintButton: HTMLButtonElement
  private readonly answerButton: HTMLButtonElement

  constructor(hints: string[], solution: string, bench: Bench) {
    this.hintButton = iconButton('bulb', 'Hint', () => {
      this.list.append(el('li', {}, [markdown(hints[this.shown++], 'step-hint')]))
      this.list.hidden = false
      if (this.help === 'none') this.help = 'hint'
      this.hintButton.replaceChildren(icon('bulb'), 'Another hint')
      this.hintButton.hidden = this.shown >= hints.length
    })
    this.hintButton.hidden = hints.length === 0
    this.answerButton = iconButton('eye', 'Show answer', () => {
      this.help = 'answer'
      this.answer.replaceChildren(
        el('p', { class: 'step-answer-title' }, ['One way to do it']),
        el('pre', { class: 'step-answer-code' }, [el('code', {}, [solution])]),
        button('Put it in the editor', () => bench.setCode(solution), 'button small'),
      )
      this.answer.hidden = false
      this.answerButton.hidden = true
    })
    this.root = el('div', { class: 'step-work' }, [this.list, this.answer, el('div', { class: 'step-actions' }, [this.hintButton, this.answerButton])])
  }
}
