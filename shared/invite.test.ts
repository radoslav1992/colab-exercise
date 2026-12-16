import { describe, expect, it } from 'vitest'
import { invitationLink, invitationSubject, invitationText, invitedAddress } from './invite.ts'
import { parseEmails } from './limits.ts'

describe('parseEmails', () => {
  it('reads addresses however a list is pasted, each once and in lower case', () => {
    expect(parseEmails('ada@example.edu\nAlan@Example.edu, grace@example.edu; ada@example.edu  linus@example.edu')).toEqual({
      emails: ['ada@example.edu', 'alan@example.edu', 'grace@example.edu', 'linus@example.edu'],
      invalid: [],
    })
  })

  it('takes the address out of "Name <address>" and out of brackets and quotes', () => {
    expect(parseEmails('Ada Lovelace <ada@example.edu>, "Alan Turing" <alan@example.edu>;\n<grace@example.edu>, (linus@example.edu).').emails).toEqual([
      'ada@example.edu',
      'alan@example.edu',
      'grace@example.edu',
      'linus@example.edu',
    ])
  })

  it('names what looks like an address and is not one, and ignores plain words', () => {
    expect(parseEmails('ada@example, @example.edu, Students: ada@example.edu')).toEqual({ emails: ['ada@example.edu'], invalid: ['ada@example', '@example.edu'] })
    expect(parseEmails('  \n ')).toEqual({ emails: [], invalid: [] })
    expect(parseEmails(`${'x'.repeat(250)}@example.edu`).emails).toEqual([])
  })
})

describe('the words of an invitation', () => {
  const site = 'https://lab.example.edu'
  const id = 'abcdefghij0123456789'

  it('links to the course, with the invited address behind "#"', () => {
    expect(invitationLink(`${site}/`, id)).toBe(`${site}/course?id=${id}`)
    expect(invitationLink(site, id, 'ada+nlp@example.edu')).toBe(`${site}/course?id=${id}#invite=ada%2Bnlp%40example.edu`)
  })

  it('reads the invited address back from the address of the page, and nothing else', () => {
    expect(invitedAddress('#invite=ada%2Bnlp%40example.edu')).toBe('ada+nlp@example.edu')
    expect(invitedAddress('#invite=Ada%40Example.edu')).toBe('ada@example.edu')
    for (const hash of ['', '#', '#invite=', '#invite=nobody', '#token=abc', '#invite=%E0%A4%A', '#invite=a%40b.c&x=1', `#invite=${'x'.repeat(260)}%40example.edu`]) {
      expect(invitedAddress(hash), hash).toBeNull()
    }
  })

  it('says who invites to what, and which address can join', () => {
    expect(invitationSubject('Tess Teacher', 'NLP 101')).toBe('Tess Teacher invites you to "NLP 101" on Notebook Lab')
    const one = invitationText({ teacher: 'Tess Teacher', course: 'NLP 101', link: invitationLink(site, id, 'ada@example.edu'), site, email: 'ada@example.edu' })
    expect(one).toContain('Tess Teacher invites you to the course "NLP 101"')
    expect(one).toContain(`1. Open ${site}/course?id=${id}#invite=ada%40example.edu`)
    expect(one).toContain('Create an account with this email address (ada@example.edu)')
    const many = invitationText({ teacher: 'Tess Teacher', course: 'NLP 101', link: invitationLink(site, id), site })
    expect(many).toContain('Create an account with the email address this message was sent to')
    expect(many).not.toContain('#invite')
  })
})
