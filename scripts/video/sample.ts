/**
 * The site with somebody signed in, for videos that show more than a lesson: the real API on a
 * database in memory, filled the way people would fill it. Every person and course in it is made
 * up. Nothing here touches a real database, and it is gone when the video is made.
 */
import { emptyLesson, type CourseProgress } from '../../shared/progress.ts'
import { startServer, type RunningServer } from '../../server/server.ts'

export interface Sample {
  server: RunningServer
  /** For the browser that films: the session of the account on show, and its progress in the lessons. */
  cookie: { name: string; value: string }
  storage: Record<string, string>
  /** Words in the addresses of a script, such as "/assignment?id={assignment}", and what they stand for. */
  names: Record<string, string>
}

const STUDENTS = ['Ana Silva', 'Ben Carter', 'Chloe Martin', 'David Kim', 'Elena Rossi', 'Finn Larsen']
/** What the video shows as the learner's name, on the certificate too. */
const NAME = 'Your Name'
const DAY = 86_400_000

const dayOf = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Five days in a row, three lessons finished: somebody in their first week. */
function progressOf(): CourseProgress {
  const now = Date.now()
  const done = (steps: string[], days: number) => ({ ...emptyLesson(), steps, startedAt: now - days * DAY, completedAt: now - days * DAY + 600_000, perfect: true, xp: 40 + 20 + steps.length * 10 })
  return {
    version: 1,
    resetAt: 0,
    lessons: { 'text-and-strings': done(['a', 'b', 'c', 'd', 'e'], 4), lists: done(['a', 'b', 'c', 'd', 'e'], 3), loops: done(['a', 'b', 'c', 'd', 'e'], 2) },
    activity: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [dayOf(now - n * DAY), 5 + (n % 3)])),
  }
}

const STARTER = {
  cells: [
    { cell_type: 'markdown', id: 'intro', metadata: {}, source: '# Loops and lists\n\nWork through the tasks. The checks tell you when an answer is right.' },
    { cell_type: 'code', id: 'task', metadata: {}, execution_count: null, outputs: [], source: 'prices = [4, 7, 2]\ntotal = 0\n' },
    { cell_type: 'code', id: 'check', metadata: { tags: ['check'] }, execution_count: null, outputs: [], source: 'assert total == 13' },
  ],
  metadata: {},
  nbformat: 4,
  nbformat_minor: 5,
}

export async function startSample(): Promise<Sample> {
  const server = await startServer({ port: 0, databasePath: ':memory:', site: null })
  const join = async (name: string, email: string, role: 'teacher' | 'student') => {
    let cookie = ''
    let secret = ''
    const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
      const response = await fetch(`${server.url}/api${path}`, { method, headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie, 'X-Session-Secret': secret }) }, body: body === undefined ? undefined : JSON.stringify(body) })
      const set = response.headers.get('set-cookie')
      if (set) cookie = set.split(';')[0]
      if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
      return (await response.json()) as T
    }
    const made = await call<{ user: { id: string }; sessionSecret: string }>('POST', '/auth/register', { name, email, role, password: crypto.randomUUID() })
    secret = made.sessionSecret
    return { call, id: made.user.id, secret, session: () => cookie }
  }

  const me = await join(NAME, 'you@example.com', 'teacher')
  const course = await me.call<{ id: string }>('POST', '/courses', { name: 'Introduction to Python', term: 'Spring', description: '' })
  const { id: assignment } = await me.call<{ id: string }>('POST', `/courses/${course.id}/assignments`, { title: 'Loops and lists', instructions: 'Work through the notebook and press **Submit** when every check passes.', dueAt: Date.now() + 5 * DAY, points: 10 })
  await me.call('PUT', `/assignments/${assignment}/starter?version=1&name=loops-and-lists.ipynb`, STARTER)
  await me.call('PATCH', `/assignments/${assignment}`, { state: 'published' })
  const emails = STUDENTS.map((name) => `${name.split(' ')[0].toLowerCase()}@example.com`)
  await me.call('POST', `/courses/${course.id}/invitations`, { emails })
  for (const [i, name] of STUDENTS.entries()) {
    const student = await join(name, emails[i], 'student')
    await student.call('POST', `/courses/${course.id}/accept`)
    if (i === 5) continue
    const response = await student.call<unknown>('POST', `/assignments/${assignment}/work`)
    if (!response || i === 4) continue
    await student.call('POST', `/assignments/${assignment}/submit`, { version: 1, checksPassed: 1, checksTotal: 1 })
    if (i < 2) await me.call('PUT', `/assignments/${assignment}/submissions/${student.id}/grade`, { grade: 10 - i, feedback: 'Well done.' })
  }

  // An exam is half an hour of work, so its result is written down here.
  const certificate = 'samplecert2345678901'
  server.db.prepare('INSERT INTO certificates (id, user_id, subject, name, issued_at, score, total) VALUES (?, ?, ?, ?, ?, ?, ?)').run(certificate, me.id, 'exam-python', NAME, Date.now() - DAY, 9, 10)

  const [name, value] = me.session().split('=')
  return {
    server,
    cookie: { name, value },
    storage: { 'notebook-lab:session-secret': me.secret, 'notebook-lab:lessons': JSON.stringify({ owner: me.id, dirty: true, progress: progressOf() }) },
    names: { course: course.id, assignment, certificate },
  }
}
