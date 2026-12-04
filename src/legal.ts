/**
 * The privacy text, as data. Keep it true to the code: anything new the site stores, or a new
 * place it sends data to, belongs here.
 *
 * The name and contact of the data controller (whoever runs this deployment and decides about the
 * data) are configuration, CONTROLLER_NAME and CONTROLLER_CONTACT in wrangler.jsonc. They are
 * never made up here: while they are empty, the page shows a clearly marked placeholder.
 */
import { LIMITS, MAX_NOTEBOOK_BYTES } from '../shared/limits.ts'
import { PLAN } from '../shared/plan.ts'
import { PROGRESS_LIMITS } from '../shared/progress.ts'

/** When the text last changed in substance, as YYYY-MM-DD. */
export const PRIVACY_UPDATED = '2026-12-04'
/** When the terms last changed in substance, as YYYY-MM-DD. */
export const TERMS_UPDATED = '2026-12-04'
/** Days after a payment in which the operator refunds on request. A decision of the operator: change it here and the text follows. */
export const REFUND_DAYS = 14

export const SESSION_DAYS = 30
export const RESET_MINUTES = 60

export interface LegalSection {
  heading: string
  /** A paragraph, or a list (an array, one string per item). */
  blocks: Array<string | string[]>
}

export interface Controller {
  name: string
  contact: string
}

/** Shown instead of the controller's name or contact until the owner has set them. */
export const CONTROLLER_PLACEHOLDER = '[NOT SET: the operator of this site must fill in CONTROLLER_NAME and CONTROLLER_CONTACT before inviting students]'

/** What this deployment has set up beyond accounts, which the text has to name. */
export interface Features {
  /** Teachers can have an AI write a starter notebook. */
  ai: boolean
  /** The paid plan is on sale. */
  billing: boolean
}

export function privacySections(controller: Controller, accounts: boolean, features: Features = { ai: false, billing: false }): LegalSection[] {
  const name = controller.name || CONTROLLER_PLACEHOLDER
  const contact = controller.contact || CONTROLLER_PLACEHOLDER
  const sections: LegalSection[] = [
    {
      heading: 'Who is responsible',
      blocks: [
        `The data controller for this site is: ${name}.`,
        `Contact for anything about your data: ${contact}.`,
        'Notebook Lab has lessons that anybody can take on their own, and notebooks for courses. Where a teacher or university uses it for a course, questions about why your course uses it go to them.',
      ],
    },
    {
      heading: 'Where your code runs',
      blocks: [
        'The code of lessons and notebooks runs in your own browser tab (Python as WebAssembly, with Pyodide), not on a server. Models run on your own computer. The server never runs your code.',
        'To run lessons and notebooks, your browser downloads software and model files directly from other services. These requests come from your browser, so those services see your IP address and browser details, as any website you visit does. They do not receive your account, your notebooks, your work or your progress in the lessons.',
        [
          'jsDelivr (cdn.jsdelivr.net): Python itself (Pyodide), its packages such as NumPy, and the libraries that run models (Transformers.js, the Hugging Face client).',
          'Hugging Face (huggingface.co and its file servers): the model files a notebook asks for.',
          'If you set a Hugging Face token to use hosted models, the token is kept in this browser only and is sent only to Hugging Face, together with the text, sound or prompt the notebook cell sends to the model. The token is not sent to this site.',
          'A notebook cell can itself fetch things from the internet. What a notebook does is up to the notebook: read code you did not write before you run it.',
        ],
      ],
    },
    {
      heading: 'Without an account',
      blocks: [
        'You can take the lessons and use the playground without an account. Your progress in the lessons (which steps and lessons are done and when, the code you typed for each step, and how many hints and answers you opened), your notebooks, your theme and (if you set one) your Hugging Face token are then kept in this browser\'s storage on your device and are not sent to this site. Clearing the site\'s data in your browser removes them.',
      ],
    },
  ]
  if (accounts) {
    sections.push(
      {
        heading: 'What is stored when you have an account',
        blocks: [
          'On the server:',
          [
            'Your account: name, email address, whether you signed up as a teacher or a student, and the time you signed up. Your password is stored only as a salted PBKDF2 hash, so nobody can read it.',
            'Your sessions: for each browser you are signed in with, a hash of the session cookie and of the session secret, and when the session ends.',
            'Your progress in the lessons: which steps and lessons are done and when, the code you typed for each step, and how many hints and answers you opened. It is saved to your account so that it follows you to another device. Progress you made in a browser before signing in is added to your account when you sign in or sign up there.',
            'Course membership: which courses you teach and which you joined, and when you joined.',
            'Courses and assignments a teacher makes: names, descriptions, instructions, due dates, points and the starter notebook.',
            `Your notebooks: for each assignment you open, your own copy of the notebook, saved while you work, with its outputs (up to ${MAX_NOTEBOOK_BYTES / 1_000_000} MB; larger pictures and sound are left out).`,
            'Your submissions: for each assignment, the latest notebook you submitted, when you first and last submitted, how many times, whether it was late, and how many check cells your browser reported as passed.',
            'Grades and feedback your teacher gives for a submission.',
            ...(features.billing
              ? ['Your plan: the identifiers that the payment service (Paddle) uses for you and for your subscription, the status of the subscription, the start and end of the billing period, the day it ends if it was cancelled, and when the payment service last told this site about it. No card number, no billing address and no invoice: those stay with Paddle.']
              : []),
            ...(features.ai
              ? [
                  `That you asked the AI for a draft, and when (account, time and which allowance it counted against), so that the allowance can be counted: ${PLAN.freeDrafts} drafts in total without a plan${features.billing ? `, ${PLAN.periodDrafts} in each billing period with it` : ''}. What was typed and what the AI wrote are not stored.`,
                ]
              : []),
            'For a short time: counters that limit repeated attempts (sign-in, sign-up, join codes, saving), keyed by email address, account or IP address; and, if you ask for one, a hash of a password reset link.',
          ],
          'In your browser: the session cookie and the session secret that keep you signed in, a copy of the notebooks you are working on and of your progress in the lessons (so that work survives being offline), your theme, and your Hugging Face token if you set one. Signing out removes the session, the copies of your course notebooks and your progress in the lessons from this browser. Only progress that could not be saved to your account yet, for example because you were offline, stays in the browser until you sign in again.',
        ],
      },
      {
        heading: 'Who can see what',
        blocks: [
          [
            'The teacher of a course sees the name and email address of every student in it, when they joined, whether they started each assignment, their submissions with all outputs, the reported checks, and the grades and feedback the teacher gave.',
            'Students do not see each other: not the list of students, not other students\' work, submissions or grades.',
            'Your progress in the lessons is yours alone: no teacher and no other student sees it.',
            'You see your own grade and feedback for an assignment once your teacher releases them.',
            'Whoever operates the site (the data controller above) can technically read the database.',
          ],
        ],
      },
      {
        heading: 'Where it is stored',
        blocks: [
          'The site and its database are hosted by Cloudflare (Cloudflare Workers and the D1 database). Cloudflare processes the data on behalf of the data controller and, as the host, sees the technical details of each request, such as your IP address. The data is not sold, not used for advertising and not shared with anyone else, apart from what the next two sections say about AI drafts and payments, which only teachers who use them are concerned with.',
        ],
      },
      ...(features.ai
        ? [
            {
              heading: 'AI drafts',
              blocks: [
                'A teacher can ask the AI to draft a starter notebook (the button “Draft with AI” on the starter notebook page). Then, and only then, the text the teacher typed into that window (what the notebook is about, the level, the number of exercises and any other wishes), together with the fixed instructions of this site, is sent from the server to an AI model run by a third party. The request goes through fal.ai, a service that gives access to several models, and the operator can change which model answers.',
                'Do not type names or other personal data of students or of anybody else into that window. The request holds nothing else: no account, course, student or submission data, and no notebook that already exists.',
                'This site does not keep what was typed or what the AI answered. The notebook it wrote is shown in the editor and saved like any other starter notebook only when the teacher keeps it. The solutions the AI writes are shown once in that window and are stored nowhere. The AI service and the company behind the model have their own rules for what they keep and for how long; the contact above can tell which ones apply to this site.',
              ],
            },
          ]
        : []),
      ...(features.billing
        ? [
            {
              heading: 'Payments',
              blocks: [
                'The paid plan is sold by Paddle.com (Paddle), which is the seller of record: it takes the payment, collects the tax, sends the invoice and handles refunds. Paddle is responsible for the data it collects for that, such as your email address, your billing country and your card details, under its own privacy notice. This site never sees your card details.',
                'The payment page (/checkout) is the only page of this site that loads anything from Paddle. Paddle’s software and its payment window are loaded from paddle.com there, and Paddle may set its own cookies in that window. Every other page, including the plan page, loads nothing from Paddle.',
                'Paddle tells this site, with a signed message, who has bought the plan and whether it is in force. This site matches that to your account by an identifier it put into the purchase, not by the email address typed at the payment page.',
              ],
            },
          ]
        : []),
      {
        heading: 'How long it is kept',
        blocks: [
          [
            `A session ends ${SESSION_DAYS} days after you last used it, or when you sign out. Expired sessions, used or expired password reset links (valid for ${RESET_MINUTES} minutes) and attempt counters are deleted within a day.`,
            'Your work, submissions and grades in a course are kept until you leave the course, your teacher removes you, the teacher deletes the assignment or the course, or you delete your account.',
            'Courses and assignments are kept until their teacher deletes them or deletes their account.',
            'Your progress in the lessons is kept until you delete your account.',
            'Your account is kept until you delete it.',
          ],
        ],
      },
      {
        heading: 'How to delete your data',
        blocks: [
          [
            'Leave a course (on the course page): deletes your work, submissions and grades in that course.',
            '“Do this lesson again” (at the end of a lesson): removes the code you typed in that lesson. That you finished it once is kept.',
            `Delete your account (on the account page): deletes your account, your sessions, your progress in the lessons, your membership in every course with your work, submissions and grades there, and every course you teach with its assignments and all students\' work, submissions and grades in it.${features.billing ? ' A subscription is cancelled at once, without a refund for the days that are left.' : ''} This cannot be undone.`,
            'Download first what you want to keep: every notebook has a Download button.',
            `For anything else, including a copy of your data or a correction, write to the contact above (${contact}).`,
          ],
        ],
      },
      {
        heading: 'Cookies, analytics and email',
        blocks: [
          `The site sets one cookie, the session cookie, and only when you sign in. There is no analytics, no tracking and no advertising${features.billing ? ', except that Paddle’s payment window may set cookies of its own on the payment page' : ''}.`,
          'Email is used only for password reset links, and only where the operator has switched that on. There is no email verification, no newsletter and no notification email.',
        ],
      },
    )
  } else {
    sections.push({
      heading: 'Cookies and analytics',
      blocks: ['This deployment has no accounts. It sets no cookies and has no analytics, tracking or advertising.'],
    })
  }
  sections.push({
    heading: 'Limits',
    blocks: [
      `A stored notebook is limited to ${MAX_NOTEBOOK_BYTES / 1_000_000} MB, a course to ${LIMITS.studentsPerCourse} students and ${LIMITS.assignmentsPerCourse} assignments, and a person to ${LIMITS.coursesPerTeacher} courses they teach.`,
      ...(accounts
        ? [`The progress in the lessons that an account stores is limited to ${PROGRESS_LIMITS.bytes / 1000} kB. Beyond that, code typed for steps that are not done yet stays in the browser only.`]
        : []),
    ],
  })
  return sections
}

/**
 * The terms of the paid plan and the refund policy, as data like the privacy text. This is a
 * draft that the operator must read and own: it says what the code does, and one decision that is
 * the operator's, the days in which a payment is refunded (REFUND_DAYS above).
 */
export function termsSections(controller: Controller, features: Features, priceLabel: string): LegalSection[] {
  const name = controller.name || CONTROLLER_PLACEHOLDER
  const contact = controller.contact || CONTROLLER_PLACEHOLDER
  const sections: LegalSection[] = [
    {
      heading: 'Who provides the service',
      blocks: [`Notebook Lab is provided by ${name}. Contact: ${contact}.`, 'The lessons, the playground and courses are free to use. Accounts are free.'],
    },
  ]
  if (!features.billing) {
    sections.push({ heading: 'Paid plan', blocks: ['This site does not sell a paid plan.'] })
    return sections
  }
  sections.push(
    {
      heading: 'The paid plan',
      blocks: [
        `The plan costs ${priceLabel || 'the price shown on the plan page'}, charged every month until you cancel. The price you see on the plan page when you subscribe is the price of that period.`,
        features.ai
          ? `It lets a teacher have the AI draft starter notebooks for assignments: up to ${PLAN.periodDrafts} drafts in each billing period. Drafts that are not used do not carry over to the next period. Without the plan, an account has ${PLAN.freeDrafts} drafts in total.`
          : 'What it includes is described on the plan page.',
        'A draft that fails, because the AI could not be reached or did not write a usable notebook, does not count.',
      ],
    },
    {
      heading: 'Payment',
      blocks: [
        'The plan is sold by Paddle.com, the seller of record. Paddle takes the payment, collects VAT or sales tax where it is due, sends you the invoice and handles refunds. Paddle’s terms for buyers apply to your purchase, in addition to this page.',
        'You pay on Paddle’s payment window. This site does not see or keep your card details.',
      ],
    },
    {
      heading: 'Cancelling',
      blocks: [
        'You can cancel at any time on the plan page (“Manage subscription”). The plan then stays in force until the end of the period you paid for, and you are not charged again.',
        'If you delete your account, the subscription is cancelled at once and the days that are left are not refunded.',
      ],
    },
    {
      heading: 'Refunds',
      blocks: [
        `You can ask for a refund of a payment within ${REFUND_DAYS} days after it was made, without giving a reason: write to ${contact}, or use the link in Paddle’s invoice. A payment that is refunded ends the plan it paid for. After ${REFUND_DAYS} days, payments are not refunded, unless the law says otherwise.`,
      ],
    },
  )
  if (features.ai) {
    sections.push({
      heading: 'AI drafts',
      blocks: [
        'The AI can be wrong. A draft can have mistakes in its text, its exercises, its solutions and its checks. Read it, run it and check it before your students use it: what you give your students is your work.',
        'Do not type personal data about students or other people into the window for the AI. See the privacy page for what is sent where.',
        'The notebooks you make belong to you. This site does not use them for anything else.',
        'Accounts that are shared between people, or that are used by programs, to get around the allowance may be limited or closed.',
      ],
    })
  }
  return sections
}
