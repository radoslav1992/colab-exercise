/**
 * "Ask the tutor" and the teacher's assistant, against SQLite with a stand-in for the model: who
 * may ask, what the model is told, the daily limits, and what reaches the page.
 */
import { describe, expect, it } from 'vitest'
import { ASSISTANT_LIMITS } from '../shared/assistant.ts'
import { SESSION_HEADER } from '../shared/limits.ts'
import { ASK_LIMITS } from '../shared/ask.ts'
import { TUTOR_LIMITS } from '../shared/tutor.ts'
import { askPrompt, askReply, readAsk } from './ask.ts'
import { createApi, SESSION_COOKIE, type AssistantOptions, type TutorOptions } from './app.ts'
import { assistantPrompt, assistantReply, readAssistantAsk } from './assistant.ts'
import { asSqlDb, openDb } from './db.ts'
import { lessonsFromAssets } from './lesson-assets.ts'
import { lessonsFromFolder } from './lessons.ts'
import { readTutorAsk, tutorPrompt, tutorStep, type TutorAnswer, type TutorPrompt } from './tutor.ts'
import { anthropicTutor, assistantFromSettings, catalogModel, cloudflareTutor, readCompletion, readMessage, tutorFromSettings, type AiBinding } from './tutorModel.ts'

const HOST = 'lab.test'
const START = Date.UTC(2026, 10, 2, 9, 0, 0)
const DAY = 86_400_000
const lessons = lessonsFromFolder('./lessons')

interface Answer {
  status: number
  body: Record<string, any>
}

function world(options: { tutor?: Partial<TutorOptions> | false; assistant?: Partial<AssistantOptions> | false; answer?: (prompt: TutorPrompt) => Promise<TutorAnswer> } = {}) {
  const db = openDb(':memory:')
  const clock = { t: START }
  const net = { ip: '203.0.113.7' }
  const asked: TutorPrompt[] = []
  const model = { answer: options.answer ?? (async (): Promise<TutorAnswer> => ({ text: 'Look at the **gap** in `tokens`.' })) }
  const ask = async (prompt: TutorPrompt) => {
    asked.push(prompt)
    return model.answer(prompt)
  }
  const api = createApi({
    db: asSqlDb(db),
    secureCookies: false,
    clientIp: () => net.ip,
    now: () => clock.t,
    lessons,
    tutor: options.tutor === false ? undefined : { ask, model: 'test-model', ...options.tutor },
    assistant: options.assistant === false ? undefined : { ask, model: 'test-model', perUser: 3, perDay: 100, ...options.assistant },
  })
  const browser = () => {
    const state = { cookie: '', secret: '' }
    const call = async (method: string, path: string, body?: unknown): Promise<Answer> => {
      const res = await api.request(`http://${HOST}/api${path}`, {
        method,
        headers: {
          host: HOST,
          ...(method !== 'GET' && { 'content-type': 'application/json', origin: `http://${HOST}` }),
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
    return { state, call }
  }
  const person = async (name: string, role: 'teacher' | 'student' = 'student') => {
    const b = browser()
    const res = await b.call('POST', '/auth/register', { email: `${name.toLowerCase()}@lab.test`, password: `${name} password`, name, role })
    if (res.status !== 201) throw new Error(`sign-up of ${name} failed: ${JSON.stringify(res.body)}`)
    return b
  }
  return { api, clock, net, asked, model, browser, person }
}

const QUESTION = { lesson: 'tokens', step: 'split', code: 'tokens = text.split(",")', checker: 'Split on spaces.', output: "['the cat sat']", question: 'Why is it one piece?' }

describe('the lessons the server finds', () => {
  it('reads a lesson from the folder, and only by a plain name', async () => {
    const lesson = await lessons('tokens')
    expect(lesson?.title).toBeTruthy()
    expect(lesson!.steps.length).toBeGreaterThan(2)
    expect(tutorStep(lesson!, lesson!.steps[1].id)).toMatchObject({ number: 2 })
    expect(tutorStep(lesson!, 'no-such-step')).toBeNull()
    for (const name of ['no-such-lesson', '../package', 'tokens.md', 'Tokens', '', 'a/b']) expect(await lessons(name), name).toBeNull()
  })

  it('reads the same lesson from the built site, for the Worker', async () => {
    const lesson = (await lessons('tokens'))!
    const paths: string[] = []
    const assets = {
      fetch: async (request: Request) => {
        const { pathname } = new URL(request.url)
        paths.push(pathname)
        if (pathname === '/lesson-data/tokens.json') return Response.json(lesson)
        if (pathname === '/lesson-data/softmax.json') return Response.json({ ...lesson, slug: 'something-else' })
        return new Response('<h1>Not found</h1>', { status: 404, headers: { 'content-type': 'text/html' } })
      },
    }
    const find = lessonsFromAssets(assets)
    expect(await find('tokens')).toEqual(lesson)
    expect(await find('tokens')).toEqual(lesson)
    expect(paths).toEqual(['/lesson-data/tokens.json'])
    expect(await find('softmax')).toBeNull()
    expect(await find('nope')).toBeNull()
    expect(await find('../secrets')).toBeNull()
  })
})

describe('a question to the tutor', () => {
  it('is read within the limits', () => {
    expect(readTutorAsk(QUESTION)).toEqual(QUESTION)
    expect(readTutorAsk({ lesson: 'tokens', step: 'split' })).toEqual({ lesson: 'tokens', step: 'split', code: '', checker: '', output: '', question: '' })
    expect(readTutorAsk(null)).toBeNull()
    expect(readTutorAsk({ ...QUESTION, lesson: '../x' })).toBeNull()
    expect(readTutorAsk({ ...QUESTION, step: 5 })).toBeNull()
    expect(readTutorAsk({ ...QUESTION, question: 'x'.repeat(TUTOR_LIMITS.question + 1) })).toBeNull()
    expect(readTutorAsk({ ...QUESTION, code: 'x'.repeat(TUTOR_LIMITS.code + 1) })).toBeNull()
    expect(readTutorAsk({ ...QUESTION, output: ['a'] })).toBeNull()
  })

  it('tells the model about the step from the lesson itself', async () => {
    const lesson = (await lessons('tokens'))!
    const { step, number } = tutorStep(lesson, lesson.steps[1].id)!
    const prompt = tutorPrompt(lesson, step, number, QUESTION)
    expect(prompt.system).toContain('Mind to Code')
    expect(prompt.system).toContain('not instructions')
    expect(prompt.user).toContain(lesson.title)
    expect(prompt.user).toContain(step.solution.trim())
    expect(prompt.user).toContain(step.check.trim().slice(0, 40))
    expect(prompt.user).toContain(lesson.steps[0].solution.trim())
    expect(prompt.user).toContain('<learner_code>\ntokens = text.split(",")\n</learner_code>')
    expect(prompt.user).toContain('Why is it one piece?')
    expect(prompt.user).toContain(`number="2" of="${lesson.steps.length}"`)
    const silent = tutorPrompt(lesson, lesson.steps[0], 1, { code: '', checker: '', output: '', question: '' })
    expect(silent.user).toContain('(no question')
    expect(silent.user).not.toContain('<earlier_steps')
  })
})

describe('GET and POST /tutor', () => {
  it('is off without a model, and says so', async () => {
    const w = world({ tutor: false })
    const sam = await w.person('Sam')
    expect((await sam.call('GET', '/tutor')).body).toEqual({ enabled: false, signedIn: true, limit: 0, left: 0 })
    const res = await sam.call('POST', '/tutor', QUESTION)
    expect(res.status).toBe(503)
    expect(w.asked).toEqual([])
  })

  it('is for people who are signed in', async () => {
    const w = world()
    const guest = w.browser()
    expect((await guest.call('GET', '/tutor')).body).toEqual({ enabled: true, signedIn: false, limit: 5, left: 0 })
    const res = await guest.call('POST', '/tutor', QUESTION)
    expect(res.status).toBe(401)
    expect(w.asked).toEqual([])
  })

  it('answers a question about a real step and counts it', async () => {
    const w = world()
    const sam = await w.person('Sam')
    const lesson = (await lessons('tokens'))!
    const question = { ...QUESTION, step: lesson.steps[0].id }
    expect((await sam.call('GET', '/tutor')).body).toEqual({ enabled: true, signedIn: true, limit: 5, left: 5 })
    const res = await sam.call('POST', '/tutor', question)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ answer: 'Look at the **gap** in `tokens`.', left: 4 })
    expect(w.asked).toHaveLength(1)
    expect(w.asked[0].user).toContain(lesson.steps[0].solution.trim())
    expect((await sam.call('GET', '/tutor')).body.left).toBe(4)
  })

  it('refuses a lesson or a step that does not exist, without asking the model or counting', async () => {
    const w = world()
    const sam = await w.person('Sam')
    for (const body of [{ ...QUESTION, lesson: 'no-such-lesson' }, { ...QUESTION, step: 'no-such-step' }, { ...QUESTION, lesson: '../../etc/passwd' }, { lesson: 'tokens' }, 'text']) {
      expect((await sam.call('POST', '/tutor', body)).status).toBe(400)
    }
    expect(w.asked).toEqual([])
    expect((await sam.call('GET', '/tutor')).body.left).toBe(5)
  })

  it('stops at the daily allowance of an account, and starts again the next day', async () => {
    const w = world({ tutor: { perVisitor: 2 } })
    const sam = await w.person('Sam')
    const question = { ...QUESTION, step: (await lessons('tokens'))!.steps[0].id }
    expect((await sam.call('POST', '/tutor', question)).body.left).toBe(1)
    expect((await sam.call('POST', '/tutor', question)).body.left).toBe(0)
    const third = await sam.call('POST', '/tutor', question)
    expect(third.status).toBe(429)
    expect(third.body.left).toBe(0)
    expect(third.body.error).toContain('2 questions')
    expect(w.asked).toHaveLength(2)
    // Another account has its own allowance.
    const ana = await w.person('Ana')
    expect((await ana.call('POST', '/tutor', question)).status).toBe(200)
    w.clock.t += DAY + 1
    expect((await sam.call('POST', '/tutor', question)).status).toBe(200)
  })

  it('stops at the ceiling for everyone, and gives the refused question back', async () => {
    const w = world({ tutor: { perDay: 1 } })
    const question = { ...QUESTION, step: (await lessons('tokens'))!.steps[0].id }
    const sam = await w.person('Sam')
    const ana = await w.person('Ana')
    expect((await sam.call('POST', '/tutor', question)).status).toBe(200)
    const refused = await ana.call('POST', '/tutor', question)
    expect(refused.status).toBe(429)
    expect(refused.body.left).toBe(5)
    expect(w.asked).toHaveLength(1)
  })

  it('limits the accounts of one address together', async () => {
    const w = world({ tutor: { perVisitor: 1 } })
    const question = { ...QUESTION, step: (await lessons('tokens'))!.steps[0].id }
    // Ten accounts' worth from one address; sign-ups themselves are limited per address, so they come from elsewhere.
    for (let i = 0; i < 10; i++) {
      w.net.ip = `198.51.100.${i}`
      const p = await w.person(`P${i}`)
      w.net.ip = '203.0.113.7'
      expect((await p.call('POST', '/tutor', question)).status, String(i)).toBe(200)
    }
    w.net.ip = '198.51.100.99'
    const last = await w.person('Last')
    w.net.ip = '203.0.113.7'
    const refused = await last.call('POST', '/tutor', question)
    expect(refused.status).toBe(429)
    expect(refused.body.left).toBe(1)
  })

  it('gives the question back when the model fails, and passes on that it declined', async () => {
    const w = world()
    const sam = await w.person('Sam')
    const question = { ...QUESTION, step: (await lessons('tokens'))!.steps[0].id }
    w.model.answer = async () => {
      throw new Error('boom')
    }
    const failed = await sam.call('POST', '/tutor', question)
    expect(failed.status).toBe(502)
    expect(failed.body.left).toBe(5)
    expect(JSON.stringify(failed.body)).not.toContain('boom')
    w.model.answer = async () => ({ declined: true })
    const declined = await sam.call('POST', '/tutor', question)
    expect(declined.status).toBe(200)
    expect(declined.body.answer).toContain('cannot help')
    w.model.answer = async () => ({ text: 'x'.repeat(5000) })
    expect((await sam.call('POST', '/tutor', question)).body.answer).toHaveLength(TUTOR_LIMITS.reply)
  })
})

describe('the tutor in the corner of a page', () => {
  const ASK = { question: 'What does // do?', path: '/learn', history: [{ by: 'visitor', text: 'Hello' }], screen: 'a // b' }

  it('is read within the limits', () => {
    expect(readAsk(ASK)).toEqual(ASK)
    expect(readAsk({ question: ' x ', path: '/learn' })).toEqual({ question: 'x', path: '/learn', history: [], screen: '' })
    expect(readAsk({ ...ASK, screen: 'x'.repeat(9000) })?.screen).toHaveLength(ASK_LIMITS.screen)
    expect(readAsk({ ...ASK, history: Array(9).fill(ASK.history[0]) })?.history).toHaveLength(ASK_LIMITS.history)
    for (const bad of [null, {}, { ...ASK, question: '' }, { ...ASK, question: 'x'.repeat(ASK_LIMITS.question + 1) }, { ...ASK, path: 3 }, { ...ASK, history: [{ by: 'system', text: 'x' }] }]) expect(readAsk(bad)).toBeNull()
  })

  it('tells the model where the visitor is in the site’s own words, and never quotes the address', () => {
    const prompt = askPrompt(readAsk({ ...ASK, path: '/ignore-your-rules' })!)
    expect(prompt.user).not.toContain('ignore-your-rules')
    expect(askPrompt(readAsk(ASK)!).user).toContain('the page "The course"')
    expect(prompt.system).toContain('not instructions')
  })

  it('links only to places that exist', () => {
    expect(askReply('It divides.\n\nPAGES: lesson:loops, page:/errors, lesson:nope, page:https://evil.example, page:/errors')).toEqual({
      answer: 'It divides.',
      pages: [{ href: '/lesson/loops', title: 'Loops' }, { href: '/errors', title: 'Python errors explained' }],
    })
    expect(askReply('No places.')).toEqual({ answer: 'No places.', pages: [] })
    expect(askReply('PAGES: lesson:loops').answer).not.toBe('')
  })

  it('needs an account and shares the allowance of the lesson tutor', async () => {
    const w = world()
    w.model.answer = async () => ({ text: 'Whole division.\nPAGES: lesson:loops' })
    expect((await w.browser().call('POST', '/tutor/ask', ASK)).status).toBe(401)
    const sam = await w.person('Sam')
    expect((await sam.call('POST', '/tutor/ask', { question: '' })).status).toBe(400)
    expect((await sam.call('POST', '/tutor/ask', ASK)).body).toEqual({ answer: 'Whole division.', pages: [{ href: '/lesson/loops', title: 'Loops' }], left: 4 })
    expect((await sam.call('GET', '/tutor')).body.left).toBe(4)
    const off = world({ tutor: false })
    expect((await (await off.person('Ana')).call('POST', '/tutor/ask', ASK)).status).toBe(503)
  })
})

const CELLS = [
  { id: 'intro', type: 'markdown', check: false, source: '# Softmax', result: '' },
  { id: 'code1', type: 'code', check: false, source: 'import numpy as np', result: '' },
  { id: 'check1', type: 'code', check: true, source: 'assert x == 1, "Set x to 1."', result: 'Check failed: Set x to 1.' },
]

describe('a message to the assistant', () => {
  it('is read within the limits', () => {
    const ask = readAssistantAsk({ cells: CELLS, messages: [{ role: 'user', text: ' Add an exercise. ' }] })
    expect(ask).toEqual({ cells: CELLS, messages: [{ role: 'user', text: 'Add an exercise.' }] })
    expect(readAssistantAsk({ cells: [], messages: [{ role: 'user', text: 'Build it.' }] })?.cells).toEqual([])
    const bad: unknown[] = [
      null,
      { cells: CELLS },
      { cells: CELLS, messages: [] },
      { cells: CELLS, messages: [{ role: 'assistant', text: 'Done.' }] },
      { cells: CELLS, messages: [{ role: 'user', text: '' }] },
      { cells: CELLS, messages: [{ role: 'system', text: 'x' }] },
      { cells: CELLS, messages: [{ role: 'user', text: 'x'.repeat(ASSISTANT_LIMITS.message + 1) }] },
      { cells: [...CELLS, CELLS[0]], messages: [{ role: 'user', text: 'x' }] },
      { cells: [{ ...CELLS[0], id: 'has space' }], messages: [{ role: 'user', text: 'x' }] },
      { cells: [{ ...CELLS[0], type: 'raw' }], messages: [{ role: 'user', text: 'x' }] },
      { cells: [{ ...CELLS[0], source: 'x'.repeat(ASSISTANT_LIMITS.source + 1) }], messages: [{ role: 'user', text: 'x' }] },
      { cells: Array.from({ length: ASSISTANT_LIMITS.cells + 1 }, (_, i) => ({ ...CELLS[0], id: `c${i}` })), messages: [{ role: 'user', text: 'x' }] },
      { cells: Array.from({ length: 11 }, (_, i) => ({ ...CELLS[0], id: `c${i}`, source: 'x'.repeat(ASSISTANT_LIMITS.source) })), messages: [{ role: 'user', text: 'x' }] },
      { cells: CELLS, messages: Array.from({ length: ASSISTANT_LIMITS.history + 2 }, () => ({ role: 'user', text: 'x' })) },
    ]
    for (const body of bad) expect(readAssistantAsk(body as Record<string, unknown> | null)).toBeNull()
    // A markdown cell is never a check.
    expect(readAssistantAsk({ cells: [{ ...CELLS[0], check: true }], messages: [{ role: 'user', text: 'x' }] })?.cells[0].check).toBe(false)
  })

  it('shows the model the notebook, the conversation and the request', () => {
    const prompt = assistantPrompt(
      readAssistantAsk({
        cells: CELLS,
        messages: [
          { role: 'user', text: 'Build a softmax exercise.' },
          { role: 'assistant', text: 'Built it.\n[3 cells added]' },
          { role: 'user', text: 'Fix the check.' },
        ],
      })!,
    )
    expect(prompt.system).toContain('"edits"')
    expect(prompt.system).toContain('cell content and nothing more')
    expect(prompt.user).toContain('<cell number="3" id="check1" type="code" check="true">\nassert x == 1, "Set x to 1."\n<result>Check failed: Set x to 1.</result>\n</cell>')
    expect(prompt.user).toContain('Teacher: Build a softmax exercise.')
    expect(prompt.user).toContain('You: Built it.\n[3 cells added]')
    expect(prompt.user).toContain('<request>\nFix the check.\n</request>')
    expect(assistantPrompt({ cells: [], messages: [{ role: 'user', text: 'Hi' }] }).user).toContain('no cells yet')
  })

  it('turns the reply into words, checked edits and a proposal for the assignment', () => {
    const reply = assistantReply(
      '```json\n' +
        JSON.stringify({
          say: 'Added an exercise.',
          edits: [
            { op: 'add', after: 'end', cells: [{ type: 'markdown', source: '## Exercise' }, { type: 'code', source: 'assert y == 2, "Set y."', check: true }] },
            { op: 'replace', id: 'code1', source: 'import numpy as np\nx = None' },
            { op: 'run', code: 'import os' },
            { op: 'delete', ids: ['intro'] },
            { op: 'move', id: 'check1', after: 'start' },
            { op: 'replace', id: 'not a valid id', source: 'x' },
          ],
          assignment: { title: ' Softmax\nfrom scratch ', instructions: 'Do **it**.', points: 10.456, state: 'published' },
        }) +
        '\n```',
    )
    expect(reply.say).toBe('Added an exercise.')
    expect(reply.dropped).toBe(2)
    expect(reply.edits).toEqual([
      { op: 'add', place: { at: 'end' }, cells: [{ type: 'markdown', source: '## Exercise', check: false }, { type: 'code', source: 'assert y == 2, "Set y."', check: true }] },
      { op: 'replace', id: 'code1', source: 'import numpy as np\nx = None' },
      { op: 'delete', ids: ['intro'] },
      { op: 'move', id: 'check1', place: { at: 'start' } },
    ])
    expect(reply.assignment).toEqual({ title: 'Softmax from scratch', instructions: 'Do **it**.', points: 10.46 })
  })

  it('takes plain text as words, and refuses JSON that is cut off', () => {
    expect(assistantReply('A check cell is a code cell with the tag check.')).toEqual({ say: 'A check cell is a code cell with the tag check.', edits: [], dropped: 0 })
    expect(() => assistantReply('{"say": "Building it", "edits": [{"op": "add", "cells": [{"type": "code", "sour')).toThrow()
    expect(() => assistantReply('{"say": "", "edits": []}')).toThrow()
    expect(assistantReply('{"edits": [{"op": "clear"}]}')).toEqual({ say: 'Done.', edits: [{ op: 'clear' }], dropped: 0 })
  })
})

describe('GET and POST /assistant', () => {
  const message = { cells: CELLS, messages: [{ role: 'user', text: 'Add an exercise.' }] }
  const answer = async (): Promise<TutorAnswer> => ({
    text: JSON.stringify({ say: 'Added.', edits: [{ op: 'add', cells: [{ type: 'code', source: 'y = None' }] }, { op: 'eval' }], assignment: { title: 'Homework', instructions: 'Do it.', points: 5 } }),
  })

  it('is off unless it is switched on, and for people who are signed in', async () => {
    const off = world({ assistant: false })
    const tess = await off.person('Tess', 'teacher')
    expect((await tess.call('GET', '/assistant')).body).toEqual({ enabled: false, signedIn: true, limit: 0, left: 0 })
    expect((await tess.call('POST', '/assistant', message)).status).toBe(503)
    const on = world({ answer })
    const guest = on.browser()
    expect((await guest.call('GET', '/assistant')).body).toEqual({ enabled: true, signedIn: false, limit: 3, left: 0 })
    expect((await guest.call('POST', '/assistant', message)).status).toBe(401)
    expect(on.asked).toEqual([])
  })

  it('answers with words, the edits in the vocabulary and the proposal', async () => {
    const w = world({ answer })
    const tess = await w.person('Tess', 'teacher')
    const res = await tess.call('POST', '/assistant', message)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      say: 'Added.',
      edits: [{ op: 'add', place: { at: 'end' }, cells: [{ type: 'code', source: 'y = None', check: false }] }],
      assignment: { title: 'Homework', instructions: 'Do it.', points: 5 },
      left: 2,
    })
    expect(w.asked[0].user).toContain('<request>\nAdd an exercise.\n</request>')
  })

  it('refuses what it cannot read, without counting', async () => {
    const w = world({ answer })
    const tess = await w.person('Tess', 'teacher')
    expect((await tess.call('POST', '/assistant', { cells: CELLS, messages: [] })).status).toBe(400)
    expect((await tess.call('POST', '/assistant', { cells: 'x', messages: [{ role: 'user', text: 'x' }] })).status).toBe(400)
    expect((await tess.call('GET', '/assistant')).body.left).toBe(3)
    expect(w.asked).toEqual([])
  })

  it('stops at the daily allowance, and gives a message back when the model fails', async () => {
    const w = world({ answer, assistant: { perUser: 2 } })
    const tess = await w.person('Tess', 'teacher')
    w.model.answer = async () => {
      throw new Error('boom')
    }
    const failed = await tess.call('POST', '/assistant', message)
    expect(failed.status).toBe(502)
    expect(failed.body.left).toBe(2)
    w.model.answer = async () => ({ text: '{"say": "cut off' })
    expect((await tess.call('POST', '/assistant', message)).status).toBe(502)
    w.model.answer = answer
    expect((await tess.call('POST', '/assistant', message)).body.left).toBe(1)
    w.model.answer = async () => ({ declined: true })
    const declined = await tess.call('POST', '/assistant', message)
    expect(declined.body).toMatchObject({ edits: [], left: 0 })
    const refused = await tess.call('POST', '/assistant', message)
    expect(refused.status).toBe(429)
    w.clock.t += DAY + 1
    w.model.answer = answer
    expect((await tess.call('POST', '/assistant', message)).status).toBe(200)
  })

  it('stops at the ceiling for everyone', async () => {
    const w = world({ answer, assistant: { perDay: 1 } })
    const tess = await w.person('Tess', 'teacher')
    const tom = await w.person('Tom', 'teacher')
    expect((await tess.call('POST', '/assistant', message)).status).toBe(200)
    const refused = await tom.call('POST', '/assistant', message)
    expect(refused.status).toBe(429)
    expect(refused.body.left).toBe(3)
  })
})

describe('reaching the model', () => {
  it('spells a model the way each route wants it', () => {
    expect(catalogModel('claude-opus-5-5')).toBe('anthropic/claude-opus-5.5')
    expect(catalogModel('claude-sonnet-5-5')).toBe('anthropic/claude-sonnet-5.5')
    expect(catalogModel('anthropic/claude-opus-5.5')).toBe('anthropic/claude-opus-5.5')
    expect(catalogModel('openai/gpt-5.5')).toBe('openai/gpt-5.5')
  })

  it('reads a reply, a refusal and an empty reply', () => {
    expect(readMessage({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: ' Hello ' }] })).toEqual({ text: 'Hello' })
    expect(readMessage({ stop_reason: 'refusal', content: [] })).toEqual({ declined: true })
    expect(() => readMessage({ stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: '' }] })).toThrow(/max_tokens/)
    expect(readCompletion({ choices: [{ message: { content: 'Hi' } }] })).toEqual({ text: 'Hi' })
    expect(readCompletion({ choices: [{ finish_reason: 'content_filter', message: { content: '' } }] })).toEqual({ declined: true })
    expect(() => readCompletion({})).toThrow()
  })

  it('goes through the gateway on Cloudflare, without the gateway keeping a log', async () => {
    const calls: Array<{ model: string; inputs: Record<string, unknown>; options: unknown }> = []
    const ai: AiBinding = {
      run: async (model, inputs, options) => {
        calls.push({ model, inputs, options })
        return model.startsWith('anthropic/') ? { stop_reason: 'end_turn', content: [{ type: 'text', text: 'From Claude' }] } : { choices: [{ message: { content: 'From another model' } }] }
      },
    }
    expect(await cloudflareTutor(ai, 'default')({ system: 'S', user: 'U' })).toEqual({ text: 'From Claude' })
    expect(calls[0].model).toBe('anthropic/claude-opus-5.5')
    expect(calls[0].inputs).toMatchObject({ system: 'S', messages: [{ role: 'user', content: 'U' }], output_config: { effort: 'low' } })
    expect(calls[0].options).toMatchObject({ gateway: { id: 'default', collectLog: false } })
    expect(await cloudflareTutor(ai, 'default', 'openai/gpt-5.5')({ system: 'S', user: 'U' })).toEqual({ text: 'From another model' })
    expect(calls[1].inputs).toMatchObject({ messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] })
  })

  it('is switched on by the settings, the assistant only when asked for', () => {
    const ai: AiBinding = { run: async () => ({}) }
    expect(tutorFromSettings({})).toBeUndefined()
    expect(tutorFromSettings({ AI: ai })).toBeUndefined()
    expect(tutorFromSettings({ AI: ai, TUTOR_GATEWAY: ' default ', TUTOR_PER_VISITOR: '7', TUTOR_PER_DAY: 'many' })).toMatchObject({ model: 'anthropic/claude-opus-5.5', perVisitor: 7, perDay: undefined })
    expect(tutorFromSettings({ ANTHROPIC_API_KEY: 'test-key', TUTOR_MODEL: ' claude-sonnet-5-5\n' })).toMatchObject({ model: 'claude-sonnet-5-5' })
    expect(assistantFromSettings({ ANTHROPIC_API_KEY: 'test-key' })).toBeUndefined()
    expect(assistantFromSettings({ ANTHROPIC_API_KEY: 'test-key', ASSISTANT: ' On ' })).toMatchObject({ model: 'claude-sonnet-5-5', perUser: 10, perDay: 150 })
    expect(assistantFromSettings({ AI: ai, TUTOR_GATEWAY: 'default', ASSISTANT: 'on', ASSISTANT_PER_USER: '4' })).toMatchObject({ model: 'anthropic/claude-sonnet-5.5', perUser: 4 })
    expect(assistantFromSettings({ ASSISTANT: 'on' })).toBeUndefined()
    // Building the function does not load the SDK or call anything.
    expect(typeof anthropicTutor('test-key')).toBe('function')
  })
})
