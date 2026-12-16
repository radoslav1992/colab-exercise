/**
 * Where the server finds a lesson when the tutor is asked about one of its steps. The lesson is
 * looked up here, by its name, and never taken from the request, so a caller cannot make up a
 * "lesson" of their own to reach the model with.
 *
 * Node.js reads the files in /lessons. The Worker has no file system and reads what the build
 * wrote next to the site (vite.config.ts: lesson-data/<name>.json); see `lessonsFromAssets`.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseLesson } from '../src/learn/parse.ts'
import type { Lesson } from '../src/learn/types.ts'
import type { LessonSource } from './tutor.ts'

const NAME = /^[a-z0-9][a-z0-9-]{0,79}$/

/** The lessons of a folder of Markdown files, read when first asked for. */
export function lessonsFromFolder(folder: string): LessonSource {
  const known = new Map<string, Lesson | null>()
  return async (slug) => {
    if (!NAME.test(slug)) return null
    if (!known.has(slug)) {
      let lesson: Lesson | null = null
      try {
        lesson = parseLesson(slug, await readFile(join(folder, `${slug}.md`), 'utf8'))
      } catch {
        // No such file, or one that is not a lesson: there is no such lesson.
      }
      known.set(slug, lesson)
    }
    return known.get(slug) ?? null
  }
}
