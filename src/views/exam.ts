/**
 * The exams (/exam): three of them, for people with an account. The server draws the tasks, keeps
 * the time and marks (server/exam.ts); the learner's function runs here, and what it returns is
 * sent. A reload goes on with the same attempt.
 */
import { EXAM, EXAM_KINDS, EXAMS, examSubject, isPass, resultLabel, type ExamAttempt, type ExamKind, type ExamStatus } from '../../shared/exam.ts'
import { hasGap } from '../../shared/tasks.ts'
import { api, ApiError } from '../api.ts'
import { findLesson } from '../learn/content.ts'
import { link } from '../router.ts'
import { accountsAvailable, currentUser } from '../session.ts'
import { openAuthDialog } from '../ui/auth.ts'
import { certificateForm } from '../ui/certificate.ts'
import { button, el, fillWindow, formatDateTime, messageBox } from '../ui/dom.ts'
import { outcomeList, Paper } from '../ui/paper.ts'
import type { View } from './notebook.ts'

const clockText = (ms: number): string => {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export class ExamView implements View {
  readonly root = el('div', { class: 'view-switch' })
  private status: ExamStatus | null = null
  private paper: Paper | null = null
  private paperFor = ''
  private readonly clock = el('p', { class: 'exam-clock' })
  private ticking = 0
  /** The server's clock minus this device's. */
  private offset = 0
  private ending = false
  private destroyed = false

  constructor() {
    document.title = 'Exams · Mind to Code'
    this.clock.setAttribute('role', 'timer')
    void this.load()
  }

  private async load(): Promise<void> {
    this.page(el('p', { class: 'page-loading' }, ['Loading…']))
    if (!accountsAvailable()) return this.showList()
    try {
      this.take(await api.examStatus())
    } catch (error) {
      if (this.destroyed) return
      this.page(el('h1', {}, ['Exams']), el('p', {}, [error instanceof Error ? error.message : 'The exams could not be loaded.']), el('p', { class: 'form-buttons' }, [button('Try again', () => void this.load())]))
      return
    }
    this.draw()
  }

  private take(status: ExamStatus): void {
    this.status = status
    this.offset = status.now - Date.now()
  }

  private draw(finished?: ExamKind): void {
    if (this.destroyed) return
    const running = this.status?.running
    if (running?.current) this.showTask(running)
    else if (finished && this.status?.kinds[finished].last) this.showResult(finished, this.status.kinds[finished].last)
    else this.showList()
  }

  private page(...content: Array<Node | null>): void {
    window.clearInterval(this.ticking)
    this.paper?.destroy()
    this.paper = null
    this.paperFor = ''
    fillWindow(false)
    this.root.replaceChildren(el('main', { class: 'page exam-page', id: 'main' }, content))
  }

  // --- The list ------------------------------------------------------------------------------------------

  private showList(): void {
    const message = messageBox()
    const signedIn = Boolean(currentUser()) && this.status?.signedIn
    const rows = EXAM_KINDS.map((kind) => {
      const exam = EXAMS[kind]
      const state = this.status?.kinds[kind]
      const start = button('Start', () => void this.start(kind, start, message), 'button primary')
      const wait = state && state.nextAt > 0
      return el('li', { class: 'exam-row' }, [
        el('div', { class: 'exam-row-text' }, [
          el('h2', {}, [exam.title]),
          el('p', {}, [exam.about]),
          state?.last ? el('p', { class: 'exam-last' }, [`Last time: ${state.last.score} of ${state.last.tasks.length}, ${resultLabel(state.last.score ?? 0).toLowerCase()}. `, button('See how it went', () => this.showResult(kind, state.last!), 'link-button')]) : null,
          wait ? el('p', { class: 'exam-last' }, [`You can take it again from ${formatDateTime(state.nextAt)}.`]) : null,
        ]),
        el('div', { class: 'exam-row-actions' }, [
          signedIn && !wait ? start : null,
          state?.certificateId ? link({ view: 'certificate', id: state.certificateId }, 'Certificate', 'button') : state?.best ? button('Get the certificate', () => this.showResult(kind, state.last!), 'button') : null,
        ]),
      ])
    })
    const account = signedIn
      ? null
      : accountsAvailable()
        ? el('p', { class: 'exam-account' }, ['You need an account, so that the result and the certificate are yours. ', button('Create a free account', () => void openAuthDialog('signup', 'student'), 'button primary'), ' ', button('Sign in', () => void openAuthDialog('signin'))])
        : el('p', { class: 'exam-account' }, ['Exams need an account, and this site has none.'])
    this.page(
      el('h1', {}, ['Exams']),
      el('p', { class: 'learn-lead' }, [`${EXAM.tasks} functions to write in ${EXAM.minutes} minutes. ${EXAM.pass} right is a pass, ${EXAM.distinction} a pass with distinction, and a pass gives you a certificate to share. All of it is free.`]),
      account,
      message,
      el('ul', { class: 'exam-list' }, rows),
      el('h2', {}, ['How it works']),
      el('ul', { class: 'plain-list' }, [
        el('li', {}, ['The tasks are drawn for you, the easier ones first. You answer each one once and in order, and you can leave one empty.']),
        el('li', {}, ['You can run your code as often as you like. Whether an answer was right, you see at the end.']),
        el('li', {}, ['The clock does not stop when you close the page. If you come back in time, you go on where you were.']),
        el('li', {}, [`You can take each exam once in ${EXAM.retryHours} hours.`]),
        el('li', {}, ['Nobody watches you take it, and the certificate says so.']),
      ]),
      el('p', {}, ['Not sure you are ready? Take the ', link({ view: 'test' }, 'skills test'), ' first. It has no clock.']),
    )
  }

  private async start(kind: ExamKind, from: HTMLButtonElement, message: HTMLElement): Promise<void> {
    if (!window.confirm(`Start the ${EXAMS[kind].title} now? You have ${EXAM.minutes} minutes, and the clock starts at once.`)) return
    from.disabled = true
    try {
      this.take(await api.startExam(kind))
      this.ending = false
      this.draw()
    } catch (error) {
      from.disabled = false
      message.textContent = error instanceof Error ? error.message : 'The exam could not be started.'
    }
  }

  // --- A running attempt ----------------------------------------------------------------------------------

  private showTask(attempt: ExamAttempt): void {
    if (!this.paper || this.paperFor !== attempt.id) {
      this.paper?.destroy()
      this.paperFor = attempt.id
      this.paper = new Paper({
        crumbs: [[{ view: 'exam' }, 'Exams']],
        here: EXAMS[attempt.kind].title,
        total: attempt.tasks.length,
        draftKey: `exam:${attempt.id}`,
        note: 'You see what was right at the end.',
        finishLabel: 'Finish the exam now',
        onFinish: () => {
          if (window.confirm('Finish the exam now? Tasks without an answer count as empty.')) void this.finish()
        },
        onAnswer: async (bench, task, empty) => {
          const running = this.status?.running
          if (!running) return
          const results = empty ? null : await bench.results(task)
          if (bench.destroyed) return
          await this.answer(running, results)
        },
      })
      this.paper.bench.bar.append(this.clock)
      this.root.replaceChildren(this.paper.bench.root)
      fillWindow(true)
      window.clearInterval(this.ticking)
      this.ticking = window.setInterval(() => this.tick(), 500)
    }
    this.paper.show(attempt.current!, attempt.answered)
    this.tick()
  }

  private async answer(attempt: ExamAttempt, results: unknown[] | null): Promise<void> {
    try {
      this.take(await api.answerExam(attempt.id, attempt.answered, results))
    } catch (error) {
      // Answered in another tab, or over in the meantime: show where the exam stands now.
      if (!(error instanceof ApiError) || error.status !== 409) throw error
      this.take(await api.examStatus())
    }
    this.draw(attempt.kind)
  }

  private tick(): void {
    const running = this.status?.running
    if (!running) return
    const left = running.endsAt - (Date.now() + this.offset)
    this.clock.textContent = `${clockText(left)} left`
    this.clock.classList.toggle('is-short', left < 5 * 60_000)
    if (left <= 0) void this.timeUp()
  }

  /** Zero: the code on the bench is handed in as it stands, if there is any. The server waits a moment for it. */
  private async timeUp(): Promise<void> {
    const bench = this.paper?.bench
    if (!bench) return
    window.clearInterval(this.ticking)
    this.clock.textContent = 'Time is up'
    const pause = (ms: number) => new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms))
    const until = Date.now() + 8_000
    while (bench.busy && Date.now() < until) await pause(200)
    const running = this.status?.running
    if (running?.current && !bench.busy && !hasGap(bench.code)) {
      const task = running.current
      await bench.work('Handing in…', async () => {
        const results = await Promise.race([bench.results(task), pause(until - Date.now())])
        if (results) await api.answerExam(running.id, running.answered, results).catch(() => {})
      })
    }
    if (!this.destroyed) await this.finish()
  }

  private async finish(): Promise<void> {
    const running = this.status?.running
    if (!running || this.ending) return
    this.ending = true
    window.clearInterval(this.ticking)
    try {
      this.take(await api.finishExam(running.id))
      this.draw(running.kind)
    } catch (error) {
      this.ending = false
      this.paper?.bench.say('error', `${error instanceof Error ? error.message : 'The server could not be reached.'} What you handed in is saved. Press “Finish the exam now” to see the result.`)
    }
  }

  // --- The result ------------------------------------------------------------------------------------------

  private showResult(kind: ExamKind, attempt: ExamAttempt): void {
    const score = attempt.score ?? 0
    const state = this.status!.kinds[kind]
    const certificate =
      state.certificateId !== null
        ? el('p', { class: 'form-buttons' }, [link({ view: 'certificate', id: state.certificateId }, 'Your certificate', 'button primary')])
        : state.best !== null
          ? el('section', { class: 'certificate-make' }, [el('h2', {}, ['Get your certificate']), el('p', {}, ['It has a page of its own that you can share. Anybody with the address sees the name you enter, the exam, the date and the score.']), certificateForm(examSubject(kind))])
          : null
    this.page(
      el('p', { class: 'result-note' }, [`${score} of ${attempt.tasks.length} right`]),
      el('h1', {}, [resultLabel(score)]),
      el('p', { class: 'learn-lead' }, [
        isPass(score) ? `You passed the ${EXAMS[kind].title}.` : `A pass is ${EXAM.pass} right. The lessons below practise what was missing. You can take the exam again from ${formatDateTime(attempt.startedAt + EXAM.retryHours * 3_600_000)}.`,
      ]),
      certificate,
      el('h2', {}, ['Task by task']),
      outcomeList(attempt.tasks, attempt.outcomes ?? '', (slug) => findLesson(slug)?.title ?? slug),
      el('p', { class: 'form-buttons' }, [button('All exams', () => this.showList()), link({ view: 'practice' }, 'More practice', 'button')]),
    )
    window.scrollTo({ top: 0 })
  }

  destroy(): void {
    this.destroyed = true
    window.clearInterval(this.ticking)
    this.paper?.destroy()
    this.root.remove()
  }
}
