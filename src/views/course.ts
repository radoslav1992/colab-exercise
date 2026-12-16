/**
 * One course: for its teacher (join code, assignments, invitations, students, settings), for a
 * student (assignments, leave) and for somebody who is invited and has not joined (join, decline).
 */
import { invitationLink, invitationSubject, invitationText, invitedAddress } from '../../shared/invite.ts'
import { formatJoinCode, INVITE_LIMITS, LIMITS, parseEmails } from '../../shared/limits.ts'
import { api, ApiError, type InvitedCourseView, type InviteResult, type StudentCourseView, type TeacherCourseView } from '../api.ts'
import { inviteSummary, mailtoLinks } from '../invitations.ts'
import { fitNotebook } from '../notebook/fit.ts'
import { MAX_NOTEBOOK_BYTES } from '../../shared/limits.ts'
import { parseNotebook } from '../notebook/ipynb.ts'
import { secrets } from '../runtime/token.ts'
import { link, navigate } from '../router.ts'
import { loadSample, samples } from '../samples.ts'
import { currentUser, signOut } from '../session.ts'
import { currentDocId, loadDoc, rememberAssistantCourse } from '../storage.ts'
import { confirmDialog } from '../ui/confirm.ts'
import { button, el, field, formatDate, formatDateTime, formatNumber, fromLocalInput, messageBox, uid } from '../ui/dom.ts'
import { emptyState } from '../ui/doodle.ts'
import { setFlash } from '../ui/flash.ts'
import { describeDropped } from '../notebook/fit.ts'
import { badge, crumbs, errorText, Page, table } from './page.ts'

/** The notebook that is open in the playground of this browser: its autosaved copy, or the sample as it ships. */
async function playgroundNotebook(): Promise<{ name: string; text: string }> {
  const id = currentDocId()
  const saved = id ? loadDoc(id) : null
  if (saved) return { name: saved.name, text: saved.text }
  const file = id?.startsWith('sample:') && samples.some((s) => `sample:${s.file}` === id) ? id.slice('sample:'.length) : samples[0].file
  return { name: file, text: await loadSample(file) }
}

function playgroundName(): string {
  const id = currentDocId()
  const saved = id ? loadDoc(id) : null
  if (saved) return saved.name
  return id?.startsWith('sample:') ? id.slice('sample:'.length) : samples[0].file
}

export class CourseView extends Page {
  constructor(private readonly id: string) {
    super()
    void this.refresh()
  }

  protected async load(): Promise<Array<Node | null>> {
    let data
    try {
      data = await api.course(this.id)
    } catch (err) {
      const other = err instanceof ApiError && err.status === 404 ? this.otherAddress() : null
      if (other) return other
      throw err
    }
    document.title = `${data.course.name} · Notebook Lab`
    return data.role === 'teacher' ? this.teacher(data) : data.role === 'invited' ? this.invited(data) : this.student(data)
  }

  /** The link of an invitation, opened by an account under another address than the invited one: say so. */
  private otherAddress(): Node[] | null {
    const invited = invitedAddress(window.location.hash)
    const user = currentUser()
    if (!invited || !user || user.email === invited) return null
    const teacherHint = 'ask your teacher to invite the address of this account'
    return [
      el('h1', {}, ['This invitation is for another address']),
      el('p', {}, [`The invitation was sent to ${invited}, and you are signed in as ${user.email}. Sign out and sign in (or create an account) with ${invited}, or ${teacherHint}.`]),
      el('p', { class: 'form-buttons' }, [button('Sign out', () => void signOut(), 'button primary'), link({ view: 'courses' }, 'My courses', 'button')]),
    ]
  }

  // --- Invited, not joined yet -----------------------------------------------------------------------

  private invited(data: InvitedCourseView): Array<Node | null> {
    const { course } = data
    const join = button('Join course', () => void this.act(() => api.acceptInvitation(course.id), `You joined ${course.name}.`), 'button primary')
    const decline = button('Decline', () => {
      void confirmDialog({
        title: `Decline the invitation to ${course.name}?`,
        body: [`The invitation is deleted. To join later, ${course.teacher} has to invite you again.`],
        confirm: 'Decline',
        run: () => api.declineInvitation(course.id).then(() => undefined),
      }).then((declined) => {
        if (!declined) return
        setFlash(`You declined the invitation to ${course.name}.`)
        navigate({ view: 'courses' })
      })
    })
    const section = el('section', { class: 'page-section invitation' }, [
      el('h2', {}, ['You are invited']),
      course.archived
        ? el('p', {}, ['This course has ended, so nobody can join it any more.'])
        : el('p', {}, [`${course.teacher} invites you to this course. When you join, you get your own copy of each notebook of the course to work on, and ${course.teacher} sees your name, your email address and the work you do here.`]),
      el('div', { class: 'form-buttons' }, [course.archived ? null : join, decline]),
    ])
    return [...this.head(course, `Teacher: ${course.teacher}`), section]
  }

  private head(course: { name: string; term: string; description: string; archived: boolean }, extra = ''): Node[] {
    return [
      crumbs([[{ view: 'courses' }, 'My courses']]),
      el('div', { class: 'page-head' }, [el('h1', {}, [course.name]), course.archived ? badge('archived') : null]),
      el('p', { class: 'page-meta' }, [[course.term, extra].filter(Boolean).join(' · ')]),
      course.description ? el('p', { class: 'description' }, [course.description]) : null,
    ].filter((node): node is HTMLElement => node !== null)
  }

  // --- Student --------------------------------------------------------------------------------------

  private student(data: StudentCourseView): Array<Node | null> {
    const { course, assignments } = data
    const rows = assignments.map((a) => [
      link({ view: 'assignment', id: a.id }, a.title),
      a.dueAt !== null ? formatDateTime(a.dueAt) : 'No due date',
      el('span', {}, [badge(a.status), a.state === 'closed' ? badge('closed') : null]),
      a.graded ? (a.grade === null ? 'See feedback' : a.points !== null ? `${formatNumber(a.grade)} of ${formatNumber(a.points)}` : formatNumber(a.grade)) : '',
    ])
    const leave = button(
      'Leave course',
      () =>
        void confirmDialog({
          title: `Leave ${course.name}?`,
          body: [
            'This deletes your work, your submissions and your grades in this course from the server. It cannot be undone. Download the notebooks you want to keep first.',
          ],
          confirm: 'Leave and delete my work',
          danger: true,
          run: () => api.leaveCourse(course.id).then(() => undefined),
        }).then((left) => {
          if (!left) return
          setFlash(`You left ${course.name}.`)
          navigate({ view: 'courses' })
        }),
      'button danger',
    )
    const allDone = assignments.length > 0 && assignments.every((a) => a.status === 'submitted' || a.status === 'late')
    return [
      ...this.head(course, `Teacher: ${course.teacher}`),
      el('section', { class: 'page-section' }, [
        el('h2', {}, ['Assignments']),
        assignments.length > 0
          ? table('Assignments', ['Assignment', 'Due', 'Status', 'Grade'], rows)
          : emptyState('no-assignments', 'No assignments yet. They appear here when your teacher publishes them.'),
        allDone ? emptyState('all-done', assignments.length === 1 ? 'You handed it in. Nothing is waiting for you here.' : 'You handed everything in. Nothing is waiting for you here.', 'done') : null,
      ]),
      el('section', { class: 'page-section' }, [el('h2', {}, ['Leave']), el('p', {}, ['Leaving removes you from the course and deletes your work in it.']), leave]),
    ]
  }

  // --- Teacher --------------------------------------------------------------------------------------

  private teacher(data: TeacherCourseView): Array<Node | null> {
    const { course, roster, assignments } = data

    // Join code
    const code = el('output', { class: 'join-code' }, [formatJoinCode(course.joinCode)])
    code.setAttribute('aria-label', `Join code ${course.joinCode.split('').join(' ')}`)
    const copy = button('Copy', () => {
      void navigator.clipboard?.writeText(formatJoinCode(course.joinCode)).then(
        () => this.say('Join code copied.'),
        () => this.say('The code could not be copied. Select it and copy it by hand.', true),
      )
    })
    const renew = button('New code', () => {
      void confirmDialog({
        title: 'Make a new join code?',
        body: ['The code above stops working at once. Students who already joined stay in the course.'],
        confirm: 'Make a new code',
        run: () => api.newJoinCode(course.id).then(() => undefined),
      }).then((ok) => ok && this.act(async () => {}, 'New join code made. The old one no longer works.'))
    })
    const toggle = button(course.joinOpen ? 'Switch joining off' : 'Switch joining on', () => {
      void this.act(() => api.updateCourse(course.id, { joinOpen: !course.joinOpen }), course.joinOpen ? 'Joining is switched off.' : 'Joining is switched on.')
    })
    const joinState = course.archived
      ? 'This course is archived, so nobody can join.'
      : course.joinOpen
        ? 'Students join with this code on their "My courses" page. Anybody who has the code can join, so share it with your class only. To admit only the people you invite by email, switch joining off.'
        : 'Joining by code is switched off: only the people you invite by email (under Students) can join.'
    const join = el('section', { class: 'page-section' }, [
      el('h2', {}, ['Join code']),
      el('div', { class: 'join-box' }, [code, el('div', { class: 'form-buttons' }, [copy, renew, toggle])]),
      el('p', { class: 'field-help' }, [joinState]),
    ])
    join.dataset.joinOpen = String(course.joinOpen && !course.archived)

    // Assignments
    const assignmentRows = assignments.map((a) => [
      link({ view: 'assignment', id: a.id }, a.title),
      badge(a.state),
      a.dueAt !== null ? formatDateTime(a.dueAt) : 'No due date',
      `${a.submitted} of ${roster.length}`,
      `${a.graded}${a.gradesReleased ? ', released' : ''}`,
    ])
    const newAssignment = course.archived ? null : el('details', { class: 'disclosure', open: assignments.length === 0 }, [el('summary', {}, ['New assignment']), this.assignmentForm(course.id)])
    const assignmentSection = el('section', { class: 'page-section' }, [
      el('h2', {}, ['Assignments']),
      assignments.length > 0
        ? table('Assignments', ['Assignment', 'State', 'Due', 'Submitted', 'Graded'], assignmentRows)
        : emptyState('no-assignments', 'No assignments yet. An assignment is a notebook that every student gets their own copy of.'),
      course.archived ? null : this.assistantHint(course.id),
      newAssignment,
    ])

    // Students
    const rosterRows = roster.map((s) => [
      s.name,
      s.email,
      formatDate(s.joinedAt),
      button(
        'Remove',
        () =>
          void confirmDialog({
            title: `Remove ${s.name} from the course?`,
            body: [
              `This deletes the work, the submissions and the grades of ${s.name} in this course. It cannot be undone. Download their submissions first if you need them.`,
              'They can join again with the join code, but they start from the beginning.',
            ],
            confirm: 'Remove and delete their work',
            danger: true,
            run: () => api.removeStudent(course.id, s.id).then(() => undefined),
          }).then((ok) => ok && this.act(async () => {}, `${s.name} was removed from the course.`)),
        'button small danger',
      ),
    ])
    const students = el('section', { class: 'page-section' }, [
      el('h2', {}, [`Students (${roster.length})`]),
      course.archived ? null : this.inviteForm(data),
      this.invitationList(data),
      el('h3', { class: 'form-title' }, [`Joined (${roster.length})`]),
      roster.length > 0 ? table('Students', ['Name', 'Email', 'Joined', 'Remove'], rosterRows, 'roster') : el('p', { class: 'empty' }, ['Nobody has joined yet.']),
    ])
    students.id = 'students'

    // Settings
    const name = field('Course name', el('input', { type: 'text', maxLength: LIMITS.courseName, value: course.name }))
    const term = field('Term (optional)', el('input', { type: 'text', maxLength: LIMITS.term, value: course.term }))
    const description = field('Description (optional)', el('textarea', { rows: 3, maxLength: LIMITS.description, value: course.description }))
    const error = messageBox('error')
    const settingsForm = el('form', { class: 'card-form', noValidate: true }, [name.row, term.row, description.row, error, el('div', { class: 'form-buttons' }, [el('button', { type: 'submit', class: 'button primary' }, ['Save'])])])
    settingsForm.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.act(() => api.updateCourse(course.id, { name: name.input.value, term: term.input.value, description: description.input.value }), 'Course saved.')
    })
    const archive = button(course.archived ? 'Bring the course back' : 'Archive course', () => {
      void this.act(() => api.updateCourse(course.id, { archived: !course.archived }), course.archived ? 'The course is active again.' : 'The course is archived.')
    })
    const remove = button(
      'Delete course',
      () =>
        void confirmDialog({
          title: `Delete ${course.name}?`,
          body: [
            `This deletes the course, its ${assignments.length} assignment${assignments.length === 1 ? '' : 's'} and, for all ${roster.length} student${roster.length === 1 ? '' : 's'}, their work, submissions and grades in this course. It cannot be undone.`,
            'To keep the course for reference, archive it instead.',
          ],
          confirm: 'Delete the course',
          danger: true,
          run: () => api.deleteCourse(course.id).then(() => undefined),
        }).then((ok) => {
          if (!ok) return
          setFlash(`${course.name} was deleted.`)
          navigate({ view: 'courses' })
        }),
      'button danger',
    )
    const settings = el('section', { class: 'page-section' }, [
      el('h2', {}, ['Settings']),
      el('details', { class: 'disclosure' }, [el('summary', {}, ['Name, term and description']), settingsForm]),
      el('p', { class: 'field-help' }, [
        course.archived
          ? 'Archived: nobody can join, add assignments or submit. Everything stays readable.'
          : 'Archiving ends the course: nobody can join, add assignments or submit, and everything stays readable.',
      ]),
      el('div', { class: 'form-buttons' }, [archive, remove]),
    ])

    return [...this.head(course, `${roster.length} student${roster.length === 1 ? '' : 's'}`), join, assignmentSection, students, settings]
  }

  /** Where a notebook for an assignment can come from without writing it by hand: the assistant, if this site has it. */
  private assistantHint(courseId: string): HTMLElement {
    const hint = el('p', { class: 'field-help assistant-offer' })
    hint.hidden = true
    api.assistantStatus().then(
      (status) => {
        if (!this.alive) return
        hint.hidden = false
        if (status.enabled) {
          // The assistant offers this course first when the notebook becomes an assignment.
          const open = link({ view: 'assistant' }, 'Write one with the assistant')
          open.addEventListener('click', () => rememberAssistantCourse(courseId))
          hint.append('No notebook yet? ', open, ': describe the exercise, and it writes the text cells that explain each task and the code cells your students fill in. "Make it an assignment" then puts the notebook into this course as a draft.')
        } else {
          hint.append('This site also has an assistant that writes such a notebook from a description. It is switched off here: whoever runs the site can switch it on (README, "The tutor and the assistant").')
        }
      },
      () => {},
    )
    return hint
  }

  // --- Invitations ------------------------------------------------------------------------------------

  /** Invite the addresses, a few at a time, and say what happened to each. */
  private async sendInvitations(courseId: string, emails: string[], skipped: string[] = []): Promise<void> {
    const results: InviteResult[] = []
    let emailOn = false
    try {
      for (let i = 0; i < emails.length; i += INVITE_LIMITS.perRequest) {
        const answer = await api.invite(courseId, emails.slice(i, i + INVITE_LIMITS.perRequest))
        results.push(...answer.results)
        emailOn = answer.emailOn
      }
    } catch (err) {
      if (!this.alive) return
      // Some of a long list may be invited already: show them.
      if (results.length > 0) await this.refresh()
      this.say(`${results.length > 0 ? `${results.length} of ${emails.length} addresses were handled, then: ` : ''}${errorText(err)}`, true)
      return
    }
    if (!this.alive) return
    const { text, problem } = inviteSummary(results, emailOn, skipped)
    await this.refresh()
    this.say(text, problem)
  }

  private inviteForm(data: TeacherCourseView): HTMLElement {
    const { course, emailOn } = data
    const help = emailOn
      ? 'One per line, or separated by commas. Each person gets an email with a link to this course. Only an account under an invited address can join with it.'
      : 'One per line, or separated by commas. This site does not send email, so after adding them you send the invitation from your own mail program (the button appears below). Only an account under an invited address can join with it.'
    const addresses = field('Invite by email address', el('textarea', { rows: 3, spellcheck: false, placeholder: 'ada@example.edu, alan@example.edu' }), help)
    addresses.input.autocapitalize = 'off'
    const error = messageBox('error')
    const invite = el('button', { type: 'submit', class: 'button primary' }, [emailOn ? 'Invite and send email' : 'Add to the invited'])
    const form = el('form', { class: 'card-form invite-form', noValidate: true }, [addresses.row, error, el('div', { class: 'form-buttons' }, [invite])])
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      error.textContent = ''
      const { emails, invalid } = parseEmails(addresses.input.value)
      if (emails.length === 0) {
        error.textContent = invalid.length > 0 ? `${invalid.join(', ')} ${invalid.length === 1 ? 'is not an email address' : 'are not email addresses'}.` : 'Enter at least one email address.'
        addresses.input.focus()
        return
      }
      invite.disabled = true
      void this.sendInvitations(course.id, emails, invalid).finally(() => (invite.disabled = false))
    })
    const openNote = course.joinOpen
      ? el('p', { class: 'field-help invite-open' }, [
          'Joining by code is also switched on, so anybody who has the join code can join too. ',
          button('Admit invited people only', () => void this.act(() => api.updateCourse(course.id, { joinOpen: false }), 'Joining by code is switched off: only the people you invite can join.'), 'button small'),
        ])
      : el('p', { class: 'field-help invite-open' }, ['Joining by code is switched off: only the people you invite here can join.'])
    return el('div', { class: 'invite' }, [form, openNote])
  }

  /** The invited addresses that have not joined, and how to reach them. */
  private invitationList(data: TeacherCourseView): HTMLElement | null {
    const { course, invitations, emailOn } = data
    if (invitations.length === 0) return null
    const rows = invitations.map((i) => [
      i.email,
      formatDate(i.invitedAt),
      i.sentAt !== null ? `Sent ${formatDateTime(i.sentAt)}` : emailOn ? 'Not sent' : 'Not sent by this site',
      el('span', { class: 'row-buttons' }, [
        emailOn && !course.archived ? button('Send again', () => void this.sendInvitations(course.id, [i.email]), 'button small') : null,
        button(
          'Withdraw',
          () => void this.act(() => api.withdrawInvitation(course.id, i.id), `The invitation of ${i.email} was withdrawn.`),
          'button small danger',
        ),
      ]),
    ])
    // Those the site did not write to are the teacher's to write to; the others only if an email got lost.
    const unsent = invitations.filter((i) => i.sentAt === null)
    const byHand = unsent.length > 0 ? this.writeYourself(data, unsent.map((i) => i.email), true) : el('details', { class: 'disclosure' }, [el('summary', {}, ['Somebody did not get the email?']), this.writeYourself(data, invitations.map((i) => i.email), false)])
    return el('div', { class: 'invited' }, [
      el('h3', { class: 'form-title' }, [`Invited, not joined yet (${invitations.length})`]),
      table('Invited', ['Email', 'Invited', 'Invitation email', 'Actions'], rows, 'invited-table'),
      course.archived ? null : byHand,
    ])
  }

  /** The invitation in the teacher's own mail program: one message, everybody in "Bcc" so that nobody sees the others' addresses. */
  private writeYourself(data: TeacherCourseView, emails: string[], needed: boolean): HTMLElement {
    const { course, emailOn } = data
    const teacher = currentUser()
    const site = window.location.origin
    const subject = invitationSubject(teacher?.name || 'Your teacher', course.name)
    const body = invitationText({ teacher: teacher?.name || 'Your teacher', course: course.name, link: invitationLink(site, course.id), site })
    const links = mailtoLinks(teacher?.email ?? '', emails, subject, body).map((href, index, all) => {
      const a = el('a', { class: needed ? 'button primary' : 'button', href }, [all.length > 1 ? `Write to them yourself (${index + 1} of ${all.length})` : 'Write to them yourself'])
      a.rel = 'noopener'
      return a
    })
    const copy = (what: string, text: string) =>
      button(`Copy the ${what}`, () => {
        void navigator.clipboard?.writeText(text).then(
          () => this.say(`The ${what} ${what === 'addresses' ? 'were' : 'was'} copied.`),
          () => this.say(`The ${what} could not be copied.`, true),
        )
      })
    const why = !needed
      ? `"Send again" sends the email once more. Or write from your own mail program: the button opens a message to ${emails.length === 1 ? 'the invited address' : `all ${emails.length} invited addresses`} with the invitation in it.`
      : emailOn
        ? `${unsentCount(emails.length)} not been sent the email by this site. Write to them from your own mail program: the button opens a message to ${emails.length === 1 ? 'that address' : 'those addresses'} (in "Bcc", so nobody sees the others) with the invitation in it.`
        : `This site does not send email. Tell the invited people yourself: the button opens a message in your own mail program to ${emails.length === 1 ? 'the invited address' : `all ${emails.length} invited addresses`} (in "Bcc", so nobody sees the others) with the invitation in it.`
    return el('div', { class: 'write-yourself' }, [el('p', { class: 'field-help' }, [why]), el('div', { class: 'form-buttons' }, [...links, copy('addresses', emails.join(', ')), copy('invitation', `${subject}\n\n${body}`)])])
  }

  /** The form for a new assignment: its fields and where the starter notebook comes from. */
  private assignmentForm(courseId: string): HTMLElement {
    const title = field('Title', el('input', { type: 'text', maxLength: LIMITS.title, required: true }))
    const instructions = field('Instructions (Markdown, optional)', el('textarea', { rows: 4, maxLength: LIMITS.instructions }), 'Shown to students above their notebook.')
    const due = field('Due date and time (optional)', el('input', { type: 'datetime-local' }), 'In your time zone. Students see it in theirs. Submissions after it are marked late.')
    const pointsField = field('Points (optional)', el('input', { type: 'number', min: '0', max: String(LIMITS.maxPoints), step: '0.01', inputMode: 'decimal' }))

    const group = uid('source')
    const radio = (value: string, checked = false) => el('input', { type: 'radio', name: group, value, id: uid('source-option'), checked })
    const fromFile = radio('file', true)
    const fromSample = radio('sample')
    const fromPlayground = radio('playground')
    const fromEmpty = radio('empty')
    const file = el('input', { type: 'file', accept: '.ipynb,application/x-ipynb+json,application/json' })
    file.setAttribute('aria-label', 'Notebook file')
    const sample = el('select', {}, samples.map((s) => new Option(s.title, s.file)))
    sample.setAttribute('aria-label', 'Sample notebook')
    file.addEventListener('change', () => (fromFile.checked = true))
    sample.addEventListener('change', () => (fromSample.checked = true))
    const source = el('fieldset', { class: 'field choice' }, [
      el('legend', {}, ['Starter notebook']),
      el('div', { class: 'choice-row' }, [el('label', { htmlFor: fromFile.id }, [fromFile, ' Upload a .ipynb file']), file]),
      el('div', { class: 'choice-row' }, [el('label', { htmlFor: fromSample.id }, [fromSample, ' Start from a sample']), sample]),
      el('div', { class: 'choice-row' }, [el('label', { htmlFor: fromPlayground.id }, [fromPlayground, ` The notebook open in the playground (${playgroundName()})`])]),
      el('div', { class: 'choice-row' }, [el('label', { htmlFor: fromEmpty.id }, [fromEmpty, ' An empty notebook'])]),
      el('p', { class: 'field-help' }, ['Students get exactly this notebook, so leave the solutions out. You can edit it before you publish.']),
    ])

    const error = messageBox('error')
    const create = el('button', { type: 'submit', class: 'button primary' }, ['Create draft'])
    const form = el('form', { class: 'card-form', noValidate: true }, [title.row, instructions.row, due.row, pointsField.row, source, error, el('div', { class: 'form-buttons' }, [create])])

    const starter = async (): Promise<{ name: string; text: string } | null> => {
      if (fromEmpty.checked) return null
      if (fromFile.checked) {
        const chosen = file.files?.[0]
        if (!chosen) throw new Error('Choose a .ipynb file, or pick another starter.')
        return { name: chosen.name, text: await chosen.text() }
      }
      if (fromSample.checked) return { name: sample.value, text: await loadSample(sample.value) }
      return playgroundNotebook()
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault()
      error.textContent = ''
      const fail = (message: string, focus?: HTMLElement) => {
        error.textContent = message
        focus?.focus()
      }
      if (!title.input.value.trim()) return fail('Give the assignment a title.', title.input)
      const dueAt = fromLocalInput(due.input.value)
      if (due.input.value && dueAt === null) return fail('The due date is not a valid date and time.', due.input)
      const pointsText = pointsField.input.value.trim()
      const points = pointsText === '' ? null : Number(pointsText)
      if (points !== null && (!Number.isFinite(points) || points < 0 || points > LIMITS.maxPoints)) return fail(`Points must be a number from 0 to ${LIMITS.maxPoints}.`, pointsField.input)
      create.disabled = true
      void (async () => {
        try {
          // Read and check the notebook first, so that a bad file does not leave an empty draft behind.
          const chosen = await starter()
          const fit = chosen ? fitNotebook(parseNotebook(chosen.text), MAX_NOTEBOOK_BYTES, secrets()) : null
          if (fit && !fit.fits) throw new Error('This notebook is larger than 1 MB even without its pictures and sound. Clear its outputs and try again.')
          const created = await api.createAssignment(courseId, { title: title.input.value, instructions: instructions.input.value, dueAt, points })
          let note = 'Draft created. Students do not see it until you publish it.'
          if (chosen && fit) {
            try {
              await api.saveStarter(created.id, fit.text, created.starterVersion, chosen.name)
              if (fit.dropped.length > 0) note += ` The starter was stored without ${describeDropped(fit.dropped)}, because a stored notebook is limited to 1 MB.`
            } catch (err) {
              note = `Draft created, but the starter notebook could not be stored (${errorText(err)}). Use "Replace with a file" below.`
            }
          }
          setFlash(note)
          navigate({ view: 'assignment', id: created.id })
        } catch (err) {
          create.disabled = false
          fail(errorText(err))
        }
      })()
    })
    return form
  }
}

function unsentCount(n: number): string {
  return n === 1 ? '1 invited address has' : `${n} invited addresses have`
}
