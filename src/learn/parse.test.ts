/** The lesson files: the format, what the parser says about a file that breaks it, and the files there are. */
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LessonFormatError, parseLesson } from './parse.ts'
import { LESSON_ORDER, TRACKS } from './tracks.ts'

const GOOD = `---
title: A lesson
summary: What it is about.
minutes: 5
level: Beginner
concepts: one, two , three
---

The introduction.

It has two paragraphs.

\`\`\`python setup
import math
x = 2
\`\`\`

## step: first

Do the first thing.

\`\`\`python
# An example in the text, not a part of the step.
y = ...
\`\`\`

\`\`\`python starter
y = ...
\`\`\`

\`\`\`python solution
y = x * 2
\`\`\`

\`\`\`python check
_need("y")
assert y == 4, "y should be 4."
\`\`\`

- hint: Multiply.
- hint: \`y = x * 2\`

> success: Well done.
> It goes on.

## step: second

Do the second thing.

- not a hint: a list in the text

\`\`\`python starter
\`\`\`

\`\`\`python solution
z = y + 1
\`\`\`

\`\`\`python check
assert z == 5, "z should be 5."
\`\`\`

- hint: Add one.

## recap

What was learned.

\`\`\`python
z = y + 1
\`\`\`
`

describe('a lesson file', () => {
  it('is read into its details, its setup, its steps and its recap', () => {
    const lesson = parseLesson('a-lesson', GOOD)
    expect(lesson).toMatchObject({ slug: 'a-lesson', title: 'A lesson', summary: 'What it is about.', minutes: 5, level: 'Beginner', concepts: ['one', 'two', 'three'] })
    expect(lesson.intro).toBe('The introduction.\n\nIt has two paragraphs.')
    expect(lesson.setup).toBe('import math\nx = 2')
    expect(lesson.steps.map((s) => s.id)).toEqual(['first', 'second'])
    const [first, second] = lesson.steps
    // A code block without a mark stays in the text, fences and all.
    expect(first.text).toBe('Do the first thing.\n\n```python\n# An example in the text, not a part of the step.\ny = ...\n```')
    expect(first).toMatchObject({ starter: 'y = ...', solution: 'y = x * 2', check: '_need("y")\nassert y == 4, "y should be 4."', hints: ['Multiply.', '`y = x * 2`'], success: 'Well done.\nIt goes on.' })
    expect(second.text).toBe('Do the second thing.\n\n- not a hint: a list in the text')
    expect(second.starter).toBe('')
    expect(second.success).toBeUndefined()
    expect(lesson.recap).toBe('What was learned.\n\n```python\nz = y + 1\n```')
    // Windows line ends make no difference.
    expect(parseLesson('a-lesson', GOOD.replace(/\n/g, '\r\n'))).toEqual(lesson)
  })

  it('is refused with the name of the file and of what is wrong', () => {
    const broken: Array<[string, (source: string) => string, RegExp]> = [
      ['no details', (s) => s.replace(/^---\n/, ''), /starts with a line of three dashes/],
      ['a detail missing', (s) => s.replace('summary: What it is about.\n', ''), /"summary:" is missing/],
      ['minutes that is no number', (s) => s.replace('minutes: 5', 'minutes: five'), /"minutes:" is a whole number/],
      ['an unknown level', (s) => s.replace('level: Beginner', 'level: Easy'), /"level:" is one of Beginner, Intermediate, Advanced/],
      ['no setup', (s) => s.replace('```python setup\nimport math\nx = 2\n```\n', ''), /no ```python setup block/],
      ['no solution', (s) => s.replace('```python solution\ny = x * 2\n```\n', ''), /step "first" has no ```python solution block/],
      ['no check', (s) => s.replace('```python check\nassert z == 5, "z should be 5."\n```\n', ''), /step "second" has no ```python check block/],
      ['no hint', (s) => s.replace('- hint: Add one.\n', ''), /step "second" has no "- hint:" line/],
      ['two steps of one name', (s) => s.replace('## step: second', '## step: first'), /two steps are called "first"/],
      ['a name that is no name', (s) => s.replace('## step: second', '## step: Second_Step'), /"Second_Step" is not a name for a step/],
      ['an unknown mark', (s) => s.replace('```python starter\ny = ...', '```python start\ny = ...'), /marked "start"; the marks are setup, starter, solution, check/],
      ['two starters', (s) => s.replace('```python solution\ny = x * 2', '```python starter\ny = x * 2'), /first has two "starter" blocks/],
      ['a second-level heading in a text', (s) => s.replace('Do the second thing.', '## Background'), /"## Background" is neither "## step: name" nor "## recap"/],
      ['no recap', (s) => s.slice(0, s.indexOf('## recap')), /no "## recap"/],
      ['a step after the recap', (s) => `${s}\n## step: late\n`, /step "late" comes after the recap/],
      ['an open code block', (s) => `${s}\n\`\`\`python\nx = 1\n`, /a code block is never closed/],
      ['no steps', (s) => s.slice(0, s.indexOf('## step: first')) + s.slice(s.indexOf('## recap')), /there is no step/],
    ]
    for (const [what, change, message] of broken) {
      const source = change(GOOD)
      expect(source, what).not.toBe(GOOD)
      expect(() => parseLesson('a-lesson', source), what).toThrow(LessonFormatError)
      expect(() => parseLesson('a-lesson', source), what).toThrow(message)
      expect(() => parseLesson('a-lesson', source), what).toThrow(/^lessons\/a-lesson\.md: /)
    }
    expect(() => parseLesson('Not A Name', GOOD)).toThrow(/the file name may only have/)
  })
})

describe('the lessons of the course', () => {
  const files = readdirSync('lessons')
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.slice(0, -3))
  const lessons = files.map((slug) => parseLesson(slug, readFileSync(`lessons/${slug}.md`, 'utf8')))

  it('are each listed in exactly one track, and every listed lesson has a file', () => {
    expect([...LESSON_ORDER].sort()).toEqual([...files].sort())
    expect(new Set(LESSON_ORDER).size).toBe(LESSON_ORDER.length)
    expect(new Set(TRACKS.map((track) => track.id)).size).toBe(TRACKS.length)
    for (const track of TRACKS) expect(track.lessons.length, track.id).toBeGreaterThan(0)
  })

  it('have a doodle that exists for every track', () => {
    const doodles = readdirSync('src/doodles').map((name) => name.replace(/\.svg$/, ''))
    for (const track of TRACKS) expect(doodles, track.id).toContain(track.doodle)
  })

  it('are short, say what they are, and give every step at least two hints and an answer without gaps', () => {
    expect(lessons.length).toBeGreaterThanOrEqual(10)
    for (const lesson of lessons) {
      expect(lesson.steps.length, lesson.slug).toBeGreaterThanOrEqual(3)
      expect(lesson.steps.length, lesson.slug).toBeLessThanOrEqual(6)
      expect(lesson.summary.length, lesson.slug).toBeLessThanOrEqual(140)
      expect(lesson.concepts.length, lesson.slug).toBeGreaterThan(0)
      for (const step of lesson.steps) {
        const where = `${lesson.slug} / ${step.id}`
        // A gap is a bare "...": the lesson page asks for it to be replaced before it runs anything, so an
        // answer must have none. (Most starters have one; that no starter passes is tested under Python.)
        expect(step.solution, where).not.toMatch(/(?<![\w.])\.\.\.(?![\w.])/)
        expect(step.starter, where).not.toBe(step.solution)
        expect(step.hints.length, where).toBeGreaterThanOrEqual(2)
        // Every assert of a check tells the learner what to change (an f-string may put a value in it).
        const asserts = step.check.split('\n').filter((line) => /^\s*assert\b/.test(line))
        expect(asserts.length, where).toBeGreaterThan(0)
        for (const line of asserts) expect(line, where).toMatch(/, f?"(?:[^"\\]|\\.){15,}"\s*$/)
      }
    }
  })
})
