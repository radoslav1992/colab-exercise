/**
 * Tasks: "write a function" exercises that stand on their own, outside a lesson. The daily puzzle,
 * the skills test and the exams are made of them. A task gives the function's name and what it
 * should return, and it is checked by calling the learner's function with several inputs, so any
 * code that works counts.
 *
 * The files are in /tasks (Markdown, read by `parseTasks`):
 *
 *   ## share                                the task's id
 *   title: Split the bill
 *   level: Beginner
 *   lesson: functions                       the lesson that teaches it
 *   def: share(bill, people)                the function to write
 *   gives: 12.5                             what the first case returns, as Python
 *
 *   What to do, as Markdown.
 *
 *   ```python solution … ```                one way to do it
 *   ```python cases … ```                   one call per line: its arguments, as Python
 *   - hint: …                               daily puzzles only
 *   > why: …                                daily puzzles only
 *
 * tests/python/test_tasks.py runs every solution, and holds each task to its example.
 */
import type { Level } from '../src/learn/types.ts'

export interface TaskInfo {
  id: string
  title: string
  level: Level
  /** The slug of the lesson that teaches it. */
  lesson: string
}

/** A task as somebody who works on it sees it: nothing here gives the answer away. */
export interface OpenTask extends TaskInfo {
  /** Markdown. */
  text: string
  /** The function to write, as in "share(bill, people)". */
  def: string
  /** What the first case returns, as Python writes it. */
  gives: string
  /** Python source, one call's arguments per entry. */
  cases: string[]
}

export interface Task extends OpenTask {
  solution: string
  hints: string[]
  why: string
}

const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced']

/** The name of the function a task asks for. */
export const functionName = (task: Pick<OpenTask, 'def'>): string => task.def.slice(0, task.def.indexOf('('))

/** The first case as a call: "share(50, 4)". */
export const exampleCall = (task: Pick<OpenTask, 'def' | 'cases'>): string => `${functionName(task)}(${task.cases[0]})`

/** What the editor holds at first: the function with a gap, and a call that prints the example. */
export const starterOf = (task: Pick<OpenTask, 'def' | 'cases'>): string => `def ${task.def}:\n    ...\n\n\nprint(${exampleCall(task)})\n`

/** The task without its answer. */
export function openTask({ id, title, level, lesson, text, def, gives, cases }: OpenTask): OpenTask {
  return { id, title, level, lesson, text, def, gives, cases }
}

/** Read a file of tasks. Throws on anything out of place, so that a mistake stops the build and not a learner. */
export function parseTasks(source: string): Task[] {
  return source
    .replace(/\r\n?/g, '\n')
    .split(/^(?=## )/m)
    .filter((part) => part.trim())
    .map((part) => {
      const id = /^## ([a-z0-9][a-z0-9-]*)\n/.exec(part)?.[1]
      const fail = (what: string): never => {
        throw new Error(`Task "${id ?? part.slice(0, 40)}": ${what}.`)
      }
      if (!id) return fail('it does not start with "## its-id"')
      const blocks: Record<string, string> = {}
      const rest = part.replace(/^```python (\w+)\n([\s\S]*?)\n```$/gm, (_m, name: string, code: string) => {
        blocks[name] = code
        return ''
      })
      const [head, ...body] = rest.split('\n').slice(1).join('\n').split(/\n\s*\n/)
      const fields = Object.fromEntries(head.split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]))
      const lines = body.join('\n\n').split('\n')
      const after = (mark: string) => lines.filter((line) => line.startsWith(mark)).map((line) => line.slice(mark.length).trim())
      const text = lines.filter((line) => !line.startsWith('- hint:') && !line.startsWith('> why:')).join('\n').replace(/\n{3,}/g, '\n\n').trim()
      for (const name of ['title', 'level', 'lesson', 'def', 'gives']) if (!fields[name]) fail(`it has no ${name}`)
      if (!LEVELS.includes(fields.level as Level)) fail('its level is not one of the three')
      if (!/^[a-z_]\w*\(.*\)$/.test(fields.def)) fail('its def is not like "name(a, b)"')
      if (!text || !blocks.solution || !blocks.cases) fail('it needs a text, a solution and cases')
      return {
        id,
        title: fields.title,
        level: fields.level as Level,
        lesson: fields.lesson,
        def: fields.def,
        gives: fields.gives,
        text,
        solution: blocks.solution,
        cases: blocks.cases.split('\n').filter((line) => line.trim()),
        hints: after('- hint:'),
        why: after('> why:').join(' '),
      }
    })
}

// --- Running a task -----------------------------------------------------------------------------------

/** Printed before a result, so that it is told apart from anything else in the output. */
export const RESULT_MARK = '@@mind-to-code-result@@'

/**
 * The Python side. It runs the learner's code in a namespace of its own (so that nothing left over
 * from another task helps or harms), calls the function with every case, and describes the results
 * in plain JSON: numbers, texts, true and false, null, lists, and dictionaries.
 *
 * `_task_outputs` returns what every call gave, for the server to compare (exams). `_task_check`
 * compares with the reference answer here, and says in words what the first wrong call gave.
 */
export const TASK_HARNESS = `
def _task_tools():
    import contextlib, copy, io, json, math, reprlib

    def plain(v):
        if hasattr(v, "tolist"):
            v = v.tolist()
        if v is None or isinstance(v, (bool, str)):
            return v
        if isinstance(v, (int, float)):
            if isinstance(v, float) and not math.isfinite(v):
                return {"#float": str(v)}
            return v
        if isinstance(v, dict):
            return {k if isinstance(k, str) else "#" + json.dumps(plain(k)): plain(x) for k, x in v.items()}
        if isinstance(v, (set, frozenset)):
            return {"#set": sorted((json.dumps(plain(x)) for x in v))}
        if isinstance(v, (list, tuple)) or hasattr(v, "__next__"):
            return [plain(x) for x in v]
        return {"#other": type(v).__name__}

    def same(a, b):
        number = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
        if number(a) and number(b):
            return math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-6)
        if isinstance(a, list) and isinstance(b, list):
            return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
        if isinstance(a, dict) and isinstance(b, dict):
            return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
        return type(a) is type(b) and a == b

    def load(source):
        space = {"__name__": "__main__"}
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(source, "<your code>", "exec"), space)
        return space

    def arguments(cases):
        return [eval("(lambda *a: a)(" + case + ")", {}) for case in cases]

    def call(f, args):
        with contextlib.redirect_stdout(io.StringIO()):
            return plain(f(*args))

    def show(v):
        r = reprlib.Repr()
        r.maxstring = r.maxother = 120
        r.maxlist = r.maxtuple = r.maxdict = 12
        r.maxlevel = 4
        return r.repr(v)

    return plain, same, load, arguments, call, show


def _task_outputs(source, name, cases):
    plain, same, load, arguments, call, show = _task_tools()
    f = load(source).get(name)
    out = []
    for args in arguments(cases):
        try:
            out.append({"value": call(f, args)})
        except Exception as error:
            out.append({"error": type(error).__name__})
    return out


def _task_check(source, name, cases, solution):
    plain, same, load, arguments, call, show = _task_tools()
    f = load(source).get(name)
    if not callable(f):
        return {"ok": False, "message": "Write a function called \`" + name + "\`: the name in the first line has to stay as it is."}
    right = load(solution)[name]
    for text, args, again in zip(cases, arguments(cases), arguments(cases)):
        shown = "\`" + name + "(" + (text if len(text) < 160 else text[:157] + "...") + ")\`"
        with _task_quiet():
            wanted = right(*again)
        try:
            with _task_quiet():
                got = f(*args)
        except Exception as error:
            return {"ok": False, "message": shown + " stopped with \`" + type(error).__name__ + ": " + str(error)[:200] + "\`. It should give \`" + show(wanted) + "\`."}
        if not same(plain(got), plain(wanted)):
            extra = " A function gives back nothing unless it says \`return\`." if got is None else ""
            return {"ok": False, "message": shown + " gave \`" + show(got) + "\`. It should give \`" + show(wanted) + "\`." + extra}
    return {"ok": True, "message": ""}


def _task_quiet():
    import contextlib, io
    return contextlib.redirect_stdout(io.StringIO())
`

/** Text as a Python string. JSON's escapes are Python's too. */
const quote = (value: unknown): string => JSON.stringify(value)

const printing = (call: string): string => `${TASK_HARNESS}\nimport json as _json\nprint(${quote(RESULT_MARK)} + _json.dumps(${call}))\n`

export const outputsCode = (task: OpenTask, code: string): string => printing(`_task_outputs(${quote(code)}, ${quote(functionName(task))}, ${quote(task.cases)})`)

export const checkCode = (task: Task, code: string): string => printing(`_task_check(${quote(code)}, ${quote(functionName(task))}, ${quote(task.cases)}, ${quote(task.solution)})`)

/** The result in what the harness printed, or null. */
export function readResult(printed: string): unknown {
  const at = printed.lastIndexOf(RESULT_MARK)
  if (at < 0) return null
  try {
    return JSON.parse(printed.slice(at + RESULT_MARK.length))
  } catch {
    return null
  }
}

/** Whether two results are the same, by the rules of `same` in the harness. */
export function sameResult(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= Math.max(1e-6, 1e-6 * Math.max(Math.abs(a), Math.abs(b)))
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameResult(x, b[i]))
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameResult((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
  }
  return a === b
}

/** Whether the starter's gap is still there: a line that is only `...`. */
export const hasGap = (code: string): boolean => /^\s*\.\.\.\s*$/m.test(code)
