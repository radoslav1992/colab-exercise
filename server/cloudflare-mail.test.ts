import { describe, expect, it } from 'vitest'
import { cloudflareMailer, mailError, type EmailBinding } from './cloudflare-mail.ts'

const message = { to: 'ada@example.edu', subject: 'Hello', text: 'Plain', html: '<p>Plain</p>' }

describe('cloudflareMailer', () => {
  it('sends nothing without the binding or without a sender address', () => {
    const binding: EmailBinding = { send: async () => undefined }
    expect(cloudflareMailer(undefined, 'no-reply@example.org')).toBeUndefined()
    expect(cloudflareMailer(binding, undefined)).toBeUndefined()
    expect(cloudflareMailer(binding, '  ')).toBeUndefined()
  })

  it('hands the binding the sender with a name, the recipient and both bodies', async () => {
    const sent: unknown[] = []
    const send = cloudflareMailer({ send: async (m) => void sent.push(m) }, 'no-reply@example.org')!
    await send(message)
    await send({ ...message, fromName: 'Grace Hopper (Mind to Code)', replyTo: 'grace@example.edu' })
    expect(sent).toEqual([
      { from: { name: 'Mind to Code', email: 'no-reply@example.org' }, ...message },
      { from: { name: 'Grace Hopper (Mind to Code)', email: 'no-reply@example.org' }, to: 'ada@example.edu', replyTo: 'grace@example.edu', subject: 'Hello', text: 'Plain', html: '<p>Plain</p>' },
    ])
  })

  it('fails with the reason the service gives, so that it shows in the logs', async () => {
    const refused = Object.assign(new Error('Recipient is not a verified destination address'), { code: 'E_RECIPIENT_PLAN_RESTRICTED' })
    const send = cloudflareMailer({ send: async () => Promise.reject(refused) }, 'no-reply@example.org')!
    await expect(send(message)).rejects.toThrow('Email Service did not take the message (E_RECIPIENT_PLAN_RESTRICTED): Recipient is not a verified destination address')
  })
})

describe('mailError', () => {
  it('copes with an error without a code and with something that is not an error', () => {
    expect(mailError(new Error('boom'))).toBe('Email Service did not take the message: boom')
    expect(mailError('nope')).toBe('Email Service did not take the message: nope')
    expect(mailError(new Error('x'.repeat(2000))).length).toBe(500)
  })
})
