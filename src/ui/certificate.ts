/** Making a certificate: the name that goes on it, and the way to its page. */
import { CERTIFICATE_NAME } from '../../shared/exam.ts'
import { api } from '../api.ts'
import { navigate } from '../router.ts'
import { currentUser } from '../session.ts'
import { el, field, messageBox } from './dom.ts'

/** A small form. `name` is what it starts with. When it is made, the certificate opens, or `done` is called instead. */
export function certificateForm(subject: string, label = 'Make the certificate', name = currentUser()?.name ?? '', done?: () => void): HTMLFormElement {
  const input = el('input', { type: 'text', value: name, maxLength: CERTIFICATE_NAME.max, minLength: CERTIFICATE_NAME.min, required: true, autocomplete: 'name' })
  const submit = el('button', { type: 'submit', class: 'button primary' }, [label])
  const message = messageBox()
  const form = el('form', { class: 'certificate-form' }, [field('Name on the certificate', input).row, submit, message])
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    submit.disabled = true
    message.textContent = ''
    api.makeCertificate(subject, input.value).then(
      ({ certificate }) => {
        submit.disabled = false
        if (done) done()
        else if (form.isConnected) navigate({ view: 'certificate', id: certificate.id })
      },
      (error: unknown) => {
        submit.disabled = false
        message.textContent = error instanceof Error ? error.message : 'That did not work.'
      },
    )
  })
  return form
}
