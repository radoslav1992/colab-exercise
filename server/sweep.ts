import { PENDING_MS } from './billing.ts'
import type { SqlDb } from './sql.ts'

/**
 * Delete what has expired: sessions, password reset links, rate-limit windows and AI drafts that
 * were lost while pending. Runs once a day
 * (a Cron Trigger on Cloudflare, a timer in the Node server), which is what the privacy page says.
 */
export async function sweepExpired(db: SqlDb, t = Date.now()): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(t).run()
  await db.prepare('DELETE FROM password_resets WHERE expires_at <= ?').bind(t).run()
  await db.prepare('DELETE FROM rate_limits WHERE reset_at <= ?').bind(t).run()
  await db.prepare("DELETE FROM ai_drafts WHERE state = 'pending' AND created_at < ?").bind(t - PENDING_MS).run()
}
