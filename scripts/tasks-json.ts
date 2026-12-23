/** Print every file of /tasks as JSON, read by the parser the site uses, with the harness: for tests/python/task_runner.py. */
import { readdirSync, readFileSync } from 'node:fs'
import { ERROR_GUIDES } from '../src/learn/errors.ts'
import { parseTasks, starterOf, TASK_HARNESS } from '../shared/tasks.ts'

const dir = new URL('../tasks/', import.meta.url)
const files = Object.fromEntries(
  readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => [name.slice(0, -3), parseTasks(readFileSync(new URL(name, dir), 'utf8')).map((task) => ({ ...task, starter: starterOf(task) }))]),
)
process.stdout.write(JSON.stringify({ harness: TASK_HARNESS, files, errors: ERROR_GUIDES }))
