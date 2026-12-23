/**
 * The exams (/exam) and the certificates: the numbers and names the page and the server share.
 *
 * The server draws the tasks, keeps the time and marks the answers. Python cannot run there, so
 * the learner's browser runs their function on the task's inputs and sends what it returned, and
 * the server compares that with the right results (server/exam-pool.json), which the page never gets.
 */
import type { Level } from '../src/learn/types.ts'
import type { OpenTask, TaskInfo } from './tasks.ts'

export type ExamKind = 'python' | 'ai' | 'agents'
export const EXAM_KINDS: ExamKind[] = ['python', 'ai', 'agents']
export const isExamKind = (value: unknown): value is ExamKind => EXAM_KINDS.includes(value as ExamKind)

export const EXAM = {
  tasks: 10,
  /** How many tasks of each level are drawn, the easier ones first. */
  mix: { Beginner: 4, Intermediate: 4, Advanced: 2 } satisfies Record<Level, number>,
  minutes: 45,
  /** Right answers needed to pass, and to pass with distinction. */
  pass: 7,
  distinction: 9,
  /** Hours from the start of one attempt to the start of the next, for each exam. */
  retryHours: 24,
} as const

export const EXAM_MS = EXAM.minutes * 60_000
/** An answer that arrives this long after the end still counts: the page stops at zero, the network takes a moment. */
export const EXAM_GRACE_MS = 20_000
export const EXAM_RETRY_MS = EXAM.retryHours * 3_600_000
/** The longest answer (the results of one task's cases, as JSON) the server reads. */
export const ANSWER_BYTES = 40_000

export const EXAMS: Record<ExamKind, { title: string; about: string; tracks: string[] }> = {
  python: {
    title: 'Python exam',
    about: 'Values, text, lists, loops, functions, dictionaries, comprehensions, errors and classes.',
    tracks: ['python-start', 'python-tools'],
  },
  ai: {
    title: 'How AI works exam',
    about: 'Data and arrays, training and testing, neurons, tokens and probabilities, attention, and how to measure a model.',
    tracks: ['numpy-start', 'ml-start', 'next-word', 'neural-networks', 'attention', 'evaluation'],
  },
  agents: {
    title: 'Building agents exam',
    about: 'Messages and prompts, structured output, retrieval, tool calls, the agent loop, budgets and guardrails.',
    tracks: ['prompting', 'rag', 'agents-start', 'agents-memory-planning', 'agents-practice'],
  },
}

export const isPass = (score: number): boolean => score >= EXAM.pass
export const resultLabel = (score: number): string => (score >= EXAM.distinction ? 'Passed with distinction' : isPass(score) ? 'Passed' : 'Not passed')

/** An attempt as its owner sees it. */
export interface ExamAttempt {
  id: string
  kind: ExamKind
  startedAt: number
  endsAt: number
  finishedAt: number | null
  /** How many tasks have been answered or left empty: the next one is at this place in `tasks`. */
  answered: number
  tasks: TaskInfo[]
  /** The task to work on, while the attempt runs. */
  current?: OpenTask
  /** One letter per task (c correct, w wrong, s left empty) and the score: once it is finished. */
  outcomes?: string
  score?: number
}

export interface ExamKindStatus {
  last: ExamAttempt | null
  /** The best score of a pass, or null. */
  best: number | null
  /** When the next attempt may start: 0 for now. */
  nextAt: number
  /** The id of the certificate, once it was made. */
  certificateId: string | null
}

export interface ExamStatus {
  signedIn: boolean
  /** The server's clock: the countdown does not depend on the device's. */
  now: number
  running: ExamAttempt | null
  kinds: Record<ExamKind, ExamKindStatus>
}

// --- Certificates -------------------------------------------------------------------------------------

/** The subject of the certificate for every lesson of every track. */
export const WHOLE_COURSE = 'course'
export const COURSE_TITLE = 'The complete course'
export const examSubject = (kind: ExamKind): string => `exam-${kind}`
export const examOfSubject = (subject: string): ExamKind | null => EXAM_KINDS.find((kind) => examSubject(kind) === subject) ?? null

export interface Certificate {
  id: string
  subject: string
  /** What it is for: the exam's or the track's title. */
  title: string
  name: string
  issuedAt: number
  /** Right answers in the exam; null for a track. */
  score: number | null
  /** Tasks in the exam, or lessons in the track. */
  total: number
}

export const CERTIFICATE_ID = /^[a-z0-9]{20}$/
export const CERTIFICATE_NAME = { min: 2, max: 80 } as const

/** LinkedIn's "Add licence or certification" form, filled in. It opens on the learner's own profile. */
export function linkedInUrl(certificate: Certificate, address: string): string {
  const issued = new Date(certificate.issuedAt)
  return `https://www.linkedin.com/profile/add?${new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: certificate.title,
    organizationName: 'Mind to Code',
    issueYear: String(issued.getUTCFullYear()),
    issueMonth: String(issued.getUTCMonth() + 1),
    certUrl: address,
    certId: certificate.id,
  }).toString()}`
}
