/** The exams and certificates against SQLite: what is drawn, marked and kept, who may see it, and when. */
import { describe, expect, it } from 'vitest'
import { EXAM, EXAM_GRACE_MS, EXAM_KINDS, EXAM_MS, EXAM_RETRY_MS, linkedInUrl, resultLabel, type Certificate, type ExamAttempt, type ExamKind } from '../shared/exam.ts'
import { SESSION_HEADER } from '../shared/limits.ts'
import { EMPTY_PROGRESS } from '../shared/progress.ts'
import { TRACKS } from '../src/learn/tracks.ts'
import { createApi, SESSION_COOKIE } from './app.ts'
import { asSqlDb, openDb } from './db.ts'
import { drawTasks, EXAM_POOL, markAnswer } from './exam.ts'

const START = Date.UTC(2026, 11, 23, 9)

function world() {
  const db = openDb(':memory:')
  const clock = { t: START }
  const api = createApi({ db: asSqlDb(db), secureCookies: false, clientIp: () => '203.0.113.7', now: () => clock.t })
  const browser = () => {
    const state = { cookie: '', secret: '' }
    return async (method: string, path: string, body?: unknown) => {
      const res = await api.request(`http://lab.test/api${path}`, {
        method,
        headers: {
          host: 'lab.test',
          ...(method !== 'GET' && { 'content-type': 'application/json', origin: 'http://lab.test' }),
          ...(state.cookie && { cookie: state.cookie }),
          ...(state.secret && { [SESSION_HEADER]: state.secret }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const set = res.headers.get('set-cookie')
      if (set?.startsWith(`${SESSION_COOKIE}=`)) state.cookie = set.split(';')[0]
      const parsed = (await res.json()) as Record<string, any>
      if (typeof parsed.sessionSecret === 'string') state.secret = parsed.sessionSecret
      return { status: res.status, body: parsed }
    }
  }
  const person = async (name: string) => {
    const call = browser()
    const res = await call('POST', '/auth/register', { email: `${name}@lab.test`, password: `${name} password`, name, role: 'student' })
    if (res.status !== 201) throw new Error(JSON.stringify(res.body))
    return call
  }
  return { db, clock, browser, person }
}

type Call = Awaited<ReturnType<ReturnType<typeof world>['person']>>

const outputsOf = (kind: ExamKind, id: string) => EXAM_POOL[kind].find((task) => task.id === id)!.outputs.map((value) => ({ value }))

/** Take an exam with the first `right` answers correct and the rest wrong. */
async function sit(call: Call, kind: ExamKind, right: number): Promise<ExamAttempt> {
  const started = await call('POST', '/exam/start', { kind })
  expect(started.status).toBe(201)
  const attempt = started.body.running as ExamAttempt
  let last = started.body
  for (const [i, task] of attempt.tasks.entries()) {
    const res = await call('POST', '/exam/answer', { attempt: attempt.id, task: i, results: i < right ? outputsOf(kind, task.id) : [{ error: 'NameError' }] })
    expect(res.status).toBe(200)
    last = res.body
  }
  return last.kinds[kind].last
}

describe('the exam pool', () => {
  it('has enough tasks of each level, and a draw takes the easier ones first and new ones before old ones', () => {
    for (const kind of EXAM_KINDS) {
      const first = drawTasks(kind)
      expect(new Set(first).size).toBe(EXAM.tasks)
      const levels = first.map((id) => EXAM_POOL[kind].find((task) => task.id === id)!.level)
      expect(levels).toEqual(Object.entries(EXAM.mix).flatMap(([level, n]) => Array(n).fill(level)))
      const second = drawTasks(kind, first)
      const unseen = (Object.keys(EXAM.mix) as Array<keyof typeof EXAM.mix>).reduce((n, level) => n + Math.min(EXAM.mix[level], EXAM_POOL[kind].filter((t) => t.level === level).length - EXAM.mix[level]), 0)
      expect(second.filter((id) => !first.includes(id)).length).toBe(unseen)
      for (const task of EXAM_POOL[kind]) expect(EXAMS_LESSONS.has(task.lesson), task.lesson).toBe(true)
    }
  })

  it('marks by value: rounding noise is fine, anything else is not', () => {
    const task = { outputs: [0.3, [1, 'a'], { a: true }, null] } as never
    const answer = (...values: unknown[]) => values.map((value) => ({ value }))
    expect(markAnswer(task, answer(0.1 + 0.2, [1, 'a'], { a: true }, null))).toBe(true)
    expect(markAnswer(task, answer(0.31, [1, 'a'], { a: true }, null))).toBe(false)
    expect(markAnswer(task, answer(0.3, [1, 'a'], { a: 1 }, null))).toBe(false)
    expect(markAnswer(task, answer(0.3, [1], { a: true }, null))).toBe(false)
    expect(markAnswer(task, answer(0.3, [1, 'a'], { a: true }))).toBe(false)
    expect(markAnswer(task, [{ value: 0.3 }, { value: [1, 'a'] }, { value: { a: true } }, { error: 'NameError' }])).toBe(false)
    for (const junk of [null, 'x', {}, [null, null, null, null]]) expect(markAnswer(task, junk)).toBe(false)
  })
})

const EXAMS_LESSONS = new Set(TRACKS.flatMap((track) => track.lessons))

describe('taking an exam', () => {
  it('needs an account', async () => {
    const guest = world().browser()
    expect((await guest('GET', '/exam')).body).toMatchObject({ signedIn: false, running: null })
    expect((await guest('POST', '/exam/start', { kind: 'python' })).status).toBe(401)
    expect((await guest('POST', '/exam/answer', {})).status).toBe(401)
    expect((await guest('POST', '/exam/finish', {})).status).toBe(401)
    expect((await guest('GET', '/certificates')).status).toBe(401)
    expect((await guest('POST', '/certificates', { subject: 'exam-python', name: 'Ada' })).status).toBe(401)
  })

  it('gives one task at a time, never the right results or a mark, and says the score at the end', async () => {
    const ada = await world().person('ada')
    const started = await ada('POST', '/exam/start', { kind: 'python' })
    const running = started.body.running as ExamAttempt
    expect(running).toMatchObject({ kind: 'python', answered: 0, endsAt: START + EXAM_MS, finishedAt: null })
    expect(running.current).toMatchObject({ id: running.tasks[0].id })
    expect(JSON.stringify(started.body)).not.toMatch(/outputs|solution|outcomes|score/)
    const next = await ada('POST', '/exam/answer', { attempt: running.id, task: 0, results: outputsOf('python', running.tasks[0].id) })
    expect(next.body.running).toMatchObject({ answered: 1, current: { id: running.tasks[1].id } })
    expect(JSON.stringify(next.body)).not.toMatch(/outcomes|score/)
    // The same task again (a second tab), a task ahead, and somebody else's attempt.
    expect((await ada('POST', '/exam/answer', { attempt: running.id, task: 0, results: null })).status).toBe(409)
    expect((await ada('POST', '/exam/answer', { attempt: running.id, task: 5, results: null })).status).toBe(409)
    expect((await ada('POST', '/exam/answer', { attempt: running.id, task: 1, results: ['x'.repeat(50_000)] })).status).toBe(413)
    expect((await ada('POST', '/exam/start', { kind: 'ai' })).status).toBe(409)
    const ended = await ada('POST', '/exam/finish', { attempt: running.id })
    expect(ended.body.running).toBeNull()
    expect(ended.body.kinds.python.last).toMatchObject({ outcomes: 'csssssssss', score: 1 })
    expect((await ada('POST', '/exam/answer', { attempt: running.id, task: 1, results: null })).status).toBe(409)
  })

  it('keeps an attempt to its owner', async () => {
    const w = world()
    const [ada, bob] = [await w.person('ada'), await w.person('bob')]
    const { id } = (await ada('POST', '/exam/start', { kind: 'ai' })).body.running
    expect((await bob('GET', '/exam')).body.running).toBeNull()
    expect((await bob('POST', '/exam/answer', { attempt: id, task: 0, results: null })).status).toBe(404)
    expect((await bob('POST', '/exam/finish', { attempt: id })).status).toBe(404)
  })

  it('ends when the time is over, with a moment of grace, and lets nobody start again for a day', async () => {
    const w = world()
    const ada = await w.person('ada')
    const { id } = (await ada('POST', '/exam/start', { kind: 'agents' })).body.running
    w.clock.t = START + EXAM_MS + EXAM_GRACE_MS
    expect((await ada('POST', '/exam/answer', { attempt: id, task: 0, results: null })).status).toBe(200)
    w.clock.t += 1
    expect((await ada('POST', '/exam/answer', { attempt: id, task: 1, results: null })).status).toBe(409)
    const status = (await ada('GET', '/exam')).body
    expect(status.running).toBeNull()
    expect(status.kinds.agents).toMatchObject({ last: { finishedAt: START + EXAM_MS, score: 0 }, best: null, nextAt: START + EXAM_RETRY_MS })
    expect((await ada('POST', '/exam/start', { kind: 'agents' })).status).toBe(429)
    // The other exams are open all the same.
    expect((await ada('POST', '/exam/start', { kind: 'python' })).status).toBe(201)
    w.clock.t = START + EXAM_RETRY_MS
    expect((await ada('GET', '/exam')).body.kinds.agents.nextAt).toBe(0)
    expect((await ada('POST', '/exam/start', { kind: 'nope' })).status).toBe(400)
  })
})

describe('certificates', () => {
  it('of an exam: only after a pass, one per exam, with the better score and a name that can change', async () => {
    const w = world()
    const ada = await w.person('ada')
    expect(resultLabel((await sit(ada, 'python', EXAM.pass - 1)).score!)).toBe('Not passed')
    expect((await ada('POST', '/certificates', { subject: 'exam-python', name: 'Ada' })).status).toBe(409)
    w.clock.t += EXAM_RETRY_MS
    await sit(ada, 'python', EXAM.pass)
    for (const name of ['', 'A', 'x'.repeat(81), 7]) expect((await ada('POST', '/certificates', { subject: 'exam-python', name })).status, String(name)).toBe(400)
    const made = (await ada('POST', '/certificates', { subject: 'exam-python', name: '  Ada\n Lovelace ' })).body.certificate as Certificate
    expect(made).toMatchObject({ title: 'Python exam', name: 'Ada Lovelace', score: 7, total: 10 })
    w.clock.t += EXAM_RETRY_MS
    await sit(ada, 'python', 10)
    const again = (await ada('POST', '/certificates', { subject: 'exam-python', name: 'A. Lovelace' })).body.certificate as Certificate
    expect(again).toMatchObject({ id: made.id, name: 'A. Lovelace', score: 10 })
    expect((await ada('GET', '/certificates')).body.certificates).toHaveLength(1)
    // Anybody can open its address, and learns nothing about the account.
    const seen = await w.browser()('GET', `/certificates/${made.id}`)
    expect(seen.body).toEqual({ certificate: again, mine: false })
    expect((await ada('GET', `/certificates/${made.id}`)).body.mine).toBe(true)
    expect((await w.browser()('GET', '/certificates/abcdefghij0123456789')).status).toBe(404)
    expect(new URL(linkedInUrl(again, 'https://mindtocode.com/certificate?id=x')).searchParams.get('certUrl')).toBe('https://mindtocode.com/certificate?id=x')
  })

  it('of a track: when every lesson is finished in the saved progress', async () => {
    const w = world()
    const ada = await w.person('ada')
    const track = TRACKS[0]
    const finished = (slugs: string[]) => ({ progress: { ...EMPTY_PROGRESS, lessons: Object.fromEntries(slugs.map((slug) => [slug, { steps: ['a'], code: {}, hints: 0, revealed: 0, completedAt: START }])) } })
    expect((await ada('PUT', '/lessons/progress', finished(track.lessons.slice(1)))).status).toBe(200)
    const early = await ada('POST', '/certificates', { subject: track.id, name: 'Ada' })
    expect([early.status, early.body.error]).toEqual([409, '1 lesson is not finished yet.'])
    await ada('PUT', '/lessons/progress', finished(track.lessons))
    const made = await ada('POST', '/certificates', { subject: track.id, name: 'Ada' })
    expect(made.body.certificate).toMatchObject({ subject: track.id, title: track.title, score: null, total: track.lessons.length })
    expect((await ada('POST', '/certificates', { subject: 'course', name: 'Ada' })).status).toBe(409)
    expect((await ada('POST', '/certificates', { subject: 'nope', name: 'Ada' })).status).toBe(400)
  })

  it('goes with the account', async () => {
    const w = world()
    const ada = await w.person('ada')
    await sit(ada, 'python', 10)
    await ada('POST', '/certificates', { subject: 'exam-python', name: 'Ada' })
    w.db.prepare("DELETE FROM users WHERE email = 'ada@lab.test'").run()
    for (const table of ['exam_attempts', 'certificates']) expect(w.db.prepare(`SELECT count(*) AS n FROM ${table}`).get()).toEqual({ n: 0 })
  })
})
