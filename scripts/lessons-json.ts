/**
 * Print the course as JSON: every lesson in /lessons, read by the same parser the site uses, with
 * the tracks and the code that runs before a lesson's setup. For tests/python/test_lessons.py,
 * which runs every step under ordinary Python.
 *
 *   node scripts/lessons-json.ts
 *   node scripts/lessons-json.ts tokens softmax     only these lessons (while writing one)
 */
import { readdirSync, readFileSync } from 'node:fs'
import { parseLesson } from '../src/learn/parse.ts'
import { TRACKS } from '../src/learn/tracks.ts'
import { CHECK_PRELUDE } from '../src/learn/types.ts'

const dir = new URL('../lessons/', import.meta.url)
const only = process.argv.slice(2)
const lessons = readdirSync(dir)
  .filter((name) => name.endsWith('.md') && (only.length === 0 || only.includes(name.slice(0, -3))))
  .sort()
  .map((name) => parseLesson(name.slice(0, -3), readFileSync(new URL(name, dir), 'utf8')))

process.stdout.write(JSON.stringify({ prelude: CHECK_PRELUDE, tracks: TRACKS, lessons }))
