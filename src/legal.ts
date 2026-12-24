/**
 * The privacy text, as data. Keep it true to the code: anything new the site stores, or a new
 * place it sends data to, belongs here.
 *
 * The name and contact of the data controller (whoever runs this deployment and decides about the
 * data) are configuration, CONTROLLER_NAME and CONTROLLER_CONTACT in wrangler.jsonc. They are
 * never made up here: while they are empty, the page shows a clearly marked placeholder.
 */
import { INVITE_LIMITS, LIMITS, MAX_NOTEBOOK_BYTES } from '../shared/limits.ts'
import { PROGRESS_LIMITS } from '../shared/progress.ts'
import { ASSISTANT_LIMITS } from '../shared/assistant.ts'

/** When the text last changed in substance, as YYYY-MM-DD. */
export const PRIVACY_UPDATED = '2026-12-23'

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

/** Where a question to the tutor or a message to the assistant goes. */
const MODEL_TERMS = "The model is Anthropic's Claude, unless the operator of this site has chosen another maker's model (from Google or OpenAI, for example). The request reaches it either through Cloudflare, which hosts this site, and its AI Gateway service, which is told not to log your question or the reply, or directly from this site's server to Anthropic. The model's maker handles the request under its own terms. Cloudflare and these makers are based in the United States, so the data may be handled there."

export function privacySections(controller: Controller, accounts: boolean): LegalSection[] {
  const name = controller.name || CONTROLLER_PLACEHOLDER
  const contact = controller.contact || CONTROLLER_PLACEHOLDER
  const sections: LegalSection[] = [
    {
      heading: 'Who is responsible',
      blocks: [
        `The data controller for this site is: ${name}.`,
        `Contact for anything about your data: ${contact}.`,
        'Mind to Code has lessons that anybody can take on their own, and notebooks for courses. Where a teacher or university uses it for a course, questions about why your course uses it go to them.',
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
        'You can take the lessons and use the playground without an account. Your progress in the lessons (which steps and lessons are done and when, the code you typed for each step, how many hints and answers you opened, how many steps you solved on each day, the points (XP) they earned, the daily goal and quests you chose or completed, the steps on your review list, and how your daily puzzles went), your notebooks, your theme and (if you set one) your Hugging Face token are then kept in this browser\'s storage on your device and are not sent to this site. The skills test works without an account too: your answers stay in the browser tab and are gone when you close it. Clearing the site\'s data in your browser removes them.',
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
            'Your progress in the lessons: which steps and lessons are done and when, the code you typed for each step, how many hints and answers you opened, how many steps you solved on each day, the points (XP) they earned, the daily goal and quests you chose or completed, the steps on your review list, and how your daily puzzles went. It is saved to your account so that it follows you to another device. Progress you made in a browser before signing in is added to your account when you sign in or sign up there.',
            'Your exams: for each attempt, which exam and which tasks, when you started and finished, which answers were right, and the score. Your code is not sent: it runs in your browser, and the server gets what your function returned, marks it and does not keep it.',
            'Your certificates: the name you entered, what the certificate is for, the date and the score.',
            'Course membership: which courses you teach and which you joined, and when you joined.',
            'Invitations: a teacher can invite people to a course by email address. The address is stored with the course, together with when it was invited and when this site last sent it the invitation email, until the person joins or declines, the teacher withdraws the invitation, or the course is deleted. This also holds for the address of somebody who has no account here.',
            'Courses and assignments a teacher makes: names, descriptions, instructions, due dates, points and the starter notebook.',
            `Your notebooks: for each assignment you open, your own copy of the notebook, saved while you work, with its outputs (up to ${MAX_NOTEBOOK_BYTES / 1_000_000} MB; larger pictures and sound are left out).`,
            'Your submissions: for each assignment, the latest notebook you submitted, when you first and last submitted, how many times, whether it was late, and how many check cells your browser reported as passed.',
            'Grades and feedback your teacher gives for a submission.',
            'For a short time: counters that limit repeated attempts (sign-in, sign-up, join codes, saving), keyed by email address, account or IP address; and, if you ask for one, a hash of a password reset link.',
            'For a day: how many questions you asked the tutor and how many messages you sent the assistant, keyed by your account, and how many came from your IP address. Not the questions, the messages or the replies. The same goes for the videos whose sentences you had written or read aloud.',
          ],
          'In your browser: the session cookie and the session secret that keep you signed in, a copy of the notebooks you are working on and of your progress in the lessons (so that work survives being offline), your theme, and your Hugging Face token if you set one. The code you type for the daily puzzle, the skills test and an exam is kept in the browser tab until you hand it in or close the tab. Signing out removes the session, the copies of your course notebooks and your progress in the lessons from this browser. Only progress that could not be saved to your account yet, for example because you were offline, stays in the browser until you sign in again.',
        ],
      },
      {
        heading: 'Asking the tutor',
        blocks: [
          'Where the operator has switched it on, a lesson step has an Ask the tutor button, for people with an account. Nothing is sent until you ask a question in its panel. When you do, the page sends the lesson and step, the code in that step, the message the check showed, the end of what your code printed or the error it raised, and your question.',
          `The server adds the lesson's own text (the step, its hints and its answer) and passes all of it to an AI model, which writes the reply. Your name, email address and account are not part of what is sent. Keep personal details out of your question and your code. ${MODEL_TERMS}`,
          'Some other pages, such as the course, the playground and the guide to errors, have an Ask the tutor button in the corner. When you ask there, the page sends your question, the last few lines of that chat, which page you are on, and the text in view on it, without email addresses and without your name. From the pages about your progress and your certificates it sends only the question and the chat. The button is not on the pages of a course.',
          "This site doesn't keep your question, your code or the reply. It only counts the questions, as described above.",
        ],
      },
      {
        heading: 'Using the assistant',
        blocks: [
          `Where the operator has switched it on, teachers with an account have an assistant that helps them write a notebook or an assignment. Nothing is sent until you send it a message. When you do, the page sends your message, up to ${ASSISTANT_LIMITS.history} earlier messages of that chat, and the notebook open on that page: the text of every cell, whether it is a check cell, and a short part of what each cell last showed.`,
          `The server passes all of it to an AI model, which answers with words and a list of changes that your browser then makes to the notebook, where you can undo them. Your name, email address and account are not part of what is sent. ${MODEL_TERMS} A notebook can hold details about other people, such as students' names: leave out of it anything you would not want sent.`,
          `This site doesn't keep your messages, your notebook or the replies. The chat and the notebook stay in your browser's storage, so they are there when you come back, until you sign out or clear this site's data; when you make the notebook an assignment, it is stored like any other assignment. The server only counts the messages, as described above.`,
        ],
      },
      {
        heading: 'Making a video of a notebook',
        blocks: [
          'A video is drawn and recorded in your browser and saved on your device. The video, the pictures in it and the notebook are not sent anywhere for that.',
          `Two buttons there use the server, where the operator has switched them on, and only when you press them. "Write the sentences for me" sends the title, and the code, the text above and the start of the output of the cells you picked. ${MODEL_TERMS} "Add a voice" sends the sentences to ElevenLabs, a company in the United States, which returns them as speech and handles them under its own terms. Your name, email address and account are not part of either. This site doesn't keep the text, the sentences or the sound.`,
        ],
      },
      {
        heading: 'Who can see what',
        blocks: [
          [
            'The teacher of a course sees the email addresses they invited and which of them have not joined yet. Somebody who is invited sees the name, term and description of the course and the name of its teacher, and nothing inside the course until they join.',
            'The teacher of a course sees the name and email address of every student in it, when they joined, whether they started each assignment, their submissions with all outputs, the reported checks, and the grades and feedback the teacher gave.',
            'Students do not see each other: not the list of students, not other students\' work, submissions or grades.',
            'Your progress in the lessons is yours alone: no teacher and no other student sees it.',
            'A certificate has a page of its own, with an address that nobody can guess. Anybody who has the address sees the name on the certificate, what it is for, the date and the score. You decide whether to make one and whom you give the address to. How your exams went is otherwise yours alone.',
            'You see your own grade and feedback for an assignment once your teacher releases them.',
            'Whoever operates the site (the data controller above) can technically read the database.',
          ],
        ],
      },
      {
        heading: 'Where it is stored',
        blocks: [
          'The site and its database are hosted by Cloudflare (Cloudflare Workers and the D1 database). Cloudflare processes the data on behalf of the data controller and, as the host, sees the technical details of each request, such as your IP address. The data is not sold, not used for advertising and not shared with anyone else. The only exceptions are what you send to the tutor or the assistant and what you have written or read aloud for a video, as described above, and the emails this site sends, which the email service of Cloudflare delivers.',
        ],
      },
      {
        heading: 'How long it is kept',
        blocks: [
          [
            `A session ends ${SESSION_DAYS} days after you last used it, or when you sign out. Expired sessions, used or expired password reset links (valid for ${RESET_MINUTES} minutes) and attempt counters are deleted within a day.`,
            'Your work, submissions and grades in a course are kept until you leave the course, your teacher removes you, the teacher deletes the assignment or the course, or you delete your account.',
            'Courses and assignments are kept until their teacher deletes them or deletes their account.',
            `An invitation is deleted when it is answered or withdrawn, with its course, and in any case ${INVITE_LIMITS.keepDays} days after it was made.`,
            'Your progress in the lessons is kept until you delete your account.',
            'Your exams and your certificates are kept until you delete your account.',
            'Your account is kept until you delete it.',
          ],
        ],
      },
      {
        heading: 'How to delete your data',
        blocks: [
          [
            'Decline an invitation (on the page of the course you are invited to): deletes the invitation. If you were invited and have no account, write to the teacher who invited you, or to the contact above.',
            'Leave a course (on the course page): deletes your work, submissions and grades in that course.',
            '“Do this lesson again” (at the end of a lesson): removes the code you typed in that lesson. That you finished it once is kept.',
            'Delete your account (on the account page): deletes your account, your sessions, your progress in the lessons, your exams and certificates, your membership in every course with your work, submissions and grades there, and every course you teach with its assignments and all students\' work, submissions and grades in it. This cannot be undone.',
            'Download first what you want to keep: every notebook has a Download button.',
            `For anything else, including a copy of your data or a correction, write to the contact above (${contact}).`,
          ],
        ],
      },
      {
        heading: 'Cookies, analytics and email',
        blocks: [
          'The site sets one cookie, the session cookie, and only when you sign in. There is no analytics, no tracking and no advertising.',
          'Email is used only for password reset links and for invitations to a course, and only where the operator has switched it on. An invitation email is sent when a teacher invites your address; it names the teacher and the course, and replies to it go to the teacher. At most ' + INVITE_LIMITS.emailsPerAddress + ' invitation emails a day go to one address. Where the site sends no email, teachers write to the people they invite from their own mail program. There is no email verification, no newsletter and no other notification email.',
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
