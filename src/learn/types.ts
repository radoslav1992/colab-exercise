/**
 * The self-paced course: tracks of short lessons, each a handful of steps. A step says what to do,
 * gives the learner a few lines of Python to complete, and checks the result when they run it.
 *
 * A lesson is a Markdown file in /lessons (the format is in src/learn/parse.ts); which lessons
 * there are, and in which order, is in src/learn/tracks.ts. Nothing here needs the browser: the
 * tests read the same files and run every step's starter and answer under ordinary Python
 * (tests/python/test_lessons.py, through scripts/lessons-json.ts).
 */

export interface Step {
  /** Progress is kept under this name, so it stays the same when the step's text changes. */
  id: string
  /** Markdown: the idea, then what to do. Formulas as `$…$`. */
  text: string
  /** The code the learner starts with. It runs, but does not pass the check. */
  starter: string
  /**
   * Python that runs after the learner's code, with their variables and functions. It passes by
   * ending without an error. `assert condition, "message"` fails with the message the learner is
   * shown, so every assert says what to change, not only what is wrong.
   */
  check: string
  /** Code that passes: what "Show answer" gives, and what the tests run. */
  solution: string
  /** Shown one at a time, from a nudge to nearly the answer. Markdown. */
  hints: string[]
  /** Markdown shown once the step is done: why it works, or what to notice. */
  success?: string
}

export type Level = 'Beginner' | 'Intermediate' | 'Advanced'

export interface Lesson {
  /** The lesson's address: /lesson/<slug>. Progress is kept under it. */
  slug: string
  title: string
  /** One sentence for the course map. */
  summary: string
  minutes: number
  level: Level
  /** Ideas and functions the lesson covers, as short tags. */
  concepts: string[]
  /** Markdown shown above the first step. */
  intro: string
  /**
   * Python that has run before the first step: imports and the data the steps work on. The learner
   * sees it, read-only, so they know which names exist.
   */
  setup: string
  steps: Step[]
  /** Markdown shown when the lesson is finished. */
  recap: string
}

/**
 * What the course map needs to know about a lesson, without its text. The page has these for every
 * lesson (a small index made when the site is built), and loads a lesson itself only when it is opened.
 */
export interface LessonInfo {
  slug: string
  title: string
  summary: string
  minutes: number
  level: Level
  concepts: string[]
  /** The ids of its steps, in order. */
  steps: string[]
}

export interface Track {
  id: string
  title: string
  description: string
  /** The drawing on the course map (src/doodles/<name>.svg). */
  doodle: string
  /** The track's lessons in order: the names of their files in /lessons, without ".md". */
  lessons: string[]
}

/**
 * Runs once before a lesson's setup. `_need` lets a check say "define `probs` first" instead of
 * failing with a NameError the learner did not cause.
 */
export const CHECK_PRELUDE = `def _need(*names):
    missing = [name for name in names if name not in globals()]
    assert not missing, "Define " + " and ".join("\`" + name + "\`" for name in missing) + " first."
`
