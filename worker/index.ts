/**
 * Cloudflare Workers entry. Static files are served straight from the assets (wrangler.jsonc sends
 * only /api/* and the videos here, see server/ranges.ts); /api/* runs the same API as the Node server, backed by D1.
 */
import { createApi, type Api, type PublicConfig } from '../server/app.ts'
import { cloudflareMailer, type EmailBinding } from '../server/cloudflare-mail.ts'
import { lessonsFromAssets } from '../server/lesson-assets.ts'
import { isVideo, withRange } from '../server/ranges.ts'
import type { SqlDb } from '../server/sql.ts'
import { sweepExpired } from '../server/sweep.ts'
import { speakerFromSettings } from '../server/video.ts'
import { assistantFromSettings, tutorFromSettings, type AiBinding } from '../server/tutorModel.ts'

/** The parts of Cloudflare's bindings that are used here. */
interface AssetsBinding {
  fetch(request: Request): Promise<Response>
}

interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void
}

export interface Env {
  /** The D1 database. Absent on pull-request previews: the site is then the playground only. */
  DB?: SqlDb
  ASSETS: AssetsBinding
  /** Cloudflare Email Service (send_email in wrangler.jsonc). Without it, "forgot password" does not send email and teachers write to the people they invite themselves. */
  EMAIL?: EmailBinding
  /** The site's address for links in emails, for example https://notebooks.example.edu. */
  APP_URL?: string
  /** The address emails come from; it must be on a domain set up for Email Sending. */
  MAIL_FROM?: string
  /** Who is responsible for the data (privacy page). Empty until the owner fills them in. */
  CONTROLLER_NAME?: string
  CONTROLLER_CONTACT?: string
  /**
   * The lesson tutor and the teacher's assistant (server/tutorModel.ts). With the AI binding
   * ("ai" in wrangler.jsonc) and TUTOR_GATEWAY, questions go through Cloudflare AI Gateway, which
   * holds the credentials. Without a gateway, ANTHROPIC_API_KEY (a secret) asks Anthropic
   * directly. With neither, both are off and the lessons show hints only.
   */
  AI?: AiBinding
  TUTOR_GATEWAY?: string
  ANTHROPIC_API_KEY?: string
  TUTOR_MODEL?: string
  TUTOR_PER_VISITOR?: string
  TUTOR_PER_DAY?: string
  /** "on" switches the assistant at /assistant on. */
  ASSISTANT?: string
  ASSISTANT_MODEL?: string
  ASSISTANT_PER_USER?: string
  ASSISTANT_PER_DAY?: string
  /** A secret: the voice of the videos people make of a notebook (server/video.ts). Without it they have captions and music. */
  ELEVENLABS_API_KEY?: string
  ELEVENLABS_VOICE?: string
  ELEVENLABS_MODEL?: string
}

const JSON_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }

const apis = new Map<boolean, { db: SqlDb; api: Api }>()

/** The API for this database. `secure` is false only under `wrangler dev`, which serves plain http on localhost. */
function apiFor(env: Env, db: SqlDb, secure: boolean): Api {
  let entry = apis.get(secure)
  if (entry?.db !== db) {
    entry = {
      db,
      api: createApi({
        db,
        secureCookies: secure,
        sendEmail: cloudflareMailer(env.EMAIL, env.MAIL_FROM),
        appUrl: env.APP_URL,
        controllerName: env.CONTROLLER_NAME,
        controllerContact: env.CONTROLLER_CONTACT,
        tutor: tutorFromSettings(env),
        lessons: lessonsFromAssets(env.ASSETS),
        assistant: assistantFromSettings(env),
        speak: speakerFromSettings(env),
      }),
    }
    apis.set(secure, entry)
  }
  return entry.api
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContextLike): Promise<Response> {
    const url = new URL(request.url)
    const { pathname } = url
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      if (!env.DB) {
        // No database (a preview): the page asks /api/config once and shows the playground only.
        // Everything else answers 503.
        if (pathname === '/api/config' && request.method === 'GET') {
          const config: PublicConfig = {
            accounts: false,
            passwordReset: false,
            controller: { name: env.CONTROLLER_NAME?.trim() ?? '', contact: env.CONTROLLER_CONTACT?.trim() ?? '' },
          }
          return Response.json(config, { headers: JSON_HEADERS })
        }
        return Response.json({ error: 'Accounts are not set up on this deployment.' }, { status: 503, headers: JSON_HEADERS })
      }
      // The session cookie is marked Secure everywhere except under `wrangler dev` (http on localhost).
      const local = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
      const api = apiFor(env, env.DB, !local)
      return api.fetch(request, env, ctx as never)
    }
    if (isVideo(pathname)) {
      // The assets are asked for the whole file: they would send it anyway.
      const headers = new Headers(request.headers)
      for (const name of ['Range', 'If-Range']) headers.delete(name)
      return withRange(request, await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers })))
    }
    return env.ASSETS.fetch(request)
  },

  // Once a day (triggers.crons in wrangler.jsonc): delete expired sessions, reset links and rate-limit rows.
  async scheduled(_controller: unknown, env: Env, ctx: ExecutionContextLike): Promise<void> {
    if (env.DB) ctx.waitUntil(sweepExpired(env.DB))
  },
}
