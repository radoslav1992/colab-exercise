/**
 * A teacher looks at one submission: the notebook as the student handed it in, with its stored
 * outputs (sanitized like every notebook), and the grade and feedback. The teacher can run and
 * change cells; nothing done here is saved, and the submission stays as it was handed in.
 *
 * The notebook is code from somebody else. It runs in the worker like any notebook, and the worker
 * cannot use the teacher's session: see "Security model" in the README.
 */
import { LIMITS } from '../../shared/limits.ts'
import { api, type StudentRow, type SubmissionView } from '../api.ts'
import { safeFileName } from '../lib/export.ts'
import { gradingPlace } from '../lib/grading.ts'
import { notebookFromObject } from '../notebook/ipynb.ts'
import { link, navigate } from '../router.ts'
import { confirmDialog } from '../ui/confirm.ts'
import { button, el, field, formatDateTime, formatNumber, messageBox } from '../ui/dom.ts'
import { NotebookView, type View } from './notebook.ts'
import { REPORTED_NOTE, reportedChecks } from './work.ts'

/** The submitted notebook as `.ipynb` text, exactly as stored. */
export function submissionText(notebook: unknown): string {
  return JSON.stringify(notebook, null, 1) + '\n'
}

export class ReviewView implements View {
  readonly root: HTMLElement
  private readonly view: NotebookView
  private destroyed = false

  /** `students`: the table of the assignment page, for going from one submission to the next. Empty if it could not be loaded. */
  constructor(data: SubmissionView, students: readonly StudentRow[] = []) {
    const { assignment, student } = data
    const place = gradingPlace(students, student.id)
    const open = (id: string) => navigate({ view: 'submission', assignment: assignment.id, student: id })
    const original = submissionText(data.notebook)

    const gradeInput = el('input', { type: 'number', min: '0', max: String(LIMITS.maxPoints), step: '0.01', inputMode: 'decimal', value: data.grade === null ? '' : formatNumber(data.grade) })
    const feedbackInput = el('textarea', { rows: 7, maxLength: LIMITS.feedback, value: data.feedback })
    const toGrade = place.nextToGrade
    const save = el('button', { type: 'submit', class: toGrade ? 'button' : 'button primary' }, ['Save grade'])
    const saveNext = toGrade ? button('Save and next', () => void store(toGrade), 'button primary') : null
    if (toGrade && saveNext) saveNext.title = `Save, then open the next submission without a grade: ${toGrade.name}`
    const status = messageBox('status')
    const error = messageBox('error')
    const released = el('p', { class: 'field-help' })
    const showReleased = () => {
      released.replaceChildren(
        assignment.gradesReleased
          ? 'The grades of this assignment are released: the student sees this grade and feedback as soon as you save.'
          : 'The grades of this assignment are not released yet: the student does not see this. Release them on the ',
        ...(assignment.gradesReleased ? [] : [link({ view: 'assignment', id: assignment.id }, 'assignment page'), '.']),
      )
    }
    showReleased()
    const form = el('form', { class: 'grade-form', noValidate: true }, [
      el('h2', {}, ['Grade and feedback']),
      data.gradedAt !== null && data.gradedAt < data.submittedAt ? el('p', { class: 'regrade-note' }, [`${student.name} handed in again after this grade was given.`]) : null,
      field(assignment.points !== null ? `Grade (of ${formatNumber(assignment.points)} points)` : 'Grade (a number, optional)', gradeInput).row,
      field('Feedback (plain text or Markdown, optional)', feedbackInput).row,
      el('div', { class: 'form-buttons' }, [saveNext, save]),
      status,
      error,
      released,
    ])
    form.setAttribute('aria-label', 'Grade and feedback')

    // What is typed and not saved is lost when another submission opens, so ask first.
    let savedGrade = gradeInput.value
    let savedFeedback = feedbackInput.value
    const go = async (to: StudentRow) => {
      if (gradeInput.value !== savedGrade || feedbackInput.value !== savedFeedback) {
        const leave = await confirmDialog({
          title: 'Leave without saving?',
          body: [`The grade and feedback you typed for ${student.name} are not saved.`],
          confirm: 'Leave without saving',
          cancel: 'Stay here',
        })
        if (!leave) return
      }
      open(to.id)
    }
    const step = (text: string, to: StudentRow | null) => {
      const node = button(text, () => to && void go(to), 'button small')
      node.disabled = to === null
      if (to) node.title = to.name
      return node
    }
    const steps =
      place.position > 0 && place.total > 1
        ? el('nav', { class: 'review-steps' }, [step('Previous', place.previous), el('span', {}, [`${place.position} of ${place.total}`]), step('Next', place.next)])
        : null
    steps?.setAttribute('aria-label', 'Submissions')

    const store = async (then: StudentRow | null) => {
      error.textContent = ''
      status.textContent = ''
      const text = gradeInput.value.trim()
      const grade = text === '' ? null : Number(text)
      if (grade !== null && (!Number.isFinite(grade) || grade < 0 || grade > LIMITS.maxPoints)) {
        error.textContent = `A grade is a number from 0 to ${LIMITS.maxPoints}, or empty.`
        gradeInput.focus()
        return
      }
      if (then && grade === null && feedbackInput.value.trim() === '') {
        error.textContent = 'Type a grade or feedback first. To skip this submission, use Next.'
        gradeInput.focus()
        return
      }
      const buttons = [save, ...(saveNext ? [saveNext] : [])]
      for (const node of buttons) node.disabled = true
      const sent = { grade: gradeInput.value, feedback: feedbackInput.value }
      try {
        const result = await api.grade(assignment.id, student.id, { grade, feedback: sent.feedback })
        savedGrade = result.grade === null ? '' : formatNumber(result.grade)
        savedFeedback = result.feedback
        // Keep what was typed while the answer was on its way.
        const typedMore = gradeInput.value !== sent.grade || feedbackInput.value !== sent.feedback
        if (!typedMore) {
          gradeInput.value = savedGrade
          feedbackInput.value = savedFeedback
        }
        status.textContent = result.gradedAt === null ? 'Saved: no grade.' : `Saved ${formatDateTime(result.gradedAt)}.`
        // Not if the teacher has gone somewhere else in the meantime.
        if (then && !typedMore && !this.destroyed) open(then.id)
      } catch (err) {
        error.textContent = String((err as Error)?.message ?? err)
      } finally {
        for (const node of buttons) node.disabled = false
      }
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      void store(null)
    })

    const fact = (name: string, ...value: Array<Node | string | null>) => el('div', {}, [el('dt', {}, [name]), el('dd', {}, value)])
    const facts = el('dl', { class: 'review-facts' }, [
      fact('Submitted', formatDateTime(data.submittedAt), data.late ? el('span', { class: 'badge late' }, ['Late']) : null),
      assignment.dueAt !== null ? fact('Due', formatDateTime(assignment.dueAt)) : null,
      fact('Submissions', data.submissions === 1 ? '1' : `${data.submissions} (this is the latest)`),
      fact('Checks', reportedChecks(data.checksPassed, data.checksTotal), el('span', { class: 'reported-note' }, [` (${REPORTED_NOTE})`])),
    ])

    const panel = el('section', { class: 'assignment-panel review-panel' }, [
      el('p', { class: 'crumbs' }, [
        link({ view: 'courses' }, 'My courses'),
        ' › ',
        link({ view: 'course', id: assignment.courseId }, assignment.courseName),
        ' › ',
        link({ view: 'assignment', id: assignment.id }, assignment.title),
      ]),
      el('div', { class: 'panel-head' }, [el('h1', {}, [student.name]), steps]),
      el('p', { class: 'panel-meta' }, [student.email]),
      facts,
      el('p', { class: 'review-note' }, [
        'Below is the notebook as it was submitted, with the outputs the student saw. You can run and change cells to try things; nothing you do here is saved or changes the submission. "Download" saves the submitted file.',
      ]),
    ])
    panel.setAttribute('aria-label', 'Submission')

    // On a narrow window the form is above the notebook: a way back to it from anywhere in a long one.
    const toForm = button(
      'Grade',
      () => {
        form.scrollIntoView({ block: 'center' })
        gradeInput.focus({ preventScroll: true })
      },
      'button to-grade',
    )

    this.view = new NotebookView({
      mode: 'review',
      // The toolbar stays in view, so it says whose work this is.
      heading: student.name,
      panel,
      side: el('div', { class: 'grade-side' }, [form]),
      actions: [toForm],
      savedWhere: 'Nothing you change on this page is saved.',
      downloadText: () => original,
    })
    this.root = this.view.root
    document.title = `${student.name}: ${assignment.title} · Mind to Code`
    this.view.show(notebookFromObject(data.notebook), `${safeFileName(student.name)}.ipynb`)
    this.view.showSave('unsaved', 'Review copy: changes are not saved')
  }

  destroy(): void {
    this.destroyed = true
    this.view.destroy()
  }
}
