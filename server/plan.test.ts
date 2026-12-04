/**
 * The paid plan and the AI drafts: Paddle's notices and calls, the AI writer, and the routes that
 * use them, against SQLite with the real migrations. Nothing here reaches the network: Paddle and
 * fal.ai are answered by fake `fetch` functions that record what was sent.
 */
import { createHmac } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { PLAN } from '../shared/plan.ts'
import { SESSION_HEADER } from '../shared/limits.ts'
import { AiUnavailable, AiUnusable, falWriter, fakeWriter, FAL_CHAT_URL, notebookFromDraft, parseDraft, systemPrompt, userPrompt, type NotebookWriter } from './ai.ts'
import { createApi, SESSION_COOKIE } from './app.ts'
import { PENDING_MS } from './billing.ts'
import { asSqlDb, openDb } from './db.ts'
import { createPaddle, PaddleError, readSubscriptionNotice, SIGNATURE_TOLERANCE_MS, verifySignature, type PaddleClient, type PaddleSettings } from './paddle.ts'
import { sweepExpired } from './sweep.ts'

const HOST = 'lab.test'
const START = Date.UTC(2026, 11, 4, 9, 0, 0)
const DAY = 86_400_000
const SECRET = 'pdl_ntfset_01hxxxxxxxxxxxxxxxxxxxxxxx_secret'
const CUSTOMER = 'ctm_01h8441jn5pcwrfhwh78jqt8hk'
const SUBSCRIPTION = 'sub_01h04vsc0qhwtsbsxh3422wjs4'

const settings: PaddleSettings = {
  apiKey: 'pdl_live_apikey_01aaaaaaaaaaaaaaaaaaaaaaaa_secretsecretsecret',
  priceId: 'pri_01gsz8x8sawmvhz1pv30nge1ke',
  webhookSecret: SECRET,
  clientToken: 'live_7d279f61a3499fed520f7cd8c08',
  sandbox: false,
  priceLabel: '€5 a month',
}

// --- Fakes ---------------------------------------------------------------------------------------------

interface Sent {
  url: string
  init: RequestInit
  body: any
}

/** A fetch that answers from a queue (or one fixed answer) and records every request. */
function fakeFetch(...answers: Array<{ status?: number; json?: unknown; text?: string } | Error>) {
  const sent: Sent[] = []
  const fn = async (url: string, init?: RequestInit) => {
    sent.push({ url, init: init ?? {}, body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined })
    const answer = answers.length > 1 ? answers.shift()! : answers[0]
    if (answer instanceof Error) throw answer
    return new Response(answer.text ?? JSON.stringify(answer.json ?? {}), { status: answer.status ?? 200, headers: { 'content-type': 'application/json' } })
  }
  return { fn, sent }
}

function sign(body: string, secret = SECRET, ts = Math.floor(START / 1000)): string {
  return `ts=${ts};h1=${createHmac('sha256', secret).update(`${ts}:${body}`).digest('hex')}`
}

/** A notice about a subscription, in the shape Paddle sends. */
function notice(over: { type?: string; at?: string; id?: string; userId?: string | null; status?: string; start?: string | null; end?: string | null; change?: unknown; canceledAt?: string | null; eventId?: string } = {}) {
  const custom = over.userId === null ? null : { user_id: over.userId }
  return {
    event_id: over.eventId ?? 'evt_01gks14ge726w50ch2tmaw2a1x',
    event_type: over.type ?? 'subscription.created',
    occurred_at: over.at ?? '2026-12-04T09:00:00.123456789Z',
    notification_id: 'ntf_01gks14gx2e28e4r4bz3dvzzde',
    data: {
      id: over.id ?? SUBSCRIPTION,
      status: over.status ?? 'active',
      customer_id: CUSTOMER,
      custom_data: custom,
      current_billing_period: over.start === null ? null : { starts_at: over.start ?? '2026-12-04T09:00:00Z', ends_at: over.end ?? '2027-01-04T09:00:00Z' },
      scheduled_change: over.change ?? null,
      canceled_at: over.canceledAt ?? null,
    },
  }
}

// --- The world ---------------------------------------------------------------------------------------

interface Answer {
  status: number
  body: Record<string, any>
}

function world(options: { ai?: NotebookWriter | null; paddle?: PaddleClient | null } = {}) {
  const db = openDb(':memory:')
  const clock = { t: START }
  const paddle = options.paddle === undefined ? createPaddle(settings, fakeFetch({ json: {} }).fn) : (options.paddle ?? undefined)
  const ai = options.ai === undefined ? fakeWriter() : (options.ai ?? undefined)
  const api = createApi({ db: asSqlDb(db), secureCookies: false, clientIp: () => '203.0.113.7', now: () => clock.t, ai, paddle, appUrl: 'https://lab.test/' })

  const browser = () => {
    const state = { cookie: '', secret: '' }
    const call = async (method: string, path: string, body?: unknown, extra: { headers?: Record<string, string>; raw?: string } = {}): Promise<Answer> => {
      const write = method !== 'GET'
      const res = await api.request(`http://${HOST}/api${path}`, {
        method,
        headers: {
          host: HOST,
          ...(write && { 'content-type': 'application/json', origin: `http://${HOST}` }),
          ...(state.cookie && { cookie: state.cookie }),
          ...(state.secret && { [SESSION_HEADER]: state.secret }),
          ...extra.headers,
        },
        body: extra.raw !== undefined ? extra.raw : body === undefined ? undefined : JSON.stringify(body),
      })
      const set = res.headers.get('set-cookie')
      if (set?.startsWith(`${SESSION_COOKIE}=`)) {
        const value = set.split(';')[0]
        state.cookie = value.endsWith('=') ? '' : value
      }
      const parsed = (await res.json()) as Record<string, any>
      if (typeof parsed.sessionSecret === 'string') state.secret = parsed.sessionSecret
      return { status: res.status, body: parsed }
    }
    return { state, call }
  }

  const person = async (name: string, role: 'teacher' | 'student' = 'teacher') => {
    const b = browser()
    const res = await b.call('POST', '/auth/register', { email: `${name.toLowerCase().replace(/\W+/g, '.')}@lab.test`, password: `${name} password`, name, role })
    if (res.status !== 201) throw new Error(`sign-up failed: ${JSON.stringify(res.body)}`)
    return { ...b, id: res.body.user.id as string, password: `${name} password` }
  }

  /** What Paddle sends: a signed notice. */
  const webhook = (body: unknown, header?: string | null): Promise<Answer> => {
    const raw = JSON.stringify(body)
    return browser().call('POST', '/paddle/webhook', undefined, { raw, headers: header === null ? {} : { 'paddle-signature': header ?? sign(raw, SECRET, Math.floor(clock.t / 1000)) } })
  }

  /** A teacher with a course and an assignment, and a student who is in the course (the assignment is published). */
  const classroom = async () => {
    const teacher = await person('Tess Teacher')
    const courseId = (await teacher.call('POST', '/courses', { name: 'NLP 101', term: 'Autumn 2026' })).body.id as string
    const code = (await teacher.call('GET', `/courses/${courseId}`)).body.course.joinCode as string
    const assignmentId = (await teacher.call('POST', `/courses/${courseId}/assignments`, { title: 'Homework 1' })).body.id as string
    const student = await person('Sam Student', 'student')
    expect((await student.call('POST', '/courses/join', { code })).status).toBe(201)
    return { teacher, student, courseId, assignmentId }
  }

  const draftBody = { topic: 'Sorting a list of numbers by hand', level: 'beginner', exercises: 2 }
  return { db, api, clock, browser, person, webhook, classroom, draftBody }
}

type World = ReturnType<typeof world>

/** The account of `userId` has the plan: what Paddle's notice does. */
async function subscribe(w: World, userId: string, over: Parameters<typeof notice>[0] = {}) {
  const res = await w.webhook(notice({ userId, ...over }))
  expect(res.status).toBe(200)
  return res
}

// --- Paddle's notices ------------------------------------------------------------------------------------

describe('the signature of a notice', () => {
  const body = JSON.stringify(notice({ userId: 'a'.repeat(20) }))
  const now = START

  it('is valid for the right secret, body and time', async () => {
    expect(await verifySignature(body, sign(body), SECRET, now)).toBe(true)
  })

  it('is not valid for another secret, a changed body, a missing header or a broken one', async () => {
    expect(await verifySignature(body, sign(body, 'another secret'), SECRET, now)).toBe(false)
    expect(await verifySignature(`${body} `, sign(body), SECRET, now)).toBe(false)
    expect(await verifySignature(body, null, SECRET, now)).toBe(false)
    expect(await verifySignature(body, undefined, SECRET, now)).toBe(false)
    expect(await verifySignature(body, 'h1=abc', SECRET, now)).toBe(false)
    expect(await verifySignature(body, 'ts=abc;h1=abc', SECRET, now)).toBe(false)
    expect(await verifySignature(body, sign(body), '', now)).toBe(false)
  })

  it('has to be recent, in both directions', async () => {
    const ts = Math.floor(START / 1000)
    expect(await verifySignature(body, sign(body), SECRET, now + SIGNATURE_TOLERANCE_MS - 1_000)).toBe(true)
    expect(await verifySignature(body, sign(body), SECRET, now + SIGNATURE_TOLERANCE_MS + 2_000)).toBe(false)
    expect(await verifySignature(body, sign(body, SECRET, ts + 3_600), SECRET, now)).toBe(false)
  })

  it('may carry several signatures while a secret is changed: one that matches is enough', async () => {
    const good = sign(body)
    expect(await verifySignature(body, `${good};h1=${'0'.repeat(64)}`, SECRET, now)).toBe(true)
    expect(await verifySignature(body, `ts=${Math.floor(START / 1000)};h1=${'0'.repeat(64)};${good.split(';')[1]}`, SECRET, now)).toBe(true)
  })
})

describe('reading a notice', () => {
  const user = 'b'.repeat(20)

  it('reads the subscription, the account and the times (to the millisecond, from nanoseconds)', () => {
    const read = readSubscriptionNotice(notice({ userId: user }))!
    expect(read).toEqual({
      eventId: 'evt_01gks14ge726w50ch2tmaw2a1x',
      occurredAt: Date.UTC(2026, 11, 4, 9, 0, 0, 123),
      userId: user,
      customerId: CUSTOMER,
      subscriptionId: SUBSCRIPTION,
      status: 'active',
      periodStart: Date.UTC(2026, 11, 4, 9),
      periodEnd: Date.UTC(2027, 0, 4, 9),
      endsAt: null,
    })
  })

  it('takes the end of access from the day a cancelled plan stopped, or the day a cancellation is set for', () => {
    expect(readSubscriptionNotice(notice({ userId: user, status: 'canceled', start: null, canceledAt: '2026-12-20T10:00:00Z' }))).toMatchObject({ status: 'canceled', periodEnd: null, endsAt: Date.UTC(2026, 11, 20, 10) })
    expect(readSubscriptionNotice(notice({ userId: user, change: { action: 'cancel', effective_at: '2027-01-04T09:00:00Z', resume_at: null } }))).toMatchObject({ status: 'active', endsAt: Date.UTC(2027, 0, 4, 9) })
    expect(readSubscriptionNotice(notice({ userId: user, change: { action: 'pause', effective_at: '2027-01-04T09:00:00Z', resume_at: null } }))?.endsAt).toBeNull()
  })

  it('has no account if custom_data has none or has something else than an id of this site', () => {
    expect(readSubscriptionNotice(notice({ userId: null }))?.userId).toBeNull()
    expect(readSubscriptionNotice(notice({ userId: 'not an id' }))?.userId).toBeNull()
  })

  it('is nothing for another kind of notice or for one that is not well formed', () => {
    expect(readSubscriptionNotice(notice({ userId: user, type: 'transaction.completed' }))).toBeNull()
    expect(readSubscriptionNotice(notice({ userId: user, id: 'sub_../../x' }))).toBeNull()
    expect(readSubscriptionNotice(notice({ userId: user, at: 'yesterday' }))).toBeNull()
    expect(readSubscriptionNotice(null)).toBeNull()
    expect(readSubscriptionNotice([])).toBeNull()
    expect(readSubscriptionNotice({ event_type: 'subscription.created' })).toBeNull()
  })
})

// --- Calls to Paddle -------------------------------------------------------------------------------------

describe('calls to Paddle', () => {
  it('starts a purchase: one item, the account in custom_data, the checkout page of this site, the key as a bearer token', async () => {
    const f = fakeFetch({ json: { data: { id: 'txn_01hgk505qdyvbrmhpp14b97jgz', checkout: { url: 'https://lab.test/checkout?_ptxn=txn_01hgk505qdyvbrmhpp14b97jgz' } } } })
    const url = await createPaddle(settings, f.fn).createCheckout('c'.repeat(20), 'https://lab.test/checkout')
    expect(url).toBe('https://lab.test/checkout?_ptxn=txn_01hgk505qdyvbrmhpp14b97jgz')
    expect(f.sent).toHaveLength(1)
    expect(f.sent[0].url).toBe('https://api.paddle.com/transactions')
    expect((f.sent[0].init.headers as Record<string, string>).Authorization).toBe(`Bearer ${settings.apiKey}`)
    expect(f.sent[0].body).toEqual({ items: [{ price_id: settings.priceId, quantity: 1 }], custom_data: { user_id: 'c'.repeat(20) }, checkout: { url: 'https://lab.test/checkout' } })
  })

  it('uses the sandbox address for test payments', async () => {
    const f = fakeFetch({ json: { data: { checkout: { url: 'https://lab.test/checkout?_ptxn=txn_1' } } } })
    await createPaddle({ ...settings, sandbox: true }, f.fn).createCheckout('c'.repeat(20), 'https://lab.test/checkout')
    expect(f.sent[0].url).toBe('https://sandbox-api.paddle.com/transactions')
  })

  it('says so, without the key or the details, when Paddle refuses, cannot be reached or gives no checkout address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(createPaddle(settings, fakeFetch({ status: 403, json: { error: { code: 'forbidden', detail: 'Missing permission' } } }).fn).createCheckout('c'.repeat(20), 'https://lab.test/checkout')).rejects.toBeInstanceOf(PaddleError)
      await expect(createPaddle(settings, fakeFetch(new Error('offline')).fn).createCheckout('c'.repeat(20), 'https://lab.test/checkout')).rejects.toThrow(/cannot be reached/)
      await expect(createPaddle(settings, fakeFetch({ json: { data: { checkout: { url: null } } } }).fn).createCheckout('c'.repeat(20), 'https://lab.test/checkout')).rejects.toBeInstanceOf(PaddleError)
      await expect(createPaddle(settings, fakeFetch({ json: { data: { checkout: { url: 'http://insecure.test/' } } } }).fn).createCheckout('c'.repeat(20), 'https://lab.test/checkout')).rejects.toBeInstanceOf(PaddleError)
      await expect(createPaddle(settings, fakeFetch({}).fn).createCheckout('not an id', 'https://lab.test/checkout')).rejects.toBeInstanceOf(PaddleError)
      expect(JSON.stringify(log.mock.calls)).not.toContain(settings.apiKey)
    } finally {
      log.mockRestore()
    }
  })

  it('opens the customer portal for a subscription, and cancels now', async () => {
    const f = fakeFetch(
      { json: { data: { urls: { general: { overview: 'https://customer-portal.paddle.com/cpl_1?action=overview' }, subscriptions: [{ cancel_subscription: 'https://customer-portal.paddle.com/cpl_1?action=cancel_subscription' }] } } } },
      { json: { data: { id: SUBSCRIPTION } } },
    )
    const paddle = createPaddle(settings, f.fn)
    expect(await paddle.portal(CUSTOMER, SUBSCRIPTION)).toEqual({ url: 'https://customer-portal.paddle.com/cpl_1?action=overview', cancelUrl: 'https://customer-portal.paddle.com/cpl_1?action=cancel_subscription' })
    expect(f.sent[0].url).toBe(`https://api.paddle.com/customers/${CUSTOMER}/portal-sessions`)
    expect(f.sent[0].body).toEqual({ subscription_ids: [SUBSCRIPTION] })
    await paddle.cancelNow(SUBSCRIPTION)
    expect(f.sent[1].url).toBe(`https://api.paddle.com/subscriptions/${SUBSCRIPTION}/cancel`)
    expect(f.sent[1].body).toEqual({ effective_from: 'immediately' })
    await expect(paddle.portal('ctm_../x', SUBSCRIPTION)).rejects.toBeInstanceOf(PaddleError)
    await expect(paddle.cancelNow('sub_/../x')).rejects.toBeInstanceOf(PaddleError)
  })
})

// --- The AI writer -----------------------------------------------------------------------------------------

const answer = {
  title: 'Sorting by hand',
  cells: [
    { type: 'markdown', source: '# Sorting by hand\n\nPut the numbers in order.' },
    { type: 'code', source: 'def smallest(xs):\n    # TODO\n    raise NotImplementedError', solution: 'def smallest(xs):\n    return min(xs)' },
    { type: 'check', source: 'assert smallest([3, 1, 2]) == 1, "smallest([3, 1, 2]) should be 1"' },
  ],
}

describe('the answer of the AI', () => {
  it('becomes a notebook: markdown, code and tagged check cells, the solutions kept apart', () => {
    const built = notebookFromDraft(parseDraft(JSON.stringify(answer)))
    const nb = built.notebook as any
    expect(nb.nbformat).toBe(4)
    expect(nb.cells.map((c: any) => c.cell_type)).toEqual(['markdown', 'code', 'code'])
    expect(nb.cells[2].metadata).toEqual({ tags: ['check'] })
    expect(nb.cells[1].source.join('')).toContain('raise NotImplementedError')
    expect(JSON.stringify(nb)).not.toContain('min(xs)')
    expect(built.solutions).toEqual([{ cell: 2, code: 'def smallest(xs):\n    return min(xs)' }])
    expect(built.name).toBe('sorting-by-hand.ipynb')
    expect(new Set(nb.cells.map((c: any) => c.id)).size).toBe(3)
  })

  it('may come in a Markdown fence or with words around it', () => {
    expect(parseDraft('```json\n' + JSON.stringify(answer) + '\n```').cells).toHaveLength(3)
    expect(parseDraft('Here is the notebook:\n' + JSON.stringify(answer) + '\nI hope it helps.').title).toBe('Sorting by hand')
  })

  it('is refused when it is not a notebook that can be used', () => {
    const bad = (value: unknown) => expect(() => parseDraft(typeof value === 'string' ? value : JSON.stringify(value))).toThrow(AiUnusable)
    bad('I cannot do that.')
    bad({ title: 'x' })
    bad({ cells: [] })
    bad({ cells: 'nope' })
    bad({ ...answer, cells: [...answer.cells, { type: 'video', source: 'x' }] })
    bad({ ...answer, cells: [...answer.cells, { type: 'code', source: '' }] })
    bad({ ...answer, cells: [...answer.cells, { type: 'markdown' }] })
    bad({ ...answer, cells: answer.cells.filter((c) => c.type !== 'check') })
    bad({ ...answer, cells: answer.cells.filter((c) => c.type !== 'markdown') })
    bad({ ...answer, cells: [answer.cells[0], { type: 'code', source: 'x = 1' }, answer.cells[2]] })
    bad({ ...answer, cells: [...answer.cells, { type: 'markdown', source: 'x'.repeat(9_000) }] })
    bad({ ...answer, cells: Array.from({ length: 61 }, () => answer.cells[0]) })
  })

  it('drops control characters and gives an untitled notebook a title', () => {
    const draft = parseDraft(JSON.stringify({ cells: answer.cells.map((c) => ({ ...c, source: `\u0000${c.source}\u0007` })) }))
    expect(draft.title).toBe('Notebook')
    expect(draft.cells[0].source).not.toMatch(/[\u0000-\u0008]/)
  })
})

describe('asking a model through fal.ai', () => {
  const request = { topic: 'Sorting a list of numbers by hand', level: 'beginner', exercises: 2, notes: 'Use the word "bubble".' } as const
  const writer = (f: ReturnType<typeof fakeFetch>) => falWriter({ key: 'fal-key-123', model: 'google/gemini-2.5-flash' }, f.fn)

  it('sends one chat request with the key, the model, the rules and what the teacher wrote', async () => {
    const f = fakeFetch({ json: { choices: [{ message: { content: JSON.stringify(answer) } }], usage: { prompt_tokens: 900, completion_tokens: 1500 } } })
    const result = await writer(f).write(request)
    expect(f.sent).toHaveLength(1)
    expect(f.sent[0].url).toBe(FAL_CHAT_URL)
    expect((f.sent[0].init.headers as Record<string, string>).Authorization).toBe('Key fal-key-123')
    const body = f.sent[0].body
    expect(body.model).toBe('google/gemini-2.5-flash')
    expect(body.messages.map((m: any) => m.role)).toEqual(['system', 'user'])
    expect(body.messages[0].content).toBe(systemPrompt(request))
    expect(body.messages[1].content).toBe(userPrompt(request))
    // What the teacher wrote is in the user's message only, never in the rules.
    expect(body.messages[0].content).not.toContain('bubble')
    expect(body.messages[1].content).toContain('Sorting a list of numbers by hand')
    expect(body.messages[1].content).toContain('bubble')
    expect(result.usage).toEqual({ model: 'google/gemini-2.5-flash', inputTokens: 900, outputTokens: 1500 })
    expect(result.draft.cells).toHaveLength(3)
  })

  it('also reads the answer of fal.ai\'s own router form (output)', async () => {
    const f = fakeFetch({ json: { output: JSON.stringify(answer), usage: { prompt_tokens: 1, completion_tokens: 2 } } })
    expect((await writer(f).write(request)).draft.title).toBe('Sorting by hand')
  })

  it('is unavailable, without the key or the text of the request in the log, when fal.ai refuses or cannot be reached', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(writer(fakeFetch({ status: 401, json: { detail: 'Invalid key' } })).write(request)).rejects.toBeInstanceOf(AiUnavailable)
      await expect(writer(fakeFetch({ status: 429, json: {} })).write(request)).rejects.toThrow(/busy/)
      await expect(writer(fakeFetch({ status: 500, text: '<html>' })).write(request)).rejects.toBeInstanceOf(AiUnavailable)
      await expect(writer(fakeFetch(new Error('offline'))).write(request)).rejects.toBeInstanceOf(AiUnavailable)
      expect(JSON.stringify(log.mock.calls)).not.toContain('fal-key-123')
      expect(JSON.stringify(log.mock.calls)).not.toContain('bubble')
    } finally {
      log.mockRestore()
    }
  })

  it('is unusable when the answer has no text or no notebook', async () => {
    await expect(writer(fakeFetch({ json: { choices: [] } })).write(request)).rejects.toBeInstanceOf(AiUnusable)
    await expect(writer(fakeFetch({ json: { choices: [{ message: { content: 'Sorry, I cannot.' } }] } })).write(request)).rejects.toBeInstanceOf(AiUnusable)
  })
})

// --- The routes ----------------------------------------------------------------------------------------------

describe('what the site says it can do', () => {
  it('says whether AI drafts and payments are set up, and gives the checkout page what it needs', async () => {
    const on = (await world().browser().call('GET', '/config')).body
    expect(on.ai).toBe(true)
    expect(on.billing).toEqual({ clientToken: settings.clientToken, sandbox: false, priceLabel: '€5 a month' })
    const off = (await world({ ai: null, paddle: null }).browser().call('GET', '/config')).body
    expect(off.ai).toBe(false)
    expect(off.billing).toBeNull()
    // Never a secret.
    expect(JSON.stringify(on)).not.toContain(settings.apiKey)
    expect(JSON.stringify(on)).not.toContain(SECRET)
  })

  it('starts everybody on the free plan with the free drafts', async () => {
    const w = world()
    expect((await w.browser().call('GET', '/billing')).status).toBe(401)
    const teacher = await w.person('Tess Teacher')
    expect((await teacher.call('GET', '/billing')).body).toEqual({
      billing: true,
      ai: true,
      plan: 'free',
      status: null,
      used: 0,
      limit: PLAN.freeDrafts,
      remaining: PLAN.freeDrafts,
      renewsAt: null,
      endsAt: null,
      pastDue: false,
      priceLabel: '€5 a month',
    })
  })
})

describe('notices from Paddle', () => {
  it('are not accepted without a good signature, and not at all where payments are off', async () => {
    const w = world()
    const body = notice({ userId: (await w.person('Tess Teacher')).id })
    expect((await w.webhook(body, null)).status).toBe(403)
    expect((await w.webhook(body, sign(JSON.stringify(body), 'wrong secret'))).status).toBe(403)
    expect((await world({ paddle: null }).webhook(body)).status).toBe(503)
  })

  it('give the account the plan, and the plan page what it needs', async () => {
    const w = world()
    const teacher = await w.person('Tess Teacher')
    expect((await subscribe(w, teacher.id)).body.result).toBe('applied')
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({
      plan: 'paid',
      status: 'active',
      used: 0,
      limit: PLAN.periodDrafts,
      renewsAt: Date.UTC(2027, 0, 4, 9),
      endsAt: null,
      pastDue: false,
    })
  })

  it('can be applied again without changing anything, and a late older one cannot undo a newer one', async () => {
    const w = world()
    const teacher = await w.person('Tess Teacher')
    await subscribe(w, teacher.id, { at: '2026-12-04T09:00:00Z' })
    expect((await subscribe(w, teacher.id, { at: '2026-12-04T09:00:00Z' })).body.result).toBe('applied')
    await subscribe(w, teacher.id, { type: 'subscription.canceled', status: 'canceled', start: null, canceledAt: '2026-12-10T08:00:00Z', at: '2026-12-10T08:00:00Z' })
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({ plan: 'free', status: 'canceled' })
    // The "created" notice arrives again, late: it is older than the cancellation.
    expect((await subscribe(w, teacher.id, { at: '2026-12-04T09:00:00Z' })).body.result).toBe('stale')
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({ plan: 'free', status: 'canceled' })
  })

  it('show a cancellation that is set for the end of the period, and a payment that is late', async () => {
    const w = world()
    const teacher = await w.person('Tess Teacher')
    await subscribe(w, teacher.id, { type: 'subscription.updated', change: { action: 'cancel', effective_at: '2027-01-04T09:00:00Z', resume_at: null } })
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({ plan: 'paid', renewsAt: null, endsAt: Date.UTC(2027, 0, 4, 9) })
    await subscribe(w, teacher.id, { type: 'subscription.past_due', status: 'past_due', at: '2026-12-05T09:00:00Z' })
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({ plan: 'paid', status: 'past_due', pastDue: true })
    await subscribe(w, teacher.id, { type: 'subscription.paused', status: 'paused', start: null, at: '2026-12-06T09:00:00Z' })
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({ plan: 'free', status: 'paused' })
  })

  it('are matched to the subscription when they carry no account, and ignored when they belong to nobody', async () => {
    const w = world()
    const teacher = await w.person('Tess Teacher')
    await subscribe(w, teacher.id)
    expect((await w.webhook(notice({ userId: null, type: 'subscription.updated', status: 'past_due', at: '2026-12-05T09:00:00Z' }))).body.result).toBe('applied')
    expect((await teacher.call('GET', '/billing')).body.status).toBe('past_due')
    expect((await w.webhook(notice({ userId: null, id: 'sub_01h04vsc0qhwtsbsxh3422wjs5' }))).body.result).toBe('unknown')
    expect((await w.webhook(notice({ userId: 'z'.repeat(20) }))).body.result).toBe('unknown')
    expect((await w.webhook(notice({ userId: teacher.id, type: 'transaction.completed' }))).body.result).toBe('ignored')
    expect((await w.webhook({ hello: 'world' })).body.result).toBe('ignored')
  })

  it('are limited in size', async () => {
    const w = world()
    const raw = JSON.stringify({ filler: 'x'.repeat(300_000) })
    expect((await w.browser().call('POST', '/paddle/webhook', undefined, { raw, headers: { 'paddle-signature': sign(raw) } })).status).toBe(413)
  })
})

describe('buying the plan', () => {
  const checkoutAnswer = { json: { data: { checkout: { url: 'https://lab.test/checkout?_ptxn=txn_01hgk505qdyvbrmhpp14b97jgz' } } } }

  it('hands the signed-in person the address of the checkout, for their own account', async () => {
    const f = fakeFetch(checkoutAnswer)
    const w = world({ paddle: createPaddle(settings, f.fn) })
    expect((await w.browser().call('POST', '/billing/checkout', {})).status).toBe(401)
    const teacher = await w.person('Tess Teacher')
    const res = await teacher.call('POST', '/billing/checkout', {})
    expect(res.status).toBe(200)
    expect(res.body.url).toBe('https://lab.test/checkout?_ptxn=txn_01hgk505qdyvbrmhpp14b97jgz')
    // The checkout page is on this site's own address (APP_URL), whatever address the request came to.
    expect(f.sent[0].body).toMatchObject({ custom_data: { user_id: teacher.id }, checkout: { url: 'https://lab.test/checkout' } })
  })

  it('is not offered where payments are off, to somebody who has the plan, or too often; and says when Paddle fails', async () => {
    const off = world({ paddle: null })
    expect((await (await off.person('Tess Teacher')).call('POST', '/billing/checkout', {})).status).toBe(503)

    const f = fakeFetch(checkoutAnswer)
    const w = world({ paddle: createPaddle(settings, f.fn) })
    const teacher = await w.person('Tess Teacher')
    await subscribe(w, teacher.id)
    expect((await teacher.call('POST', '/billing/checkout', {})).status).toBe(409)
    // Once the plan has been cancelled, a new one can be bought.
    await subscribe(w, teacher.id, { type: 'subscription.canceled', status: 'canceled', start: null, canceledAt: '2026-12-10T08:00:00Z', at: '2026-12-10T08:00:00Z' })
    expect((await teacher.call('POST', '/billing/checkout', {})).status).toBe(200)

    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const broken = world({ paddle: createPaddle(settings, fakeFetch({ status: 500, json: {} }).fn) })
      const res = await (await broken.person('Tess Teacher')).call('POST', '/billing/checkout', {})
      expect(res.status).toBe(503)
      expect(res.body.error).toMatch(/payment service/)
    } finally {
      log.mockRestore()
    }
    const limited = world({ paddle: createPaddle(settings, fakeFetch(checkoutAnswer).fn) })
    const person = await limited.person('Tess Teacher')
    const statuses: number[] = []
    for (let i = 0; i < 12; i++) statuses.push((await person.call('POST', '/billing/checkout', {})).status)
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true)
    expect(statuses.slice(10)).toEqual([429, 429])
  })

  it('opens the portal for a subscriber only', async () => {
    const f = fakeFetch({ json: { data: { urls: { general: { overview: 'https://customer-portal.paddle.com/cpl_1?action=overview' }, subscriptions: [] } } } })
    const w = world({ paddle: createPaddle(settings, f.fn) })
    const teacher = await w.person('Tess Teacher')
    expect((await teacher.call('POST', '/billing/portal', {})).status).toBe(404)
    await subscribe(w, teacher.id)
    const res = await teacher.call('POST', '/billing/portal', {})
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ url: 'https://customer-portal.paddle.com/cpl_1?action=overview', cancelUrl: null })
    expect(f.sent[0].url).toContain(CUSTOMER)
  })
})

describe('drafting a notebook with the AI', () => {
  it('gives the teacher a notebook that the starter editor accepts, with the solutions and the allowance that is left', async () => {
    const w = world()
    const { teacher, assignmentId } = await w.classroom()
    const res = await teacher.call('POST', `/assignments/${assignmentId}/draft`, w.draftBody)
    expect(res.status).toBe(200)
    expect(res.body.notebook.nbformat).toBe(4)
    expect(res.body.name).toMatch(/\.ipynb$/)
    expect(res.body.solutions).toHaveLength(2)
    expect(res.body.state).toMatchObject({ plan: 'free', used: 1, remaining: PLAN.freeDrafts - 1 })
    expect(JSON.stringify(res.body.notebook)).not.toContain('return n * n')
    // It is stored through the usual save of the starter.
    const saved = await teacher.call('PUT', `/assignments/${assignmentId}/starter?version=1`, undefined, { raw: JSON.stringify(res.body.notebook) })
    expect(saved.status).toBe(200)
  })

  it('is for the teacher of the assignment only, and only where the AI is set up', async () => {
    const w = world()
    const { assignmentId } = await w.classroom()
    expect((await w.browser().call('POST', `/assignments/${assignmentId}/draft`, w.draftBody)).status).toBe(401)
    const other = await w.person('Olga Other')
    expect((await other.call('POST', `/assignments/${assignmentId}/draft`, w.draftBody)).status).toBe(404)
    expect((await other.call('POST', `/assignments/${'a'.repeat(20)}/draft`, w.draftBody)).status).toBe(404)
    const off = world({ ai: null })
    const c = await off.classroom()
    expect((await c.teacher.call('POST', `/assignments/${c.assignmentId}/draft`, off.draftBody)).status).toBe(503)
  })

  it('is refused to a student of a published assignment', async () => {
    const w = world()
    const { teacher, student, assignmentId } = await w.classroom()
    expect((await teacher.call('PATCH', `/assignments/${assignmentId}`, { state: 'published' })).status).toBe(200)
    expect((await student.call('POST', `/assignments/${assignmentId}/draft`, w.draftBody)).status).toBe(403)
  })

  it('checks what the teacher asked for', async () => {
    const w = world()
    const { teacher, assignmentId } = await w.classroom()
    const ask = (body: unknown) => teacher.call('POST', `/assignments/${assignmentId}/draft`, body)
    for (const bad of [
      {},
      { topic: 'short' },
      { topic: 'x'.repeat(1_001) },
      { ...w.draftBody, level: 'expert' },
      { ...w.draftBody, exercises: 0 },
      { ...w.draftBody, exercises: 9 },
      { ...w.draftBody, exercises: 2.5 },
      { ...w.draftBody, exercises: '2' },
      { ...w.draftBody, notes: 'x'.repeat(2_001) },
      { ...w.draftBody, notes: 5 },
    ]) {
      expect((await ask(bad)).status, JSON.stringify(bad).slice(0, 60)).toBe(400)
    }
    // Nothing of that used up a draft.
    expect((await teacher.call('GET', '/billing')).body.used).toBe(0)
    expect((await ask({ topic: w.draftBody.topic })).status).toBe(200)
  })

  it('stops after the free drafts, says what to do, and counts only what worked', async () => {
    let failNext: Error | null = null
    const w = world({
      ai: {
        async write(request, signal) {
          if (failNext) throw failNext
          return fakeWriter().write(request, signal)
        },
      },
    })
    const { teacher, assignmentId } = await w.classroom()
    const ask = () => teacher.call('POST', `/assignments/${assignmentId}/draft`, w.draftBody)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      failNext = new AiUnavailable('The AI is busy.')
      const down = await ask()
      expect(down.status).toBe(503)
      failNext = new AiUnusable('The answer was not a notebook.')
      const odd = await ask()
      expect(odd.status).toBe(502)
      expect(odd.body.error).toMatch(/did not use up a draft/)
      failNext = null
      expect((await teacher.call('GET', '/billing')).body.used).toBe(0)
      for (let i = 0; i < PLAN.freeDrafts; i++) expect((await ask()).status).toBe(200)
      const used = await ask()
      expect(used.status).toBe(402)
      expect(used.body.plan).toBe('free')
      expect(used.body.error).toContain(String(PLAN.freeDrafts))
    } finally {
      log.mockRestore()
    }
  })

  it('does not let requests made at the same moment take more drafts than there are', async () => {
    const delay = vi.fn(async (request: Parameters<NotebookWriter['write']>[0]) => {
      await new Promise((done) => setTimeout(done, 20))
      return fakeWriter().write(request)
    })
    const w = world({ ai: { write: delay } })
    const { teacher, assignmentId } = await w.classroom()
    const answers = await Promise.all(Array.from({ length: 6 }, () => teacher.call('POST', `/assignments/${assignmentId}/draft`, w.draftBody)))
    expect(answers.filter((a) => a.status === 200)).toHaveLength(PLAN.freeDrafts)
    expect(answers.filter((a) => a.status === 402)).toHaveLength(6 - PLAN.freeDrafts)
    expect(delay).toHaveBeenCalledTimes(PLAN.freeDrafts)
  })

  it('gives a subscriber a bigger allowance that starts again with each billing period', async () => {
    const w = world()
    const { teacher, assignmentId } = await w.classroom()
    const ask = () => teacher.call('POST', `/assignments/${assignmentId}/draft`, { ...w.draftBody, exercises: 1 })
    // The free drafts are used up first.
    for (let i = 0; i < PLAN.freeDrafts; i++) expect((await ask()).status).toBe(200)
    expect((await ask()).status).toBe(402)
    // Then the plan is bought: a new allowance, and the free drafts do not count against it.
    await subscribe(w, teacher.id)
    const state = (await teacher.call('GET', '/billing')).body
    expect(state).toMatchObject({ plan: 'paid', used: 0, remaining: PLAN.periodDrafts })
    // Use the whole allowance directly in the database to keep this test quick, then ask once more.
    const start = Date.UTC(2026, 11, 4, 9)
    const insert = w.db.prepare("INSERT INTO ai_drafts (id, user_id, plan, state, created_at) VALUES (?, ?, 'paid', 'done', ?)")
    for (let i = 0; i < PLAN.periodDrafts; i++) insert.run(`d${String(i).padStart(19, '0')}`, teacher.id, start + i)
    const full = await ask()
    expect(full.status).toBe(402)
    expect(full.body.plan).toBe('paid')
    expect(full.body.error).toContain(String(PLAN.periodDrafts))
    // The period renews (Paddle sends the new period): the allowance starts again.
    w.clock.t = Date.UTC(2026, 11, 24, 10)
    await subscribe(w, teacher.id, { type: 'subscription.updated', at: '2026-12-24T09:00:05Z', start: '2026-12-24T09:00:00Z', end: '2027-01-24T09:00:00Z' })
    expect((await teacher.call('GET', '/billing')).body).toMatchObject({ plan: 'paid', used: 0, remaining: PLAN.periodDrafts })
    expect((await ask()).status).toBe(200)
  })

  it('does not count a draft that was lost while it was pending, after a while', async () => {
    const w = world()
    const teacher = await w.person('Tess Teacher')
    const insert = w.db.prepare("INSERT INTO ai_drafts (id, user_id, plan, state, created_at) VALUES (?, ?, 'free', 'pending', ?)")
    for (let i = 0; i < PLAN.freeDrafts; i++) insert.run(`p${String(i).padStart(19, '0')}`, teacher.id, START)
    expect((await teacher.call('GET', '/billing')).body.used).toBe(PLAN.freeDrafts)
    w.clock.t += PENDING_MS + 1_000
    expect((await teacher.call('GET', '/billing')).body.used).toBe(0)
    await sweepExpired(asSqlDb(w.db), w.clock.t)
    expect((w.db.prepare('SELECT COUNT(*) AS n FROM ai_drafts').get() as { n: number }).n).toBe(0)
  })

  it('keeps nothing of what the teacher wrote or of what the AI answered', async () => {
    const w = world()
    const { teacher, assignmentId } = await w.classroom()
    const topic = 'Zebra-striped quokka sorting algorithms'
    expect((await teacher.call('POST', `/assignments/${assignmentId}/draft`, { ...w.draftBody, topic, notes: 'Mention the quokka-notes marker.' })).status).toBe(200)
    const tables = (w.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((t) => t.name)
    for (const table of tables) {
      const dump = JSON.stringify(w.db.prepare(`SELECT * FROM "${table}"`).all())
      expect(dump, table).not.toContain('Zebra')
      expect(dump, table).not.toContain('quokka')
    }
  })
})

describe('deleting an account that has the plan', () => {
  it('cancels the plan with Paddle first', async () => {
    const f = fakeFetch({ json: { data: { id: SUBSCRIPTION } } })
    const w = world({ paddle: createPaddle(settings, f.fn) })
    const teacher = await w.person('Tess Teacher')
    await subscribe(w, teacher.id)
    expect((await teacher.call('POST', '/auth/delete', { password: teacher.password })).status).toBe(200)
    expect(f.sent).toHaveLength(1)
    expect(f.sent[0].url).toBe(`https://api.paddle.com/subscriptions/${SUBSCRIPTION}/cancel`)
    expect(f.sent[0].body).toEqual({ effective_from: 'immediately' })
    expect((w.db.prepare('SELECT COUNT(*) AS n FROM subscriptions').get() as { n: number }).n).toBe(0)
  })

  it('keeps the account if the plan cannot be cancelled, so that it does not go on charging', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const w = world({ paddle: createPaddle(settings, fakeFetch({ status: 500, json: {} }).fn) })
      const teacher = await w.person('Tess Teacher')
      await subscribe(w, teacher.id)
      const res = await teacher.call('POST', '/auth/delete', { password: teacher.password })
      expect(res.status).toBe(503)
      expect(res.body.error).toMatch(/was not deleted/)
      expect((await teacher.call('GET', '/billing')).status).toBe(200)
    } finally {
      log.mockRestore()
    }
  })

  it('keeps the account too where payments have been switched off since the plan was bought', async () => {
    const w = world({ paddle: null })
    const teacher = await w.person('Tess Teacher')
    w.db
      .prepare("INSERT INTO subscriptions (user_id, customer_id, subscription_id, status, period_start, period_end, ends_at, event_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?, NULL, ?, ?)")
      .run(teacher.id, CUSTOMER, SUBSCRIPTION, START, START + 30 * DAY, START, START)
    const res = await teacher.call('POST', '/auth/delete', { password: teacher.password })
    expect(res.status).toBe(503)
    expect((await teacher.call('GET', '/billing')).status).toBe(200)
  })

  it('needs no call to Paddle for somebody who never bought, or whose plan has ended', async () => {
    const f = fakeFetch({ json: {} })
    const w = world({ paddle: createPaddle(settings, f.fn) })
    const never = await w.person('Nora Never')
    expect((await never.call('POST', '/auth/delete', { password: never.password })).status).toBe(200)
    const ended = await w.person('Eli Ended')
    await subscribe(w, ended.id, { type: 'subscription.canceled', status: 'canceled', start: null, canceledAt: '2026-12-10T08:00:00Z', at: '2026-12-10T08:00:00Z' })
    expect((await ended.call('POST', '/auth/delete', { password: ended.password })).status).toBe(200)
    expect(f.sent).toHaveLength(0)
  })
})
