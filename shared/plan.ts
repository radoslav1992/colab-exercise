/**
 * The paid plan and the AI drafts: the numbers and the shapes that the server and the pages share,
 * so that a sentence on the page never names a limit the server does not use.
 */

export const PLAN = {
  /** AI drafts an account can make before it subscribes, in total. */
  freeDrafts: 3,
  /** AI drafts a subscriber can make in each billing period. */
  periodDrafts: 60,
} as const

/** What a teacher can type into the AI dialog. */
export const DRAFT_LIMITS = {
  topicMin: 10,
  topic: 1_000,
  notes: 2_000,
  minExercises: 1,
  maxExercises: 8,
  defaultExercises: 3,
} as const

export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export type Level = (typeof LEVELS)[number]

export const LEVEL_LABELS: Record<Level, string> = {
  beginner: 'Beginner: has seen variables, loops and functions',
  intermediate: 'Intermediate: writes small programs on their own',
  advanced: 'Advanced: comfortable with Python and NumPy',
}

/** What the teacher asks for. */
export interface DraftRequest {
  topic: string
  level: Level
  exercises: number
  notes: string
}

/** The service's statuses in which the plan is in force. A payment that is late (past_due) still counts: the service retries it and cancels the plan if it fails for good. */
export const PAID_STATUSES: readonly string[] = ['active', 'trialing', 'past_due']

/** A subscription that could still be charged or resumed (a paused one can): it has to be ended with the payment service before the account goes. */
export function isOpenStatus(status: string | null): boolean {
  return status !== null && (PAID_STATUSES.includes(status) || status === 'paused')
}

/** Where the account stands, as GET /api/billing says it. */
export interface PlanState {
  /** Payments are set up on this site. */
  billing: boolean
  /** AI drafts are set up on this site. */
  ai: boolean
  plan: 'free' | 'paid'
  /** The payment service's status, null if the account never subscribed. */
  status: string | null
  /** Drafts used in the allowance that is running now: ever, for the free plan, and in this billing period for a subscriber. */
  used: number
  limit: number
  remaining: number
  /** A subscriber's allowance starts again at this time. */
  renewsAt: number | null
  /** The plan was cancelled and ends at this time. */
  endsAt: number | null
  pastDue: boolean
  /** "€5 a month", as the owner wrote it. Empty if not set. */
  priceLabel: string
}

/** What a draft hands back besides the notebook. */
export interface DraftSolution {
  /** Position of the cell in the notebook, counting from 1. */
  cell: number
  code: string
}
