/**
 * "Ask the tutor" on a step of a lesson: what the page sends and what the server answers
 * (server/tutor.ts). The server looks the lesson and the step up itself, so the only text a
 * learner controls is their own code, what it printed and their question, all capped here.
 */

export const TUTOR_LIMITS = {
  /** Characters in the learner's question. */
  question: 300,
  /** Characters of the learner's code for the step. */
  code: 6_000,
  /** Characters of what the page told the learner after the last run (the check's message). */
  checker: 800,
  /** Characters of what the code printed, or of its error message: the end of it, where the cause is. */
  output: 2_000,
  /** Characters of the tutor's reply that the page is sent. */
  reply: 2_000,
} as const

/** Questions an account may ask in a day unless the server is set up otherwise. */
export const TUTOR_PER_VISITOR = 5
/** Questions the tutor answers in a day for everyone together, unless set up otherwise: a ceiling on what a day can cost. */
export const TUTOR_PER_DAY = 200

export interface TutorAsk {
  /** The lesson's slug. */
  lesson: string
  /** The step's id. */
  step: string
  /** What is in the step's editor. */
  code: string
  /** What the page said after the last run, or ''. */
  checker: string
  /** What the last run printed, or its error message, or ''. */
  output: string
  /** The learner's own question, or '' for "what is wrong here?". */
  question: string
}

export interface TutorStatus {
  /** Whether this server has a tutor at all. */
  enabled: boolean
  /** Whether the visitor is signed in: the tutor is for accounts, and a guest is asked to create one. */
  signedIn: boolean
  /** Questions an account gets in a day. */
  limit: number
  /** How many of them this account has left: 0 for a guest. */
  left: number
}

export interface TutorReply {
  /** Markdown. */
  answer: string
  left: number
}
