/**
 * A lesson of the self-paced course (/lesson/<name>), laid out like a lesson of Cell by Cell: on
 * the left what to do (the introduction, then every step on a numbered line, with hints and the
 * tutor under the one being worked on), on the right where it is done (the code of the steps as
 * the cells of a small notebook). A step has a few lines of Python to complete; "Run" runs them
 * in this tab and then runs the step's check with the learner's variables. A step that passes is
 * done, and the next one opens: its text on the left, its cell on the right.
 *
 * Python is one worker per lesson, as on the notebook page, so later steps use what earlier ones
 * defined. After a reload the memory is empty: before the first run, the lesson's setup and the
 * code of the steps that are already done run again, quietly.
 */
import type { EditorView } from '@codemirror/view'
import { TUTOR_LIMITS, type TutorStatus } from '../../shared/tutor.ts'
import { api, ApiError } from '../api.ts'
import { accountsAvailable, currentUser, onSessionChange } from '../session.ts'
import { findLesson, lessonNumber, LESSON_ORDER, LESSONS, loadLesson, nextLesson, trackOf } from '../learn/content.ts'
import { levelInfo, totalXp, type Help } from '../learn/game.ts'
import { explainError } from '../learn/errors.ts'
import { completeStep, getProgress, getSyncState, lessonProgress, noteAnswerShown, noteHint, onProgress, restartLesson, saveCode, startLesson, type StepReward } from '../learn/store.ts'
import { CHECK_PRELUDE, type Lesson, type Step } from '../learn/types.ts'
import { renderMarkdown } from '../notebook/markdown.ts'
import type { Output } from '../notebook/ipynb.ts'
import { link } from '../router.ts'
import { Runtime, type RuntimeState } from '../runtime/client.ts'
import type { RunError, Status } from '../runtime/protocol.ts'
import { openAuthDialog } from '../ui/auth.ts'
import { button, el, uid } from '../ui/dom.ts'
import { bar, levelBar } from '../ui/game.ts'
import { iconButton, markdown } from '../ui/bench.ts'
import { VIDEOS, type LessonVideo } from '../learn/videos.ts'
import { createEditor } from '../ui/editor.ts'
import { icon } from '../ui/icons.ts'
import { renderOutput } from '../ui/output.ts'
import type { View } from './notebook.ts'

/** A gap the learner has not filled in yet: a bare `...`, as every starter has. */
export const GAP = /(?<![\w.])\.\.\.(?![\w.])/

/** Text of one step's output beyond this is dropped, so a runaway loop cannot fill the memory. */
const MAX_OUTPUT_CHARS = 200_000

/** The first sentence of a step's text, as plain words: what a step that is still to come shows. */
function teaser(source: string): string {
  const holder = document.createElement('div')
  holder.innerHTML = renderMarkdown(source)
  const text = (holder.querySelector('p')?.textContent ?? holder.textContent ?? '').replace(/\s+/g, ' ').trim()
  const end = text.search(/[.!?:](\s|$)/)
  const first = end > 20 ? text.slice(0, end + 1) : text
  return first.length > 110 ? `${first.slice(0, 107).trimEnd()}…` : first
}

/**
 * One step that is done or being worked on. It is in two places: `root` is its entry on the line
 * of steps (what to do, hints, the tutor, the answer), `cell` is its code in the workspace (the
 * editor, "Run", the verdict and what the code printed).
 */
class StepView {
  readonly root = el('li', { class: 'step' })
  readonly cell = el('li', { class: 'work-cell' })
  private editor: EditorView | null = null
  private readonly marker = el('span', { class: 'step-marker' })
  private readonly editorHost = el('div', { class: 'step-editor cell-editor' })
  private readonly outputs = el('div', { class: 'step-outputs cell-outputs' })
  private readonly feedback = el('div', { class: 'step-feedback' })
  private readonly successEl = el('div', { class: 'step-success' })
  private readonly work = el('div', { class: 'step-work' })
  private readonly hintsEl = el('ol', { class: 'step-hints' })
  private readonly answerEl = el('div', { class: 'step-answer' })
  private readonly actions = el('div', { class: 'step-actions' })
  private readonly cellActions = el('div', { class: 'cell-actions' })
  private readonly runButton = el('button', { type: 'button', class: 'button primary step-run' })
  private readonly hintButton = iconButton('bulb', 'Hint', () => this.showHint())
  private readonly answerButton = iconButton('eye', 'Show answer', () => this.showAnswer())
  private readonly resetButton = iconButton('restart', 'Start this step again', () => this.resetCode(), 'button small ghost')
  private readonly tutorButton = iconButton('chat', 'Ask the tutor', () => this.toggleTutor(), 'button small step-ask')
  /** "Ask the tutor": a question box, and the tutor's replies under it. */
  private readonly tutorEl = el('div', { class: 'step-tutor' })
  private readonly tutorNote = el('p', { class: 'step-tutor-note' })
  private readonly tutorForm = el('form', { class: 'step-tutor-form' })
  private readonly tutorInput = el('input', { type: 'text', class: 'step-tutor-input', maxLength: TUTOR_LIMITS.question, autocomplete: 'off', placeholder: 'What is wrong here? (or ask your own question)' })
  private readonly tutorSend = el('button', { type: 'submit', class: 'button primary small' }, ['Ask'])
  private readonly tutorReplies = el('div', { class: 'step-tutor-replies' })
  private tutorOpen = false
  private tutorBusy = false
  /** What the page last said about this step's code, and the end of what the code printed: sent with a question. */
  private lastFeedback = ''
  private lastOutput = ''
  private hintsShown = 0
  /** Whether the learner had a hint, a word from the tutor, or the answer for this step: it decides what the step earns. */
  private helped = false
  private answerShown = false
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
    this.cell.dataset.step = step.id
    this.marker.setAttribute('aria-hidden', 'true')
    const heading = el('h2', { class: 'step-title' }, [`Step ${number} of ${lesson.steps.length}`])
    this.feedback.setAttribute('role', 'status')
    this.outputs.setAttribute('role', 'group')
    this.outputs.setAttribute('aria-label', `Output of step ${number}`)
    this.runButton.addEventListener('click', () => this.host.run(this))
    this.actions.append(this.hintButton, this.tutorButton, this.answerButton)
    this.answerEl.hidden = true
    this.buildTutor()
    // On the line of steps: what to do, then the help. In the workspace: the code, its verdict and what it printed.
    this.work.append(this.hintsEl, this.tutorEl, this.answerEl, this.actions)
    this.root.append(this.marker, el('div', { class: 'step-body' }, [heading, markdown(step.text, 'step-text'), this.successEl, this.work]))
    this.cellActions.append(this.runButton, this.resetButton)
    const label = el('span', { class: 'cell-label' }, [`[${number}]`])
    label.setAttribute('aria-hidden', 'true')
    this.cell.append(el('div', { class: 'cell-side' }, [label]), el('div', { class: 'cell-main' }, [this.editorHost, this.cellActions, this.feedback, this.outputs]))
    this.cell.setAttribute('aria-label', `Code of step ${number}`)
    this.render()
  }

  /** Draw the parts that differ between a step that is being worked on and one that is done. */
  private render(): void {
    for (const node of [this.root, this.cell]) {
      node.classList.toggle('is-done', this.done)
      node.classList.toggle('is-current', !this.done)
    }
    this.marker.replaceChildren(this.done ? icon('check') : String(this.number))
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
    this.work.hidden = this.done
    this.cellActions.hidden = this.done
    this.hintsEl.hidden = this.done || this.hintsShown === 0
    this.successEl.hidden = !this.done || !this.step.success
    if (this.done) {
      this.answerEl.hidden = true
      if (this.step.success) this.successEl.replaceChildren(markdown(this.step.success, 'step-success-text'))
      if (!this.feedback.classList.contains('is-ok')) this.showFeedback('ok', '**Correct.**')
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
    this.tutorEl.append(el('p', { class: 'step-tutor-title' }, [icon('chat'), 'Ask the tutor']), this.tutorNote, this.tutorForm, this.tutorReplies)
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
      this.helped = true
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

  /** How the learner got to the code they are running: what the step earns depends on it. */
  get help(): Help {
    return this.answerShown ? 'answer' : this.helped ? 'hint' : 'none'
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
    this.hintButton.replaceChildren(icon('bulb'), this.hintsShown === 0 ? 'Hint' : 'Another hint')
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

  /** The step passed. `xp` is what it earned, said next to the verdict. */
  markDone(xp: number): void {
    this.done = true
    this.showFeedback('ok', xp > 0 ? `**Correct.** +${xp} XP` : '**Correct.**')
    this.render()
    this.root.classList.add('just-done')
  }

  private showHint(): void {
    if (this.hintsShown >= this.step.hints.length) return
    const item = el('li', {}, [markdown(this.step.hints[this.hintsShown], 'step-hint')])
    this.hintsShown += 1
    this.hintsEl.append(item)
    this.hintsEl.hidden = false
    this.helped = true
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
    }, 'button small')
    this.answerEl.replaceChildren(el('p', { class: 'step-answer-title' }, ['One way to do it']), code, use)
    this.answerEl.hidden = false
    this.answerButton.hidden = true
    this.answerShown = true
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
    this.cell.remove()
  }
}

export class LessonView implements View {
  readonly root = el('main', { class: 'lesson' })
  private readonly lesson: Lesson
  private readonly runtime: Runtime
  private readonly statusEl = el('p', { class: 'lesson-runtime' })
  /** How many steps are done, as a bar and a count, under the title. */
  private readonly progressEl = el('p', { class: 'lesson-progress' })
  private readonly scrollEl = el('div', { class: 'lesson-scroll' })
  private readonly stepsEl = el('ol', { class: 'steps' })
  private readonly moreEl = el('p', { class: 'steps-more' })
  private readonly endEl = el('section', { class: 'lesson-end complete-card' })
  private readonly noteEl = el('p', { class: 'lesson-save-note' })
  /** The workspace: the cells of the steps that are done, then the one being worked on. */
  private readonly cellsEl = el('ol', { class: 'work-cells' })
  /** The lesson's setup, shown as the first cell. Null for a lesson without one. */
  private setupEl: HTMLElement | null = null
  private readonly workTitle = el('h2', { class: 'work-title' })
  private readonly workScroll = el('div', { class: 'work-scroll' })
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
  /** What finishing the lesson on this page just earned, for the card at the end. */
  private earned: StepReward | null = null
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
    document.title = `${lesson.title} · Mind to Code`
    this.runtime = new Runtime({ status: (status, state, detail) => this.showStatus(status, state, detail) })
    this.build()
    startLesson(lesson.slug)
    // Steps finished on another device arrive from the account a moment after the page opens.
    this.stops.push(onProgress(() => this.progressChanged()))
    // Signing in or out, and learning whether this site has accounts, changes what the page says about saving.
    this.stops.push(onSessionChange(() => !this.destroyed && this.drawNote()))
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
    if (this.destroyed) return
    this.drawNote()
    if (this.own || this.position() === this.drawn) return
    if (this.busy) {
      this.waiting = true
      return
    }
    // Python here has not run the steps that were done elsewhere.
    this.primed = false
    this.drawSteps(false)
  }

  /** The lesson in a minute: a picture with a play button, and the player in its place once it is pressed. */
  private videoBox(slug: string, video: LessonVideo): HTMLElement {
    const picture = el('img', { src: `/videos/${slug}.jpg`, alt: '', width: 960, height: 540 })
    const button = el('button', { type: 'button', class: 'lesson-video-start', ariaLabel: `Watch the video: ${video.title}, ${video.seconds} seconds` }, [
      el('span', { class: 'lesson-video-picture' }, [picture, el('span', { class: 'lesson-video-play' }, [icon('play')])]),
      el('span', { class: 'lesson-video-text' }, [el('strong', {}, [video.title]), el('span', {}, [`Watch it in ${video.seconds} seconds`])]),
    ])
    const box = el('div', { class: 'lesson-video' }, [button])
    button.addEventListener('click', () => {
      const player = el('video', { src: `/videos/${slug}.mp4`, poster: `/videos/${slug}.jpg`, controls: true, playsInline: true, ariaLabel: video.title })
      box.classList.add('is-open')
      box.replaceChildren(player)
      player.focus()
      // Refused only where the browser wants another click: the player's own button is there for that.
      void player.play().catch(() => {})
    })
    return box
  }

  private build(): void {
    const { lesson } = this
    const track = trackOf(lesson.slug)
    const crumbs = el('p', { class: 'crumbs' }, [link({ view: 'learn' }, 'Course'), track ? el('span', { class: 'crumb-sep' }, ['›']) : null, track ? el('span', { class: 'crumb-track' }, [track.title]) : null])
    // Where the lesson is in the course, its level and how long it takes, as on its card.
    const meta = el('ul', { class: 'lesson-tags lesson-meta' }, [
      el('li', { class: 'tag' }, [`Lesson ${lessonNumber(lesson.slug)} of ${LESSONS.length}`]),
      el('li', { class: `tag level-${lesson.level.toLowerCase()}` }, [lesson.level]),
      el('li', { class: 'tag' }, [`${lesson.minutes} min`]),
    ])
    this.statusEl.setAttribute('role', 'status')
    this.noteEl.setAttribute('role', 'status')
    this.endEl.hidden = true
    const head = el('header', { class: 'lesson-head' }, [crumbs, el('h1', {}, [lesson.title]), meta, this.progressEl])

    // What the lesson is about. Somebody who comes back to a lesson they have begun has read it: it is folded away then.
    const intro = el('details', { class: 'intro' }, [el('summary', {}, [icon('book'), 'What you’ll learn', icon('chevron')]), markdown(lesson.intro, 'lesson-intro intro-body')])
    intro.open = lessonProgress(lesson.slug).steps.length === 0
    const video = VIDEOS[lesson.slug]
    if (video) this.scrollEl.append(this.videoBox(lesson.slug, video))
    this.scrollEl.append(intro, this.stepsEl, this.moreEl, this.endEl)

    // The lesson before and the one after, and where the progress is kept.
    const before = findLesson(LESSON_ORDER[LESSON_ORDER.indexOf(lesson.slug) - 1] ?? '')
    const after = nextLesson(lesson.slug)
    const navLink = (target: { slug: string; title: string }, label: string, className: string) => {
      const node = link({ view: 'lesson', slug: target.slug }, '', `lesson-nav-link ${className}`)
      node.append(el('small', {}, [label]), el('span', {}, [target.title]))
      return node
    }
    const nav = el('nav', { class: 'lesson-nav', ariaLabel: 'Lessons' }, [before ? navLink(before, 'Previous', 'is-prev') : null, after ? navLink(after, 'Next', 'is-next') : null])
    const foot = el('footer', { class: 'lesson-foot' }, [this.noteEl, nav])

    const panel = el('section', { class: 'lesson-panel', ariaLabel: 'The lesson' }, [head, this.scrollEl, foot])
    const restart = iconButton('restart', 'Restart lesson', () => this.restart(), 'button small ghost work-restart')
    const workBar = el('header', { class: 'work-bar' }, [this.workTitle, this.statusEl, restart])
    if (lesson.setup.trim()) {
      // What has already run, as the first cell of the notebook, so that the names the steps use are no mystery.
      const label = el('span', { class: 'cell-label' }, ['[0]'])
      label.setAttribute('aria-hidden', 'true')
      this.setupEl = el('li', { class: 'work-cell lesson-setup' }, [
        el('div', { class: 'cell-side' }, [label]),
        el('div', { class: 'cell-main' }, [el('p', { class: 'cell-note' }, ['Already run for you']), el('pre', { class: 'step-answer-code' }, [el('code', {}, [lesson.setup.trim()])])]),
      ])
    }
    this.workScroll.append(this.cellsEl)
    const work = el('section', { class: 'lesson-work', ariaLabel: 'Your code' }, [el('div', { class: 'work-card' }, [workBar, this.workScroll])])
    this.root.append(panel, work)
    this.showStatus(null, 'stopped')
    this.drawSteps(false)
    this.drawNote()
  }

  /** The bar under the title: how many of the lesson's steps are done. */
  private drawProgress(): void {
    const progress = lessonProgress(this.lesson.slug)
    const total = this.lesson.steps.length
    const done = this.lesson.steps.filter((step) => progress.steps.includes(step.id)).length
    const count = el('span', { class: 'lesson-progress-count' }, [`${done}/${total}`])
    // The sentence is for screen readers; the bar and the count show the same.
    count.setAttribute('aria-hidden', 'true')
    this.progressEl.replaceChildren(el('span', { class: 'visually-hidden' }, [`${done} of ${total} steps done`]), bar(done / total), count)
    const current = this.lesson.steps.findIndex((step) => !progress.steps.includes(step.id))
    this.workTitle.textContent = current < 0 ? 'Your code: every step is done' : `Your code: step ${current + 1} of ${total}`
  }

  /** A step that is still to come: its number and its first sentence. */
  private todoItem(step: Step, number: number): HTMLElement {
    const marker = el('span', { class: 'step-marker' }, [String(number)])
    marker.setAttribute('aria-hidden', 'true')
    const item = el('li', { class: 'step is-todo' }, [marker, el('div', { class: 'step-body' }, [el('h2', { class: 'step-title' }, [`Step ${number} of ${this.lesson.steps.length}`]), el('p', { class: 'step-text' }, [teaser(step.text)])])])
    item.dataset.step = step.id
    return item
  }

  /** Show every step: those that are done, the one to work on, and what is still to come. `focus` puts the keyboard into the one to work on. */
  private drawSteps(focus: boolean): void {
    for (const view of this.steps) view.destroy()
    const done = new Set(lessonProgress(this.lesson.slug).steps)
    // Steps are done in order, so the first one that is not done is the one to work on.
    const current = this.lesson.steps.findIndex((step) => !done.has(step.id))
    const shown = current < 0 ? this.lesson.steps : this.lesson.steps.slice(0, current + 1)
    this.steps = shown.map((step, index) => new StepView(this.lesson, step, index + 1, current < 0 || index < current, this))
    const todo = this.lesson.steps.slice(shown.length).map((step, index) => this.todoItem(step, shown.length + index + 1))
    this.stepsEl.replaceChildren(...this.steps.map((view) => view.root), ...todo)
    this.cellsEl.replaceChildren(...(this.setupEl ? [this.setupEl] : []), ...this.steps.map((view) => view.cell))
    this.drawMore()
    this.drawn = this.position()
    this.drawProgress()
    this.drawEnd(current < 0)
    if (current >= 0) this.showCurrent(focus, false)
  }

  /** How many steps follow the one being worked on, in words: on a narrow screen the steps to come are not listed. */
  private drawMore(): void {
    const left = this.lesson.steps.length - this.steps.length
    this.moreEl.textContent = left > 0 ? `${left} more ${left === 1 ? 'step' : 'steps'} after this one.` : ''
    this.moreEl.hidden = left <= 0
  }

  /** Bring the step being worked on into view in both panes. */
  private showCurrent(focus: boolean, smooth: boolean): void {
    const view = this.steps[this.steps.length - 1]
    if (!view) return
    const behavior = smooth ? 'smooth' : 'auto'
    // Each pane scrolls on its own on a wide screen; on a narrow one both are part of the page.
    if (this.wide()) {
      this.workScroll.scrollTo({ top: Math.max(0, view.cell.offsetTop - 12), behavior })
      if (smooth) view.root.scrollIntoView({ block: 'nearest', behavior })
    } else if (smooth) view.root.scrollIntoView({ block: 'start', behavior })
    if (focus) view.focus()
  }

  private wide(): boolean {
    return window.matchMedia('(min-width: 961px)').matches
  }

  private drawEnd(finished: boolean): void {
    this.endEl.hidden = !finished
    if (!finished) return
    const next = nextLesson(this.lesson.slug)
    const buttons = el('p', { class: 'form-buttons complete-actions' }, [
      next ? link({ view: 'lesson', slug: next.slug }, `Next: ${next.title}`, 'button primary') : null,
      link({ view: 'learn' }, 'All lessons', 'button'),
      button('Do this lesson again', () => this.restart()),
    ])
    const earned = this.earned
    // The last lesson of a track: a certificate is ready.
    const track = trackOf(this.lesson.slug)
    const whole = accountsAvailable() && track?.lessons.every((slug) => getProgress().lessons[slug]?.completedAt)
    const certificate = whole ? el('p', { class: 'complete-certificate' }, [icon('award'), `You finished every lesson of “${track!.title}”. `, link({ view: 'certificates' }, 'Get your certificate')]) : null
    const lines = earned
      ? el('ul', { class: 'xp-lines' }, [
          earned.lesson ? el('li', {}, [el('span', {}, ['All steps done']), el('span', {}, [`+${earned.lesson} XP`])]) : null,
          earned.flawless ? el('li', {}, [el('span', {}, ['No hints, no answers']), el('span', {}, [`+${earned.flawless} XP`])]) : null,
        ])
      : null
    const recap = el('div', { class: 'recap' }, [markdown(this.lesson.recap, 'lesson-recap')])
    const parts: Array<HTMLElement | null> = [el('h2', {}, ['Lesson finished']), earned?.lesson ? lines : null, recap, certificate, el('div', { class: 'complete-level' }, [levelBar(levelInfo(totalXp(getProgress())))]), buttons]
    this.endEl.replaceChildren(...parts.filter((node): node is HTMLElement => node !== null))
  }

  /** Where the progress is saved, in one line. */
  private drawNote(): void {
    const user = currentUser()
    const { state, error } = getSyncState()
    this.noteEl.replaceChildren()
    if (user) {
      this.noteEl.textContent =
        state === 'saving'
          ? 'Saving your progress to your account…'
          : state === 'offline'
            ? 'Your progress is saved in this browser. It goes to your account when the connection is back.'
            : state === 'failed'
              ? `Your progress is saved in this browser, but not in your account: ${error || 'the server refused it.'}`
              : 'Your progress is saved to your account.'
    } else if (accountsAvailable()) {
      const signUp = el('button', { type: 'button', class: 'link-button' }, ['Create a free account'])
      signUp.addEventListener('click', () => void openAuthDialog('signup', 'student'))
      this.noteEl.append('Your progress is saved in this browser. ', signUp, ' to keep it on every device.')
    } else this.noteEl.textContent = 'Your progress is saved in this browser.'
  }

  private restart(): void {
    if (!window.confirm('Start this lesson again from its first step? What you typed in it is removed.')) return
    this.own = true
    restartLesson(this.lesson.slug)
    this.own = false
    this.earned = null
    this.runtime.stop()
    this.primed = false
    this.drawSteps(true)
    this.scrollEl.scrollTo({ top: 0 })
    if (!this.wide()) window.scrollTo({ top: 0 })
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
        view.showFeedback('error', explainError(error.ename))
        return
      }
      const failed = await this.quiet(step.check)
      if (this.destroyed) return
      if (!failed) {
        this.own = true
        const reward = completeStep(this.lesson.slug, step.id, code, this.lesson.steps.length, view.help)
        this.own = false
        if (reward.lesson) this.earned = reward
        this.drawn = this.position()
        view.markDone(reward.step)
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

  /** After a step is done: open the next one (its text on the line of steps, its cell in the workspace), or show the end of the lesson. */
  private advance(): void {
    this.drawProgress()
    const done = new Set(lessonProgress(this.lesson.slug).steps)
    const next = this.lesson.steps.find((step) => !done.has(step.id))
    if (!next) {
      this.drawMore()
      this.drawEnd(true)
      this.endEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    const view = new StepView(this.lesson, next, this.lesson.steps.indexOf(next) + 1, false, this)
    this.steps.push(view)
    // The step's entry replaces the short one that stood for it while it was still to come.
    const placeholder = this.stepsEl.querySelector(`.step.is-todo[data-step="${next.id}"]`)
    if (placeholder) placeholder.replaceWith(view.root)
    else this.stepsEl.append(view.root)
    this.cellsEl.append(view.cell)
    this.drawMore()
    this.showCurrent(true, true)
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
