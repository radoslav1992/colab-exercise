/**
 * The lessons as the site has them: every file in /lessons, read once when this module loads.
 * The module is only loaded by the pages that show lessons (src/app.ts imports it on demand), so
 * the rest of the app does not carry the lessons' text.
 */
import { parseLesson } from './parse.ts'
import { LESSON_ORDER, TRACKS } from './tracks.ts'
import type { Lesson, Track } from './types.ts'

const files = import.meta.glob('../../lessons/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const BY_SLUG = new Map<string, Lesson>()
for (const [path, source] of Object.entries(files)) {
  const slug = path.slice(path.lastIndexOf('/') + 1, -'.md'.length)
  BY_SLUG.set(slug, parseLesson(slug, source))
}

export { LESSON_ORDER, TRACKS }

/** The lessons in course order. A lesson that is listed in a track but has no file is left out (a test keeps the two in step). */
export const LESSONS: Lesson[] = LESSON_ORDER.flatMap((slug) => BY_SLUG.get(slug) ?? [])

export function findLesson(slug: string): Lesson | null {
  return LESSON_ORDER.includes(slug) ? (BY_SLUG.get(slug) ?? null) : null
}

export function trackOf(slug: string): Track | null {
  return TRACKS.find((track) => track.lessons.includes(slug)) ?? null
}

/** A lesson's place in the whole course, from 1. */
export function lessonNumber(slug: string): number {
  return LESSON_ORDER.indexOf(slug) + 1
}

export function nextLesson(slug: string): Lesson | null {
  const next = LESSON_ORDER[LESSON_ORDER.indexOf(slug) + 1]
  return next ? findLesson(next) : null
}
