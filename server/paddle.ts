/**
 * Paddle Billing, the service that sells the plan and keeps the card details. Paddle is the seller
 * of record: it charges the customer, handles VAT and sales tax and sends the invoices. This file
 * talks to its API with plain `fetch` and checks the notices it sends back (webhooks), with Web
 * Crypto only, so that it runs unchanged on Cloudflare Workers and on Node.
 *
 * What the site keeps is a few ids and the status of the plan (server/billing.ts). A purchase is
 * tied to its account by `custom_data.user_id`, which Paddle copies from the transaction to the
 * subscription and into every notice about it. The email address in Paddle's checkout is whatever
 * the buyer types and plays no part.
 */
import { equalText, ID_PATTERN } from './crypto.ts'

export interface PaddleSettings {
  /** A server-side API key with permission to write transactions and customer portal sessions, and to cancel subscriptions. */
  apiKey: string
  /** The recurring price of the plan (pri_...). */
  priceId: string
  /** The secret of the notification destination, to check the signature of every notice. */
  webhookSecret: string
  /** The client-side token that the checkout page hands to Paddle.js. It is meant to be public. */
  clientToken: string
  /** Use Paddle's sandbox (test payments) instead of the live service. */
  sandbox: boolean
  /** What the page shows next to the subscribe button, such as "€5 a month". */
  priceLabel: string
}

/** A call to Paddle did not work. The message is safe to show to the person who asked. */
export class PaddleError extends Error {}

const LIVE_API = 'https://api.paddle.com'
const SANDBOX_API = 'https://sandbox-api.paddle.com'
const CALL_TIMEOUT_MS = 15_000

/** A notice may arrive up to this long after it was signed. Notices are safe to apply twice, so this is wider than Paddle's five seconds for its own libraries. */
export const SIGNATURE_TOLERANCE_MS = 5 * 60_000

const CUSTOMER_ID = /^ctm_[a-z0-9]{10,40}$/
const SUBSCRIPTION_ID = /^sub_[a-z0-9]{10,40}$/
const encoder = new TextEncoder()

export interface PaddleClient {
  settings: PaddleSettings
  /** A transaction for one month of the plan that belongs to this account. Resolves to the address of Paddle's checkout, on `checkoutPage`. */
  createCheckout(userId: string, checkoutPage: string): Promise<string>
  /** Addresses in Paddle's customer portal: where the customer changes the card, sees invoices and cancels. */
  portal(customerId: string, subscriptionId: string): Promise<{ url: string; cancelUrl: string | null }>
  /** End a subscription now, without a refund. For somebody who deletes their account. */
  cancelNow(subscriptionId: string): Promise<void>
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** What Paddle says about an error, without anything that identifies a person. */
function summary(body: unknown): string {
  const error = (body as { error?: { code?: unknown; detail?: unknown } } | null)?.error
  return [error?.code, error?.detail].filter((x): x is string => typeof x === 'string').join(': ').slice(0, 300)
}

function https(value: unknown): string | null {
  return typeof value === 'string' && value.startsWith('https://') && value.length < 2_000 ? value : null
}

export function createPaddle(settings: PaddleSettings, fetchFn: FetchLike = fetch): PaddleClient {
  const base = settings.sandbox ? SANDBOX_API : LIVE_API

  async function call(method: 'POST', path: string, body: unknown): Promise<unknown> {
    let res: Response
    try {
      res = await fetchFn(base + path, {
        method,
        headers: { Authorization: `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      })
    } catch {
      throw new PaddleError('The payment service cannot be reached right now. Please try again in a few minutes.')
    }
    let json: unknown = null
    try {
      json = await res.json()
    } catch {
      // An answer that is not JSON is handled as an error below.
    }
    if (!res.ok) {
      console.error('Paddle answered', method, path.replace(/\/(ctm|sub|txn)_[a-z0-9]+/g, '/$1_…'), res.status, summary(json))
      throw new PaddleError('The payment service did not accept the request. Please try again in a few minutes.')
    }
    return json
  }

  return {
    settings,

    async createCheckout(userId, checkoutPage) {
      if (!ID_PATTERN.test(userId)) throw new PaddleError('That account cannot buy the plan.')
      const json = await call('POST', '/transactions', {
        items: [{ price_id: settings.priceId, quantity: 1 }],
        custom_data: { user_id: userId },
        checkout: { url: checkoutPage },
      })
      const url = https((json as { data?: { checkout?: { url?: unknown } } } | null)?.data?.checkout?.url)
      if (!url) {
        console.error('Paddle answered a transaction without a checkout address. Is the checkout page approved in Paddle, and is a default payment link set?')
        throw new PaddleError('The payment page could not be opened. Please try again later.')
      }
      return url
    },

    async portal(customerId, subscriptionId) {
      if (!CUSTOMER_ID.test(customerId) || !SUBSCRIPTION_ID.test(subscriptionId)) throw new PaddleError('The subscription cannot be managed here.')
      const json = await call('POST', `/customers/${customerId}/portal-sessions`, { subscription_ids: [subscriptionId] })
      const urls = (json as { data?: { urls?: { general?: { overview?: unknown }; subscriptions?: Array<{ cancel_subscription?: unknown }> } } } | null)?.data?.urls
      const url = https(urls?.general?.overview)
      if (!url) throw new PaddleError('The subscription page could not be opened. Please try again later.')
      return { url, cancelUrl: https(urls?.subscriptions?.[0]?.cancel_subscription) }
    },

    async cancelNow(subscriptionId) {
      if (!SUBSCRIPTION_ID.test(subscriptionId)) throw new PaddleError('The subscription cannot be cancelled here.')
      await call('POST', `/subscriptions/${subscriptionId}/cancel`, { effective_from: 'immediately' })
    },
  }
}

// --- Notices (webhooks) -------------------------------------------------------------------------------

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Whether a notice really comes from Paddle. The `Paddle-Signature` header looks like
 * `ts=1671552777;h1=eb4d...`: `ts` is when it was signed (seconds) and `h1` is the HMAC-SHA256,
 * as hex, of `ts`, a colon and the body exactly as it was received, with the secret of the
 * notification destination as the key. While Paddle changes a secret there is more than one `h1`.
 */
export async function verifySignature(rawBody: string, header: string | null | undefined, secret: string, nowMs: number, toleranceMs = SIGNATURE_TOLERANCE_MS): Promise<boolean> {
  if (!header || !secret) return false
  let ts = ''
  const signatures: string[] = []
  for (const part of header.split(';')) {
    const at = part.indexOf('=')
    if (at < 0) continue
    const name = part.slice(0, at).trim()
    const value = part.slice(at + 1).trim()
    if (name === 'ts') ts = value
    else if (name === 'h1') signatures.push(value)
  }
  if (!/^\d{9,12}$/.test(ts) || signatures.length === 0) return false
  if (Math.abs(nowMs - Number(ts) * 1000) > toleranceMs) return false
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(`${ts}:${rawBody}`)))
  // Every candidate is compared, so that how long this takes does not tell which one matched.
  let ok = false
  for (const candidate of signatures) if (equalText(expected, candidate.toLowerCase())) ok = true
  return ok
}

/** What a notice about a subscription says, in the form the database keeps (times in UTC milliseconds). */
export interface SubscriptionNotice {
  eventId: string
  occurredAt: number
  /** The account the purchase was made for, from custom_data. Null if the notice has none. */
  userId: string | null
  customerId: string
  subscriptionId: string
  status: string
  periodStart: number | null
  periodEnd: number | null
  /** When access ends: the day a cancelled subscription stops, or the day it is scheduled to. */
  endsAt: number | null
}

function ms(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const t = Date.parse(value)
  return Number.isFinite(t) ? t : null
}

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

/**
 * Read a notice. Every `subscription.*` notice carries the whole subscription, so they are all
 * read the same way. Null for any other kind of notice, and for one that is not well formed.
 */
export function readSubscriptionNotice(body: unknown): SubscriptionNotice | null {
  const event = object(body)
  if (!event || typeof event.event_type !== 'string' || !event.event_type.startsWith('subscription.')) return null
  const data = object(event.data)
  const occurredAt = ms(event.occurred_at)
  if (!data || occurredAt === null || typeof event.event_id !== 'string') return null
  const { id, customer_id: customer, status } = data
  if (typeof id !== 'string' || !SUBSCRIPTION_ID.test(id) || typeof customer !== 'string' || !CUSTOMER_ID.test(customer) || typeof status !== 'string' || status.length > 40) return null
  const custom = object(data.custom_data)
  const userId = typeof custom?.user_id === 'string' && ID_PATTERN.test(custom.user_id) ? custom.user_id : null
  const period = object(data.current_billing_period)
  const change = object(data.scheduled_change)
  const endsAt = status === 'canceled' ? ms(data.canceled_at) : change?.action === 'cancel' ? ms(change.effective_at) : null
  return {
    eventId: event.event_id,
    occurredAt,
    userId,
    customerId: customer,
    subscriptionId: id,
    status,
    periodStart: ms(period?.starts_at),
    periodEnd: ms(period?.ends_at),
    endsAt,
  }
}
