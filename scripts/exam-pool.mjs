/**
 * Writes server/exam-pool.json: every exam task (tasks/exam-*.md) with what its reference answer
 * returns for each case, which is what the server compares an answer with. Run it after changing
 * an exam's tasks: npm run exams. tests/python/test_tasks.py fails while the file is out of date.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const pool = execFileSync('python3', ['tests/python/task_runner.py'], { encoding: 'utf8', maxBuffer: 1 << 26 })
writeFileSync(new URL('../server/exam-pool.json', import.meta.url), pool)
