/**
 * The lessons as the site has them. What the course map needs of every lesson (title, summary,
 * level, step ids) is a small index made when the site is built (vite.config.ts, lessonIndex);
 * a lesson's text is loaded only when it is opened, so a page carries one lesson, not all of them.
 * The module is only loaded by the pages that show lessons (src/app.ts imports it on demand).
 */
import INDEX from 'virtual:lesson-index'
import { setCourse } from './game.ts'
import { parseLesson } from './parse.ts'
import { LESSON_ORDER, TRACKS } from './tracks.ts'
import type { Lesson, LessonInfo, Track } from './types.ts'

const files = import.meta.glob('../../lessons/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

const BY_SLUG = new Map<string, LessonInfo>(INDEX.map((info) => [info.slug, info]))

export { LESSON_ORDER, TRACKS }

/** The lessons in course order. A lesson that is listed in a track but has no file is left out (a test keeps the two in step). */
export const LESSONS: LessonInfo[] = LESSON_ORDER.flatMap((slug) => BY_SLUG.get(slug) ?? [])

// The quests and badges about lessons and tracks need to know which there are (src/learn/game.ts).
setCourse({ lessons: LESSONS, tracks: TRACKS })

export function findLesson(slug: string): LessonInfo | null {
  return LESSON_ORDER.includes(slug) ? (BY_SLUG.get(slug) ?? null) : null
}

/** A lesson with its text, or null for a name that is not a lesson of the course. */
export async function loadLesson(slug: string): Promise<Lesson | null> {
  const load = findLesson(slug) ? files[`../../lessons/${slug}.md`] : undefined
  return load ? parseLesson(slug, await load()) : null
}

export function trackOf(slug: string): Track | null {
  return TRACKS.find((track) => track.lessons.includes(slug)) ?? null
}

/** A lesson's place in the whole course, from 1. */
export function lessonNumber(slug: string): number {
  return LESSON_ORDER.indexOf(slug) + 1
}

export function nextLesson(slug: string): LessonInfo | null {
  const next = LESSON_ORDER[LESSON_ORDER.indexOf(slug) + 1]
  return next ? findLesson(next) : null
}
