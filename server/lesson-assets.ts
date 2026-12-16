/**
 * The Worker's way to a lesson (see server/lessons.ts): the build writes every lesson as
 * lesson-data/<name>.json next to the site, and the Worker reads it through its assets binding.
 */
import type { Lesson } from '../src/learn/types.ts'
import type { LessonSource } from './tutor.ts'

const NAME = /^[a-z0-9][a-z0-9-]{0,79}$/

/** The folder of the built site that holds one JSON file per lesson. */
export const LESSON_DATA = 'lesson-data'

interface Assets {
  fetch(request: Request): Promise<Response>
}

function isLesson(value: unknown, slug: string): value is Lesson {
  if (typeof value !== 'object' || value === null) return false
  const lesson = value as Partial<Lesson>
  return (
    lesson.slug === slug &&
    typeof lesson.title === 'string' &&
    typeof lesson.intro === 'string' &&
    typeof lesson.setup === 'string' &&
    Array.isArray(lesson.steps) &&
    lesson.steps.every((step) => typeof step?.id === 'string' && typeof step.text === 'string' && typeof step.starter === 'string' && typeof step.check === 'string' && typeof step.solution === 'string' && Array.isArray(step.hints))
  )
}

/** The lessons of the built site. A lesson that was found is kept for as long as this Worker instance lives. */
export function lessonsFromAssets(assets: Assets): LessonSource {
  const known = new Map<string, Lesson>()
  return async (slug) => {
    if (!NAME.test(slug)) return null
    const kept = known.get(slug)
    if (kept) return kept
    try {
      // The assets binding looks at the path only; the host is a placeholder.
      const response = await assets.fetch(new Request(`https://assets.invalid/${LESSON_DATA}/${slug}.json`))
      if (!response.ok || !(response.headers.get('content-type') ?? '').includes('json')) return null
      const lesson: unknown = await response.json()
      if (!isLesson(lesson, slug)) return null
      known.set(slug, lesson)
      return lesson
    } catch {
      return null
    }
  }
}
