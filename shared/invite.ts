/**
 * The words of an invitation to a course. The server sends them as an email to one person; where
 * the site sends no email, the page puts the same words into the teacher's own mail program,
 * addressed to everybody who is invited.
 */

/** The page an invited person opens. `email` (behind "#", so it is never sent to a server) fills in the sign-up form. */
export function invitationLink(site: string, courseId: string, email?: string): string {
  const base = `${site.replace(/\/$/, '')}/course?id=${courseId}`
  return email ? `${base}#invite=${encodeURIComponent(email)}` : base
}

export function invitationSubject(teacher: string, course: string): string {
  return `${teacher} invites you to "${course}" on Mind to Code`
}

/** `email` is the invited address, or undefined in a message that goes to several people at once. */
export function invitationText(args: { teacher: string; course: string; link: string; site: string; email?: string }): string {
  const address = args.email ? `this email address (${args.email})` : 'the email address this message was sent to'
  return [
    'Hello,',
    '',
    `${args.teacher} invites you to the course "${args.course}" on Mind to Code. There you get your own copy of each notebook of the course, and you work on it in your browser: nothing to install.`,
    '',
    'To join:',
    `1. Open ${args.link}`,
    `2. Create an account with ${address}, or sign in if you already have one.`,
    '3. Choose "Join course".',
    '',
    `Only that address can join with this invitation. If you would rather use another one, ask ${args.teacher} to invite it.`,
    '',
    'Mind to Code',
    args.site,
  ].join('\n')
}

/** The invited address in the address of the page, if there is one: "#invite=ada%40example.edu". */
export function invitedAddress(hash: string): string | null {
  const match = /^#invite=([^&]+)$/.exec(hash)
  if (!match) return null
  try {
    const email = decodeURIComponent(match[1]).trim().toLowerCase()
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null
  } catch {
    return null
  }
}
