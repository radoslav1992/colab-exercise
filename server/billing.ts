/**
 * The plan of an account and its allowance of AI drafts, in the database (migrations/0003_plans.sql).
 *
 * Who has the plan comes from Paddle's notices (server/paddle.ts), never from the page. The
 * allowance is counted from rows in `ai_drafts`: a draft is reserved before the AI is asked, with
 * one statement that also checks the allowance, so that two requests at the same moment cannot
 * both take the last draft. A draft that fails is given back.
 */
import { isOpenStatus, PAID_STATUSES, PLAN, type PlanState } from '../shared/plan.ts'
import { newId } from './crypto.ts'
import type { SubscriptionNotice } from './paddle.ts'
import type { SqlDb } from './sql.ts'

const DAY_MS = 86_400_000
/** A draft that has been pending for longer than this was lost (the request died) and no longer counts. */
export const PENDING_MS = 10 * 60_000

export interface SubscriptionRow {
  user_id: string
  customer_id: string
  subscription_id: string
  status: string
  period_start: number | null
  period_end: number | null
  ends_at: number | null
  event_at: number
  updated_at: number
}

export type Reservation = { ok: true; id: string; plan: 'free' | 'paid' } | { ok: false; plan: 'free' | 'paid' }

export class Plans {
  // Plain fields, not parameter properties: Node runs this file by stripping the types (server/dev.ts), which cannot turn those into code.
  private readonly db: SqlDb
  private readonly now: () => number

  constructor(db: SqlDb, now: () => number = Date.now) {
    this.db = db
    this.now = now
  }

  subscription(userId: string): Promise<SubscriptionRow | null> {
    return this.db.prepare('SELECT * FROM subscriptions WHERE user_id = ?').bind(userId).first<SubscriptionRow>()
  }

  /** The plan is in force. */
  static paid(sub: SubscriptionRow | null): boolean {
    return sub !== null && PAID_STATUSES.includes(sub.status)
  }

  /** A subscription that could still be charged, or can be resumed: it has to be cancelled with the payment service before the account goes. */
  static open(sub: SubscriptionRow | null): boolean {
    return sub !== null && isOpenStatus(sub.status)
  }

  /** Which allowance applies, and since when its drafts are counted. */
  private window(sub: SubscriptionRow | null, t: number): { plan: 'free' | 'paid'; since: number; limit: number } {
    if (Plans.paid(sub)) return { plan: 'paid', since: sub!.period_start ?? t - 30 * DAY_MS, limit: PLAN.periodDrafts }
    return { plan: 'free', since: 0, limit: PLAN.freeDrafts }
  }

  private used(userId: string, plan: 'free' | 'paid', since: number, t: number): Promise<number> {
    return this.db
      .prepare("SELECT COUNT(*) AS n FROM ai_drafts WHERE user_id = ? AND plan = ? AND created_at >= ? AND NOT (state = 'pending' AND created_at < ?)")
      .bind(userId, plan, since, t - PENDING_MS)
      .first<{ n: number }>()
      .then((row) => row?.n ?? 0)
  }

  /** Where the account stands. `billing` and `ai` say what this site has set up. */
  async state(userId: string, features: { billing: boolean; ai: boolean; priceLabel: string }): Promise<PlanState> {
    const t = this.now()
    const sub = await this.subscription(userId)
    const { plan, since, limit } = this.window(sub, t)
    const used = Math.min(await this.used(userId, plan, since, t), limit)
    const paid = plan === 'paid'
    return {
      billing: features.billing,
      ai: features.ai,
      plan,
      status: sub?.status ?? null,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      renewsAt: paid && sub!.ends_at === null ? sub!.period_end : null,
      endsAt: paid ? sub!.ends_at : null,
      pastDue: sub?.status === 'past_due',
      priceLabel: features.priceLabel,
    }
  }

  /** Take one draft from the allowance, or say that it is used up. */
  async reserve(userId: string): Promise<Reservation> {
    const t = this.now()
    const { plan, since, limit } = this.window(await this.subscription(userId), t)
    const id = newId()
    const row = await this.db
      .prepare(
        `INSERT INTO ai_drafts (id, user_id, plan, state, created_at)
         SELECT ?, ?, ?, 'pending', ?
         WHERE (SELECT COUNT(*) FROM ai_drafts WHERE user_id = ? AND plan = ? AND created_at >= ? AND NOT (state = 'pending' AND created_at < ?)) < ?
         RETURNING id`,
      )
      .bind(id, userId, plan, t, userId, plan, since, t - PENDING_MS, limit)
      .first<{ id: string }>()
    return row ? { ok: true, id: row.id, plan } : { ok: false, plan }
  }

  /** The AI answered: the draft stays counted. */
  async finish(id: string): Promise<void> {
    await this.db.prepare("UPDATE ai_drafts SET state = 'done' WHERE id = ?").bind(id).run()
  }

  /** The AI failed: give the draft back. */
  async release(id: string): Promise<void> {
    await this.db.prepare("DELETE FROM ai_drafts WHERE id = ? AND state = 'pending'").bind(id).run()
  }

  /**
   * Apply a notice from Paddle. A notice is applied only if no newer one has been, and applying
   * the same notice twice changes nothing, so Paddle may send them late, out of order or again.
   * `userId` of the notice is the account the purchase was made for; a notice about a subscription
   * that is already known is matched by its id when it carries none.
   */
  async apply(notice: SubscriptionNotice): Promise<'applied' | 'stale' | 'unknown'> {
    let userId = notice.userId
    if (!userId) {
      userId = (await this.db.prepare('SELECT user_id FROM subscriptions WHERE subscription_id = ?').bind(notice.subscriptionId).first<{ user_id: string }>())?.user_id ?? null
    }
    if (!userId || !(await this.db.prepare('SELECT 1 AS yes FROM users WHERE id = ?').bind(userId).first())) return 'unknown'
    const row = await this.db
      .prepare(
        `INSERT INTO subscriptions (user_id, customer_id, subscription_id, status, period_start, period_end, ends_at, event_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           customer_id = excluded.customer_id, subscription_id = excluded.subscription_id, status = excluded.status,
           period_start = excluded.period_start, period_end = excluded.period_end, ends_at = excluded.ends_at,
           event_at = excluded.event_at, updated_at = excluded.updated_at
         WHERE excluded.event_at >= subscriptions.event_at
         RETURNING user_id`,
      )
      .bind(userId, notice.customerId, notice.subscriptionId, notice.status, notice.periodStart, notice.periodEnd, notice.endsAt, notice.occurredAt, this.now())
      .first()
    return row ? 'applied' : 'stale'
  }
}
