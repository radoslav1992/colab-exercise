/**
 * The page's side of the API (server/app.ts).
 *
 * Every request carries two things: the HttpOnly session cookie, which the browser adds by itself,
 * and the session secret in a header, which only this file adds. The secret is handed out once,
 * when a session starts, and kept in this browser's localStorage. Notebook code runs in a Web
 * Worker, which has no localStorage, so it can send the cookie but never the secret, and the
 * server refuses a cookie without the secret.
 *
 * The secret must stay in this file: it is never put into a message to the worker, IndexedDB,
 * Cache Storage, a BroadcastChannel or an address, and requests go to this site's own /api/ only.
 */
import type { AssistantAsk, AssistantReply, AssistantStatus } from '../shared/assistant.ts'
import { SESSION_HEADER, type AssignmentState, type Role, type StudentStatus } from '../shared/limits.ts'
import type { CourseProgress } from '../shared/progress.ts'
import type { AskQuestion, AskReply } from '../shared/ask.ts'
import type { Certificate, ExamKind, ExamStatus } from '../shared/exam.ts'
import type { StoryAsk, StoryReply, VideoStatus, VoiceReply } from '../shared/video.ts'
import type { TutorAsk, TutorReply, TutorStatus } from '../shared/tutor.ts'
import { SECRET_KEY } from './keys.ts'

/** In memory too, for browsers whose storage is blocked: the session then lasts until the tab is closed. */
let memorySecret: string | null = null

function readSecret(): string | null {
  try {
    return localStorage.getItem(SECRET_KEY) ?? memorySecret
  } catch {
    return memorySecret
  }
}

function storeSecret(secret: string | null): void {
  memorySecret = secret
  try {
    if (secret) localStorage.setItem(SECRET_KEY, secret)
    else localStorage.removeItem(SECRET_KEY)
  } catch {
    // Storage is blocked: the secret is kept for this visit only.
  }
}

/** Whether this browser holds a session secret, i.e. whether somebody may be signed in. */
export function hasSessionSecret(): boolean {
  return Boolean(readSecret())
}

export function forgetSession(): void {
  storeSecret(null)
}

/** An answer that is not 2xx, or no answer at all (status 0: offline, or the server cannot be reached). */
export class ApiError extends Error {
  readonly status: number
  readonly data: Record<string, unknown>

  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }

  /** Worth trying again later without the person doing anything. */
  get temporary(): boolean {
    return this.status === 0 || this.status === 429 || this.status >= 500
  }
}

let onSignedOut: (() => void) | null = null

/** Called when the server says that this browser is not signed in although it holds a session secret. */
export function setSignedOutHandler(handler: () => void): void {
  onSignedOut = handler
}

const ID = /^[a-z0-9]{20}$/

/** An id as a path segment. Anything that is not an id never reaches an address. */
function seg(id: string): string {
  if (!ID.test(id)) throw new ApiError(404, 'That was not found, or you do not have access to it.')
  return id
}

interface RequestOptions {
  /** Sent as JSON. */
  body?: unknown
  /** Sent as it is (a notebook as JSON text). */
  raw?: string
  query?: Record<string, string | number>
}

async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const secret = readSecret()
  if (secret) headers[SESSION_HEADER] = secret
  let body: string | undefined
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'
    body = options.raw ?? JSON.stringify(options.body ?? {})
  }
  const query = options.query ? `?${new URLSearchParams(Object.entries(options.query).map(([k, v]) => [k, String(v)])).toString()}` : ''
  let response: Response
  try {
    // Same origin only, and never along a redirect: the header with the secret must not travel anywhere else.
    response = await fetch(`/api${path}${query}`, { method, headers, body, credentials: 'same-origin', redirect: 'error', cache: 'no-store' })
  } catch {
    throw new ApiError(0, 'The server could not be reached. Check your connection.')
  }
  let data: Record<string, unknown> | null = null
  if ((response.headers.get('content-type') ?? '').startsWith('application/json')) {
    try {
      const parsed: unknown = await response.json()
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) data = parsed as Record<string, unknown>
    } catch {
      data = null
    }
  }
  if (!response.ok || !data) {
    const message = typeof data?.error === 'string' ? data.error : `The server answered with an error (${response.status}).`
    if (response.status === 401 && secret && path !== '/auth/login') onSignedOut?.()
    throw new ApiError(response.ok ? 502 : response.status, message, data ?? {})
  }
  // A new session: keep its secret here and hand the rest on without it.
  if (typeof data.sessionSecret === 'string') {
    storeSecret(data.sessionSecret)
    delete data.sessionSecret
  }
  return data as T
}

// --- What the server sends ------------------------------------------------------------------------

export interface User {
  id: string
  email: string
  name: string
  role: Role
  createdAt: number
}

export interface SiteConfig {
  accounts: boolean
  passwordReset: boolean
  controller: { name: string; contact: string }
}

export interface TeachingCourse {
  id: string
  name: string
  term: string
  archived: boolean
  students: number
  assignments: number
}

export interface EnrolledCourse {
  id: string
  name: string
  term: string
  archived: boolean
  teacher: string
  assignments: number
  todo: number
}

interface CourseBase {
  id: string
  name: string
  term: string
  description: string
  archived: boolean
}

/** A course this account's email address is invited to and has not joined. */
export interface InvitedCourse {
  id: string
  name: string
  term: string
  teacher: string
}

/** An address a teacher invited that has not joined. `sentAt`: when this site last sent it the invitation email, if it did. */
export interface Invitation {
  id: string
  email: string
  invitedAt: number
  sentAt: number | null
}

/** What happened to one address a teacher invited. */
export interface InviteResult {
  email: string
  /** `again`: it was invited before (the email went out again). `joined`: already in the course. `full`: the course has no place left. */
  outcome: 'invited' | 'again' | 'joined' | 'invalid' | 'yourself' | 'full'
  emailed: boolean
  /** Why no email went out: the site sends none, a daily limit, or the mail service refused. */
  reason?: 'off' | 'limit' | 'failed'
}

export interface TeacherCourseView {
  role: 'teacher'
  course: CourseBase & { joinCode: string; joinOpen: boolean }
  roster: Array<{ id: string; name: string; email: string; joinedAt: number }>
  invitations: Invitation[]
  /** Whether this site sends invitation emails itself. */
  emailOn: boolean
  assignments: Array<{ id: string; title: string; state: AssignmentState; dueAt: number | null; points: number | null; gradesReleased: boolean; submitted: number; graded: number }>
}

export interface StudentCourseView {
  role: 'student'
  course: CourseBase & { teacher: string }
  assignments: Array<{
    id: string
    title: string
    state: AssignmentState
    dueAt: number | null
    points: number | null
    status: StudentStatus
    submittedAt: number | null
    grade: number | null
    graded: boolean
  }>
}

/** What somebody who is invited and has not joined sees of a course. */
export interface InvitedCourseView {
  role: 'invited'
  course: CourseBase & { teacher: string }
}

export type CourseView = TeacherCourseView | StudentCourseView | InvitedCourseView

export interface Assignment {
  id: string
  courseId: string
  title: string
  instructions: string
  dueAt: number | null
  points: number | null
  state: AssignmentState
  gradesReleased: boolean
}

export interface StudentRow {
  id: string
  name: string
  email: string
  status: StudentStatus
  submittedAt: number | null
  submissions: number
  checksPassed: number | null
  checksTotal: number | null
  grade: number | null
  feedback: string
  gradedAt: number | null
}

export interface TeacherAssignmentView {
  role: 'teacher'
  course: { id: string; name: string; archived: boolean }
  assignment: Assignment & { starter: { name: string; version: number; updatedAt: number } }
  students: StudentRow[]
  counts: { enrolled: number; notStarted: number; inProgress: number; submitted: number; late: number; graded: number }
}

export interface MyWork {
  status: StudentStatus
  submittedAt: number | null
  late: boolean
  submissions: number
  checksPassed: number | null
  checksTotal: number | null
  grade: number | null
  feedback: string
  graded: boolean
  gradedBeforeLatest: boolean
}

export interface StudentAssignmentView {
  role: 'student'
  course: { id: string; name: string; archived: boolean }
  assignment: Assignment
  mine: MyWork
}

export type AssignmentView = TeacherAssignmentView | StudentAssignmentView

/** A notebook as the server stores it: the parsed `.ipynb` object. It is untrusted input like any notebook file. */
export interface StoredNotebook {
  name: string
  version: number
  updatedAt: number
  notebook: unknown
}

export interface SaveResult {
  version: number
  updatedAt: number
}

export interface SubmitResult {
  submittedAt: number
  late: boolean
  submissions: number
  checksPassed: number | null
  checksTotal: number | null
}

export interface SubmissionView {
  assignment: { id: string; title: string; points: number | null; dueAt: number | null; courseId: string; courseName: string; gradesReleased: boolean }
  student: { id: string; name: string; email: string }
  name: string
  submittedAt: number
  late: boolean
  submissions: number
  checksPassed: number | null
  checksTotal: number | null
  grade: number | null
  feedback: string
  gradedAt: number | null
  notebook: unknown
}

export interface AssignmentFields {
  title?: string
  instructions?: string
  dueAt?: number | null
  points?: number | null
  state?: AssignmentState
  gradesReleased?: boolean
}

// --- The calls --------------------------------------------------------------------------------------

export const api = {
  config: () => request<SiteConfig>('GET', '/config'),
  session: () => request<{ user: User | null }>('GET', '/auth/session'),
  register: (body: { email: string; password: string; name: string; role: Role }) => request<{ user: User }>('POST', '/auth/register', { body }),
  login: (body: { email: string; password: string }) => request<{ user: User }>('POST', '/auth/login', { body }),
  logout: () => request<{ ok: true }>('POST', '/auth/logout'),
  forgot: (email: string) => request<{ ok: true }>('POST', '/auth/forgot', { body: { email } }),
  reset: (token: string, password: string) => request<{ user: User }>('POST', '/auth/reset', { body: { token, password } }),
  changePassword: (currentPassword: string, newPassword: string) => request<{ ok: true }>('POST', '/auth/password', { body: { currentPassword, newPassword } }),
  updateProfile: (body: { name?: string; role?: Role }) => request<{ user: User }>('POST', '/auth/profile', { body }),
  deleteAccount: (password: string) => request<{ ok: true }>('POST', '/auth/delete', { body: { password } }),

  /** Progress in the lessons, as the account has it (null: none yet). What comes back is checked by whoever uses it. */
  lessonProgress: () => request<{ progress: unknown }>('GET', '/lessons/progress'),
  /** Send this browser's progress; the answer is it merged with what the account had. */
  saveLessonProgress: (progress: CourseProgress) => request<{ progress: unknown }>('PUT', '/lessons/progress', { body: { progress } }),

  /** Whether the lessons offer "Ask the tutor" here, and how many questions this account has left today. */
  tutorStatus: () => request<TutorStatus>('GET', '/tutor'),
  /** One question about one step of a lesson. An error carries `left` in its data when the server knows it. */
  askTutor: (body: TutorAsk) => request<TutorReply>('POST', '/tutor', { body }),
  /** What the server can add to a video of a notebook: the sentences, and a voice. */
  videoStatus: () => request<VideoStatus>('GET', '/video'),
  videoStory: (body: StoryAsk) => request<StoryReply>('POST', '/video/story', { body }),
  videoVoice: (lines: string[]) => request<VoiceReply>('POST', '/video/voice', { body: { lines } }),
  /** A question to the tutor in the corner of a page. It comes out of the same allowance. */
  askCorner: (body: AskQuestion) => request<AskReply>('POST', '/tutor/ask', { body }),
  /** The exams: what is running, how the last attempts went, and when the next may start. */
  examStatus: () => request<ExamStatus>('GET', '/exam'),
  startExam: (kind: ExamKind) => request<ExamStatus>('POST', '/exam/start', { body: { kind } }),
  /** What the learner's function returned for the cases of the task at this place, or null to leave it empty. */
  answerExam: (attempt: string, task: number, results: unknown[] | null) => request<ExamStatus>('POST', '/exam/answer', { body: { attempt, task, results } }),
  finishExam: (attempt: string) => request<ExamStatus>('POST', '/exam/finish', { body: { attempt } }),
  certificates: () => request<{ certificates: Certificate[] }>('GET', '/certificates'),
  makeCertificate: (subject: string, name: string) => request<{ certificate: Certificate }>('POST', '/certificates', { body: { subject, name } }),
  certificate: (id: string) => request<{ certificate: Certificate; mine: boolean }>('GET', `/certificates/${seg(id)}`),
  /** Whether this site has the assistant, and how many messages this account has left today. */
  assistantStatus: () => request<AssistantStatus>('GET', '/assistant'),
  /** One message to the assistant, with the notebook's cells as they stand. */
  askAssistant: (body: AssistantAsk) => request<AssistantReply>('POST', '/assistant', { body }),

  courses: () => request<{ invited: InvitedCourse[]; teaching: TeachingCourse[]; enrolled: EnrolledCourse[] }>('GET', '/courses'),
  createCourse: (body: { name: string; term: string; description: string }) => request<{ id: string }>('POST', '/courses', { body }),
  joinCourse: (code: string) => request<{ id: string; already: boolean }>('POST', '/courses/join', { body: { code } }),
  course: (id: string) => request<CourseView>('GET', `/courses/${seg(id)}`),
  updateCourse: (id: string, body: { name?: string; term?: string; description?: string; joinOpen?: boolean; archived?: boolean }) =>
    request<{ ok: true }>('PATCH', `/courses/${seg(id)}`, { body }),
  newJoinCode: (id: string) => request<{ joinCode: string }>('POST', `/courses/${seg(id)}/code`),
  deleteCourse: (id: string) => request<{ ok: true }>('DELETE', `/courses/${seg(id)}`),
  removeStudent: (courseId: string, userId: string) => request<{ ok: true }>('DELETE', `/courses/${seg(courseId)}/students/${seg(userId)}`),
  leaveCourse: (id: string) => request<{ ok: true }>('POST', `/courses/${seg(id)}/leave`),
  /** Invite addresses to a course (at most INVITE_LIMITS.perRequest at a time), or send their invitation again. */
  invite: (courseId: string, emails: string[]) => request<{ results: InviteResult[]; emailOn: boolean }>('POST', `/courses/${seg(courseId)}/invitations`, { body: { emails } }),
  withdrawInvitation: (courseId: string, invitationId: string) => request<{ ok: true }>('DELETE', `/courses/${seg(courseId)}/invitations/${seg(invitationId)}`),
  acceptInvitation: (courseId: string) => request<{ id: string }>('POST', `/courses/${seg(courseId)}/accept`),
  declineInvitation: (courseId: string) => request<{ ok: true }>('POST', `/courses/${seg(courseId)}/decline`),

  createAssignment: (courseId: string, body: AssignmentFields) => request<{ id: string; starterVersion: number }>('POST', `/courses/${seg(courseId)}/assignments`, { body }),
  assignment: (id: string) => request<AssignmentView>('GET', `/assignments/${seg(id)}`),
  updateAssignment: (id: string, body: AssignmentFields) => request<{ ok: true; state: AssignmentState; gradesReleased: boolean }>('PATCH', `/assignments/${seg(id)}`, { body }),
  deleteAssignment: (id: string) => request<{ ok: true }>('DELETE', `/assignments/${seg(id)}`),
  starter: (id: string) => request<StoredNotebook & { title: string; state: AssignmentState; courseId: string }>('GET', `/assignments/${seg(id)}/starter`),
  saveStarter: (id: string, notebook: string, version: number, name?: string) =>
    request<SaveResult & { name: string }>('PUT', `/assignments/${seg(id)}/starter`, { raw: notebook, query: name === undefined ? { version } : { version, name } }),
  openWork: (id: string) => request<StoredNotebook & { created: boolean }>('POST', `/assignments/${seg(id)}/work`),
  saveWork: (id: string, notebook: string, version: number) => request<SaveResult>('PUT', `/assignments/${seg(id)}/work`, { raw: notebook, query: { version } }),
  submit: (id: string, body: { version: number; checksPassed: number | null; checksTotal: number | null }) => request<SubmitResult>('POST', `/assignments/${seg(id)}/submit`, { body }),
  submission: (assignmentId: string, userId: string) => request<SubmissionView>('GET', `/assignments/${seg(assignmentId)}/submissions/${seg(userId)}`),
  grade: (assignmentId: string, userId: string, body: { grade: number | null; feedback: string }) =>
    request<{ grade: number | null; feedback: string; gradedAt: number | null }>('PUT', `/assignments/${seg(assignmentId)}/submissions/${seg(userId)}/grade`, { body }),
}
