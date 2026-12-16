import { describe, expect, it } from 'vitest'
import type { InviteResult } from './api.ts'
import { inviteSummary, mailtoLinks } from './invitations.ts'

describe('mailtoLinks', () => {
  it('writes one message to the teacher with everybody in Bcc', () => {
    const [href, ...more] = mailtoLinks('tess@example.edu', ['ada@example.edu', 'alan+nlp@example.edu'], 'Hello & welcome', 'Line one\nLine two?')
    expect(more).toEqual([])
    expect(href).toBe('mailto:tess@example.edu?bcc=ada@example.edu,alan%2Bnlp@example.edu&subject=Hello%20%26%20welcome&body=Line%20one%0ALine%20two%3F')
  })

  it('splits a long list into several links that each stay short, and loses nobody', () => {
    const emails = Array.from({ length: 120 }, (_, i) => `student.number.${i}@example.edu`)
    const body = 'x'.repeat(600)
    const links = mailtoLinks('tess@example.edu', emails, 'Subject', body)
    expect(links.length).toBeGreaterThan(1)
    for (const href of links) expect(href.length).toBeLessThanOrEqual(1800)
    const seen = links.flatMap((href) => new URL(href).searchParams.get('bcc')!.split(','))
    expect(seen).toEqual(emails)
  })

  it('still makes a link when the message alone is long', () => {
    const links = mailtoLinks('tess@example.edu', ['ada@example.edu'], 'Subject', 'x'.repeat(3000))
    expect(links.length).toBe(1)
    expect(mailtoLinks('tess@example.edu', [], 'Subject', 'Body')).toEqual([])
  })
})

describe('inviteSummary', () => {
  const r = (email: string, outcome: InviteResult['outcome'], emailed = false, reason?: InviteResult['reason']): InviteResult => ({ email, outcome, emailed, ...(reason && { reason }) })

  it('says that the emails went out', () => {
    expect(inviteSummary([r('a@x.edu', 'invited', true), r('b@x.edu', 'invited', true)], true)).toEqual({ text: '2 addresses were invited. 2 invitation emails were sent.', problem: false })
    expect(inviteSummary([r('a@x.edu', 'again', true)], true)).toEqual({ text: 'The invitation email went to a@x.edu.', problem: false })
  })

  it('sends the teacher to their own mail program on a site without email', () => {
    const { text, problem } = inviteSummary([r('a@x.edu', 'invited', false, 'off')], false)
    expect(text).toBe('1 address was invited. This site does not send email: use "Write to them yourself" below to tell them.')
    expect(problem).toBe(false)
    expect(inviteSummary([r('a@x.edu', 'again', false, 'off')], false).text).toContain('a@x.edu was invited before.')
  })

  it('names the emails that did not go out, and why', () => {
    const { text, problem } = inviteSummary([r('a@x.edu', 'invited', true), r('b@x.edu', 'invited', false, 'failed'), r('c@x.edu', 'again', false, 'limit')], true)
    expect(problem).toBe(true)
    expect(text).toContain('The email to b@x.edu could not be sent.')
    expect(text).toContain('No email went to c@x.edu: the daily limit')
    expect(text).toContain('Use "Write to them yourself" below.')
  })

  it('names the addresses that were left out', () => {
    const { text, problem } = inviteSummary([r('a@x.edu', 'joined'), r('me@x.edu', 'yourself'), r('f@x.edu', 'full'), r('nope', 'invalid')], true, ['also@bad'])
    expect(problem).toBe(true)
    expect(text).toContain('a@x.edu is already in the course.')
    expect(text).toContain('your own address was left out')
    expect(text).toContain('f@x.edu was not invited')
    expect(text).toContain('nope, also@bad are not email addresses.')
    expect(inviteSummary([], true).text).toBe('Nothing changed.')
  })
})
