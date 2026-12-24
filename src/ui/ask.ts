/**
 * The tutor in the corner of a page: a button at the bottom right that opens a small chat. It is
 * there for signed-in people and for guests (who are told that it needs an account), on the pages
 * listed in PAGES and only where the site has a tutor. The chat lives as long as the page does.
 */
import { ASK_LIMITS, type AskLine, type AskReply } from '../../shared/ask.ts'
import type { TutorStatus } from '../../shared/tutor.ts'
import { api, ApiError } from '../api.ts'
import { link, parseRoute, type Route } from '../router.ts'
import { accountsAvailable, currentUser, onSessionChange } from '../session.ts'
import { openAuthDialog } from './auth.ts'
import { button, el, uid } from './dom.ts'
import { icon } from './icons.ts'

/** Not on lessons (they have a tutor that reads the code), not on tests and exams, and not on anything about a course: that is other people's work. */
const PAGES: Array<Route['view']> = ['learn', 'practice', 'errors', 'playground', 'progress', 'certificates']
/** Pages whose text is about the person: only the question is sent from there. */
const PRIVATE: Array<Route['view']> = ['progress', 'certificates']

/** The words in view on the page, without email addresses and the visitor's name. What somebody typed into a form is not among them. */
export function textInView(root: HTMLElement, height: number, name = ''): string {
  const lines: string[] = []
  let length = 0
  for (const node of root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, p, li, pre, td, summary, .cm-line')) {
    const box = node.getBoundingClientRect()
    if (box.height === 0 || box.bottom < 0 || box.top > height) continue
    // The innermost of nested blocks has the words.
    if (!node.matches('pre, .cm-line') && node.querySelector('p, li, pre, h1, h2, h3, h4')) continue
    const text = node.matches('pre, .cm-line') ? (node.textContent ?? '').trimEnd() : (node.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (!text.trim()) continue
    lines.push(text)
    length += text.length + 1
    if (length > ASK_LIMITS.screen) break
  }
  let text = lines.join('\n').replace(/[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g, '[email]')
  if (name.trim().length > 1) text = text.replaceAll(name.trim(), '[name]')
  return text.slice(0, ASK_LIMITS.screen)
}

export class AskCorner {
  readonly root = el('aside', { class: 'ask', ariaLabel: 'Tutor', hidden: true })
  private readonly openButton = el('button', { type: 'button', class: 'button ask-open' }, [icon('chat'), el('span', {}, ['Ask the tutor'])])
  private readonly panel = el('section', { class: 'ask-panel', hidden: true })
  private readonly log = el('div', { class: 'ask-log' })
  private readonly note = el('p', { class: 'ask-note' })
  private readonly input = el('textarea', { rows: 2, maxLength: ASK_LIMITS.question, placeholder: 'What does % do? Where do I learn about agents?' })
  private readonly send = el('button', { type: 'submit', class: 'button primary small' }, ['Ask'])
  private readonly closeButton = el('button', { type: 'button', class: 'icon-button', ariaLabel: 'Close' }, [icon('cross')])
  private readonly form = el('form', { class: 'ask-form' })
  private readonly lines: AskLine[] = []
  private status: TutorStatus | null = null
  private route: Route = { view: 'not-found' }
  private busy = false
  private who = ''

  constructor() {
    this.openButton.addEventListener('click', () => this.toggle(true))
    this.openButton.setAttribute('aria-expanded', 'false')
    this.panel.setAttribute('role', 'dialog')
    this.panel.setAttribute('aria-label', 'Ask the tutor')
    this.closeButton.addEventListener('click', () => this.toggle(false))
    this.panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.toggle(false)
    })
    const label = el('label', { class: 'visually-hidden', htmlFor: (this.input.id = uid('ask')) }, ['Your question'])
    this.log.setAttribute('aria-live', 'polite')
    this.form.append(label, this.input, this.send)
    this.form.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.ask()
    })
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault()
        void this.ask()
      }
    })
    this.panel.append(el('header', { class: 'ask-head' }, [el('h2', {}, ['Ask the tutor']), this.closeButton]), this.log, this.note, this.form)
    this.root.append(this.panel, this.openButton)
    onSessionChange(() => void this.load())
  }

  /** The page changed. */
  show(route: Route): void {
    this.route = route
    this.draw()
    if (!this.status) void this.load()
  }

  private async load(): Promise<void> {
    const who = currentUser()?.id ?? ''
    // Another person at the same browser does not see the last one's chat.
    if (who !== this.who) {
      this.who = who
      this.lines.length = 0
      this.log.replaceChildren()
    }
    this.status = accountsAvailable() ? await api.tutorStatus().catch(() => null) : null
    this.draw()
  }

  private toggle(open: boolean): void {
    this.panel.hidden = !open
    this.openButton.hidden = open
    this.openButton.setAttribute('aria-expanded', String(open))
    this.draw()
    if (!open) this.openButton.focus()
    else if (!this.form.hidden) this.input.focus()
    else this.closeButton.focus()
  }

  private draw(): void {
    const { status } = this
    this.root.hidden = !status?.enabled || !PAGES.includes(this.route.view)
    if (!status || this.root.hidden) return
    this.form.hidden = !status.signedIn || status.left <= 0
    this.send.disabled = this.busy
    this.input.disabled = this.busy
    this.send.replaceChildren(...(this.busy ? [icon('spinner'), 'Thinking…'] : ['Ask']))
    if (!status.signedIn) {
      this.note.replaceChildren(
        'The tutor answers questions about Python, AI and this site. It is free, for people with an account. ',
        button('Create a free account', () => void openAuthDialog('signup', 'student'), 'link-button'),
        ' or ',
        button('sign in', () => void openAuthDialog('signin'), 'link-button'),
        '.',
      )
    } else if (status.left <= 0) this.note.textContent = `You have asked your ${status.limit} questions for today. The tutor is back tomorrow.`
    else {
      const sees = PRIVATE.includes(this.route.view) ? 'It gets your question, not what is on this page.' : 'It gets your question and the text in view on this page.'
      this.note.textContent = `${sees} ${status.left} of ${status.limit} questions left today.`
    }
  }

  private async ask(): Promise<void> {
    const question = this.input.value.trim()
    if (!question || this.busy || !this.status) return
    this.busy = true
    this.draw()
    this.log.append(el('p', { class: 'ask-question' }, [question]))
    this.log.scrollTop = this.log.scrollHeight
    const main = document.getElementById('main')
    const screen = main && !PRIVATE.includes(this.route.view) ? textInView(main, window.innerHeight, currentUser()?.name) : ''
    let reply: HTMLElement
    try {
      const answer: AskReply = await api.askCorner({ question, path: window.location.pathname, history: this.lines.slice(-ASK_LIMITS.history), screen })
      this.lines.push({ by: 'visitor', text: question }, { by: 'tutor', text: answer.answer })
      this.status = { ...this.status, left: answer.left }
      this.input.value = ''
      const [{ renderMarkdown }, { findLesson }] = await Promise.all([import('../notebook/markdown.ts'), import('../learn/content.ts')])
      const text = el('div', { class: 'markdown' })
      text.innerHTML = renderMarkdown(answer.answer)
      const places = answer.pages.map((page) => {
        const route = parseRoute({ pathname: page.href, search: '' })
        return el('li', {}, [link(route, (route.view === 'lesson' && findLesson(route.slug)?.title) || page.title)])
      })
      reply = el('div', { class: 'ask-reply' }, [text, places.length ? el('ul', { class: 'ask-pages' }, places) : null])
    } catch (error) {
      if (error instanceof ApiError && typeof error.data.left === 'number') this.status = { ...this.status, left: error.data.left }
      if (error instanceof ApiError && error.status === 401) this.status = { ...this.status, signedIn: false, left: 0 }
      reply = el('p', { class: 'ask-reply is-error' }, [error instanceof Error ? error.message : 'The tutor could not answer just now.'])
    }
    this.busy = false
    this.log.append(reply)
    this.draw()
    reply.scrollIntoView({ block: 'nearest' })
    if (!this.panel.hidden && !this.form.hidden) this.input.focus()
  }
}
