/**
 * "Draft with AI": the teacher says what a notebook is about, the server has an AI write a starter
 * notebook for it (POST /api/assignments/:id/draft), and the page puts it into the starter editor.
 * The teacher reads it there; the usual autosave keeps it.
 *
 * The solutions the AI writes are not in the notebook. They are shown here, once, and kept nowhere,
 * so the dialog says so and offers to copy or download them.
 */
import { DRAFT_LIMITS, LEVEL_LABELS, LEVELS, type DraftRequest, type Level, type PlanState } from '../../shared/plan.ts'
import { api, ApiError, type DraftResult } from '../api.ts'
import { link } from '../router.ts'
import { downloadBlob, el, field, messageBox, uid } from '../ui/dom.ts'
import { errorText } from './page.ts'

export type DraftMode = 'append' | 'replace'

export interface DraftDialogOptions {
  assignmentId: string
  /** The notebook already has something in it: the teacher chooses between adding to it and replacing it. */
  hasContent: boolean
  /** Put the draft into the notebook. Says how many cells were in front of it, so that the solutions can name the right cells. */
  apply(result: DraftResult, mode: DraftMode): { offset: number; added: number }
}

/** What the teacher typed, or the sentence that says what is missing. The server checks the same again. */
export function readDraftRequest(values: { topic: string; level: string; exercises: string; notes: string }): DraftRequest | string {
  const topic = values.topic.trim()
  if (topic.length < DRAFT_LIMITS.topicMin) return `Say what the notebook is about, in at least ${DRAFT_LIMITS.topicMin} characters.`
  if (topic.length > DRAFT_LIMITS.topic) return `Say it in at most ${DRAFT_LIMITS.topic} characters.`
  if (!LEVELS.includes(values.level as Level)) return 'Choose the level of your students.'
  const exercises = Number(values.exercises)
  if (!Number.isInteger(exercises) || exercises < DRAFT_LIMITS.minExercises || exercises > DRAFT_LIMITS.maxExercises) {
    return `Choose from ${DRAFT_LIMITS.minExercises} to ${DRAFT_LIMITS.maxExercises} exercises.`
  }
  const notes = values.notes.trim()
  if (notes.length > DRAFT_LIMITS.notes) return `The other wishes can be at most ${DRAFT_LIMITS.notes} characters.`
  return { topic, level: values.level as Level, exercises, notes }
}

/** The solutions as one text, for copying and downloading. */
export function solutionsText(solutions: Array<{ cell: number; code: string }>, offset: number): string {
  return solutions.map((s) => `# Cell ${offset + s.cell}\n${s.code.replace(/\s+$/, '')}\n`).join('\n')
}

function drafts(n: number): string {
  return `${n} ${n === 1 ? 'draft' : 'drafts'}`
}

/** Resolves when the dialog is closed. */
export function openDraftDialog(options: DraftDialogOptions): Promise<void> {
  return new Promise((resolve) => {
    const titleId = uid('draft-title')
    const topic = field(
      'What should the notebook teach?',
      el('textarea', { rows: 4, maxLength: DRAFT_LIMITS.topic, required: true, spellcheck: true }),
      'For example: “Cosine similarity between word vectors, using NumPy only. Students compute it for a few word pairs.”',
    )
    const level = field('Your students', el('select', {}, LEVELS.map((value) => el('option', { value }, [LEVEL_LABELS[value]]))))
    const exercises = field(
      'Exercises',
      el('input', { type: 'number', min: String(DRAFT_LIMITS.minExercises), max: String(DRAFT_LIMITS.maxExercises), value: String(DRAFT_LIMITS.defaultExercises), inputMode: 'numeric' }),
      'Each exercise is a cell for students to complete and a check cell that tests it.',
    )
    const notes = field(
      'Anything else (optional)',
      el('textarea', { rows: 3, maxLength: DRAFT_LIMITS.notes, spellcheck: true }),
      'What students already know, data to use, what to leave out.',
    )

    const group = uid('draft-mode')
    const append = el('input', { type: 'radio', name: group, id: uid('draft-mode'), checked: true })
    const replace = el('input', { type: 'radio', name: group, id: uid('draft-mode') })
    const where = options.hasContent
      ? el('fieldset', { class: 'field choice' }, [
          el('legend', {}, ['Put the draft']),
          el('label', { htmlFor: append.id }, [append, ' after what is already in the notebook']),
          el('label', { htmlFor: replace.id }, [replace, ' in place of the notebook (you can undo it right after)']),
        ])
      : null

    const allowance = el('p', { class: 'field-help draft-allowance' }, ['Checking how many drafts you have left…'])
    allowance.setAttribute('role', 'status')
    const privacy = el('p', { class: 'field-help' }, [
      'What you type here is sent to an AI model to write the draft. Do not type names or other personal data of students. This site does not keep what you type or what comes back. ',
      link({ view: 'privacy' }, 'Privacy'),
      '.',
    ])
    const status = el('p', { class: 'form-status draft-status' })
    status.setAttribute('role', 'status')
    const error = messageBox('error')
    const write = el('button', { type: 'submit', class: 'button primary' }, ['Write the draft'])
    const cancel = el('button', { type: 'button', class: 'button' }, ['Cancel'])
    const buttons = el('div', { class: 'dialog-buttons' }, [cancel, write])
    const fields = el('fieldset', { class: 'draft-fields' }, [topic.row, level.row, exercises.row, notes.row, where])
    const form = el('form', { method: 'dialog', noValidate: true }, [
      el('h2', { id: titleId }, ['Draft with AI']),
      el('p', {}, ['Describe the notebook. The AI writes explanations, exercises with checks, and solutions that only you see. Always read the draft before students get it.']),
      fields,
      allowance,
      privacy,
      status,
      error,
      buttons,
    ])
    const dialog = el('dialog', { class: 'dialog draft-dialog' }, [form])
    dialog.setAttribute('aria-labelledby', titleId)

    let controller: AbortController | null = null
    let finished = false
    let plan: PlanState | null = null

    const close = () => {
      if (finished) return
      finished = true
      controller?.abort()
      dialog.close()
      dialog.remove()
      resolve()
    }
    const busy = (on: boolean) => {
      fields.disabled = on
      write.disabled = on || (plan !== null && plan.remaining === 0)
      status.textContent = on ? 'Writing the notebook… this can take a minute. Do not close the page.' : ''
    }
    const showAllowance = (state: PlanState) => {
      plan = state
      allowance.replaceChildren()
      if (state.remaining > 0) {
        allowance.append(state.plan === 'paid' ? `You have ${drafts(state.remaining)} left in this billing period.` : `You have ${drafts(state.remaining)} left of the ${state.limit} free ones.`)
        return
      }
      write.disabled = true
      const plans = link({ view: 'plan' }, 'See the plan')
      plans.addEventListener('click', close)
      allowance.append(state.plan === 'paid' ? 'You have used all drafts of this billing period. They come back when the period renews. ' : `You have used all ${state.limit} free drafts. `, plans, '.')
    }

    api.billing().then(
      (state) => {
        if (!finished) showAllowance(state)
      },
      () => {
        if (!finished) allowance.textContent = ''
      },
    )

    const showResult = (result: DraftResult, mode: DraftMode, placed: { offset: number; added: number }) => {
      const text = solutionsText(result.solutions, placed.offset)
      const copied = el('p', { class: 'form-status' })
      copied.setAttribute('role', 'status')
      const copy = el('button', { type: 'button', class: 'button' }, ['Copy solutions'])
      copy.addEventListener('click', () => {
        navigator.clipboard.writeText(text).then(
          () => (copied.textContent = 'Copied.'),
          () => (copied.textContent = 'Copying did not work here. Select the text above and copy it.'),
        )
      })
      const download = el('button', { type: 'button', class: 'button' }, ['Download solutions'])
      download.addEventListener('click', () => downloadBlob(new Blob([text], { type: 'text/plain' }), 'solutions.txt'))
      const done = el('button', { type: 'button', class: 'button primary' }, ['Close'])
      done.addEventListener('click', close)
      const left = result.state.remaining
      form.replaceChildren(
        el('h2', { id: titleId }, ['Your draft is ready']),
        el('p', {}, [
          `${placed.added} cells were ${mode === 'append' && placed.offset > 0 ? 'added to the end of' : 'put into'} the notebook. Read all of it, run it and check the checks before you publish the assignment: the AI can make mistakes.`,
        ]),
        el('h3', { class: 'draft-solutions-title' }, ['Solutions (only you see these)']),
        el('p', {}, ['They are not in the notebook and are stored nowhere. Copy or download them now: when you close this window they are gone.']),
        result.solutions.length > 0
          ? el('pre', { class: 'draft-solutions', tabIndex: 0 }, [el('code', {}, [text])])
          : el('p', {}, ['The AI wrote no solutions for this draft.']),
        copied,
        el('p', { class: 'field-help' }, [left === 0 ? 'That was your last draft.' : `You have ${drafts(left)} left${result.state.plan === 'paid' ? ' in this billing period' : ''}.`]),
        el('div', { class: 'dialog-buttons' }, [copy, download, done]),
      )
      done.focus()
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault()
      error.textContent = ''
      const request = readDraftRequest({ topic: topic.input.value, level: level.input.value, exercises: exercises.input.value, notes: notes.input.value })
      if (typeof request === 'string') {
        error.textContent = request
        ;(request.startsWith('Say') ? topic.input : request.startsWith('Choose from') ? exercises.input : notes.input).focus()
        return
      }
      const mode: DraftMode = options.hasContent && replace.checked ? 'replace' : 'append'
      const mine = new AbortController()
      controller = mine
      busy(true)
      api.draft(options.assignmentId, request, mine.signal).then(
        (result) => {
          if (finished || mine.signal.aborted) return
          controller = null
          let placed: { offset: number; added: number }
          try {
            placed = options.apply(result, mode)
          } catch (err) {
            busy(false)
            error.textContent = `The draft came back but could not be put into the notebook (${errorText(err)}). Nothing in your notebook was changed.`
            return
          }
          showResult(result, mode, placed)
        },
        (err: unknown) => {
          if (finished || mine.signal.aborted) return
          controller = null
          busy(false)
          error.textContent = errorText(err)
          if (err instanceof ApiError && err.status === 402) void api.billing().then(showAllowance, () => undefined)
          fields.querySelector('textarea')?.focus()
        },
      )
    })
    cancel.addEventListener('click', close)
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      close()
    })
    document.body.append(dialog)
    dialog.showModal()
    topic.input.focus()
  })
}
