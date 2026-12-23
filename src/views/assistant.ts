/**
 * The assistant (/assistant): a teacher builds a notebook or an assignment by talking. The page
 * is the notebook editor with a conversation beside it. A message goes to the server with the
 * notebook's cells as they stand; the reply is words and a list of edits (shared/assistant.ts),
 * which are made here as one step that "Undo" takes back. "Use as an assignment" turns the
 * notebook into a draft assignment of one of the teacher's courses.
 *
 * The notebook and the conversation are kept in this browser only, until the teacher makes an
 * assignment of them; the server keeps neither.
 */
import { ASSISTANT_LIMITS, type AssignmentDraft, type AssistantMessage, type AssistantStatus } from '../../shared/assistant.ts'
import { LIMITS } from '../../shared/limits.ts'
import { api, ApiError, type TeachingCourse, type User } from '../api.ts'
import { applyEdits, cellsForAssistant, describeApplied } from '../assistant/apply.ts'
import { emptyNotebook, NotebookFormatError, parseNotebook, serializeNotebook, type Notebook } from '../notebook/ipynb.ts'
import { renderMarkdown } from '../notebook/markdown.ts'
import { link, navigate } from '../router.ts'
import { secrets } from '../runtime/token.ts'
import { deleteAssistantDraft, loadAssistantDraft, saveAssistantDraft, assistantCourse } from '../storage.ts'
import { confirmDialog } from '../ui/confirm.ts'
import { button, el, field, messageBox } from '../ui/dom.ts'
import { setFlash } from '../ui/flash.ts'
import { icon } from '../ui/icons.ts'
import { NotebookView, type View } from './notebook.ts'
import { errorText } from './page.ts'

const DEFAULT_NAME = 'assignment.ipynb'

/** Things to ask for, shown while the conversation is empty. */
const SUGGESTIONS = [
  'Build a beginner assignment on Python lists: a short explanation, three exercises, and a check cell for each.',
  'Make a notebook that teaches the softmax with NumPy, with two exercises and checks.',
  'Write an assignment where students build a tool-calling agent loop around a stand-in model.',
  'Add a check cell for the last exercise in this notebook.',
]

/** One message as the page shows it. */
interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  /** What was done with the reply's edits ("3 cells added"), also told to the assistant next time. */
  note?: string
  /** A message from the page that something went wrong. It is not part of the conversation. */
  error?: boolean
}

function readChat(raw: unknown): { messages: ChatMessage[]; assignment: AssignmentDraft | null } {
  const chat = typeof raw === 'object' && raw !== null ? (raw as { messages?: unknown; assignment?: unknown }) : {}
  const messages: ChatMessage[] = []
  for (const item of Array.isArray(chat.messages) ? (chat.messages as unknown[]) : []) {
    const m = typeof item === 'object' && item !== null ? (item as Partial<ChatMessage>) : {}
    if ((m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text) {
      messages.push({ role: m.role, text: m.text, ...(typeof m.note === 'string' && m.note && { note: m.note }) })
    }
  }
  const a = typeof chat.assignment === 'object' && chat.assignment !== null ? (chat.assignment as Partial<AssignmentDraft>) : null
  const assignment =
    a && typeof a.title === 'string' && typeof a.instructions === 'string' ? { title: a.title, instructions: a.instructions, points: typeof a.points === 'number' ? a.points : null } : null
  return { messages: messages.slice(-60), assignment }
}

/** A file name for the starter, from the assignment's title. */
function fileNameFor(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'assignment'}.ipynb`
}

export class AssistantView implements View {
  readonly root = el('div', { class: 'assistant-page' })
  private readonly notebook: NotebookView
  private readonly side = el('aside', { class: 'assistant-side' })
  private readonly noteEl = el('p', { class: 'assistant-note' })
  private readonly log = el('div', { class: 'assistant-log' })
  private readonly form = el('form', { class: 'assistant-form' })
  private readonly input = el('textarea', { class: 'assistant-input', rows: 3, maxLength: ASSISTANT_LIMITS.message, placeholder: 'Describe the notebook or the assignment you want, or a change to what is there.' })
  private readonly sendButton = el('button', { type: 'submit', class: 'button primary' }, ['Send'])
  private readonly assignEl = el('section', { class: 'assistant-assign' })
  private messages: ChatMessage[] = []
  private assignment: AssignmentDraft | null = null
  private status: AssistantStatus | null = null
  private statusError = ''
  private busy = false
  private destroyed = false
  private saveTimer = 0
  private name = DEFAULT_NAME
  /** The notebook as it was before the last reply's edits, and the message that made them. */
  private undo: { notebook: Notebook; message: ChatMessage } | null = null
  private readonly listeners = new AbortController()

  constructor(private readonly user: User) {
    document.title = 'Assistant · Mind to Code'
    const startOver = button('New notebook', () => void this.startOver())
    startOver.title = 'Start again with an empty notebook and an empty conversation'
    this.notebook = new NotebookView({
      mode: 'remote',
      heading: 'Assistant: a notebook for your course',
      canOpenFiles: true,
      video: true,
      actions: [startOver],
      savedWhere: 'This notebook and the conversation are kept in this browser until you make an assignment of them.',
      onChanged: () => this.changed(),
      onFileOpened: (name) => {
        this.name = name
        this.undo = null
        this.changed()
        this.draw()
      },
    })
    this.build()
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState === 'hidden') this.save()
      },
      { signal: this.listeners.signal },
    )
    window.addEventListener('beforeunload', () => this.save(), { signal: this.listeners.signal })
  }

  private build(): void {
    this.side.setAttribute('aria-label', 'Assistant')
    this.log.setAttribute('role', 'log')
    this.log.setAttribute('aria-live', 'polite')
    this.log.setAttribute('aria-label', 'Conversation with the assistant')
    const label = el('label', { class: 'visually-hidden', htmlFor: 'assistant-input' }, ['Your message to the assistant'])
    this.input.id = 'assistant-input'
    this.form.append(label, this.input, el('div', { class: 'assistant-form-buttons' }, [this.sendButton]))
    this.form.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.send(this.input.value)
    })
    // Enter sends; Shift+Enter starts a new line.
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault()
        void this.send(this.input.value)
      }
    })
    this.side.append(el('h2', { class: 'assistant-title' }, ['Assistant']), this.noteEl, this.log, this.form, this.assignEl)
    this.root.append(el('div', { class: 'assistant-notebook' }, [this.notebook.root]), this.side)
  }

  /** Open what was kept in this browser, and ask the server whether the assistant is switched on. */
  async start(): Promise<void> {
    const draft = loadAssistantDraft(this.user.id)
    let notebook = emptyNotebook()
    if (draft) {
      try {
        notebook = parseNotebook(draft.text)
        this.name = draft.name
        const chat = readChat(draft.chat)
        this.messages = chat.messages
        this.assignment = chat.assignment
      } catch (error) {
        if (!(error instanceof NotebookFormatError)) throw error
        // A draft that cannot be read is dropped: the page starts empty.
        deleteAssistantDraft(this.user.id)
      }
    }
    this.notebook.show(notebook, this.name)
    this.notebook.showSave('saved', 'Kept in this browser')
    this.draw()
    try {
      this.status = await api.assistantStatus()
    } catch (error) {
      this.statusError = errorText(error)
    }
    if (!this.destroyed) this.draw()
  }

  // --- Keeping the draft ------------------------------------------------------------------------

  private changed(): void {
    if (this.destroyed) return
    this.notebook.showSave('pending', 'Saving…')
    window.clearTimeout(this.saveTimer)
    this.saveTimer = window.setTimeout(() => this.save(), 500)
  }

  private save(): void {
    if (this.destroyed) return
    window.clearTimeout(this.saveTimer)
    const chat = { messages: this.messages.filter((m) => !m.error).slice(-60), assignment: this.assignment }
    const current = this.notebook.current
    const redact = secrets()
    const kept =
      saveAssistantDraft(this.user.id, { name: this.name, text: serializeNotebook(current, { redact }), chat }) ||
      saveAssistantDraft(this.user.id, { name: this.name, text: serializeNotebook(current, { redact, withoutOutputs: true }), chat })
    this.notebook.showSave(kept ? 'saved' : 'failed', kept ? 'Kept in this browser' : 'Not kept: browser storage is unavailable. Download the notebook to keep it.')
  }

  private async startOver(): Promise<void> {
    if (this.busy) return
    const sure = await confirmDialog({
      title: 'Start a new notebook?',
      body: ['The notebook on this page and the conversation are removed from this browser. Download the notebook first if you want to keep it.'],
      confirm: 'Start a new notebook',
      danger: true,
    })
    if (!sure || this.destroyed) return
    this.messages = []
    this.assignment = null
    this.undo = null
    this.name = DEFAULT_NAME
    this.notebook.show(emptyNotebook(), this.name)
    this.save()
    this.draw()
  }

  // --- The conversation -------------------------------------------------------------------------

  private draw(): void {
    const status = this.status
    const off = status !== null && !status.enabled
    this.noteEl.classList.toggle('is-error', Boolean(this.statusError))
    if (this.statusError) this.noteEl.textContent = `The assistant could not be reached: ${this.statusError}`
    else if (!status) this.noteEl.textContent = 'Checking whether the assistant is available…'
    else if (off) this.noteEl.textContent = 'The assistant is not switched on on this site. You can still write the notebook by hand here and make an assignment of it. (For the owner: the README says how to switch it on.)'
    else if (status.left <= 0) this.noteEl.textContent = `You have sent your ${status.limit} messages for today. The assistant is back tomorrow; the notebook stays here.`
    else this.noteEl.textContent = `Say what you want to teach. The assistant writes the notebook on the left, and you can change every cell. ${status.left} of ${status.limit} messages left today.`

    const canSend = Boolean(status?.enabled) && (status?.left ?? 0) > 0
    this.form.hidden = !canSend
    this.input.disabled = this.busy
    this.sendButton.disabled = this.busy
    this.sendButton.replaceChildren(...(this.busy ? [icon('spinner'), 'Working…'] : ['Send']))

    this.log.replaceChildren()
    if (this.messages.length === 0 && canSend) {
      const list = el('ul', { class: 'assistant-suggestions' })
      for (const text of SUGGESTIONS) {
        const use = el('button', { type: 'button', class: 'assistant-suggestion' }, [text])
        use.addEventListener('click', () => {
          this.input.value = text
          this.input.focus()
        })
        list.append(el('li', {}, [use]))
      }
      this.log.append(el('p', { class: 'assistant-hint' }, ['For example:']), list)
    }
    for (const message of this.messages) this.log.append(this.messageNode(message))
    if (this.busy) this.log.append(el('p', { class: 'assistant-message is-waiting' }, [icon('spinner'), 'Writing… a whole notebook can take a minute.']))
    this.log.scrollTop = this.log.scrollHeight
    this.drawAssign()
  }

  private messageNode(message: ChatMessage): HTMLElement {
    if (message.role === 'user') return el('div', { class: 'assistant-message is-user' }, [el('p', {}, [message.text])])
    const body = el('div', { class: 'markdown assistant-words' })
    if (message.error) body.textContent = message.text
    // The assistant's words go through the sanitizer like every other Markdown.
    else body.innerHTML = renderMarkdown(message.text)
    const node = el('div', { class: `assistant-message is-assistant${message.error ? ' is-error' : ''}` }, [body])
    if (message.note) {
      const meta = el('p', { class: 'assistant-meta' }, [message.note])
      if (this.undo?.message === message) meta.append(' ', button('Undo', () => this.undoEdits(), 'link-button'))
      node.append(meta)
    }
    return node
  }

  private async send(raw: string): Promise<void> {
    const text = raw.trim()
    if (!text || this.busy || !this.status?.enabled) return
    const cells = cellsForAssistant(this.notebook.current)
    if (typeof cells === 'string') {
      this.messages.push({ role: 'assistant', text: cells, error: true })
      this.draw()
      return
    }
    const history: AssistantMessage[] = this.messages
      .filter((m) => !m.error)
      .slice(-ASSISTANT_LIMITS.history)
      .map((m) => ({ role: m.role, text: m.role === 'assistant' && m.note ? `${m.text}\n[${m.note}]` : m.text }))
    const mine: ChatMessage = { role: 'user', text: text.slice(0, ASSISTANT_LIMITS.message) }
    this.messages.push(mine)
    this.input.value = ''
    this.busy = true
    this.draw()
    try {
      const reply = await api.askAssistant({ cells, messages: [...history, { role: 'user', text: mine.text }] })
      if (this.destroyed) return
      this.status = { ...this.status, left: reply.left }
      const message: ChatMessage = { role: 'assistant', text: reply.say }
      if (reply.edits.length > 0) {
        // The edits are made on the notebook as it is now: the teacher may have typed while the assistant wrote.
        const before = this.notebook.current
        const applied = applyEdits(before, reply.edits)
        const done = describeApplied(applied)
        if (applied.added + applied.replaced + applied.deleted + applied.moved > 0) {
          this.notebook.show(applied.notebook, this.name)
          this.undo = { notebook: before, message }
        }
        message.note = done ? `${done}.` : 'No changes were made.'
      }
      if (reply.assignment) {
        this.assignment = reply.assignment
        message.note = [message.note, 'The assignment form below is filled in.'].filter(Boolean).join(' ')
      }
      this.messages.push(message)
    } catch (error) {
      if (this.destroyed) return
      if (error instanceof ApiError && typeof error.data.left === 'number' && this.status) this.status = { ...this.status, left: error.data.left }
      // The message was not answered: it goes back into the box, to be sent again or changed.
      this.messages = this.messages.filter((m) => m !== mine)
      this.input.value = mine.text
      this.messages.push({ role: 'assistant', text: errorText(error), error: true })
    } finally {
      this.busy = false
    }
    if (this.destroyed) return
    // An error is shown once: it is not kept with the conversation.
    this.save()
    this.draw()
    this.messages = this.messages.filter((m) => !m.error)
  }

  private undoEdits(): void {
    if (!this.undo || this.busy) return
    const { notebook, message } = this.undo
    this.undo = null
    this.notebook.show(notebook, this.name)
    message.note = 'The teacher undid these edits.'
    this.save()
    this.draw()
  }

  // --- "Use as an assignment" -------------------------------------------------------------------

  private assignOpen = false
  private courses: TeachingCourse[] | null = null
  private coursesError = ''

  private drawAssign(): void {
    const open = button(this.assignOpen ? 'Close' : 'Use as an assignment', () => {
      this.assignOpen = !this.assignOpen
      if (this.assignOpen && !this.courses) void this.loadCourses()
      this.drawAssign()
    })
    const head = el('div', { class: 'assistant-assign-head' }, [el('h3', {}, ['Make it an assignment']), open])
    this.assignEl.replaceChildren(head)
    if (!this.assignOpen) {
      this.assignEl.append(el('p', { class: 'assistant-hint' }, ['When the notebook is ready, it becomes the starter of a draft assignment in one of your courses. Students see nothing until you publish it.']))
      return
    }
    if (this.coursesError) {
      this.assignEl.append(el('p', { class: 'form-error' }, [this.coursesError]))
      return
    }
    if (!this.courses) {
      this.assignEl.append(el('p', { class: 'assistant-hint' }, ['Loading your courses…']))
      return
    }
    if (this.courses.length === 0) {
      this.assignEl.append(el('p', { class: 'assistant-hint' }, ['You have no course yet. ', link({ view: 'courses' }, 'Create a course'), ' first, then come back: the notebook stays here.']))
      return
    }
    const course = field('Course', el('select', {}, this.courses.map((c) => el('option', { value: c.id }, [c.term ? `${c.name} (${c.term})` : c.name]))))
    // Coming from a course's page: that course first.
    const cameFrom = assistantCourse()
    if (cameFrom && this.courses.some((c) => c.id === cameFrom)) course.input.value = cameFrom
    const title = field('Title', el('input', { type: 'text', maxLength: LIMITS.title, required: true, value: this.assignment?.title ?? '' }))
    const instructions = field(
      'Instructions (Markdown, optional)',
      el('textarea', { rows: 5, maxLength: LIMITS.instructions, value: this.assignment?.instructions ?? '' }),
      'Shown to students above the notebook.',
    )
    const points = field('Points (optional)', el('input', { type: 'number', min: '0', max: String(LIMITS.maxPoints), step: '0.01', value: this.assignment?.points == null ? '' : String(this.assignment.points) }))
    const error = messageBox('error')
    const create = el('button', { type: 'submit', class: 'button primary' }, ['Create draft assignment'])
    const form = el('form', { class: 'assistant-assign-form', noValidate: true }, [course.row, title.row, instructions.row, points.row, error, el('div', { class: 'form-buttons' }, [create])])
    // What is typed here survives the next reply, which draws this form again.
    const keep = () => {
      const typed = points.input.value.trim() === '' ? null : Number(points.input.value)
      this.assignment = { title: title.input.value, instructions: instructions.input.value, points: typed !== null && Number.isFinite(typed) ? typed : null }
    }
    form.addEventListener('input', keep)
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      keep()
      error.textContent = ''
      const name = title.input.value.trim()
      if (!name) {
        error.textContent = 'Give the assignment a title.'
        title.input.focus()
        return
      }
      const wanted = this.assignment?.points ?? null
      if (wanted !== null && (wanted < 0 || wanted > LIMITS.maxPoints)) {
        error.textContent = `Points are a number from 0 to ${LIMITS.maxPoints}.`
        points.input.focus()
        return
      }
      create.disabled = true
      void this.createAssignment(course.input.value, name, instructions.input.value, wanted).catch((err: unknown) => {
        if (this.destroyed) return
        create.disabled = false
        error.textContent = errorText(err)
      })
    })
    this.assignEl.append(form)
  }

  private async loadCourses(): Promise<void> {
    try {
      this.courses = (await api.courses()).teaching.filter((course) => !course.archived)
      this.coursesError = ''
    } catch (error) {
      this.coursesError = errorText(error)
    }
    if (!this.destroyed) this.drawAssign()
  }

  /** A draft assignment with this notebook as its starter. Students get the notebook without outputs. */
  private async createAssignment(courseId: string, title: string, instructions: string, points: number | null): Promise<void> {
    this.save()
    const starter = serializeNotebook(this.notebook.current, { redact: secrets(), withoutOutputs: true })
    const created = await api.createAssignment(courseId, { title, instructions, points })
    try {
      await api.saveStarter(created.id, starter, created.starterVersion, fileNameFor(title))
    } catch (error) {
      // The assignment exists, with an empty starter: say so, and where to put the notebook.
      setFlash(`The draft was created, but its starter could not be stored (${errorText(error)}). Download the notebook on the assistant's page and open it in "Edit starter notebook".`)
      navigate({ view: 'assignment', id: created.id })
      return
    }
    setFlash('Draft assignment created from the notebook. Check the starter, then publish it for your students.')
    navigate({ view: 'assignment', id: created.id })
  }

  destroy(): void {
    this.save()
    this.destroyed = true
    window.clearTimeout(this.saveTimer)
    this.listeners.abort()
    this.notebook.destroy()
    this.root.remove()
  }
}
