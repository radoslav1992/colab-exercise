/**
 * The payment page (checkout.html, at /checkout).
 *
 * The plan page asks the server to start a purchase (POST /api/billing/checkout). The server makes
 * a transaction with Paddle that belongs to the signed-in account and answers with this page's
 * address and the transaction in it, `/checkout?_ptxn=txn_...`. Paddle.js, loaded here from Paddle
 * and nowhere else on the site, opens the payment window for that transaction. What the buyer pays
 * is whatever the transaction says: nothing on this page can change the price or the account.
 *
 * When the window closes the browser goes back to the plan page, which asks the server whether
 * Paddle has confirmed the payment yet.
 */
import { api } from './api.ts'

const PADDLE_JS = 'https://cdn.paddle.com/paddle/v2/paddle.js'
const LOAD_TIMEOUT_MS = 15_000
const TRANSACTION = /^txn_[a-z0-9]{10,40}$/

interface PaddleEvent {
  name?: string
}

interface PaddleGlobal {
  Environment: { set(name: 'sandbox' | 'production'): void }
  Initialize(options: {
    token: string
    checkout: { settings: { displayMode: 'overlay'; locale: string; theme: 'light' | 'dark'; successUrl: string } }
    eventCallback(event: PaddleEvent): void
  }): void
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal
  }
}

const heading = document.getElementById('checkout-title')
const status = document.getElementById('checkout-status')

function say(title: string, text: string): void {
  if (heading) heading.textContent = title
  if (status) status.textContent = text
}

function loadPaddle(): Promise<PaddleGlobal> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const timer = window.setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT_MS)
    script.src = PADDLE_JS
    script.async = true
    script.onload = () => {
      window.clearTimeout(timer)
      if (window.Paddle) resolve(window.Paddle)
      else reject(new Error('Paddle.js did not define Paddle'))
    }
    script.onerror = () => {
      window.clearTimeout(timer)
      reject(new Error('Paddle.js did not load'))
    }
    document.head.append(script)
  })
}

function darkTheme(): boolean {
  const chosen = document.documentElement.dataset.theme
  return chosen === 'dark' || (chosen !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
}

async function main(): Promise<void> {
  const transaction = new URLSearchParams(window.location.search).get('_ptxn')
  if (transaction === null || !TRANSACTION.test(transaction)) {
    say('Nothing to pay for here', 'This page opens the payment window for a purchase you started on the plan page. Start there.')
    return
  }
  let billing
  try {
    billing = (await api.config()).billing
  } catch {
    say('The payment window could not be opened', 'The server could not be reached. Check your connection and try again from the plan page.')
    return
  }
  if (!billing) {
    say('Payments are not set up', 'This site does not sell anything yet.')
    return
  }
  let paddle: PaddleGlobal
  try {
    paddle = await loadPaddle()
  } catch {
    say('The payment window could not be loaded', 'Paddle’s payment software did not load. A content blocker or a network filter may be stopping it. Try again without it, or from another network.')
    return
  }
  if (billing.sandbox) paddle.Environment.set('sandbox')
  let paid = false
  paddle.Initialize({
    token: billing.clientToken,
    checkout: { settings: { displayMode: 'overlay', locale: 'en', theme: darkTheme() ? 'dark' : 'light', successUrl: `${window.location.origin}/plan?checkout=done` } },
    eventCallback: (event) => {
      if (event.name === 'checkout.completed') paid = true
      // Closing the window, after paying or not, goes back to the plan page.
      if (event.name === 'checkout.closed') window.location.replace(paid ? '/plan?checkout=done' : '/plan')
    },
  })
  // Paddle.js opens the window by itself for the transaction in the address.
  say('Paddle opens the payment window', 'If nothing opens, go back to the plan page and try again.')
}

void main()
