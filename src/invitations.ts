/**
 * Invitations to a course, the parts without a page: the links that open the teacher's own mail
 * program, and the line that says what happened to the addresses a teacher invited.
 */
import { INVITE_LIMITS, LIMITS } from '../shared/limits.ts'
import type { InviteResult } from './api.ts'

/**
 * "mailto:" links for one message to many people, all in "Bcc". Mail programs cut long links
 * short, so a long list of addresses becomes several links.
 */
export function mailtoLinks(to: string, bcc: string[], subject: string, body: string, maxLength = 1800): string[] {
  const tail = `&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  // An address in a mailto link keeps its "@": every mail program reads that, not all read "%40".
  const address = (email: string) => encodeURIComponent(email).replace(/%40/g, '@')
  const head = `mailto:${address(to)}?bcc=`
  const room = Math.max(200, maxLength - head.length - tail.length)
  const groups: string[][] = [[]]
  let used = 0
  for (const email of bcc) {
    const size = address(email).length + 1
    if (used + size > room && groups[groups.length - 1].length > 0) {
      groups.push([])
      used = 0
    }
    groups[groups.length - 1].push(email)
    used += size
  }
  return groups.filter((group) => group.length > 0).map((group) => `${head}${group.map(address).join(',')}${tail}`)
}

const list = (emails: string[]) => (emails.length <= 5 ? emails.join(', ') : `${emails.slice(0, 5).join(', ')} and ${emails.length - 5} more`)

/** What happened to the addresses a teacher invited, as one line for the top of the page. */
export function inviteSummary(results: InviteResult[], emailOn: boolean, skipped: string[] = []): { text: string; problem: boolean } {
  const of = (...outcomes: Array<InviteResult['outcome']>) => results.filter((r) => outcomes.includes(r.outcome))
  const added = of('invited')
  const again = of('again')
  const emailed = results.filter((r) => r.emailed)
  const unsent = [...added, ...again].filter((r) => !r.emailed)
  const parts: string[] = []
  if (added.length > 0) parts.push(`${added.length} ${added.length === 1 ? 'address was' : 'addresses were'} invited.`)
  if (emailed.length > 0) parts.push(`${emailed.length === 1 ? `The invitation email went to ${emailed[0].email}` : `${emailed.length} invitation emails were sent`}.`)
  if (again.length > 0 && !emailOn) parts.push(`${list(again.map((r) => r.email))} ${again.length === 1 ? 'was' : 'were'} invited before.`)
  if (unsent.length > 0 && emailOn) {
    const limit = unsent.filter((r) => r.reason === 'limit')
    const failed = unsent.filter((r) => r.reason !== 'limit')
    if (failed.length > 0) parts.push(`The email to ${list(failed.map((r) => r.email))} could not be sent.`)
    if (limit.length > 0) parts.push(`No email went to ${list(limit.map((r) => r.email))}: the daily limit for invitation emails is reached (${INVITE_LIMITS.emailsPerAddress} a day to one address).`)
    parts.push('Use "Write to them yourself" below.')
  } else if (unsent.length > 0) {
    parts.push('This site does not send email: use "Write to them yourself" below to tell them.')
  }
  const joined = of('joined')
  if (joined.length > 0) parts.push(`${list(joined.map((r) => r.email))} ${joined.length === 1 ? 'is' : 'are'} already in the course.`)
  if (of('yourself').length > 0) parts.push('You teach this course, so your own address was left out.')
  const full = of('full')
  if (full.length > 0) parts.push(`The course is full (${LIMITS.studentsPerCourse} students and invitations), so ${list(full.map((r) => r.email))} ${full.length === 1 ? 'was' : 'were'} not invited.`)
  const invalid = [...of('invalid').map((r) => r.email), ...skipped]
  if (invalid.length > 0) parts.push(`${list(invalid)} ${invalid.length === 1 ? 'is not an email address' : 'are not email addresses'}.`)
  const problem = (unsent.length > 0 && emailOn) || full.length > 0 || invalid.length > 0
  return { text: parts.join(' ') || 'Nothing changed.', problem }
}
