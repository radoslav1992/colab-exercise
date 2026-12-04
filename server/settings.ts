/**
 * The AI writer and Paddle, made from settings (Worker variables and secrets on Cloudflare,
 * environment variables on Node). Each is absent unless everything it needs is set, and the site
 * then shows that part as not set up.
 */
import { DEFAULT_AI_MODEL, falWriter, type NotebookWriter } from './ai.ts'
import { createPaddle, type PaddleClient } from './paddle.ts'

export interface PlanSettings {
  /** AI drafts: the key for fal.ai (a secret) and the model to use (default google/gemini-2.5-flash). */
  FAL_KEY?: string
  AI_MODEL?: string
  /** The paid plan, sold by Paddle. The API key and the webhook secret are secrets, the rest are variables. */
  PADDLE_API_KEY?: string
  PADDLE_WEBHOOK_SECRET?: string
  PADDLE_PRICE_ID?: string
  PADDLE_CLIENT_TOKEN?: string
  /** "sandbox" for test payments. Anything else is the live service. */
  PADDLE_ENVIRONMENT?: string
  /** What the plan page shows next to the subscribe button, for example "€5 a month". */
  PLAN_PRICE_LABEL?: string
}

export function aiFromEnv(env: PlanSettings): NotebookWriter | undefined {
  const key = env.FAL_KEY?.trim()
  return key ? falWriter({ key, model: env.AI_MODEL?.trim() || DEFAULT_AI_MODEL }) : undefined
}

export function paddleFromEnv(env: PlanSettings): PaddleClient | undefined {
  const apiKey = env.PADDLE_API_KEY?.trim()
  const webhookSecret = env.PADDLE_WEBHOOK_SECRET?.trim()
  const priceId = env.PADDLE_PRICE_ID?.trim()
  const clientToken = env.PADDLE_CLIENT_TOKEN?.trim()
  if (!apiKey || !webhookSecret || !priceId || !clientToken) return undefined
  return createPaddle({ apiKey, webhookSecret, priceId, clientToken, sandbox: env.PADDLE_ENVIRONMENT?.trim() === 'sandbox', priceLabel: env.PLAN_PRICE_LABEL?.trim() ?? '' })
}
