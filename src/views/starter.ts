/** The teacher edits an assignment's starter notebook in the normal editor; it is saved on the server as they type. */
import { api, type DraftResult, type User } from '../api.ts'
import { newCellId, notebookFromObject, type Notebook } from '../notebook/ipynb.ts'
import { link } from '../router.ts'
import { siteConfig } from '../session.ts'
import { remoteKey } from '../storage.ts'
import { el } from '../ui/dom.ts'
import { openDraftDialog, type DraftMode } from './draft.ts'
import type { View } from './notebook.ts'
import { RemoteNotebook } from './remote.ts'

/** Whether somebody has written anything in the notebook: a new one is a single empty cell. */
function hasContent(notebook: Notebook): boolean {
  return notebook.cells.some((cell) => cell.source.trim() !== '')
}

export class StarterView implements View {
  readonly root: HTMLElement
  private readonly remote: RemoteNotebook
  private readonly title = el('h1', {}, ['Starter notebook'])
  private readonly note = el('p', { class: 'panel-meta' })
  private readonly crumbs = el('p', { class: 'crumbs' })
  /** Only where the site has AI drafts set up. Off until the notebook is loaded: a draft goes into the notebook that is on the page. */
  private readonly draftButton: HTMLButtonElement | null

  constructor(
    user: User,
    private readonly assignmentId: string,
  ) {
    const panel = el('section', { class: 'assignment-panel' }, [this.crumbs, el('div', { class: 'panel-head' }, [this.title]), this.note])
    panel.setAttribute('aria-label', 'Starter notebook')
    this.draftButton = siteConfig().ai ? el('button', { type: 'button', class: 'button', disabled: true }, ['Draft with AI']) : null
    this.draftButton?.addEventListener('click', () => void this.draft())
    this.remote = new RemoteNotebook(
      {
        key: remoteKey('starter', user.id, assignmentId),
        load: async () => {
          const starter = await api.starter(assignmentId)
          this.describe(starter.title, starter.state, starter.courseId)
          return starter
        },
        save: (text, version, name) => api.saveStarter(assignmentId, text, version, name),
        reader: 'students see',
      },
      {
        heading: 'Starter notebook',
        panel,
        canOpenFiles: true,
        savedWhere: 'The starter is saved on the server while you type.',
        actions: this.draftButton ? [this.draftButton] : [],
      },
    )
    this.root = this.remote.view.root
  }

  private describe(title: string, state: string, courseId: string): void {
    document.title = `Starter: ${title} · Notebook Lab`
    this.title.textContent = `Starter notebook: ${title}`
    this.crumbs.replaceChildren(
      link({ view: 'courses' }, 'My courses'),
      ' › ',
      link({ view: 'course', id: courseId }, 'Course'),
      ' › ',
      link({ view: 'assignment', id: this.assignmentId }, title),
    )
    this.note.textContent =
      state === 'draft'
        ? 'Each student gets their own copy of this notebook when they first open the assignment. Leave the solutions out: students receive exactly what is here.'
        : 'This assignment is published. Changes here reach only students who have not opened the assignment yet; everybody else keeps the copy they already have.'
  }

  private async draft(): Promise<void> {
    const button = this.draftButton
    if (!button) return
    button.disabled = true
    try {
      await openDraftDialog({
        assignmentId: this.assignmentId,
        hasContent: hasContent(this.remote.view.current),
        apply: (result, mode) => this.apply(result, mode),
      })
    } finally {
      button.disabled = false
    }
  }

  /** Put an AI draft into the notebook on the page; the autosave stores it. The previous notebook comes back with "Undo". */
  private apply(result: DraftResult, mode: DraftMode): { offset: number; added: number } {
    const view = this.remote.view
    const before = structuredClone(view.current)
    const beforeName = view.fileName
    const drafted = notebookFromObject(result.notebook)
    const filled = hasContent(before)
    let next = drafted
    let offset = 0
    if (filled && mode === 'append') {
      // The draft's cells get ids of their own, so that adding two drafts never repeats an id.
      const taken = new Set(before.cells.map((cell) => cell.id))
      const cells = drafted.cells.map((cell) => {
        const id = taken.has(cell.id) ? newCellId(taken) : cell.id
        taken.add(id)
        return { ...cell, id }
      })
      next = { ...before, cells: [...before.cells, ...cells] }
      offset = before.cells.length
    }
    view.show(next, filled ? beforeName : result.name)
    view.changed()
    view.notify(
      'The AI draft is in the notebook. Read it before you publish the assignment.',
      [
        {
          label: 'Undo',
          run: () => {
            view.show(before, beforeName)
            view.changed()
          },
        },
      ],
      true,
    )
    return { offset, added: drafted.cells.length }
  }

  async start(): Promise<void> {
    await this.remote.start()
    if (this.draftButton) this.draftButton.disabled = false
  }

  destroy(): void {
    this.remote.destroy()
  }
}
