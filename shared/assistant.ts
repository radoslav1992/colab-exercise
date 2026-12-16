/**
 * The assistant at /assistant: it helps a teacher build a notebook or an assignment by talking.
 * This file is what the page and the server agree on: what the page sends, what the server
 * answers, and the few edits the model may ask for. The model never touches the notebook: it
 * names edits from this vocabulary, the server drops whatever is not in it (`readEdits`), and the
 * page makes the rest as one step that can be undone (src/assistant/apply.ts).
 */
import { LIMITS } from './limits.ts'

export const ASSISTANT_LIMITS = {
  /** Characters in one message from the teacher. */
  message: 2_000,
  /** Earlier messages sent along with a new one. */
  history: 12,
  /** Characters of the assistant's words in one reply. */
  reply: 2_000,
  /** Cells of the notebook that is sent. A larger notebook is not sent at all. */
  cells: 200,
  /** Characters in one cell's source. */
  source: 20_000,
  /** Characters of all sources together. */
  total: 200_000,
  /** Characters of what one cell last printed, or of its error: the end of it. */
  result: 400,
  /** Edits in one reply. */
  edits: 80,
  /** Cells one reply may add. */
  added: 120,
} as const

/** Messages an account may send in a day unless the server is set up otherwise. */
export const ASSISTANT_PER_USER = 10
/** Messages the assistant answers in a day for everyone together, unless set up otherwise. */
export const ASSISTANT_PER_DAY = 150

export type AssistantCellType = 'code' | 'markdown'

/** One cell of the notebook as the model sees it. */
export interface AssistantCell {
  id: string
  type: AssistantCellType
  /** A check cell: a code cell with the tag `check`, which shows "Check passed" or "Check failed". */
  check: boolean
  source: string
  /** What happened when the cell last ran, in a few words, or ''. */
  result: string
}

export interface AssistantMessage {
  role: 'user' | 'assistant'
  text: string
}

export interface AssistantAsk {
  cells: AssistantCell[]
  /** The conversation, oldest first. The last message is the teacher's new one. */
  messages: AssistantMessage[]
}

/** A cell the model wants added. */
export interface NewCell {
  type: AssistantCellType
  source: string
  check: boolean
}

/** Where a cell goes: after the cell with this id, or at one end of the notebook. */
export type Place = { after: string } | { at: 'start' | 'end' }

export type Edit =
  | { op: 'add'; place: Place; cells: NewCell[] }
  | { op: 'replace'; id: string; source: string; type?: AssistantCellType; check?: boolean }
  | { op: 'delete'; ids: string[] }
  | { op: 'move'; id: string; place: Place }
  | { op: 'clear' }

/** What the assistant proposes for the assignment the notebook is for: it fills in the form, and the teacher decides. */
export interface AssignmentDraft {
  title: string
  /** Markdown. */
  instructions: string
  points: number | null
}

export interface AssistantStatus {
  enabled: boolean
  signedIn: boolean
  /** Messages an account gets in a day. */
  limit: number
  left: number
}

export interface AssistantReply {
  /** Markdown. */
  say: string
  edits: Edit[]
  assignment?: AssignmentDraft
  left: number
}

/** A cell's id as notebooks have them (nbformat 4.5): letters, digits, "-" and "_". */
export const CELL_ID = /^[A-Za-z0-9_-]{1,64}$/

const record = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const cellType = (v: unknown): AssistantCellType | null => (v === 'code' || v === 'markdown' ? v : null)
const cellId = (v: unknown): string | null => (typeof v === 'string' && CELL_ID.test(v) ? v : null)

/** Source text as it is stored: Unix line ends, no NUL. Null if it is not text or too long. */
function sourceText(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const text = v.replace(/\r\n?/g, '\n').replaceAll('\u0000', '')
  return text.length <= ASSISTANT_LIMITS.source ? text : null
}

function readPlace(raw: Record<string, unknown>): Place | null {
  // "after" is a cell's id, or the words "start" and "end" (an id can never be "start": the page makes ids of its own).
  if (raw.after === 'start' || raw.after === 'end') return { at: raw.after }
  const after = cellId(raw.after)
  if (after) return { after }
  return raw.after === undefined ? { at: 'end' } : null
}

function readNewCell(raw: unknown): NewCell | null {
  const r = record(raw)
  const type = r && cellType(r.type)
  const source = r && sourceText(r.source)
  if (!r || !type || source === null || source === undefined) return null
  // Only code can be a check.
  return { type, source, check: type === 'code' && r.check === true }
}

function readEdit(raw: unknown, budget: { added: number }): Edit | null {
  const r = record(raw)
  if (!r) return null
  switch (r.op) {
    case 'add': {
      const place = readPlace(r)
      if (!place || !Array.isArray(r.cells) || r.cells.length === 0) return null
      const cells: NewCell[] = []
      for (const item of r.cells as unknown[]) {
        const cell = readNewCell(item)
        if (!cell) return null
        cells.push(cell)
      }
      budget.added -= cells.length
      return budget.added < 0 ? null : { op: 'add', place, cells }
    }
    case 'replace': {
      const id = cellId(r.id)
      const source = sourceText(r.source)
      if (!id || source === null) return null
      const type = r.type === undefined ? undefined : cellType(r.type)
      if (type === null || (r.check !== undefined && typeof r.check !== 'boolean')) return null
      return { op: 'replace', id, source, ...(type && { type }), ...(typeof r.check === 'boolean' && { check: r.check }) }
    }
    case 'delete': {
      const list = Array.isArray(r.ids) ? (r.ids as unknown[]) : r.id !== undefined ? [r.id] : []
      const ids = list.map(cellId)
      if (ids.length === 0 || ids.length > ASSISTANT_LIMITS.cells || ids.some((id) => id === null)) return null
      return { op: 'delete', ids: ids as string[] }
    }
    case 'move': {
      const id = cellId(r.id)
      const place = r.after === undefined ? null : readPlace(r)
      return id && place ? { op: 'move', id, place } : null
    }
    case 'clear':
      return { op: 'clear' }
    default:
      return null
  }
}

/**
 * The edits in a reply that are in the vocabulary, in order, and how many were dropped because
 * they are not. Whatever the model writes, only these shapes reach the page.
 */
export function readEdits(raw: unknown): { edits: Edit[]; dropped: number } {
  if (!Array.isArray(raw)) return { edits: [], dropped: raw === undefined || raw === null ? 0 : 1 }
  const budget = { added: ASSISTANT_LIMITS.added }
  const edits: Edit[] = []
  let dropped = 0
  for (const item of raw as unknown[]) {
    const edit = edits.length < ASSISTANT_LIMITS.edits ? readEdit(item, budget) : null
    if (edit) edits.push(edit)
    else dropped += 1
  }
  return { edits, dropped }
}

/** What the assistant proposes for the assignment, cut to what the assignment's own form accepts, or undefined. */
export function readAssignmentDraft(raw: unknown): AssignmentDraft | undefined {
  const r = record(raw)
  if (!r) return undefined
  // eslint-disable-next-line no-control-regex
  const title = typeof r.title === 'string' ? r.title.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, LIMITS.title) : ''
  const instructions =
    typeof r.instructions === 'string'
      ? r.instructions
          .replace(/\r\n?/g, '\n')
          // eslint-disable-next-line no-control-regex
          .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, '')
          .trim()
          .slice(0, LIMITS.instructions)
      : ''
  const points = typeof r.points === 'number' && Number.isFinite(r.points) && r.points >= 0 && r.points <= LIMITS.maxPoints ? Math.round(r.points * 100) / 100 : null
  return title || instructions ? { title, instructions, points } : undefined
}
