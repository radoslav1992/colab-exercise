/**
 * The page's side of the assistant's edits (shared/assistant.ts): what of a notebook the model is
 * shown, and how the edits it sends back are made. Edits are made on a copy, in order, and the
 * result replaces the notebook in one step, so one "Undo" takes all of a reply back.
 */
import { ASSISTANT_LIMITS, CELL_ID, type AssistantCell, type Edit, type Place } from '../../shared/assistant.ts'
import { MAX_NOTEBOOK_CELLS } from '../../shared/limits.ts'
import { CHECK_TAG, hasTag, newCell, setTag, type Cell, type ErrorOutput, type Notebook } from '../notebook/ipynb.ts'

/** What happened when a cell last ran, in a few words, so that the assistant can repair what it wrote. */
export function cellResult(cell: Cell): string {
  if (cell.cell_type !== 'code' || cell.execution_count === null) return ''
  const error = cell.outputs.find((output): output is ErrorOutput => output.output_type === 'error')
  const short = (text: string) => text.replace(/\s+/g, ' ').trim().slice(-ASSISTANT_LIMITS.result + 40)
  if (hasTag(cell, CHECK_TAG)) return error ? short(`Check failed: ${error.evalue || error.ename}`) : 'Check passed'
  if (error) return short(`Error: ${error.ename}: ${error.evalue}`)
  const printed = cell.outputs.flatMap((output) => (output.output_type === 'stream' ? [output.text] : [])).join('')
  return printed.trim() ? short(`Printed: ${printed}`) : 'Ran without an error'
}

/**
 * The notebook's cells as the assistant is shown them, or a sentence that says why the notebook
 * cannot be sent. Raw cells are left out: the assistant cannot change them.
 */
export function cellsForAssistant(notebook: Notebook): AssistantCell[] | string {
  const cells: AssistantCell[] = []
  let total = 0
  for (const cell of notebook.cells) {
    if (cell.cell_type === 'raw' || !CELL_ID.test(cell.id)) continue
    if (cell.source.length > ASSISTANT_LIMITS.source) return `One cell has more than ${ASSISTANT_LIMITS.source.toLocaleString('en')} characters, which is too long for the assistant. Shorten or split it first.`
    total += cell.source.length
    cells.push({ id: cell.id, type: cell.cell_type, check: cell.cell_type === 'code' && hasTag(cell, CHECK_TAG), source: cell.source, result: cellResult(cell) })
  }
  if (cells.length > ASSISTANT_LIMITS.cells) return `This notebook has more than ${ASSISTANT_LIMITS.cells} cells, which is too many for the assistant.`
  if (total > ASSISTANT_LIMITS.total) return 'This notebook is too long for the assistant. Remove some cells first.'
  // A notebook that holds nothing yet is an empty one to the assistant.
  return cells.length === 1 && cells[0].source.trim() === '' ? [] : cells
}

export interface Applied {
  notebook: Notebook
  added: number
  replaced: number
  deleted: number
  moved: number
  /** Edits that could not be made: they named a cell that is not there. */
  skipped: number
}

/** The edits made on a copy of the notebook. The notebook that is passed in stays as it is. */
export function applyEdits(notebook: Notebook, edits: Edit[]): Applied {
  const copy: Notebook = { ...notebook, cells: notebook.cells.map((cell) => ({ ...cell, outputs: [...cell.outputs] })) }
  const result: Applied = { notebook: copy, added: 0, replaced: 0, deleted: 0, moved: 0, skipped: 0 }
  // A notebook that was only the one empty cell every new notebook has: what is built goes in its place.
  const blank = copy.cells.length === 1 && copy.cells[0].source.trim() === '' && copy.cells[0].outputs.length === 0 ? copy.cells[0].id : null
  const taken = new Set(copy.cells.map((cell) => cell.id))
  const indexOf = (id: string) => copy.cells.findIndex((cell) => cell.id === id)
  /** The index at which a cell placed there goes, or -1 if the cell it should follow is not there. */
  const indexFor = (place: Place): number => {
    if ('at' in place) return place.at === 'start' ? 0 : copy.cells.length
    const index = indexOf(place.after)
    return index < 0 ? -1 : index + 1
  }

  for (const edit of edits) {
    switch (edit.op) {
      case 'add': {
        const at = indexFor(edit.place)
        if (at < 0 || copy.cells.length + edit.cells.length > MAX_NOTEBOOK_CELLS) {
          result.skipped += 1
          break
        }
        const cells = edit.cells.map((wanted) => {
          const cell = newCell(wanted.type, wanted.source, taken)
          taken.add(cell.id)
          if (wanted.check) setTag(cell, CHECK_TAG, true)
          return cell
        })
        copy.cells.splice(at, 0, ...cells)
        result.added += cells.length
        break
      }
      case 'replace': {
        const cell = copy.cells[indexOf(edit.id)]
        if (!cell) {
          result.skipped += 1
          break
        }
        cell.source = edit.source
        if (edit.type) cell.cell_type = edit.type
        if (cell.cell_type !== 'code') setTag(cell, CHECK_TAG, false)
        else if (edit.check !== undefined) setTag(cell, CHECK_TAG, edit.check)
        // What the old text printed says nothing about the new one.
        cell.outputs = []
        cell.execution_count = null
        result.replaced += 1
        break
      }
      case 'delete': {
        const before = copy.cells.length
        copy.cells = copy.cells.filter((cell) => !edit.ids.includes(cell.id))
        const gone = before - copy.cells.length
        result.deleted += gone
        if (gone === 0) result.skipped += 1
        break
      }
      case 'move': {
        const from = indexOf(edit.id)
        if (from < 0 || ('after' in edit.place && (edit.place.after === edit.id || indexOf(edit.place.after) < 0))) {
          result.skipped += 1
          break
        }
        const [cell] = copy.cells.splice(from, 1)
        copy.cells.splice(indexFor(edit.place), 0, cell)
        result.moved += 1
        break
      }
      case 'clear':
        result.deleted += copy.cells.filter((cell) => cell.id !== blank).length
        copy.cells = []
        break
    }
  }
  if (blank && result.added > 0) {
    const index = indexOf(blank)
    if (index >= 0 && copy.cells[index].source.trim() === '') copy.cells.splice(index, 1)
  }
  return result
}

/** "3 cells added, 1 changed", for the line under a reply and for the note the assistant gets next time. */
export function describeApplied(applied: Pick<Applied, 'added' | 'replaced' | 'deleted' | 'moved' | 'skipped'>): string {
  const cells = (n: number) => `${n} ${n === 1 ? 'cell' : 'cells'}`
  const parts = [
    applied.added ? `${cells(applied.added)} added` : '',
    applied.replaced ? `${cells(applied.replaced)} changed` : '',
    applied.deleted ? `${cells(applied.deleted)} removed` : '',
    applied.moved ? `${cells(applied.moved)} moved` : '',
    applied.skipped ? `${applied.skipped} ${applied.skipped === 1 ? 'edit' : 'edits'} could not be made (the cell was not found)` : '',
  ].filter(Boolean)
  return parts.join(', ')
}
