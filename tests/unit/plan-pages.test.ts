/** The pages of the plan and of the AI drafts: what they take from the server's answers, what they check, what the legal text says. */
import { describe, expect, it } from 'vitest'
import { DRAFT_LIMITS, PLAN } from '../../shared/plan.ts'
import { CONTROLLER_PLACEHOLDER, privacySections, REFUND_DAYS, termsSections } from '../../src/legal.ts'
import { readDraftRequest, solutionsText } from '../../src/views/draft.ts'
import { checkoutAddress, portalAddress } from '../../src/views/plan.ts'

const CONTROLLER = { name: 'Test University', contact: 'privacy@lab.test' }
const TXN = 'txn_01h0j589qt1nee24210teqtz57'

describe('where the plan page sends the browser', () => {
  it('takes only the transaction from the address of the checkout, so the answer cannot lead anywhere else', () => {
    expect(checkoutAddress(`https://lab.test/checkout?_ptxn=${TXN}`)).toBe(`/checkout?_ptxn=${TXN}`)
    // The host and every other part of the address are ignored.
    expect(checkoutAddress(`https://evil.example/steal?x=1&_ptxn=${TXN}#frag`)).toBe(`/checkout?_ptxn=${TXN}`)
    for (const bad of ['', 'not an address', 'https://lab.test/checkout', 'https://lab.test/checkout?_ptxn=', 'https://lab.test/checkout?_ptxn=txn_', 'https://lab.test/checkout?_ptxn=pri_01h0j589qt1nee24210teqtz57', `https://lab.test/checkout?_ptxn=${TXN}%3Cscript%3E`, `https://lab.test/checkout?_ptxn=${TXN.toUpperCase()}`]) {
      expect(checkoutAddress(bad), bad).toBeNull()
    }
  })

  it('opens the customer portal only on an https address', () => {
    expect(portalAddress('https://customer-portal.paddle.com/cpl_01abc?token=x')).toBe('https://customer-portal.paddle.com/cpl_01abc?token=x')
    for (const bad of ['', 'nope', 'http://customer-portal.paddle.com/', 'javascript:alert(1)', 'data:text/html,hi', '//customer-portal.paddle.com/']) {
      expect(portalAddress(bad), bad).toBeNull()
    }
  })
})

describe('what the teacher types into the AI dialog', () => {
  const ok = { topic: 'Cosine similarity of word vectors, with NumPy only', level: 'intermediate', exercises: '3', notes: '' }

  it('takes a good request, trimmed', () => {
    expect(readDraftRequest({ ...ok, topic: `  ${ok.topic}  `, notes: ' no pandas ' })).toEqual({ topic: ok.topic, level: 'intermediate', exercises: 3, notes: 'no pandas' })
  })

  it('says what is wrong, with the same limits as the server', () => {
    expect(readDraftRequest({ ...ok, topic: 'short' })).toMatch(new RegExp(`at least ${DRAFT_LIMITS.topicMin}`))
    expect(readDraftRequest({ ...ok, topic: '          ' })).toMatch(/Say what/)
    expect(readDraftRequest({ ...ok, topic: 'x'.repeat(DRAFT_LIMITS.topic + 1) })).toMatch(/at most/)
    expect(readDraftRequest({ ...ok, level: 'expert' })).toMatch(/level/)
    for (const exercises of ['0', String(DRAFT_LIMITS.maxExercises + 1), '2.5', 'abc', '', '-1']) {
      expect(readDraftRequest({ ...ok, exercises }), exercises).toMatch(/Choose from 1 to 8/)
    }
    expect(readDraftRequest({ ...ok, notes: 'n'.repeat(DRAFT_LIMITS.notes + 1) })).toMatch(/other wishes/)
    expect(readDraftRequest({ ...ok, exercises: String(DRAFT_LIMITS.maxExercises) })).toMatchObject({ exercises: 8 })
  })

  it('numbers the solutions by the cells they are in, after the cells that were already there', () => {
    const solutions = [
      { cell: 3, code: 'def square(n):\n    return n * n\n\n\n' },
      { cell: 6, code: 'print(1)' },
    ]
    expect(solutionsText(solutions, 0)).toBe('# Cell 3\ndef square(n):\n    return n * n\n\n# Cell 6\nprint(1)\n')
    expect(solutionsText(solutions, 10)).toBe('# Cell 13\ndef square(n):\n    return n * n\n\n# Cell 16\nprint(1)\n')
    expect(solutionsText([], 4)).toBe('')
  })
})

describe('the legal text for the plan and the AI drafts', () => {
  const headings = (sections: Array<{ heading: string }>) => sections.map((section) => section.heading)
  const text = (sections: Array<{ blocks: Array<string | string[]> }>) => sections.flatMap((section) => section.blocks.flat()).join('\n')

  it('says nothing about Paddle or the AI where the site has neither', () => {
    const sections = privacySections(CONTROLLER, true)
    expect(headings(sections)).not.toContain('Payments')
    expect(headings(sections)).not.toContain('AI drafts')
    expect(text(sections)).not.toMatch(/Paddle|fal\.ai/)
  })

  it('names what is stored, what is sent where and who sells the plan, where the site has them', () => {
    const sections = privacySections(CONTROLLER, true, { ai: true, billing: true })
    expect(headings(sections)).toEqual(expect.arrayContaining(['Payments', 'AI drafts']))
    const all = text(sections)
    expect(all).toContain('Paddle')
    expect(all).toContain('fal.ai')
    // The numbers are the ones the server uses.
    expect(all).toContain(`${PLAN.freeDrafts} drafts in total`)
    expect(all).toContain(`${PLAN.periodDrafts} in each billing period`)
    // What the AI dialog sends and what is not kept.
    expect(all).toMatch(/does not keep what was typed/)
    expect(all).toMatch(/No card number/)
    expect(all).toMatch(/cancelled at once/)
    expect(all).toMatch(/Paddle’s payment window may set cookies/)
    // Paddle only on the payment page.
    expect(all).toContain('/checkout')
  })

  it('has the AI part without the payment part, and the other way round', () => {
    expect(headings(privacySections(CONTROLLER, true, { ai: true, billing: false }))).toEqual(expect.arrayContaining(['AI drafts']))
    expect(headings(privacySections(CONTROLLER, true, { ai: true, billing: false }))).not.toContain('Payments')
    expect(text(privacySections(CONTROLLER, true, { ai: true, billing: false }))).not.toContain(`${PLAN.periodDrafts} in each billing period`)
    expect(headings(privacySections(CONTROLLER, true, { ai: false, billing: true }))).toContain('Payments')
    expect(headings(privacySections(CONTROLLER, true, { ai: false, billing: true }))).not.toContain('AI drafts')
  })

  it('has terms that say what the plan costs, how to cancel and how long a refund can be asked for', () => {
    const sections = termsSections(CONTROLLER, { ai: true, billing: true }, '€5 a month')
    const all = text(sections)
    expect(headings(sections)).toEqual(['Who provides the service', 'The paid plan', 'Payment', 'Cancelling', 'Refunds', 'AI drafts'])
    expect(all).toContain('€5 a month')
    expect(all).toContain(`up to ${PLAN.periodDrafts} drafts in each billing period`)
    expect(all).toContain(`${PLAN.freeDrafts} drafts in total`)
    expect(all).toContain(`within ${REFUND_DAYS} days`)
    expect(all).toContain(CONTROLLER.contact)
    expect(all).toMatch(/seller of record/)
    expect(all).toMatch(/days that are left are not refunded/)
  })

  it('has terms for a site without the plan, and marks a controller that is not set', () => {
    expect(text(termsSections(CONTROLLER, { ai: false, billing: false }, ''))).toContain('does not sell a paid plan')
    expect(text(termsSections({ name: '', contact: '' }, { ai: true, billing: true }, ''))).toContain(CONTROLLER_PLACEHOLDER)
  })
})
