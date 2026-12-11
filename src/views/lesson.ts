/**
 * A lesson of the self-paced course (/lesson/<name>): its introduction, then its steps one at a
 * time. A step has a few lines of Python to complete; "Run" runs them in this tab and then runs
 * the step's check with the learner's variables. A step that passes is done, and the next one
 * appears below it.
 *
 * Python is one worker per lesson, as on the notebook page, so later steps use what earlier ones
 * defined. After a reload the memory is empty: before the first run, the lesson's setup and the
 * code of the steps that are already done run again, quietly.
 */
import type { EditorView } from '@codemirror/view'
import { TUTOR_LIMITS, type TutorStatus } from '../../shared/tutor.ts'
import { api, ApiError } from '../api.ts'
import { accountsAvailable, currentUser, onSessionChange } from '../session.ts'
import { lessonNumber, LESSONS, loadLesson, nextLesson, trackOf } from '../learn/content.ts'
import { completeStep, lessonProgress, noteAnswerShown, noteHint, onProgress, restartLesson, saveCode, startLesson } from '../learn/store.ts'
import { CHECK_PRELUDE, type Lesson, type Step } from '../learn/types.ts'
import { renderMarkdown } from '../notebook/markdown.ts'
import type { Output } from '../notebook/ipynb.ts'
import { link } from '../router.ts'
import { Runtime, type RuntimeState } from '../runtime/client.ts'
import type { RunError, Status } from '../runtime/protocol.ts'
import { openAuthDialog } from '../ui/auth.ts'
import { button, el, uid } from '../ui/dom.ts'
import { createEditor } from '../ui/editor.ts'
import { icon } from '../ui/icons.ts'
import { renderOutput } from '../ui/output.ts'
import type { View } from './notebook.ts'

/** A gap the learner has not filled in yet: a bare `...`, as every starter has. */
const GAP = /(?<![\w.])\.\.\.(?![\w.])/

/** Text of one step's output beyond this is dropped, so a runaway loop cannot fill the memory. */
const MAX_OUTPUT_CHARS = 200_000

function markdown(source: string, className: string): HTMLElement {
  const node = el('div', { class: `markdown ${className}` })
  // Lesson texts are this project's own files, and go through the sanitizer like every other Markdown.
  node.innerHTML = renderMarkdown(source)
  return node
}

/** One step on the page. */
class StepView {
  readonly root = el('li', { class: 'step' })
  private editor: EditorView | null = null
  private readonly editorHost = el('div', { class: 'step-editor cell-editor' })
  private readonly outputs = el('div', { class: 'step-outputs cell-outputs' })
  private readonly feedback = el('div', { class: 'step-feedback' })
  private readonly hintsEl = el('ol', { class: 'step-hints' })
  private readonly answerEl = el('div', { class: 'step-answer' })
  private readonly actions = el('div', { class: 'step-actions' })
  private readonly runButton = el('button', { type: 'button', class: 'button primary step-run' })
  private readonly hintButton = button('Hint', () => this.showHint())
  private readonly answerButton = button('Show answer', () => this.showAnswer())
  private readonly resetButton = button('Start this step again', () => this.resetCode())
  private readonly tutorButton = button('Ask the tutor', () => this.toggleTutor(), 'button step-ask')
  /** "Ask the tutor": a question box, and the tutor's replies under it. */
  private readonly tutorEl = el('div', { class: 'step-tutor' })
  private readonly tutorNote = el('p', { class: 'step-tutor-note' })
  private readonly tutorForm = el('form', { class: 'step-tutor-form' })
  private readonly tutorInput = el('input', { type: 'text', class: 'step-tutor-input', maxLength: TUTOR_LIMITS.question, autocomplete: 'off', placeholder: 'What is wrong here? (or ask your own question)' })
  private readonly tutorSend = el('button', { type: 'submit', class: 'button primary' }, ['Ask'])
  private readonly tutorReplies = el('div', { class: 'step-tutor-replies' })
  private tutorOpen = false
  private tutorBusy = false
  /** What the page last said about this step's code, and the end of what the code printed: sent with a question. */
  private lastFeedback = ''
  private lastOutput = ''
  private hintsShown = 0
  private streamEl: HTMLPreElement | null = null
  private streamName = ''
  private outputChars = 0
  private code: string

  constructor(
    private readonly lesson: Lesson,
    readonly step: Step,
    /** The step's place in the lesson, from 1. */
    readonly number: number,
    private done: boolean,
    private readonly host: LessonView,
  ) {
    const saved = lessonProgress(lesson.slug).code[step.id]?.text
    this.code = saved ?? step.starter
    this.root.dataset.step = step.id
    const heading = el('h2', { class: 'step-title' }, [`Step ${number} of ${lesson.steps.length}`])
    this.feedback.setAttribute('role', 'status')
    this.outputs.setAttribute('role', 'group')
    this.outputs.setAttribute('aria-label', `Output of step ${number}`)
    this.runButton.addEventListener('click', () => this.host.run(this))
    this.actions.append(this.runButton, this.hintButton, this.tutorButton, this.answerButton, this.resetButton)
    this.answerEl.hidden = true
    this.buildTutor()
    // What the code printed comes right under the verdict; hints, the tutor and the answer follow.
    this.root.append(heading, markdown(step.text, 'step-text'), this.editorHost, this.actions, this.feedback, this.outputs, this.hintsEl, this.tutorEl, this.answerEl)
    this.render()
  }

  /** Draw the parts that differ between a step that is being worked on and one that is done. */
  private render(): void {
    this.root.classList.toggle('is-done', this.done)
    this.root.classList.toggle('is-current', !this.done)
    this.editor?.destroy()
    this.editorHost.replaceChildren()
    this.editor = createEditor(this.editorHost, {
      doc: this.code,
      language: 'python',
      label: `Code of step ${this.number}`,
      readOnly: this.done,
      onChange: (doc) => {
        this.code = doc
        saveCode(this.lesson.slug, this.step.id, doc)
      },
      onRun: () => this.host.run(this),
      onEscape: () => this.runButton.focus(),
    })
    this.actions.hidden = this.done
    this.hintsEl.hidden = this.done || this.hintsShown === 0
    if (this.done) {
      this.answerEl.hidden = true
      this.showFeedback('ok', this.step.success ? `**Correct.** ${this.step.success}` : '**Correct.**')
    }
    this.setRunning(false)
    this.drawTutor()
  }

  private buildTutor(): void {
    const label = el('label', { class: 'visually-hidden' }, ['Your question for the tutor (optional)'])
    this.tutorInput.id = uid('tutor-question')
    label.htmlFor = this.tutorInput.id
    this.tutorForm.append(label, this.tutorInput, this.tutorSend)
    this.tutorForm.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.askTutor()
    })
    this.tutorReplies.setAttribute('aria-live', 'polite')
    this.tutorEl.append(el('p', { class: 'step-tutor-title' }, ['Ask the tutor']), this.tutorNote, this.tutorForm, this.tutorReplies)
    this.tutorEl.hidden = true
  }

  /** Show the tutor's button and panel as the site and the account allow. Called again when either changes. */
  drawTutor(): void {
    const status = this.host.tutor
    const offered = Boolean(status?.enabled) && !this.done
    this.tutorButton.hidden = !offered
    this.tutorEl.hidden = !offered || !this.tutorOpen
    if (this.tutorEl.hidden || !status) return
    this.tutorNote.replaceChildren()
    if (!status.signedIn) {
      const signUp = el('button', { type: 'button', class: 'link-button' }, ['Create a free account'])
      signUp.addEventListener('click', () => void openAuthDialog('signup', 'student'))
      const signIn = el('button', { type: 'button', class: 'link-button' }, ['sign in'])
      signIn.addEventListener('click', () => void openAuthDialog('signin'))
      this.tutorNote.append('The tutor reads your code and tells you where to look. It is for people with an account: ', signUp, ' or ', signIn, `. You get ${status.limit} questions a day; the hints work without one.`)
      this.tutorForm.hidden = true
      return
    }
    this.tutorForm.hidden = status.left <= 0
    this.tutorNote.textContent =
      status.left <= 0
        ? `You have asked your ${status.limit} questions for today. The tutor is back tomorrow, and the hints still work.`
        : `The tutor reads your code and what it printed, and tells you where to look. ${status.left} of ${status.limit} questions left today.`
    this.tutorInput.disabled = this.tutorBusy
    this.tutorSend.disabled = this.tutorBusy
    this.tutorSend.replaceChildren(...(this.tutorBusy ? [icon('spinner'), 'Thinking…'] : ['Ask']))
  }

  private toggleTutor(): void {
    this.tutorOpen = !this.tutorOpen
    this.drawTutor()
    if (this.tutorOpen && !this.tutorForm.hidden) this.tutorInput.focus()
  }

  private async askTutor(): Promise<void> {
    if (this.tutorBusy || this.done) return
    const question = this.tutorInput.value.trim().slice(0, TUTOR_LIMITS.question)
    this.tutorBusy = true
    this.drawTutor()
    let reply: HTMLElement
    try {
      const answer = await this.host.askTutor({
        lesson: this.lesson.slug,
        step: this.step.id,
        code: this.code.slice(0, TUTOR_LIMITS.code),
        checker: this.lastFeedback.slice(0, TUTOR_LIMITS.checker),
        output: this.lastOutput.slice(-TUTOR_LIMITS.output),
        question,
      })
      reply = el('div', { class: 'step-tutor-reply' }, [question ? el('p', { class: 'step-tutor-question' }, [question]) : null, markdown(answer, 'step-tutor-answer')])
      this.tutorInput.value = ''
      // A reply from the tutor counts as a hint in the lesson's record.
      noteHint(this.lesson.slug)
    } catch (error) {
      reply = el('p', { class: 'step-tutor-reply is-error' }, [error instanceof Error ? error.message : 'The tutor could not answer just now.'])
    }
    this.tutorBusy = false
    // The step may have been finished, or the page left, while the tutor was thinking.
    if (!this.root.isConnected) return
    this.tutorReplies.append(reply)
    this.drawTutor()
    reply.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  get source(): string {
    return this.code
  }

  focus(): void {
    this.editor?.focus()
  }

  setRunning(running: boolean, label = 'Running…'): void {
    this.runButton.disabled = running
    this.runButton.replaceChildren(icon(running ? 'spinner' : 'play'), running ? label : 'Run')
    this.runButton.title = running ? '' : 'Run your code and check it (Shift+Enter)'
    this.hintButton.disabled = running
    this.tutorButton.disabled = running
    this.answerButton.disabled = running
    this.resetButton.disabled = running
    const more = this.step.hints.length - this.hintsShown
    this.hintButton.textContent = this.hintsShown === 0 ? 'Hint' : 'Another hint'
    this.hintButton.hidden = more <= 0
  }

  showFeedback(kind: 'ok' | 'no' | 'error' | 'info', text: string): void {
    this.lastFeedback = text
    this.feedback.className = `step-feedback is-${kind}`
    this.feedback.replaceChildren()
    if (!text) return
    if (kind === 'ok') this.feedback.append(icon('check'))
    this.feedback.append(markdown(text, 'step-feedback-text'))
  }

  clearOutputs(): void {
    this.outputs.replaceChildren()
    this.streamEl = null
    this.outputChars = 0
    this.lastOutput = ''
  }

  /** Keep the end of what the step printed, for a question to the tutor. */
  private noteOutput(text: string): void {
    this.lastOutput = (this.lastOutput + text).slice(-TUTOR_LIMITS.output)
  }

  appendStream(name: 'stdout' | 'stderr', text: string): void {
    if (this.outputChars > MAX_OUTPUT_CHARS) return
    this.outputChars += text.length
    if (this.outputChars > MAX_OUTPUT_CHARS) text = '\n[Output cut off here: this step printed a great deal.]\n'
    if (!this.streamEl || this.streamName !== name) {
      this.streamEl = renderOutput({ output_type: 'stream', name, text: '' }) as HTMLPreElement
      this.streamName = name
      this.outputs.append(this.streamEl)
    }
    this.streamEl.textContent += text
    this.noteOutput(text)
  }

  appendOutput(output: Output): void {
    this.streamEl = null
    this.outputs.append(renderOutput(output))
    if (output.output_type === 'error') this.noteOutput(`\n${output.ename}: ${output.evalue}\n`)
  }

  markDone(): void {
    this.done = true
    this.render()
  }

  private showHint(): void {
    if (this.hintsShown >= this.step.hints.length) return
    const item = el('li', {}, [markdown(this.step.hints[this.hintsShown], 'step-hint')])
    this.hintsShown += 1
    this.hintsEl.append(item)
    this.hintsEl.hidden = false
    noteHint(this.lesson.slug)
    this.setRunning(false)
    // The last hint is nearly the answer; from there on the answer itself is on offer.
  }

  private showAnswer(): void {
    if (!this.answerEl.hidden) return
    const code = el('pre', { class: 'step-answer-code' }, [el('code', {}, [this.step.solution])])
    const use = button('Put it in the editor', () => {
      this.setCode(this.step.solution)
      this.focus()
    })
    this.answerEl.replaceChildren(el('p', { class: 'step-answer-title' }, ['One way to do it']), code, use)
    this.answerEl.hidden = false
    this.answerButton.hidden = true
    noteAnswerShown(this.lesson.slug)
  }

  private resetCode(): void {
    this.setCode(this.step.starter)
    this.clearOutputs()
    this.showFeedback('info', '')
    this.focus()
  }

  private setCode(text: string): void {
    this.code = text
    saveCode(this.lesson.slug, this.step.id, text)
    this.editor?.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: text } })
  }

  destroy(): void {
    this.editor?.destroy()
    this.editor = null
    this.root.remove()
  }
}

export class LessonView implements View {
  readonly root = el('main', { class: 'page lesson-page' })
  private readonly lesson: Lesson
  private readonly runtime: Runtime
  private readonly statusEl = el('p', { class: 'lesson-runtime' })
  /** How many steps are done, as a bar and a count, under the title. */
  private readonly progressEl = el('p', { class: 'lesson-progress' })
  private readonly stepsEl = el('ol', { class: 'steps' })
  private readonly moreEl = el('p', { class: 'steps-more' })
  private readonly endEl = el('section', { class: 'lesson-end' })
  private steps: StepView[] = []
  /** Whether Python has the lesson's setup and the finished steps in memory. */
  private primed = false
  private busy = false
  private destroyed = false
  /** Which step the page shows as the one to work on, as it was last drawn (see `position`). */
  private drawn = ''
  /** A change to the progress that this page is making itself, and shows itself. */
  private own = false
  /** Progress arrived from the account while a step was running: it is shown when the run is over. */
  private waiting = false
  private readonly stops: Array<() => void> = []
  /** Whether this site has a tutor, and how many questions this account has left today. Null until the server has said. */
  tutor: TutorStatus | null = null

  /** The page of the lesson called `slug`, once its text has loaded. */
  static async open(slug: string): Promise<LessonView> {
    const lesson = await loadLesson(slug)
    if (!lesson) throw new Error(`There is no lesson called "${slug}".`)
    return new LessonView(lesson)
  }

  constructor(lesson: Lesson) {
    this.lesson = lesson
    this.root.id = 'main'
    document.title = `${lesson.title} · Notebook Lab`
    this.runtime = new Runtime({ status: (status, state, detail) => this.showStatus(status, state, detail) })
    this.build()
    startLesson(lesson.slug)
    // Steps finished on another device arrive from the account a moment after the page opens.
    this.stops.push(onProgress(() => this.progressChanged()))
    // Signing in or out, and learning whether this site has accounts, changes what the end of the lesson offers.
    this.stops.push(onSessionChange(() => !this.destroyed && this.drawEnd(this.position().endsWith(':-1'))))
    // The tutor is for accounts, so who is signed in changes what its panel says.
    this.stops.push(onSessionChange(() => void this.loadTutor()))
    void this.loadTutor()
  }

  /** Ask the server whether lessons offer the tutor here. A site without accounts, or without a tutor, shows hints only. */
  private async loadTutor(): Promise<void> {
    if (!accountsAvailable()) return this.setTutor(null)
    try {
      this.setTutor(await api.tutorStatus())
    } catch {
      this.setTutor(null)
    }
  }

  private setTutor(status: TutorStatus | null): void {
    if (this.destroyed) return
    this.tutor = status
    for (const view of this.steps) view.drawTutor()
  }

  /** One question to the tutor about a step. Resolves to the reply (Markdown); rejects with a message for the learner. */
  async askTutor(ask: Parameters<typeof api.askTutor>[0]): Promise<string> {
    try {
      const reply = await api.askTutor(ask)
      if (this.tutor) this.setTutor({ ...this.tutor, left: reply.left })
      return reply.answer
    } catch (error) {
      if (error instanceof ApiError) {
        if (typeof error.data.left === 'number' && this.tutor) this.setTutor({ ...this.tutor, left: error.data.left })
        // Signed out in another tab: the panel then asks for an account again.
        if (error.status === 401 && this.tutor) this.setTutor({ ...this.tutor, signedIn: false, left: 0 })
      }
      throw error
    }
  }

  /** The step to work on (-1: all are done) and the last restart: what decides which steps the page shows. */
  private position(): string {
    const progress = lessonProgress(this.lesson.slug)
    return `${progress.restartedAt ?? 0}:${this.lesson.steps.findIndex((step) => !progress.steps.includes(step.id))}`
  }

  /** The progress changed. If that moved the lesson on without this page (another device, another account's leftovers removed), draw it again. */
  private progressChanged(): void {
    if (this.destroyed || this.own || this.position() === this.drawn) return
    if (this.busy) {
      this.waiting = true
      return
    }
    // Python here has not run the steps that were done elsewhere.
    this.primed = false
    this.drawSteps(false)
  }

  private build(): void {
    const { lesson } = this
    const track = trackOf(lesson.slug)
    const crumbs = el('p', { class: 'crumbs' }, [link({ view: 'learn' }, 'Learn'), track ? ` › ${track.title}` : ''])
    // Where the lesson is in the course, its level and how long it takes, as on its card.
    const meta = el('ul', { class: 'lesson-tags lesson-meta' }, [
      el('li', { class: 'tag' }, [`Lesson ${lessonNumber(lesson.slug)} of ${LESSONS.length}`]),
      el('li', { class: `tag level-${lesson.level.toLowerCase()}` }, [lesson.level]),
      el('li', { class: 'tag' }, [`${lesson.minutes} min`]),
    ])
    this.statusEl.setAttribute('role', 'status')
    this.endEl.hidden = true
    this.root.append(crumbs, el('h1', {}, [lesson.title]), meta, this.progressEl, markdown(lesson.intro, 'lesson-intro'))
    if (lesson.setup.trim()) {
      // What has already run, so that the names the steps use are no mystery.
      const setup = el('details', { class: 'lesson-setup' }, [
        el('summary', {}, ['Already run for you']),
        el('pre', { class: 'step-answer-code' }, [el('code', {}, [lesson.setup.trim()])]),
      ])
      setup.open = true
      this.root.append(setup)
    }
    this.root.append(this.stepsEl, this.moreEl, this.statusEl, this.endEl)
    this.showStatus(null, 'stopped')
    this.drawSteps(false)
  }

  /** The bar under the title: how many of the lesson's steps are done. */
  private drawProgress(): void {
    const progress = lessonProgress(this.lesson.slug)
    const total = this.lesson.steps.length
    const done = this.lesson.steps.filter((step) => progress.steps.includes(step.id)).length
    const fill = el('span')
    fill.style.width = `${Math.round((done / total) * 100)}%`
    const track = el('span', { class: 'progress-bar' }, [fill])
    const count = el('span', { class: 'lesson-progress-count' }, [`${done}/${total}`])
    // The sentence is for screen readers; the bar and the count show the same.
    track.setAttribute('aria-hidden', 'true')
    count.setAttribute('aria-hidden', 'true')
    this.progressEl.replaceChildren(el('span', { class: 'visually-hidden' }, [`${done} of ${total} steps done`]), track, count)
  }

  /** Show the steps that are done and the one to work on. `focus` puts the keyboard into that one. */
  private drawSteps(focus: boolean): void {
    for (const view of this.steps) view.destroy()
    const done = new Set(lessonProgress(this.lesson.slug).steps)
    // Steps are done in order, so the first one that is not done is the one to work on.
    const current = this.lesson.steps.findIndex((step) => !done.has(step.id))
    const shown = current < 0 ? this.lesson.steps : this.lesson.steps.slice(0, current + 1)
    this.steps = shown.map((step, index) => new StepView(this.lesson, step, index + 1, current < 0 || index < current, this))
    this.stepsEl.replaceChildren(...this.steps.map((view) => view.root))
    const left = this.lesson.steps.length - shown.length
    this.moreEl.textContent = left > 0 ? `${left} more ${left === 1 ? 'step' : 'steps'} after this one.` : ''
    this.moreEl.hidden = left <= 0
    this.drawn = this.position()
    this.drawProgress()
    this.drawEnd(current < 0)
    if (focus && current >= 0) this.steps[current].focus()
  }

  private drawEnd(finished: boolean): void {
    this.endEl.hidden = !finished
    if (!finished) return
    const next = nextLesson(this.lesson.slug)
    const buttons = el('p', { class: 'form-buttons' }, [
      next ? link({ view: 'lesson', slug: next.slug }, `Next: ${next.title}`, 'button primary') : null,
      link({ view: 'learn' }, 'All lessons', 'button'),
      button('Do this lesson again', () => this.restart()),
    ])
    this.endEl.replaceChildren(el('h2', {}, ['Lesson finished']), markdown(this.lesson.recap, 'lesson-recap'), buttons)
    if (!currentUser() && accountsAvailable()) {
      const signUp = el('button', { type: 'button', class: 'link-button' }, ['Create a free account'])
      signUp.addEventListener('click', () => void openAuthDialog('signup', 'student'))
      this.endEl.append(el('p', { class: 'lesson-save-note' }, ['Your progress is saved in this browser. ', signUp, ' to keep it on every device.']))
    }
  }

  private restart(): void {
    if (!window.confirm('Start this lesson again from its first step? What you typed in it is removed.')) return
    this.own = true
    restartLesson(this.lesson.slug)
    this.own = false
    this.runtime.stop()
    this.primed = false
    this.drawSteps(true)
    window.scrollTo({ top: 0 })
  }

  private showStatus(status: Status | null, state: RuntimeState, detail = ''): void {
    let text = ''
    if (state === 'failed') text = `Python could not start: ${detail}. Check your connection and run the step again.`
    else if (state === 'stopped') text = 'Python runs in this browser tab. It starts when you run a step.'
    else if (!status) text = 'Starting Python…'
    else if (status.kind === 'idle') text = 'Python is ready.'
    else text = `${status.text}…`
    this.statusEl.dataset.runtime = state === 'failed' ? 'failed' : status?.kind === 'idle' ? 'idle' : state === 'stopped' ? 'stopped' : 'loading'
    this.statusEl.textContent = text
  }

  /** Run code whose output nobody sees: the prelude, the setup, finished steps, a check. */
  private quiet(code: string): Promise<RunError | null> {
    return this.runtime.run(code, 0, { stream: () => {}, display: () => {} })
  }

  /** Bring Python's memory to where the current step starts. Returns what went wrong, if anything. */
  private async prime(): Promise<string | null> {
    if (this.runtime.state !== 'ready') this.primed = false
    if (this.primed) return null
    const failed = (await this.quiet(CHECK_PRELUDE)) ?? (await this.quiet(this.lesson.setup))
    if (failed) return failed.ename === 'RuntimeRestarted' ? '' : `${failed.ename}: ${failed.evalue}`
    const progress = lessonProgress(this.lesson.slug)
    for (const step of this.lesson.steps) {
      if (!progress.steps.includes(step.id)) break
      // The code that passed. If it no longer runs (the lesson changed since), the lesson's own answer stands in.
      const saved = progress.code[step.id]?.text
      if (saved === undefined || (await this.quiet(saved))) {
        const error = await this.quiet(step.solution)
        if (error) return `${error.ename}: ${error.evalue}`
      }
    }
    this.primed = true
    return null
  }

  /** Run a step's code, then its check. */
  async run(view: StepView): Promise<void> {
    if (this.busy || this.destroyed) return
    const { step } = view
    const code = view.source
    if (lessonProgress(this.lesson.slug).steps.includes(step.id)) return
    if (GAP.test(code)) {
      view.showFeedback('info', 'Replace the `...` with your code, then run the step.')
      return
    }
    this.busy = true
    view.clearOutputs()
    view.showFeedback('info', '')
    view.setRunning(true, this.runtime.state === 'ready' ? 'Running…' : 'Starting Python…')
    try {
      const notReady = await this.prime()
      if (this.destroyed) return
      if (notReady !== null) {
        if (notReady) view.showFeedback('error', `The lesson could not be set up: ${notReady}`)
        return
      }
      view.setRunning(true)
      // An error message names the code by the step's number: File "<cell [3]>".
      const error = await this.runtime.run(code, view.number, {
        stream: (name, text) => view.appendStream(name, text),
        display: (output) => view.appendOutput(output),
      })
      if (this.destroyed) return
      if (error) {
        if (error.ename === 'RuntimeRestarted') return
        view.appendOutput({ output_type: 'error', ename: error.ename, evalue: error.evalue, traceback: error.traceback })
        view.showFeedback('error', 'Your code stopped with an error. The last line of the message below says what went wrong.')
        return
      }
      const failed = await this.quiet(step.check)
      if (this.destroyed) return
      if (!failed) {
        this.own = true
        completeStep(this.lesson.slug, step.id, code, this.lesson.steps.length)
        this.own = false
        this.drawn = this.position()
        view.markDone()
        this.advance()
      } else if (failed.ename === 'AssertionError') {
        view.showFeedback('no', failed.evalue || 'Not yet. Read the step again and compare it with your code.')
      } else if (failed.ename !== 'RuntimeRestarted') {
        view.showFeedback('no', `The check stopped on your code with \`${failed.ename}: ${failed.evalue}\`. Compare your code with what the step asks for.`)
      }
    } finally {
      this.busy = false
      if (!this.destroyed) view.setRunning(false)
      if (this.waiting) {
        this.waiting = false
        this.progressChanged()
      }
    }
  }

  /** After a step is done: show the next one below it, or the end of the lesson. */
  private advance(): void {
    this.drawProgress()
    const done = new Set(lessonProgress(this.lesson.slug).steps)
    const next = this.lesson.steps.find((step) => !done.has(step.id))
    if (!next) {
      this.moreEl.hidden = true
      this.drawEnd(true)
      this.endEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    const view = new StepView(this.lesson, next, this.lesson.steps.indexOf(next) + 1, false, this)
    this.steps.push(view)
    this.stepsEl.append(view.root)
    const left = this.lesson.steps.length - this.steps.length
    this.moreEl.textContent = left > 0 ? `${left} more ${left === 1 ? 'step' : 'steps'} after this one.` : ''
    this.moreEl.hidden = left <= 0
    view.root.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    view.focus()
  }

  destroy(): void {
    this.destroyed = true
    for (const stop of this.stops) stop()
    this.runtime.dispose()
    for (const view of this.steps) view.destroy()
    this.steps = []
    this.root.remove()
  }
}
