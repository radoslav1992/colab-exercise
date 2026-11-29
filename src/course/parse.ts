/**
 * A lesson as a Markdown file (in /lessons), and how it is read.
 *
 *   ---
 *   title: Scores to probabilities
 *   summary: Turn a model's raw scores into probabilities with the softmax.
 *   minutes: 6
 *   level: Beginner
 *   concepts: logits, softmax
 *   ---
 *
 *   The introduction, in Markdown.
 *
 *   ```python setup
 *   import numpy as np
 *   logits = np.array([2.0, 1.0, 0.1])
 *   ```
 *
 *   ## step: exponentials
 *
 *   What to do, in Markdown. A fenced block without a role is part of this text.
 *
 *   ```python starter
 *   exps = ...
 *   ```
 *
 *   ```python solution
 *   exps = np.exp(logits)
 *   ```
 *
 *   ```python check
 *   _need("exps")
 *   assert ..., "What the learner is told when this is not true."
 *   ```
 *
 *   - hint: A nudge.
 *   - hint: Nearly the answer.
 *
 *   > success: Shown once the step is done.
 *
 *   ## recap
 *
 *   Shown when the lesson is finished.
 *
 * Every part is required except `> success:`. A file that leaves something out, or names a step
 * twice, is refused with a message that says what is missing and where.
 */
import type { Lesson, Level, Step } from './types.ts'

export class LessonFormatError extends Error {}

const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced']
const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/
const STEP_ID = /^[a-z0-9][a-z0-9-]{0,39}$/
const FENCE = /^```\s*(.*)$/
const ROLES = ['setup', 'starter', 'solution', 'check'] as const
type Role = (typeof ROLES)[number]

interface Section {
  /** "intro", "recap" or a step's id. */
  name: string
  kind: 'intro' | 'step' | 'recap'
  text: string[]
  code: Partial<Record<Role, string>>
  hints: string[]
  success: string[]
}

const newSection = (kind: Section['kind'], name: string): Section => ({ name, kind, text: [], code: {}, hints: [], success: [] })

/** Leading and trailing blank lines removed, the rest as it is. */
const tidy = (lines: string[]): string => lines.join('\n').replace(/^\n+/, '').replace(/\s+$/, '')

/** Read a lesson file. `slug` is the file's name without ".md". */
export function parseLesson(slug: string, source: string): Lesson {
  const fail = (message: string): never => {
    throw new LessonFormatError(`lessons/${slug}.md: ${message}`)
  }
  if (!SLUG.test(slug)) fail('the file name may only have lower-case letters, digits and dashes')
  const lines = source.replace(/\r\n?/g, '\n').split('\n')

  // The front matter: "key: value" lines between two lines of dashes.
  if (lines[0] !== '---') fail('the file starts with a line of three dashes, then "title: …" and the other details')
  const end = lines.indexOf('---', 1)
  if (end < 0) fail('the details at the top end with a line of three dashes')
  const meta = new Map<string, string>()
  for (const line of lines.slice(1, end)) {
    if (line.trim() === '') continue
    const colon = line.indexOf(':')
    if (colon < 1) fail(`"${line}" in the details at the top is not "key: value"`)
    meta.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim())
  }
  const need = (key: string): string => meta.get(key) || fail(`"${key}:" is missing from the details at the top`)
  const title = need('title')
  const summary = need('summary')
  const minutes = Number(need('minutes'))
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) fail('"minutes:" is a whole number from 1 to 60')
  const level = need('level') as Level
  if (!LEVELS.includes(level)) fail(`"level:" is one of ${LEVELS.join(', ')}`)
  const concepts = need('concepts')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean)

  // The body: an introduction, then steps, then the recap.
  const sections: Section[] = [newSection('intro', 'intro')]
  let fence: { role: Role | null; lines: string[] } | null = null
  let inSuccess = false
  for (const line of lines.slice(end + 1)) {
    const current = sections[sections.length - 1]
    if (fence) {
      if (line.trimEnd() === '```') {
        if (fence.role) {
          if (current.code[fence.role] !== undefined) fail(`${current.name} has two "${fence.role}" blocks`)
          current.code[fence.role] = fence.lines.join('\n')
        } else current.text.push(...fence.lines, line)
        fence = null
      } else fence.lines.push(line)
      continue
    }
    const opening = FENCE.exec(line)
    if (opening) {
      const words = opening[1].trim().split(/\s+/)
      const role = ROLES.find((r) => words[1] === r) ?? null
      if (words[1] && !role) fail(`a code block in ${current.name} is marked "${words[1]}"; the marks are ${ROLES.join(', ')}`)
      if (role && words[0] !== 'python') fail(`the "${role}" block in ${current.name} starts with \`\`\`python ${role}`)
      // A block without a role stays in the text, fences and all.
      fence = { role, lines: role ? [] : [line] }
      inSuccess = false
      continue
    }
    const heading = /^##\s+(.*)$/.exec(line)
    if (heading) {
      const step = /^step:\s*(\S+)\s*$/.exec(heading[1])
      if (step) {
        if (current.kind === 'recap') fail(`step "${step[1]}" comes after the recap; the recap is the last part`)
        if (!STEP_ID.test(step[1])) fail(`"${step[1]}" is not a name for a step: lower-case letters, digits and dashes`)
        if (sections.some((s) => s.kind === 'step' && s.name === step[1])) fail(`two steps are called "${step[1]}"`)
        sections.push(newSection('step', step[1]))
      } else if (heading[1].trim() === 'recap') {
        if (current.kind === 'recap') fail('there are two recaps')
        sections.push(newSection('recap', 'recap'))
      } else fail(`"## ${heading[1]}" is neither "## step: name" nor "## recap"; use ### for a heading inside a text`)
      inSuccess = false
      continue
    }
    const hint = /^- hint:\s*(.*)$/.exec(line)
    if (hint && current.kind === 'step') {
      current.hints.push(hint[1].trim())
      inSuccess = false
      continue
    }
    const success = /^> success:\s*(.*)$/.exec(line)
    if (success && current.kind === 'step') {
      if (current.success.length) fail(`step "${current.name}" has two "> success:" notes`)
      current.success.push(success[1])
      inSuccess = true
      continue
    }
    // A success note may run over several quoted lines.
    if (inSuccess && /^>/.test(line)) {
      current.success.push(line.replace(/^>\s?/, ''))
      continue
    }
    inSuccess = false
    current.text.push(line)
  }
  if (fence) fail('a code block is never closed')

  const [intro, ...rest] = sections
  const recap = rest.find((s) => s.kind === 'recap')
  const stepSections = rest.filter((s) => s.kind === 'step')
  if (!tidy(intro.text)) fail('the introduction above the first step is empty')
  if (intro.code.setup === undefined) fail('the introduction has no ```python setup block (it may be an empty one)')
  for (const role of ['starter', 'solution', 'check'] as const) if (intro.code[role] !== undefined) fail(`the "${role}" block above the first step belongs to a step`)
  if (stepSections.length === 0) fail('there is no step ("## step: name")')
  if (!recap || !tidy(recap.text)) fail('there is no "## recap" with a text at the end')
  if (Object.keys(recap!.code).length) fail('the recap has a marked code block; only steps and the introduction have them')

  const steps = stepSections.map((s): Step => {
    const where = `step "${s.name}"`
    if (s.code.setup !== undefined) fail(`${where} has a "setup" block; setup belongs to the introduction`)
    const text = tidy(s.text)
    if (!text) fail(`${where} has no text`)
    const code = (role: 'starter' | 'solution' | 'check'): string => s.code[role] ?? fail(`${where} has no \`\`\`python ${role} block`)
    const step: Step = { id: s.name, text, starter: code('starter'), check: code('check'), solution: code('solution'), hints: s.hints }
    if (!step.solution.trim() || !step.check.trim()) fail(`${where} has an empty solution or check`)
    if (step.hints.length === 0) fail(`${where} has no "- hint:" line`)
    if (step.hints.some((h) => !h)) fail(`${where} has an empty hint`)
    const success = tidy(s.success)
    if (success) step.success = success
    return step
  })

  return { slug, title, summary, minutes, level, concepts, intro: tidy(intro.text), setup: intro.code.setup!, steps, recap: tidy(recap!.text) }
}
