import { describe, expect, it } from 'vitest'
import { ASSISTANT_LIMITS, readEdits, type Edit } from '../../shared/assistant.ts'
import { CHECK_TAG, hasTag, newCell, setTag, type Cell, type Notebook } from '../notebook/ipynb.ts'
import { applyEdits, cellResult, cellsForAssistant, describeApplied } from './apply.ts'

function cell(id: string, type: 'code' | 'markdown', source: string, extra: Partial<Cell> = {}): Cell {
  return { ...newCell(type, source), id, ...extra }
}

function notebook(cells: Cell[]): Notebook {
  return { cells, metadata: {}, nbformat_minor: 5, extra: {} }
}

const sources = (nb: Notebook) => nb.cells.map((c) => c.source)

describe('what the assistant is shown', () => {
  it('lists code and Markdown cells with what they did when they last ran', () => {
    const check = cell('check', 'code', 'assert x == 1, "Set x."', { execution_count: 2, outputs: [{ output_type: 'error', ename: 'AssertionError', evalue: 'Set x.', traceback: [] }] })
    setTag(check, CHECK_TAG, true)
    const passed = cell('ok', 'code', 'assert True', { execution_count: 3 })
    setTag(passed, CHECK_TAG, true)
    const nb = notebook([
      cell('intro', 'markdown', '# Title'),
      cell('printed', 'code', 'print("hi")', { execution_count: 1, outputs: [{ output_type: 'stream', name: 'stdout', text: 'hi\n' }] }),
      cell('broken', 'code', '1/0', { execution_count: 4, outputs: [{ output_type: 'error', ename: 'ZeroDivisionError', evalue: 'division by zero', traceback: [] }] }),
      check,
      passed,
      { ...newCell('raw', 'raw text'), id: 'raw1' },
      cell('fresh', 'code', 'y = 2'),
    ])
    expect(cellsForAssistant(nb)).toEqual([
      { id: 'intro', type: 'markdown', check: false, source: '# Title', result: '' },
      { id: 'printed', type: 'code', check: false, source: 'print("hi")', result: 'Printed: hi' },
      { id: 'broken', type: 'code', check: false, source: '1/0', result: 'Error: ZeroDivisionError: division by zero' },
      { id: 'check', type: 'code', check: true, source: 'assert x == 1, "Set x."', result: 'Check failed: Set x.' },
      { id: 'ok', type: 'code', check: true, source: 'assert True', result: 'Check passed' },
      { id: 'fresh', type: 'code', check: false, source: 'y = 2', result: '' },
    ])
    expect(cellResult(cell('quiet', 'code', 'x = 1', { execution_count: 1 }))).toBe('Ran without an error')
  })

  it('treats a new, empty notebook as no cells, and refuses one that is too large', () => {
    expect(cellsForAssistant(notebook([cell('only', 'code', '  ')]))).toEqual([])
    expect(typeof cellsForAssistant(notebook([cell('long', 'code', 'x'.repeat(ASSISTANT_LIMITS.source + 1))]))).toBe('string')
    expect(typeof cellsForAssistant(notebook(Array.from({ length: ASSISTANT_LIMITS.cells + 1 }, (_, i) => cell(`c${i}`, 'code', 'x'))))).toBe('string')
    expect(typeof cellsForAssistant(notebook(Array.from({ length: 11 }, (_, i) => cell(`c${i}`, 'code', 'x'.repeat(ASSISTANT_LIMITS.source)))))).toBe('string')
  })

  it('keeps a long result within the limit the server accepts', () => {
    const long = cell('long', 'code', 'print(x)', { execution_count: 1, outputs: [{ output_type: 'stream', name: 'stdout', text: 'word '.repeat(2000) }] })
    expect(cellResult(long).length).toBeLessThanOrEqual(ASSISTANT_LIMITS.result)
  })
})

describe('making the edits', () => {
  const start = () => notebook([cell('a', 'markdown', '# A'), cell('b', 'code', 'b = 1', { execution_count: 1, outputs: [{ output_type: 'stream', name: 'stdout', text: '1' }] }), cell('c', 'code', 'c = 1')])
  const edits = (raw: unknown[]): Edit[] => readEdits(raw).edits

  it('adds cells at the start, the end and after a cell, with new ids', () => {
    const before = start()
    const applied = applyEdits(
      before,
      edits([
        { op: 'add', after: 'a', cells: [{ type: 'code', source: 'after a' }, { type: 'code', source: 'assert b', check: true }] },
        { op: 'add', after: 'start', cells: [{ type: 'markdown', source: 'first' }] },
        { op: 'add', cells: [{ type: 'markdown', source: 'last' }] },
      ]),
    )
    expect(sources(applied.notebook)).toEqual(['first', '# A', 'after a', 'assert b', 'b = 1', 'c = 1', 'last'])
    expect(applied).toMatchObject({ added: 4, skipped: 0 })
    expect(hasTag(applied.notebook.cells[3], CHECK_TAG)).toBe(true)
    expect(hasTag(applied.notebook.cells[2], CHECK_TAG)).toBe(false)
    expect(new Set(applied.notebook.cells.map((c) => c.id)).size).toBe(7)
    // The notebook that was passed in is untouched: that is what "Undo" goes back to.
    expect(sources(before)).toEqual(['# A', 'b = 1', 'c = 1'])
  })

  it('replaces, deletes and moves cells by id', () => {
    const applied = applyEdits(
      start(),
      edits([
        { op: 'replace', id: 'b', source: 'b = 2', check: true },
        { op: 'replace', id: 'a', source: 'x = 0', type: 'code' },
        { op: 'move', id: 'c', after: 'start' },
        { op: 'delete', ids: ['a'] },
      ]),
    )
    expect(sources(applied.notebook)).toEqual(['c = 1', 'b = 2'])
    const b = applied.notebook.cells[1]
    expect([b.outputs, b.execution_count, hasTag(b, CHECK_TAG)]).toEqual([[], null, true])
    expect(applied).toMatchObject({ replaced: 2, moved: 1, deleted: 1, skipped: 0 })
  })

  it('skips an edit that names a cell that is not there, and makes the rest', () => {
    const applied = applyEdits(
      start(),
      edits([
        { op: 'replace', id: 'nope', source: 'x' },
        { op: 'add', after: 'nope', cells: [{ type: 'code', source: 'x' }] },
        { op: 'move', id: 'a', after: 'a' },
        { op: 'delete', ids: ['nope'] },
        { op: 'replace', id: 'c', source: 'c = 3' },
      ]),
    )
    expect(sources(applied.notebook)).toEqual(['# A', 'b = 1', 'c = 3'])
    expect(applied).toMatchObject({ replaced: 1, skipped: 4 })
  })

  it('replaces the whole notebook after "clear", and fills an empty notebook in place of its blank cell', () => {
    const cleared = applyEdits(start(), edits([{ op: 'clear' }, { op: 'add', cells: [{ type: 'markdown', source: '# New' }] }]))
    expect(sources(cleared.notebook)).toEqual(['# New'])
    expect(cleared).toMatchObject({ deleted: 3, added: 1 })
    const filled = applyEdits(notebook([cell('blank', 'code', '')]), edits([{ op: 'add', cells: [{ type: 'markdown', source: '# New' }, { type: 'code', source: 'x = 1' }] }]))
    expect(sources(filled.notebook)).toEqual(['# New', 'x = 1'])
  })

  it('never makes a Markdown cell a check', () => {
    const applied = applyEdits(start(), edits([{ op: 'replace', id: 'b', source: 'text', type: 'markdown', check: true }]))
    expect(applied.notebook.cells[1].cell_type).toBe('markdown')
    expect(hasTag(applied.notebook.cells[1], CHECK_TAG)).toBe(false)
  })

  it('says what was done', () => {
    expect(describeApplied({ added: 3, replaced: 1, deleted: 0, moved: 0, skipped: 0 })).toBe('3 cells added, 1 cell changed')
    expect(describeApplied({ added: 0, replaced: 0, deleted: 2, moved: 1, skipped: 1 })).toBe('2 cells removed, 1 cell moved, 1 edit could not be made (the cell was not found)')
    expect(describeApplied({ added: 0, replaced: 0, deleted: 0, moved: 0, skipped: 0 })).toBe('')
  })
})

describe('the vocabulary', () => {
  it('drops everything that is not one of the five edits', () => {
    const { edits, dropped } = readEdits([
      { op: 'add', cells: [{ type: 'code', source: 'x' }] },
      { op: 'add', cells: [] },
      { op: 'add', cells: [{ type: 'raw', source: 'x' }] },
      { op: 'add', after: 'not an id!', cells: [{ type: 'code', source: 'x' }] },
      { op: 'replace', id: 'a' },
      { op: 'replace', id: 'a', source: 'x', type: 'html' },
      { op: 'delete' },
      { op: 'delete', id: 'a' },
      { op: 'move', id: 'a' },
      { op: 'fetch', url: 'https://example.com' },
      'clear',
      null,
      { op: 'clear', extra: true },
    ])
    expect(edits).toEqual([{ op: 'add', place: { at: 'end' }, cells: [{ type: 'code', source: 'x', check: false }] }, { op: 'delete', ids: ['a'] }, { op: 'clear' }])
    expect(dropped).toBe(10)
    expect(readEdits('nonsense')).toEqual({ edits: [], dropped: 1 })
    expect(readEdits(undefined)).toEqual({ edits: [], dropped: 0 })
  })

  it('caps how many cells one reply may add', () => {
    const many = Array.from({ length: ASSISTANT_LIMITS.added }, () => ({ type: 'code', source: 'x' }))
    const { edits, dropped } = readEdits([{ op: 'add', cells: many }, { op: 'add', cells: [{ type: 'code', source: 'one too many' }] }])
    expect(edits).toHaveLength(1)
    expect(dropped).toBe(1)
  })
})
