/** Python's error messages in plain words (/errors): what each means, and code that raises it next to the same code put right. */
import { findLesson } from '../learn/content.ts'
import { ERROR_GUIDES, guideFor } from '../learn/errors.ts'
import { link } from '../router.ts'
import { el, uid } from '../ui/dom.ts'
import type { View } from './notebook.ts'

/** The guide for a pasted message: the last error name in it. */
export function guideInText(text: string) {
  const names = text.match(/\b[A-Z][A-Za-z]*Error\b/g) ?? []
  for (const name of names.reverse()) {
    const guide = guideFor(name)
    if (guide) return guide
  }
  return null
}

export class ErrorsView implements View {
  readonly root = el('main', { class: 'page errors-page', id: 'main' })

  constructor() {
    document.title = 'Python errors explained · Mind to Code'
    const input = el('input', { type: 'text', id: uid('error'), class: 'learn-search-input', autocomplete: 'off', placeholder: "NameError: name 'price' is not defined" })
    const none = el('p', { class: 'learn-none', hidden: true }, ['No guide for that one. Read its last line aloud: it usually names the value that caused it.'])
    const entries = ERROR_GUIDES.map((guide) => {
      const lesson = findLesson(guide.lesson)
      const code = (title: string, source: string, className: string) => el('figure', { class: className }, [el('figcaption', {}, [title]), el('pre', {}, [el('code', {}, [source])])])
      const entry = el('section', { class: 'error-guide', id: guide.name.toLowerCase() }, [
        el('h2', {}, [guide.name]),
        el('p', {}, [guide.means]),
        el('div', { class: 'error-codes' }, [code('Stops', guide.bad, 'is-bad'), code('Works', guide.good, 'is-good')]),
        el('p', { class: 'error-message' }, [guide.message]),
        el('p', {}, [el('strong', {}, ['What to check: ']), guide.fix]),
        lesson ? el('p', { class: 'bench-lesson' }, ['Practise it in ', link({ view: 'lesson', slug: lesson.slug }, lesson.title)]) : null,
      ])
      return { guide, entry }
    })
    input.addEventListener('input', () => {
      const text = input.value.trim()
      const exact = guideInText(text)
      let shown = 0
      for (const { guide, entry } of entries) {
        entry.hidden = text !== '' && (exact ? guide !== exact : !guide.name.toLowerCase().includes(text.toLowerCase()))
        if (!entry.hidden) shown += 1
      }
      none.hidden = shown > 0
    })
    const label = el('label', { htmlFor: input.id }, ['Paste the last line of your error'])
    this.root.append(
      el('h1', {}, ['Python errors explained']),
      el('p', { class: 'learn-lead' }, ['An error message is read from the bottom: the last line has the name of the error and what went wrong, and above it is the line of your code where it happened.']),
      el('div', { class: 'field error-search' }, [label, input]),
      none,
      ...entries.map(({ entry }) => entry),
    )
    const wanted = window.location.hash.slice(1)
    if (wanted) requestAnimationFrame(() => document.getElementById(wanted)?.scrollIntoView())
  }

  destroy(): void {
    this.root.remove()
  }
}
