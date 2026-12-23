/** The tutor in the corner of a page (server/ask.ts, src/ui/ask.ts): what is sent and answered. A question counts like one to the lesson tutor. */

export const ASK_LIMITS = {
  question: 400,
  /** Earlier lines of the chat that go along, and the length of each. */
  history: 4,
  line: 800,
  /** Text in view on the page. */
  screen: 2_000,
  reply: 2_500,
  /** Places on the site a reply can point to. */
  pages: 3,
} as const

export interface AskLine {
  by: 'visitor' | 'tutor'
  text: string
}

export interface AskQuestion {
  question: string
  /** The page the visitor is on, such as "/learn". */
  path: string
  history: AskLine[]
  /** What was in view on the page. */
  screen: string
}

export interface AskReply {
  /** Markdown. */
  answer: string
  /** Places on this site that fit the question. */
  pages: Array<{ href: string; title: string }>
  left: number
}
