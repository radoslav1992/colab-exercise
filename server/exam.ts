/**
 * The exams and the certificates: their part of the API (mounted by server/app.ts).
 *
 * An attempt is a row in exam_attempts. The page is given one task at a time and never the marks
 * of a running attempt. An answer is what the learner's function returned for the task's cases;
 * it is compared with server/exam-pool.json here.
 */
import type { Context, Hono, MiddlewareHandler } from 'hono'
import type { BlankSchema } from 'hono/types'
import {
  ANSWER_BYTES,
  CERTIFICATE_ID,
  CERTIFICATE_NAME,
  COURSE_TITLE,
  EXAM,
  EXAM_GRACE_MS,
  EXAM_KINDS,
  EXAM_MS,
  EXAM_RETRY_MS,
  EXAMS,
  examOfSubject,
  examSubject,
  isExamKind,
  isPass,
  WHOLE_COURSE,
  type Certificate,
  type ExamAttempt,
  type ExamKind,
  type ExamKindStatus,
  type ExamStatus,
} from '../shared/exam.ts'
import type { CourseProgress } from '../shared/progress.ts'
import { openTask, sameResult, type OpenTask } from '../shared/tasks.ts'
import { LESSON_ORDER, TRACKS } from '../src/learn/tracks.ts'
import type { Level } from '../src/learn/types.ts'
import { newId } from './crypto.ts'
import POOL_JSON from './exam-pool.json' with { type: 'json' }
import type { SqlDb, UserRow } from './sql.ts'

interface PoolTask extends OpenTask {
  /** What the reference answer returns for each case. */
  outputs: unknown[]
}

export const EXAM_POOL = POOL_JSON as unknown as Record<ExamKind, PoolTask[]>

interface ExamRow {
  id: string
  user_id: string
  kind: string
  questions: string
  started_at: number
  ends_at: number
  finished_at: number | null
  outcomes: string
  score: number
}

interface CertificateRow {
  id: string
  user_id: string
  subject: string
  name: string
  issued_at: number
  score: number | null
  total: number
}

/** A number from 0 up to 1 that nobody can guess. */
const secureRandom = (): number => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

/** The tasks of a new attempt: the easier ones first, and those that were not in the last attempt before those that were. */
export function drawTasks(kind: ExamKind, seen: string[] = [], random: () => number = secureRandom): string[] {
  return (Object.keys(EXAM.mix) as Level[]).flatMap((level) =>
    EXAM_POOL[kind]
      .filter((task) => task.level === level)
      .map((task) => ({ id: task.id, order: random() + (seen.includes(task.id) ? 1 : 0) }))
      .sort((a, b) => a.order - b.order)
      .slice(0, EXAM.mix[level])
      .map((task) => task.id),
  )
}

/** Whether what the browser sent is what the reference answer returns. */
export function markAnswer(task: PoolTask, results: unknown): boolean {
  if (!Array.isArray(results) || results.length !== task.outputs.length) return false
  return results.every((result: unknown, i) => {
    if (typeof result !== 'object' || result === null || !Object.hasOwn(result, 'value')) return false
    return sameResult((result as { value: unknown }).value, task.outputs[i])
  })
}

const scoreOf = (outcomes: string): number => [...outcomes].filter((letter) => letter === 'c').length

/** The tasks of an attempt. One that has since left the pool is gone from the list of ids as well: the pool only grows. */
function tasksOf(row: ExamRow, kind: ExamKind): PoolTask[] {
  const ids = JSON.parse(row.questions) as string[]
  return ids.flatMap((id) => EXAM_POOL[kind].find((task) => task.id === id) ?? [])
}

function toAttempt(row: ExamRow): ExamAttempt | null {
  if (!isExamKind(row.kind)) return null
  const tasks = tasksOf(row, row.kind)
  const answered = row.outcomes.length
  const current = row.finished_at === null ? tasks[answered] : undefined
  return {
    id: row.id,
    kind: row.kind,
    startedAt: row.started_at,
    endsAt: row.ends_at,
    finishedAt: row.finished_at,
    answered,
    tasks: tasks.map(({ id, title, level, lesson }) => ({ id, title, level, lesson })),
    ...(current && { current: openTask(current) }),
    ...(row.finished_at !== null && { outcomes: row.outcomes, score: row.score }),
  }
}

/** What a certificate can be for, with its lessons (a track, or everything). */
function lessonsFor(subject: string): { title: string; lessons: string[] } | null {
  if (subject === WHOLE_COURSE) return { title: COURSE_TITLE, lessons: LESSON_ORDER }
  const track = TRACKS.find((t) => t.id === subject)
  return track ? { title: track.title, lessons: track.lessons } : null
}

function toCertificate(row: CertificateRow): Certificate {
  const exam = examOfSubject(row.subject)
  const title = exam ? EXAMS[exam].title : (lessonsFor(row.subject)?.title ?? 'Mind to Code')
  return { id: row.id, subject: row.subject, title, name: row.name, issuedAt: row.issued_at, score: row.score, total: row.total }
}

/** A name fit for a certificate: one line, single spaces, within the limits. */
function certificateName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const name = raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim()
  return name.length >= CERTIFICATE_NAME.min && name.length <= CERTIFICATE_NAME.max ? name : null
}

type Env = { Variables: { user: UserRow | null; tokenHash: string | null } }

export interface ExamDeps {
  db: SqlDb
  now: () => number
  /** The account's saved progress in the lessons. */
  progressOf: (userId: string) => Promise<CourseProgress | null>
  readJson: (c: Context) => Promise<Record<string, unknown> | null>
  fail: (c: Context, status: 400 | 401 | 404 | 409 | 413 | 429, error: string, extra?: Record<string, unknown>) => Response
  body: MiddlewareHandler
}

export function examRoutes(app: Hono<Env, BlankSchema, '/api'>, { db, now, progressOf, readJson, fail, body }: ExamDeps): void {
  const signIn = (c: Context) => fail(c, 401, 'Please sign in.')

  /** End an attempt: what was not answered counts as left empty. A certificate the learner has takes the better score. */
  const finish = async (row: ExamRow, at: number): Promise<ExamRow> => {
    const total = (JSON.parse(row.questions) as string[]).length
    const done = await db
      .prepare('UPDATE exam_attempts SET finished_at = ?, outcomes = substr(outcomes || ?, 1, ?) WHERE id = ? AND finished_at IS NULL RETURNING *')
      .bind(at, 's'.repeat(total), total, row.id)
      .first<ExamRow>()
    if (!done) return (await db.prepare('SELECT * FROM exam_attempts WHERE id = ?').bind(row.id).first<ExamRow>()) ?? row
    const score = scoreOf(done.outcomes)
    await db.prepare('UPDATE exam_attempts SET score = ? WHERE id = ?').bind(score, row.id).run()
    if (isPass(score)) {
      await db.prepare('UPDATE certificates SET score = ?, issued_at = ? WHERE user_id = ? AND subject = ? AND score < ?').bind(score, at, row.user_id, `exam-${row.kind}`, score).run()
    }
    return { ...done, score }
  }

  /** The account's attempts, the newest first. One whose time is over is ended on the way. */
  const attemptsOf = async (userId: string): Promise<ExamRow[]> => {
    const rows = (await db.prepare('SELECT * FROM exam_attempts WHERE user_id = ? ORDER BY started_at DESC').bind(userId).all<ExamRow>()).results
    return Promise.all(rows.map((row) => (row.finished_at === null && now() > row.ends_at + EXAM_GRACE_MS ? finish(row, row.ends_at) : row)))
  }

  const statusFor = async (user: UserRow | null): Promise<ExamStatus> => {
    const rows = user ? await attemptsOf(user.id) : []
    const certificates = user ? (await db.prepare('SELECT id, subject FROM certificates WHERE user_id = ?').bind(user.id).all<{ id: string; subject: string }>()).results : []
    const running = rows.find((row) => row.finished_at === null)
    const kindStatus = (kind: ExamKind): ExamKindStatus => {
      const mine = rows.filter((row) => row.kind === kind)
      const finished = mine.filter((row) => row.finished_at !== null)
      const passed = finished.map((row) => row.score).filter(isPass)
      const next = mine.length ? mine[0].started_at + EXAM_RETRY_MS : 0
      return {
        last: finished.length ? toAttempt(finished[0]) : null,
        best: passed.length ? Math.max(...passed) : null,
        nextAt: next > now() ? next : 0,
        certificateId: certificates.find((row) => row.subject === examSubject(kind))?.id ?? null,
      }
    }
    return {
      signedIn: Boolean(user),
      now: now(),
      running: running ? toAttempt(running) : null,
      kinds: Object.fromEntries(EXAM_KINDS.map((kind) => [kind, kindStatus(kind)])) as Record<ExamKind, ExamKindStatus>,
    }
  }

  app.get('/exam', async (c) => c.json(await statusFor(c.get('user'))))

  app.post('/exam/start', body, async (c) => {
    const user = c.get('user')
    if (!user) return signIn(c)
    const kind = (await readJson(c))?.kind
    if (!isExamKind(kind)) return fail(c, 400, 'There is no such exam.')
    const status = await statusFor(user)
    if (status.running) return fail(c, 409, 'An exam is already running. Finish it first.')
    if (status.kinds[kind].nextAt) return fail(c, 429, `You can take each exam once in ${EXAM.retryHours} hours.`)
    const t = now()
    const id = newId()
    // One running attempt per account, also when two tabs start at the same moment.
    const made = await db
      .prepare(
        `INSERT INTO exam_attempts (id, user_id, kind, questions, started_at, ends_at)
         SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM exam_attempts WHERE user_id = ? AND finished_at IS NULL) RETURNING id`,
      )
      .bind(id, user.id, kind, JSON.stringify(drawTasks(kind, status.kinds[kind].last?.tasks.map((task) => task.id))), t, t + EXAM_MS, user.id)
      .first()
    if (!made) return fail(c, 409, 'An exam is already running. Finish it first.')
    return c.json(await statusFor(user), 201)
  })

  // One answer: the place of the task, and what the learner's function returned for its cases (null
  // leaves the task empty). Each task is answered once, in order. The answer to the request is where
  // the exam stands, without a word about whether it was right.
  app.post('/exam/answer', body, async (c) => {
    const user = c.get('user')
    if (!user) return signIn(c)
    const sent = await readJson(c)
    const row = (await attemptsOf(user.id)).find((r) => r.id === sent?.attempt)
    if (!row || !isExamKind(row.kind)) return fail(c, 404, 'That exam was not found.')
    if (row.finished_at !== null) return fail(c, 409, 'This exam is over.')
    const tasks = tasksOf(row, row.kind)
    const at = row.outcomes.length
    if (sent?.task !== at || !tasks[at]) return fail(c, 409, 'That task was already answered.')
    if (sent.results !== null && JSON.stringify(sent.results ?? null).length > ANSWER_BYTES) return fail(c, 413, 'What your function returned is too large. Check what it returns.')
    const letter = sent.results === null ? 's' : markAnswer(tasks[at], sent.results) ? 'c' : 'w'
    const saved = await db
      .prepare('UPDATE exam_attempts SET outcomes = outcomes || ? WHERE id = ? AND length(outcomes) = ? AND finished_at IS NULL RETURNING *')
      .bind(letter, row.id, at)
      .first<ExamRow>()
    if (!saved) return fail(c, 409, 'That task was already answered.')
    if (saved.outcomes.length >= tasks.length) await finish(saved, now())
    return c.json(await statusFor(user))
  })

  app.post('/exam/finish', body, async (c) => {
    const user = c.get('user')
    if (!user) return signIn(c)
    const sent = await readJson(c)
    const row = (await attemptsOf(user.id)).find((r) => r.id === sent?.attempt)
    if (!row) return fail(c, 404, 'That exam was not found.')
    if (row.finished_at === null) await finish(row, Math.min(now(), row.ends_at))
    return c.json(await statusFor(user))
  })

  // --- Certificates -----------------------------------------------------------------------------------

  app.get('/certificates', async (c) => {
    const user = c.get('user')
    if (!user) return signIn(c)
    const rows = (await db.prepare('SELECT * FROM certificates WHERE user_id = ? ORDER BY issued_at DESC').bind(user.id).all<CertificateRow>()).results
    return c.json({ certificates: rows.map(toCertificate) })
  })

  // Make a certificate, or change the name on one. Whether it was earned is looked up here: a pass
  // of the exam, or every lesson of the track finished in the progress the account has saved.
  app.post('/certificates', body, async (c) => {
    const user = c.get('user')
    if (!user) return signIn(c)
    const sent = await readJson(c)
    const name = certificateName(sent?.name)
    if (!name) return fail(c, 400, `Enter the name for the certificate (${CERTIFICATE_NAME.min} to ${CERTIFICATE_NAME.max} characters).`)
    const subject = typeof sent?.subject === 'string' ? sent.subject : ''
    const exam = examOfSubject(subject)
    let score: number | null = null
    let total: number = EXAM.tasks
    let at = now()
    if (exam) {
      const best = (await attemptsOf(user.id)).filter((row) => row.kind === exam && row.finished_at !== null && isPass(row.score)).sort((a, b) => b.score - a.score)[0]
      if (!best) return fail(c, 409, 'Pass the exam first.')
      score = best.score
      at = best.finished_at!
    } else {
      const track = lessonsFor(subject)
      if (!track) return fail(c, 400, 'There is no such certificate.')
      const progress = await progressOf(user.id)
      const left = track.lessons.filter((slug) => !progress?.lessons[slug]?.completedAt).length
      if (left > 0) return fail(c, 409, `${left} ${left === 1 ? 'lesson is' : 'lessons are'} not finished yet.`)
      total = track.lessons.length
    }
    const row = await db
      .prepare(
        `INSERT INTO certificates (id, user_id, subject, name, issued_at, score, total) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, subject) DO UPDATE SET name = excluded.name RETURNING *`,
      )
      .bind(newId(), user.id, subject, name, at, score, total)
      .first<CertificateRow>()
    return c.json({ certificate: toCertificate(row!) }, 201)
  })

  // Anybody with the address can see a certificate: that is what it is for.
  app.get('/certificates/:id', async (c) => {
    const id = c.req.param('id')
    const row = CERTIFICATE_ID.test(id) ? await db.prepare('SELECT * FROM certificates WHERE id = ?').bind(id).first<CertificateRow>() : null
    if (!row) return fail(c, 404, 'There is no certificate at this address.')
    return c.json({ certificate: toCertificate(row), mine: row.user_id === c.get('user')?.id })
  })
}
