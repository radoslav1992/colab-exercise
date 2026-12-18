/**
 * Email through Cloudflare Email Service: the Worker's `send_email` binding (wrangler.jsonc).
 * Kept apart from worker/index.ts so that it can be tested without a Worker.
 */
import type { OutgoingEmail } from './app.ts'

/** The part of the binding that is used here. */
export interface EmailBinding {
  send(message: { from: { name: string; email: string }; to: string; replyTo?: string; subject: string; text: string; html: string }): Promise<unknown>
}

/**
 * One line for the logs about an email the service did not take. The service says why in `code`
 * (E_RECIPIENT_PLAN_RESTRICTED: the free plan delivers to verified addresses only;
 * E_DAILY_LIMIT_EXCEEDED: the account's quota for the day is used up; ...).
 */
export function mailError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : ''
  const message = err instanceof Error ? err.message : String(err)
  return `Email Service did not take the message${code ? ` (${code})` : ''}: ${message}`.slice(0, 500)
}

/** Sends from `from`, an address on a domain set up for Email Sending. Without the binding or the address: no email. */
export function cloudflareMailer(binding: EmailBinding | undefined, from: string | undefined): ((message: OutgoingEmail) => Promise<void>) | undefined {
  const sender = from?.trim()
  if (!binding || !sender) return undefined
  return async (m) => {
    try {
      await binding.send({ from: { name: m.fromName ?? 'Notebook Lab', email: sender }, to: m.to, ...(m.replyTo && { replyTo: m.replyTo }), subject: m.subject, text: m.text, html: m.html })
    } catch (err) {
      throw new Error(mailError(err))
    }
  }
}
