/**
 * The plan: what is left of the AI drafts, subscribing, and managing a subscription.
 *
 * Who has the plan is what the server says (GET /api/billing), which in turn is what Paddle told
 * it. This page never decides that itself: after a payment it asks the server again until the
 * server knows.
 */
import { isOpenStatus, PLAN, type PlanState } from '../../shared/plan.ts'
import { api, type User } from '../api.ts'
import { link } from '../router.ts'
import { button, el, formatDate } from '../ui/dom.ts'
import { errorText, Page } from './page.ts'

/** How often, and for how long, the page asks whether Paddle has told the server about a payment. */
const WAIT_STEP_MS = 2_000
const WAIT_TRIES = 15

const TRANSACTION = /^txn_[a-z0-9]{10,40}$/

/**
 * Where to send the browser for a new purchase: this site's own payment page with Paddle's
 * transaction in it. Only the transaction is taken from what the server answered, so that the
 * answer cannot lead anywhere else.
 */
export function checkoutAddress(answer: string): string | null {
  let transaction: string | null = null
  try {
    transaction = new URL(answer).searchParams.get('_ptxn')
  } catch {
    return null
  }
  return transaction !== null && TRANSACTION.test(transaction) ? `/checkout?_ptxn=${transaction}` : null
}

/** An address on the payment service's own site (the customer portal). */
export function portalAddress(answer: string): string | null {
  try {
    const url = new URL(answer)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

export class PlanView extends Page {
  /** The browser comes back from the payment page: "/plan?checkout=done". */
  private readonly arrived: boolean

  constructor(private readonly user: User) {
    super()
    document.title = 'Plan · Notebook Lab'
    this.arrived = new URLSearchParams(window.location.search).get('checkout') === 'done'
    // A reload must not start the waiting again.
    if (this.arrived) window.history.replaceState(null, '', '/plan')
    void this.refresh().then(() => (this.arrived ? this.waitForPlan() : undefined))
  }

  /** Paddle tells the server about a new subscription a moment after the payment: ask until it has. */
  private async waitForPlan(): Promise<void> {
    this.say('Thank you! Waiting for the payment service to confirm your payment…')
    for (let i = 0; i < WAIT_TRIES && this.alive; i++) {
      try {
        if ((await api.billing()).plan === 'paid') {
          this.say('Thank you! Your plan is active.')
          await this.refresh()
          return
        }
      } catch {
        // Try again in a moment.
      }
      await sleep(WAIT_STEP_MS)
    }
    if (this.alive) {
      this.say(
        'Your payment went through, but the payment service has not told this site yet. This can take a few minutes. Reload this page later. If your plan has not shown up after an hour, write to the contact on the privacy page.',
      )
    }
  }

  /** Ask for an address, then go there. The buttons are off while this runs. */
  private async leaveFor(source: HTMLButtonElement, address: () => Promise<string | null>, failure: string): Promise<void> {
    source.disabled = true
    this.say('')
    try {
      const to = await address()
      if (to === null) throw new Error(failure)
      window.location.assign(to)
    } catch (err) {
      source.disabled = false
      if (this.alive) this.say(errorText(err), true)
    }
  }

  protected async load(): Promise<Array<Node | null>> {
    const state = await api.billing()
    const open = isOpenStatus(state.status)
    const content: Array<Node | null> = [
      el('h1', {}, ['Plan']),
      el('p', { class: 'page-meta' }, [`${this.user.email} · AI drafts of assignment notebooks`]),
    ]
    if (!state.ai) {
      content.push(
        el('section', { class: 'page-section' }, [
          el('h2', {}, ['AI drafts']),
          el('p', {}, ['AI drafts are not set up on this site yet. When they are, this page shows what is left of your drafts and lets you subscribe for more.']),
        ]),
      )
      return content
    }

    content.push(this.allowance(state), this.offer(state, open))
    return content
  }

  private allowance(state: PlanState): HTMLElement {
    const paid = state.plan === 'paid'
    const meter = el('progress', { max: state.limit, value: state.used, class: 'plan-meter' })
    meter.setAttribute('aria-label', `${state.used} of ${state.limit} drafts used`)
    const lines: Array<Node | null> = [
      el('h2', {}, ['Your AI drafts']),
      el('p', {}, [
        paid
          ? `You have the plan. You have used ${state.used} of the ${state.limit} drafts of this billing period.`
          : `You do not have the plan. You have used ${state.used} of the ${state.limit} free drafts that an account gets in total.`,
      ]),
      meter,
      el('p', { class: 'plan-left' }, [state.remaining === 0 ? 'No drafts left.' : `${state.remaining} ${state.remaining === 1 ? 'draft' : 'drafts'} left.`]),
    ]
    if (paid && state.endsAt !== null) {
      lines.push(el('p', {}, [`The plan was cancelled and ends on ${formatDate(state.endsAt)}. You can draft until then, and nothing more is charged.`]))
    } else if (paid && state.renewsAt !== null) {
      lines.push(el('p', {}, [`The allowance starts again, and the plan renews, on ${formatDate(state.renewsAt)}.`]))
    }
    if (state.pastDue) {
      const warning = el('p', { class: 'plan-warning' }, [
        'The last payment did not go through. The payment service tries again by itself. You can also change your card under “Manage subscription”. The plan ends if the payment keeps failing.',
      ])
      warning.setAttribute('role', 'status')
      lines.push(warning)
    }
    if (state.status === 'paused') lines.push(el('p', {}, ['Your subscription is paused. “Manage subscription” lets you resume it.']))
    return el('section', { class: 'page-section' }, lines)
  }

  private offer(state: PlanState, open: boolean): HTMLElement {
    const section = el('section', { class: 'page-section' })
    if (!state.billing) {
      section.append(el('h2', {}, ['Subscribe']), el('p', {}, ['Subscriptions are not on sale on this site yet.']))
      return section
    }
    if (open) {
      const manage = button('Manage subscription', () => void this.leaveFor(manage, () => api.portal().then((answer) => portalAddress(answer.url)), 'The subscription page could not be opened.'), 'button primary')
      section.append(
        el('h2', {}, ['Your subscription']),
        el('p', {}, ['Change your card, see your invoices or cancel on the payment service’s page. You come back here afterwards.']),
        el('p', { class: 'form-buttons' }, [manage]),
      )
    } else {
      const subscribe = button('Subscribe', () => void this.leaveFor(subscribe, () => api.checkout().then((answer) => checkoutAddress(answer.url)), 'The payment page could not be opened.'), 'button primary')
      section.append(
        el('h2', {}, ['Subscribe']),
        el('p', {}, [
          `With the plan you can have the AI draft up to ${PLAN.periodDrafts} starter notebooks in each billing period, instead of ${PLAN.freeDrafts} in total.`,
          state.priceLabel ? ` It costs ${state.priceLabel}, charged every month until you cancel.` : '',
        ]),
        el('p', { class: 'form-buttons' }, [subscribe]),
        el('p', { class: 'field-help' }, [
          'You pay on the payment service’s window (Paddle, the seller of record). This site never sees your card. You can cancel at any time. See the ',
          link({ view: 'terms' }, 'terms and refunds'),
          '.',
        ]),
      )
    }
    return section
  }
}
