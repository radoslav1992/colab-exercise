/**
 * Calls the model for the lesson tutor (server/tutor.ts) and for the teacher's assistant
 * (server/assistant.ts). Kept apart from the API, which is handed a TutorModel: its tests hand in
 * a fake one and never load the SDK.
 *
 * There are two ways to reach the model. On Cloudflare the Worker's AI binding sends the request
 * through AI Gateway, which holds the credentials and bills the Cloudflare account, so the site
 * needs no key of its own, and TUTOR_MODEL can name any chat model in Cloudflare's catalog.
 * Anywhere else (the Node server), an Anthropic API key and the official SDK.
 */
import type Anthropic from '@anthropic-ai/sdk'
import { ASSISTANT_PER_DAY, ASSISTANT_PER_USER } from '../shared/assistant.ts'
import type { AssistantOptions, TutorOptions } from './app.ts'
import type { TutorAnswer, TutorModel } from './tutor.ts'

/** The model the tutor uses unless TUTOR_MODEL names another. */
export const TUTOR_MODEL = 'claude-opus-5-5'

/** The model the assistant uses unless ASSISTANT_MODEL names another. */
export const ASSISTANT_MODEL = 'claude-sonnet-5-5'

/** How a request is tuned for the job it does. */
export interface Tuning {
  /** The most the model may write. It also has to hold the model's own reasoning, which is billed with it. */
  maxTokens: number
  effort: 'low' | 'medium' | 'high'
  /** How long to wait for the reply. */
  timeoutMs: number
}

/** The tutor's reply is a short hint, and a learner is waiting on it. */
const TUTOR_TUNING: Tuning = { maxTokens: 4000, effort: 'low', timeoutMs: 40_000 }
/** The assistant's reply can be a whole notebook, written out as a list of edits. */
export const ASSISTANT_TUNING: Tuning = { maxTokens: 16_000, effort: 'medium', timeoutMs: 150_000 }

const record = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {})

/** The text of a list of content blocks, leaving out anything that is not text (such as the model's reasoning). */
function blockText(content: unknown): string {
  return (Array.isArray(content) ? (content as unknown[]) : [])
    .flatMap((block) => (record(block).type === 'text' && typeof record(block).text === 'string' ? [record(block).text as string] : []))
    .join('')
}

/**
 * Cut off before any reply was written (the limit went on reasoning), or a reply in a shape this
 * does not know. The caller reports it as a failure; the field names (never their contents) go in
 * the log so the cause can be told apart.
 */
function noText(reply: unknown, stopped: unknown): Error {
  const fields = typeof reply === 'object' && reply !== null ? Object.keys(reply).join(', ') : typeof reply
  return new Error(`The model returned no text (stop reason: ${typeof stopped === 'string' ? stopped : 'none'}; reply fields: ${fields || 'none'}).`)
}

/** A Messages API reply (Claude, on either route) as the answer. */
export function readMessage(reply: unknown): TutorAnswer {
  const { stop_reason, content } = record(reply)
  if (stop_reason === 'refusal') return { declined: true }
  const text = blockText(content).trim()
  if (!text) throw noText(reply, stop_reason)
  return { text }
}

/** A Chat Completions reply (every other model in Cloudflare's catalog) as the answer. */
export function readCompletion(reply: unknown): TutorAnswer {
  const choice = record((record(reply).choices as unknown[] | undefined)?.[0])
  const message = record(choice.message)
  // The text is a string, or with some models a list of parts.
  const text = (typeof message.content === 'string' ? message.content : blockText(message.content)).trim()
  if (text) return { text }
  if (typeof message.refusal === 'string' || choice.finish_reason === 'content_filter') return { declined: true }
  throw noText(reply, choice.finish_reason)
}

/** Asks Claude with an Anthropic API key. Left as it is, the request is tuned for the tutor's short hint. */
export function anthropicTutor(apiKey: string, model = TUTOR_MODEL, tuning = TUTOR_TUNING): TutorModel {
  let client: Anthropic | undefined
  return async ({ system, user }) => {
    // The SDK is loaded on the first question, so the rest of the API starts without it.
    client ??= new (await import('@anthropic-ai/sdk')).default({ apiKey, maxRetries: 1, timeout: tuning.timeoutMs })
    const response = await client.beta.messages.create({
      model,
      max_tokens: tuning.maxTokens,
      output_config: { effort: tuning.effort },
      // If the model declines a question for policy reasons, let the API retry it on the
      // fallback Anthropic chooses for this model. Models without one just answer for themselves.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: user }],
    })
    return readMessage(response)
  }
}

/** The part of Cloudflare's AI binding (the Worker's `env.AI`) that is used here. */
export interface AiBinding {
  run(model: string, inputs: Record<string, unknown>, options?: { gateway?: { id: string; collectLog?: boolean }; signal?: AbortSignal }): Promise<unknown>
}

/**
 * A model's name in Cloudflare's catalog, which is "author/model": anthropic/claude-opus-5.5,
 * openai/gpt-5.5, google/gemini-2.5-pro. A name with an author is used as it is. A Claude model
 * in Anthropic's own spelling is turned into the catalog's, which writes the version with a dot,
 * so one TUTOR_MODEL value works on both routes.
 */
export function catalogModel(name: string): string {
  return name.includes('/') || !name.startsWith('claude') ? name : `anthropic/${name.replace(/-(\d{1,2})-(\d{1,2})$/, '-$1.$2')}`
}

/**
 * Asks a model through Cloudflare: the AI binding sends the request to the named AI Gateway,
 * which supplies the credentials (Unified Billing credits, or a key stored on the gateway). The
 * catalog's Claude models take a Messages API request and answer in kind. The others take a Chat
 * Completions request, which the gateway converts for the model's maker.
 */
export function cloudflareTutor(ai: AiBinding, gateway: string, model = catalogModel(TUTOR_MODEL), tuning = TUTOR_TUNING): TutorModel {
  const claude = model.startsWith('anthropic/')
  return async ({ system, user }) => {
    const request = claude
      ? ({
          max_tokens: tuning.maxTokens,
          output_config: { effort: tuning.effort },
          system,
          messages: [{ role: 'user', content: user }],
        } satisfies Omit<Anthropic.MessageCreateParamsNonStreaming, 'model'>)
      : {
          max_completion_tokens: tuning.maxTokens,
          reasoning_effort: tuning.effort,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }
    const reply = await ai.run(model, request, {
      // collectLog: false keeps the question and the reply out of the gateway's logs, whatever the
      // gateway's own setting: the privacy page says they are not kept. Usage and cost are still recorded.
      gateway: { id: gateway, collectLog: false },
      signal: AbortSignal.timeout(tuning.timeoutMs),
    })
    return claude ? readMessage(reply) : readCompletion(reply)
  }
}

const count = (v: string | undefined): number | undefined => (v && /^\d+$/.test(v.trim()) ? Number(v.trim()) : undefined)

/** What switches the tutor and the assistant on and tunes them: a secret, text variables and, on Cloudflare, the AI binding. */
export interface TutorSettings {
  /** Cloudflare's AI binding. With TUTOR_GATEWAY it sends questions through AI Gateway. */
  AI?: AiBinding
  /** The AI Gateway to use, by its id ("default" is the one every account has). */
  TUTOR_GATEWAY?: string
  ANTHROPIC_API_KEY?: string
  TUTOR_MODEL?: string
  TUTOR_PER_VISITOR?: string
  TUTOR_PER_DAY?: string
  /** "on" switches the assistant at /assistant on. It reaches its model the way the tutor does. */
  ASSISTANT?: string
  ASSISTANT_MODEL?: string
  ASSISTANT_PER_USER?: string
  ASSISTANT_PER_DAY?: string
}

/**
 * The tutor as the settings describe it, or undefined (off). With the AI binding and
 * TUTOR_GATEWAY it goes through Cloudflare; otherwise with ANTHROPIC_API_KEY it asks Anthropic
 * directly; with neither it is off. The Node server reads the same names from the environment.
 */
export function tutorFromSettings(settings: TutorSettings): TutorOptions | undefined {
  // A value pasted into a dashboard field can carry a stray space or line break.
  const named = settings.TUTOR_MODEL?.trim() || TUTOR_MODEL
  const gateway = settings.TUTOR_GATEWAY?.trim()
  const limits = { perVisitor: count(settings.TUTOR_PER_VISITOR), perDay: count(settings.TUTOR_PER_DAY) }
  if (settings.AI && gateway) {
    const model = catalogModel(named)
    return { ask: cloudflareTutor(settings.AI, gateway, model), model, ...limits }
  }
  const key = settings.ANTHROPIC_API_KEY?.trim()
  if (key) return { ask: anthropicTutor(key, named), model: named, ...limits }
  return undefined
}

/**
 * The assistant as the settings describe it, or undefined (off). It is off until ASSISTANT is
 * "on", so that setting the tutor up does not start it too: a message to the assistant costs
 * several times what a tutor's hint does. It reaches its model by the tutor's route, with
 * ASSISTANT_MODEL in place of TUTOR_MODEL.
 */
export function assistantFromSettings(settings: TutorSettings): AssistantOptions | undefined {
  if (settings.ASSISTANT?.trim().toLowerCase() !== 'on') return undefined
  const named = settings.ASSISTANT_MODEL?.trim() || ASSISTANT_MODEL
  const gateway = settings.TUTOR_GATEWAY?.trim()
  const limits = { perUser: count(settings.ASSISTANT_PER_USER) ?? ASSISTANT_PER_USER, perDay: count(settings.ASSISTANT_PER_DAY) ?? ASSISTANT_PER_DAY }
  if (settings.AI && gateway) {
    const model = catalogModel(named)
    return { ask: cloudflareTutor(settings.AI, gateway, model, ASSISTANT_TUNING), model, ...limits }
  }
  const key = settings.ANTHROPIC_API_KEY?.trim()
  if (key) return { ask: anthropicTutor(key, named, ASSISTANT_TUNING), model: named, ...limits }
  return undefined
}
