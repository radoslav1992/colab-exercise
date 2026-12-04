/**
 * End-to-end tests of the AI drafts and the paid plan: the "Draft with AI" dialog in the starter
 * notebook, the plan page, the payment page and the terms.
 *
 * They run against a Node server (see startPlanSite) that has the AI drafts and the plan set up
 * with a fake writer, which answers a fixed notebook, and a fake Paddle API. Paddle.js itself comes
 * from the internet, so the tests answer its address with a stub (the page's Content-Security-Policy
 * still applies to it). Paddle's notices are signed here with the secret of the fake destination,
 * the way Paddle signs them.
 */
import { createHmac } from 'node:crypto'
import { fakeWriter } from '../../server/ai.ts'
import { createPaddle } from '../../server/paddle.ts'
import { assert, assertEqual, assertExcludes, assertIncludes } from './helpers.mjs'

const SECRET_KEY = 'notebook-lab:session-secret'
const PADDLE_JS = 'https://cdn.paddle.com/paddle/v2/paddle.js'
const PORTAL = 'https://customer-portal.paddle.com/cpl_01hv8x5pzjzmqa2s8k7vwd4e1f?token=test'
const TRANSACTION = 'txn_01hv8x5pzjzmqa2s8k7vwd4e1f'
const CUSTOMER = 'ctm_01hv8x5pzjzmqa2s8k7vwd4e1f'
const SUBSCRIPTION = 'sub_01hv8x5pzjzmqa2s8k7vwd4e1f'

const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })

/** The server of these tests, and what a test needs to know about its fake Paddle. */
export async function startPlanSite({ startServer, root, headersFile, controller }) {
  const settings = {
    apiKey: 'pdl_test_key',
    priceId: 'pri_01h0j589qt1nee24210teqtz57',
    webhookSecret: 'pdl_ntfset_test_secret',
    clientToken: 'test_0123456789abcdef',
    sandbox: true,
    priceLabel: '€5 a month',
  }
  /** What the site asked Paddle for. */
  const calls = []
  const fakePaddle = async (url, init) => {
    const path = new URL(url).pathname
    const body = init?.body ? JSON.parse(String(init.body)) : null
    calls.push({ method: init?.method, path, body, authorization: init?.headers?.Authorization })
    // Paddle answers with the address it was given and the transaction, on https (this server is plain http).
    if (path === '/transactions') return json({ data: { id: TRANSACTION, checkout: { url: `${body.checkout.url.replace(/^http:/, 'https:')}?_ptxn=${TRANSACTION}` } } })
    if (path.endsWith('/portal-sessions')) return json({ data: { urls: { general: { overview: PORTAL }, subscriptions: [{ cancel_subscription: `${PORTAL}&cancel=1` }] } } })
    if (path.endsWith('/cancel')) return json({ data: {} })
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } })
  }
  const server = await startServer({
    root,
    headersFile,
    controllerName: controller.name,
    controllerContact: controller.contact,
    ai: fakeWriter(),
    paddle: createPaddle(settings, fakePaddle),
  })
  return { ...server, settings, calls }
}

/** A notice about a subscription, signed and sent the way Paddle does. */
async function sendNotice(site, userId, { status = 'active', occurredAt = Date.now(), change = null, periodStart = Date.now() - 86_400_000, periodEnd = Date.now() + 29 * 86_400_000 } = {}) {
  const body = {
    event_id: `evt_${Math.random().toString(36).slice(2, 12).padEnd(10, '0')}`,
    event_type: 'subscription.updated',
    occurred_at: new Date(occurredAt).toISOString(),
    data: {
      id: SUBSCRIPTION,
      customer_id: CUSTOMER,
      status,
      custom_data: { user_id: userId },
      current_billing_period: { starts_at: new Date(periodStart).toISOString(), ends_at: new Date(periodEnd).toISOString() },
      scheduled_change: change,
    },
  }
  const raw = JSON.stringify(body)
  const ts = Math.floor(Date.now() / 1000)
  const h1 = createHmac('sha256', site.settings.webhookSecret).update(`${ts}:${raw}`).digest('hex')
  const response = await fetch(`${site.url}/api/paddle/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'paddle-signature': `ts=${ts};h1=${h1}` }, body: raw })
  assertEqual(response.status, 200, 'the signed notice is accepted')
  return (await response.json()).result
}

export function register(suite, env) {
  const site = env.planSite
  const base = site.url

  const context = () => env.browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true, locale: 'en-GB', timezoneId: 'Europe/Sofia' })

  const watch = (page) => {
    const problems = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()}`)
    })
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
    return problems
  }

  const shot = async (page, name) => {
    if (!env.screenshotDir) return
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${env.screenshotDir}/${name}.png`, fullPage: true })
  }

  /** Sign up through the dialog on the landing page, as a person does. Ends on "My courses". */
  async function signUp(page, url, who) {
    await page.goto(`${url}/`)
    await page.locator('.site-tools :is(a, button)', { hasText: 'Sign in' }).click()
    const dialog = page.locator('dialog[open]')
    await dialog.getByRole('button', { name: 'Create an account' }).click()
    await dialog.getByLabel('Your name').fill(who.name)
    await dialog.getByLabel('Email').fill(who.email)
    await dialog.getByLabel('Password').fill(who.password)
    await dialog.locator(`input[type=radio][value=${who.role}]`).check()
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await page.waitForURL('**/courses')
    await page.getByRole('heading', { name: 'My courses' }).waitFor()
  }

  /** A call to the API with the session this page has, the way the page makes it. */
  const call = (page, method, path, body) =>
    page.evaluate(
      async ({ method, path, body, key }) => {
        const response = await fetch(`/api${path}`, {
          method,
          headers: { 'content-type': 'application/json', 'x-session-secret': localStorage.getItem(key) ?? '' },
          body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
          credentials: 'same-origin',
        })
        return { status: response.status, body: await response.json() }
      },
      { method, path, body, key: SECRET_KEY },
    )

  /** A teacher with a course and an assignment, and the page of the assignment's starter notebook. */
  async function teacherWithStarter(page, url, who) {
    await signUp(page, url, who)
    const course = await call(page, 'POST', '/courses', { name: 'NLP 101', term: '2026', description: '' })
    assertEqual(course.status, 201, 'a course is made')
    const assignment = await call(page, 'POST', `/courses/${course.body.id}/assignments`, { title: 'Homework 1' })
    assertEqual(assignment.status, 201, 'an assignment is made')
    await page.goto(`${url}/starter?id=${assignment.body.id}`)
    await page.waitForSelector('.cell')
    await page.getByRole('button', { name: 'Draft with AI' }).waitFor()
    return assignment.body.id
  }

  const dialog = (page) => page.locator('dialog.draft-dialog[open]')
  const cells = (page) => page.locator('.cell')

  async function askForDraft(page, topic, where) {
    await page.getByRole('button', { name: 'Draft with AI' }).click()
    const box = dialog(page)
    await box.getByLabel('What should the notebook teach?').fill(topic)
    if (where === 'replace') await box.getByLabel('in place of the notebook').check()
    await box.getByRole('button', { name: 'Write the draft' }).click()
    await box.getByRole('heading', { name: 'Your draft is ready' }).waitFor()
    return box
  }

  const teacher = { name: 'Tess Teacher', email: 'tess.plan@lab.test', password: 'teacher password', role: 'teacher' }
  const made = {}

  suite.test('plan and AI: drafts: a teacher drafts the starter notebook, sees the solutions apart from it, adds a second draft, undoes it, and runs out of free drafts', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    made.assignment = await teacherWithStarter(page, base, teacher)
    made.page = page
    made.ctx = ctx
    made.problems = problems
    assertEqual(await cells(page).count(), 1, 'a new starter notebook has one empty cell')

    // The dialog: what it asks, what it says about the allowance and about privacy.
    await page.getByRole('button', { name: 'Draft with AI' }).click()
    let box = dialog(page)
    await box.getByText('You have 3 drafts left of the 3 free ones.').waitFor()
    assertIncludes(await box.innerText(), 'This site does not keep what you type or what comes back', 'the dialog says what is kept')
    assertEqual(await box.getByLabel('in place of the notebook').count(), 0, 'an empty notebook has nothing to replace, so there is no choice')
    // Too little text is refused on the page, without asking the server.
    await box.getByLabel('What should the notebook teach?').fill('short')
    await box.getByRole('button', { name: 'Write the draft' }).click()
    await box.getByText('at least 10 characters').waitFor()
    await shot(page, 'plan-draft-dialog')
    await box.getByRole('button', { name: 'Cancel' }).click()
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
    assertEqual(await cells(page).count(), 1, 'cancelling changes nothing')

    // First draft: into the empty notebook.
    box = await askForDraft(page, 'Cosine similarity of word vectors, with NumPy only')
    const first = await box.innerText()
    assertIncludes(first, 'Solutions (only you see these)', 'the solutions are shown')
    assertIncludes(first, 'return n * n + 1', 'the first solution is in the dialog')
    assertIncludes(first, '# Cell 3', 'the solutions name their cells')
    assertIncludes(first, 'gone', 'the dialog says that the solutions are not kept')
    assertIncludes(first, 'You have 2 drafts left.', 'the allowance went down')
    await shot(page, 'plan-draft-ready')
    await box.getByRole('button', { name: 'Copy solutions' }).waitFor()
    await box.getByRole('button', { name: 'Close' }).click()
    assertEqual(await cells(page).count(), 10, 'the draft is in the notebook: a text cell and three exercises of three cells')
    const text = await cells(page).allInnerTexts()
    assertIncludes(text.join('\n'), 'raise NotImplementedError', 'the exercises are left for the students')
    assertExcludes(text.join('\n'), 'return n * n', 'no solution is in the notebook')
    await page.locator('.save-state[data-save="saved"]').waitFor()

    // The notebook was saved on the server by the usual autosave, with the checks tagged and without the solutions.
    const stored = await call(page, 'GET', `/assignments/${made.assignment}/starter`)
    assertEqual(stored.body.notebook.cells.length, 10, 'the server has the draft')
    assertEqual(stored.body.notebook.cells.filter((c) => (c.metadata.tags ?? []).includes('check')).length, 3, 'three cells are checks')
    assertExcludes(JSON.stringify(stored.body.notebook), 'return n * n', 'no solution on the server')

    // Second draft: the notebook has content now, so the teacher chooses. The default is to add to it.
    await page.getByRole('button', { name: 'Draft with AI' }).click()
    box = dialog(page)
    assert(await box.getByLabel('after what is already in the notebook').isChecked(), 'adding is the default')
    await box.getByLabel('What should the notebook teach?').fill('Attention weights, with a tiny example')
    await box.getByRole('button', { name: 'Write the draft' }).click()
    await box.getByRole('heading', { name: 'Your draft is ready' }).waitFor()
    assertIncludes(await box.innerText(), '# Cell 13', 'the solutions name the cells after the 10 that were there')
    await box.getByRole('button', { name: 'Close' }).click()
    assertEqual(await cells(page).count(), 20, 'the second draft is after the first')
    const notice = page.locator('.notice').filter({ hasText: 'The AI draft is in the notebook' })
    await notice.getByRole('button', { name: 'Undo' }).click()
    assertEqual(await cells(page).count(), 10, 'undo brings back the notebook as it was')

    // Third draft, in place of the notebook. It is the last free one.
    box = await askForDraft(page, 'Temperature in softmax sampling', 'replace')
    assertIncludes(await box.innerText(), 'That was your last draft.', 'the dialog says it was the last')
    await box.getByRole('button', { name: 'Close' }).click()
    assertEqual(await cells(page).count(), 10, 'the notebook was replaced, not added to')

    // Nothing is left: the dialog says so and leads to the plan.
    await page.getByRole('button', { name: 'Draft with AI' }).click()
    box = dialog(page)
    await box.getByText('You have used all 3 free drafts.').waitFor()
    assert(await box.getByRole('button', { name: 'Write the draft' }).isDisabled(), 'the button is off')
    await box.getByRole('link', { name: 'See the plan' }).click()
    await page.waitForURL('**/plan')
    await page.getByRole('heading', { name: 'Plan' }).waitFor()
    assertEqual(unexpectedProblems(problems), [], 'no console errors')
  })

  suite.test('plan and AI: drafts: the server refuses a fourth draft however it is asked, and says so with the status for it', async () => {
    const answer = await call(made.page, 'POST', `/assignments/${made.assignment}/draft`, { topic: 'A fourth draft that must not be written', level: 'beginner', exercises: 2, notes: '' })
    assertEqual(answer.status, 402, 'payment required')
    assertIncludes(answer.body.error, 'free AI drafts', 'the message says why')
  })

  suite.test('plan and AI: drafts: cancelling while the AI writes closes the dialog and leaves the notebook alone', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    watch(page)
    const who = { ...teacher, email: 'tess.cancel@lab.test' }
    await teacherWithStarter(page, base, who)
    // The request never gets an answer, so that there is time to cancel.
    let reached = false
    await page.route('**/api/assignments/*/draft', () => {
      reached = true
    })
    await page.getByRole('button', { name: 'Draft with AI' }).click()
    const box = dialog(page)
    await box.getByLabel('What should the notebook teach?').fill('A draft that is cancelled halfway')
    await box.getByRole('button', { name: 'Write the draft' }).click()
    await box.getByText('Writing the notebook…').waitFor()
    assert(await box.getByLabel('What should the notebook teach?').isDisabled(), 'the fields are off while it writes')
    await box.getByRole('button', { name: 'Cancel' }).click()
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
    assert(reached, 'the request was made')
    assertEqual(await cells(page).count(), 1, 'the notebook is untouched')
    await ctx.close()
  })

  suite.test('plan and AI: plan: the plan page shows the allowance, Subscribe opens the payment page, and the plan shows once Paddle has told the site', async () => {
    const { page, ctx, problems } = made
    // The plan page, without the plan.
    await page.goto(`${base}/plan`)
    await page.getByRole('heading', { name: 'Plan' }).waitFor()
    let body = await page.locator('main').innerText()
    assertIncludes(body, 'You do not have the plan. You have used 3 of the 3 free drafts that an account gets in total.', 'the free allowance')
    assertIncludes(body, 'No drafts left.', 'nothing left')
    assertIncludes(body, 'It costs €5 a month, charged every month until you cancel.', 'the price the owner wrote')
    assertEqual(await page.locator('progress.plan-meter').getAttribute('value'), '3', 'the meter')
    assertEqual(await page.getByRole('button', { name: 'Manage subscription' }).count(), 0, 'nothing to manage yet')
    await shot(page, 'plan-free')
    // The page itself loads nothing from Paddle.
    assertEqual(unexpectedProblems(problems), [], 'no console errors on the plan page')

    // Paddle.js is a stub that records how the page set it up.
    await ctx.route(PADDLE_JS, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/javascript',
        body: 'window.Paddle = { Environment: { set(name) { window.__paddleEnvironment = name } }, Initialize(options) { window.__paddleOptions = options } }',
      }),
    )
    const security = []
    page.on('console', (message) => {
      if (/content security policy/i.test(message.text())) security.push(message.text())
    })
    await page.getByRole('button', { name: 'Subscribe' }).click()
    await page.waitForURL('**/checkout?_ptxn=*')
    assertEqual(new URL(page.url()).searchParams.get('_ptxn'), TRANSACTION, 'the transaction is in the address')
    await page.waitForFunction(() => window.__paddleOptions !== undefined)
    const options = await page.evaluate(() => ({ environment: window.__paddleEnvironment, ...window.__paddleOptions, eventCallback: typeof window.__paddleOptions.eventCallback }))
    assertEqual(options.environment, 'sandbox', 'the sandbox is used where it is set')
    assertEqual(options.token, site.settings.clientToken, 'the public token is handed to Paddle.js')
    assertEqual(options.eventCallback, 'function', 'the page listens for the window closing')
    assertEqual(options.checkout.settings.successUrl, `${base}/plan?checkout=done`, 'a payment comes back to the plan page')
    assertEqual(security, [], 'the payment page lets Paddle in without a Content-Security-Policy violation')
    await page.getByRole('heading', { name: 'Paddle opens the payment window' }).waitFor()
    await shot(page, 'plan-checkout')

    // What the site asked Paddle for: one month of the plan, for this account, to be paid on this site's payment page.
    const transaction = site.calls.find((c) => c.path === '/transactions')
    assertEqual(transaction.body.items, [{ price_id: site.settings.priceId, quantity: 1 }], 'one month of the plan')
    assertEqual(transaction.body.checkout.url, `${base}/checkout`, 'the payment page of this site')
    assertEqual(transaction.authorization, `Bearer ${site.settings.apiKey}`, 'with the key of the site')
    const me = await call(page, 'GET', '/auth/session')
    made.userId = me.body.user.id
    assertEqual(transaction.body.custom_data, { user_id: made.userId }, 'tied to the account by its id')

    // The buyer pays and closes the window. The site has not heard from Paddle yet, so the plan page waits for it.
    await page.evaluate(() => {
      window.__paddleOptions.eventCallback({ name: 'checkout.completed' })
      window.__paddleOptions.eventCallback({ name: 'checkout.closed' })
    })
    await page.waitForURL('**/plan')
    await page.getByText('Waiting for the payment service to confirm your payment…').waitFor()
    assertEqual(await page.evaluate(() => window.location.search), '', 'a reload does not start waiting again')
    assertEqual(await call(page, 'GET', '/billing').then((r) => r.body.plan), 'free', 'the page has not decided anything itself')

    assertEqual(await sendNotice(site, made.userId), 'applied', 'Paddle tells the site')
    await page.getByText('Thank you! Your plan is active.').waitFor({ timeout: 15_000 })
    body = await page.locator('main').innerText()
    assertIncludes(body, 'You have the plan. You have used 0 of the 60 drafts of this billing period.', 'the allowance of the plan')
    assertIncludes(body, 'The allowance starts again, and the plan renews, on', 'the day it renews')
    assert(await page.getByRole('button', { name: 'Manage subscription' }).isVisible(), 'a subscriber manages the subscription')
    assertEqual(await page.getByRole('button', { name: 'Subscribe' }).count(), 0, 'and cannot buy twice')
    await shot(page, 'plan-paid')
  })

  suite.test('plan and AI: plan: a subscriber drafts again, manages the subscription on Paddle, sees a late payment and a cancellation, and the plan ends', async () => {
    const { page, ctx } = made
    // Drafts work again, and count against the period.
    await page.goto(`${base}/starter?id=${made.assignment}`)
    await page.waitForSelector('.cell')
    await page.getByRole('button', { name: 'Draft with AI' }).click()
    const box = dialog(page)
    await box.getByText('You have 60 drafts left in this billing period.').waitFor()
    await box.getByLabel('What should the notebook teach?').fill('Positional encodings, with sines')
    await box.getByRole('button', { name: 'Write the draft' }).click()
    await box.getByRole('heading', { name: 'Your draft is ready' }).waitFor()
    assertIncludes(await box.innerText(), 'You have 59 drafts left in this billing period.', 'one of the 60 is used')
    await box.getByRole('button', { name: 'Close' }).click()

    // The account page says what deleting the account does to the subscription.
    await page.goto(`${base}/account`)
    await page.getByRole('heading', { name: 'Account', exact: true }).waitFor()
    const account = await page.locator('main').innerText()
    assertIncludes(account, 'You have the plan: 1 of 60 AI drafts used in this billing period.', 'the account page says where the plan stands')
    assertIncludes(account, 'Your subscription: it is cancelled at once', 'and what deleting does to it')

    // "Manage subscription" goes to Paddle's customer portal.
    await ctx.route('https://customer-portal.paddle.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Portal</title><p>the portal</p>' }))
    await page.goto(`${base}/plan`)
    await page.getByRole('button', { name: 'Manage subscription' }).click()
    await page.waitForURL(`${PORTAL}`)
    const portal = site.calls.find((c) => c.path.endsWith('/portal-sessions'))
    assertEqual(portal.path, `/customers/${CUSTOMER}/portal-sessions`, 'the portal of this customer')
    assertEqual(portal.body, { subscription_ids: [SUBSCRIPTION] }, 'for this subscription')

    // A late payment: a warning, and the plan stays in force.
    const t = Date.now()
    assertEqual(await sendNotice(site, made.userId, { status: 'past_due', occurredAt: t + 1_000 }), 'applied', 'a late payment is applied')
    await page.goto(`${base}/plan`)
    await page.getByText('The last payment did not go through.').waitFor()
    assertIncludes(await page.locator('main').innerText(), 'You have the plan.', 'a late payment does not end the plan')
    await shot(page, 'plan-past-due')

    // A cancellation that takes effect later: the plan runs until then and does not renew.
    const ends = t + 12 * 86_400_000
    await sendNotice(site, made.userId, { status: 'active', occurredAt: t + 2_000, change: { action: 'cancel', effective_at: new Date(ends).toISOString() } })
    await page.goto(`${base}/plan`)
    await page.getByText('The plan was cancelled and ends on').waitFor()
    assertExcludes(await page.locator('main').innerText(), 'plan renews', 'it does not renew')

    // An older notice that arrives late changes nothing.
    assertEqual(await sendNotice(site, made.userId, { status: 'canceled', occurredAt: t - 60_000 }), 'stale', 'a notice older than the last one is ignored')

    // The cancellation takes effect: the plan is over and the free allowance (all used) is back.
    assertEqual(await sendNotice(site, made.userId, { status: 'canceled', occurredAt: t + 3_000 }), 'applied', 'the end of the plan')
    await page.goto(`${base}/plan`)
    await page.getByText('You do not have the plan.').waitFor()
    assertIncludes(await page.locator('main').innerText(), 'No drafts left.', 'the three free drafts were used before')
    assert(await page.getByRole('button', { name: 'Subscribe' }).isVisible(), 'and the teacher can subscribe again')
    await made.ctx.close()
  })

  suite.test('plan and AI: payment page: without a transaction it says so, loads nothing from Paddle, and the policy lets Paddle in on this page only', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const requests = []
    page.on('request', (request) => requests.push(request.url()))
    const response = await page.goto(`${base}/checkout`)
    await page.getByRole('heading', { name: 'Nothing to pay for here' }).waitFor()
    assertEqual(requests.filter((url) => url.includes('paddle.com')), [], 'without a transaction Paddle.js is not even loaded')
    const policy = response.headers()['content-security-policy']
    assertIncludes(policy, 'https://*.paddle.com', 'this page lets Paddle in')
    assertExcludes(policy, ',', 'as one policy, not two added up')
    for (const path of ['/plan', '/courses', '/playground', '/']) {
      const other = await page.goto(`${base}${path}`)
      assertExcludes(other.headers()['content-security-policy'], 'paddle', `${path} does not`)
    }
    // A transaction that is not one does not get as far as Paddle either.
    await page.goto(`${base}/checkout?_ptxn=https://evil.example/x`)
    await page.getByRole('heading', { name: 'Nothing to pay for here' }).waitFor()
    assertEqual(requests.filter((url) => url.includes('paddle.com')), [], 'a made-up transaction is not passed on')
    // Paddle.js that cannot be loaded (a content blocker): the page says what happened.
    await ctx.route(PADDLE_JS, (route) => route.abort())
    await page.goto(`${base}/checkout?_ptxn=${TRANSACTION}`)
    await page.getByRole('heading', { name: 'The payment window could not be loaded' }).waitFor()
    await page.getByRole('link', { name: 'Back to the plan' }).waitFor()
    await ctx.close()
  })

  suite.test('plan and AI: terms and privacy: the terms say what the plan costs and when it is refunded, the privacy text names Paddle and the AI, the footer links to both', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${base}/terms`)
    await page.getByRole('heading', { name: 'Terms and refunds' }).waitFor()
    const terms = await page.locator('main').innerText()
    for (const part of ['€5 a month', 'seller of record', 'within 14 days', 'up to 60 drafts in each billing period', 'privacy@lab.test']) assertIncludes(terms, part, `the terms say: ${part}`)
    await shot(page, 'plan-terms')
    await page.goto(`${base}/privacy`)
    await page.getByRole('heading', { name: 'Payments' }).waitFor()
    await page.getByRole('heading', { name: 'AI drafts' }).waitFor()
    assertIncludes(await page.locator('main').innerText(), 'fal.ai', 'the privacy text names the AI service')
    await page.locator('.site-footer').getByRole('link', { name: 'Terms' }).click()
    await page.waitForURL('**/terms')
    assertEqual(unexpectedProblems(problems), [], 'no console errors')
    await ctx.close()
  })

  suite.test('plan and AI: a site without the AI and the plan: no Draft button, a plan page that says so, terms that say there is no paid plan', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const who = { ...teacher, email: 'tess.none@lab.test' }
    // env.url is the Node server of the other tests: no AI, no Paddle.
    await signUp(page, env.url, who)
    const course = await call(page, 'POST', '/courses', { name: 'NLP 101', term: '2026', description: '' })
    const assignment = await call(page, 'POST', `/courses/${course.body.id}/assignments`, { title: 'Homework 1' })
    await page.goto(`${env.url}/starter?id=${assignment.body.id}`)
    await page.waitForSelector('.cell')
    assertEqual(await page.getByRole('button', { name: 'Draft with AI' }).count(), 0, 'there is no Draft button')
    const draft = await call(page, 'POST', `/assignments/${assignment.body.id}/draft`, { topic: 'Anything at all, ten characters', level: 'beginner', exercises: 2, notes: '' })
    assertEqual(draft.status, 503, 'and the server says why')
    await page.goto(`${env.url}/plan`)
    await page.getByText('AI drafts are not set up on this site yet.').waitFor()
    await page.goto(`${env.url}/account`)
    await page.getByRole('heading', { name: 'Account', exact: true }).waitFor()
    assertEqual(await page.getByRole('heading', { name: 'Plan' }).count(), 0, 'the account page has no plan section')
    await page.goto(`${env.url}/terms`)
    await page.getByText('This site does not sell a paid plan.').waitFor()
    await page.goto(`${env.url}/privacy`)
    await page.getByRole('heading', { name: 'Where it is stored' }).waitFor()
    assertEqual(await page.getByRole('heading', { name: 'Payments' }).count(), 0, 'the privacy text has no part about payments')
    await ctx.close()
  })
}

/** Everything the console complained about, except what these tests cannot avoid: NumPy cannot be downloaded where they usually run. */
function unexpectedProblems(problems) {
  // The 402 is the test that asks for a fourth draft on purpose.
  return problems.filter((line) => !/numpy/i.test(line) && !/status of 402/.test(line))
}
