import type { SqlDb } from './sql.ts'

/**
 * Fixed-window rate limits stored in the database, so that they hold across every Worker instance
 * (or server process) that handles requests.
 */
export class RateLimiter {
  private readonly db: SqlDb
  private readonly now: () => number

  constructor(db: SqlDb, now: () => number = Date.now) {
    this.db = db
    this.now = now
  }

  /** Count a hit for `key`. Resolves false when the limit is already used up. */
  async hit(key: string, limit: number, windowMs: number): Promise<boolean> {
    const t = this.now()
    const row = await this.db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
         RETURNING count`,
      )
      .bind(key, t + windowMs, t, t)
      .first<{ count: number }>()
    return (row?.count ?? 1) <= limit
  }

  /**
   * Count one hit for each key, in one statement. Resolves the keys that are still within the
   * limit. At most 30 keys (three values each, and D1 binds at most 100 values a statement).
   */
  async hitEach(keys: string[], limit: number, windowMs: number): Promise<Set<string>> {
    if (keys.length === 0) return new Set()
    const t = this.now()
    const rows = await this.db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES ${keys.map(() => '(?, 1, ?)').join(', ')}
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.reset_at <= ${t} THEN 1 ELSE rate_limits.count + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at <= ${t} THEN excluded.reset_at ELSE rate_limits.reset_at END
         RETURNING key, count`,
      )
      .bind(...keys.flatMap((key) => [key, t + windowMs]))
      .all<{ key: string; count: number }>()
    return new Set(rows.results.filter((row) => row.count <= limit).map((row) => row.key))
  }

  /** Count `n` hits for `key` at once. Resolves how many of them are within the limit (the first ones). */
  async take(key: string, n: number, limit: number, windowMs: number): Promise<number> {
    if (n <= 0) return 0
    const t = this.now()
    const row = await this.db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN rate_limits.reset_at <= ? THEN excluded.count ELSE rate_limits.count + excluded.count END,
           reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
         RETURNING count`,
      )
      .bind(key, n, t + windowMs, t, t)
      .first<{ count: number }>()
    const after = row?.count ?? n
    return Math.max(0, Math.min(n, limit - (after - n)))
  }

  /** Whether `key` has used up its limit, without counting a hit. */
  async blocked(key: string, limit: number): Promise<boolean> {
    const row = await this.db
      .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?')
      .bind(key)
      .first<{ count: number; reset_at: number }>()
    return !!row && row.reset_at > this.now() && row.count >= limit
  }

  /** How many hits `key` has in its current window. */
  async used(key: string): Promise<number> {
    const row = await this.db
      .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?')
      .bind(key)
      .first<{ count: number; reset_at: number }>()
    return row && row.reset_at > this.now() ? row.count : 0
  }

  /** Give back one hit, for work that was counted and then could not be done. */
  async refund(key: string): Promise<void> {
    await this.db.prepare('UPDATE rate_limits SET count = count - 1 WHERE key = ? AND count > 0').bind(key).run()
  }

  async reset(key: string): Promise<void> {
    await this.db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(key).run()
  }
}
