/**
 * End-to-end tests of what there is besides the lessons: the puzzle of the day, review, the skills
 * test, the exams, certificates, the guide to errors, and the tutor in the corner of a page.
 *
 * They run on a Node server of their own (server.mjs), with a stand-in for the tutor's model and
 * with its database at hand, so that a test can end an exam's time. The offline bundle has no
 * NumPy: the tasks here are plain Python.
 */
import { readFileSync } from 'node:fs'
import { parseTasks } from '../../shared/tasks.ts'
import { parseLesson } from '../../src/learn/parse.ts'
import { TRACKS } from '../../src/learn/tracks.ts'
import { assert, assertEqual, assertIncludes } from './helpers.mjs'

/** The tasks with their answers, by file. */
const TASKS = Object.fromEntries(['daily', 'test', 'exam-python'].map((name) => [name, parseTasks(readFileSync(new URL(`../../tasks/${name}.md`, import.meta.url), 'utf8'))]))

const STORE_KEY = 'notebook-lab:lessons'
const oneLine = (text) => text.replace(/\s+/g, ' ').trim()

const lessonOf = (slug) => parseLesson(slug, readFileSync(new URL(`../../lessons/${slug}.md`, import.meta.url), 'utf8'))

function watch(page) {
  const problems = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  return problems
}

const feedback = (page) => page.locator('.bench .step-feedback')

async function write(page, code) {
  await page.locator('.bench .cm-content').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(code)
}

const localDay = (shift = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + shift)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** `env.practice`: { url, db, asked } of the server above. */
export function register(suite, env) {
  const { url, db, asked } = env.practice
  const context = (options = {}) => env.browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: env.screenshotDir ? 2 : 1, ...options })
  const shot = async (page, name, options = {}) => {
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/${name}.png`, ...options })
  }
  const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORE_KEY)
  const plant = (ctx, progress) => ctx.addInitScript(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value), [STORE_KEY, JSON.stringify({ owner: null, dirty: true, progress: { version: 1, resetAt: 0, ...progress } })])

  async function signUp(page, name, email) {
    await page.locator('.site-header').getByRole('button', { name: 'Sign in' }).click()
    const dialog = page.locator('dialog[open]')
    await dialog.getByRole('button', { name: 'Create an account' }).click()
    await dialog.getByLabel('Your name').fill(name)
    await dialog.getByLabel('Email').fill(email)
    await dialog.getByLabel('Password').fill('correct horse battery')
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await page.locator('.account-link').waitFor()
  }

  suite.test('practice: the puzzle of the day is solved once, counts for the week, and the practice page and the course page follow', async () => {
    const ctx = await context({ permissions: ['clipboard-read', 'clipboard-write'] })
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${url}/learn`)
    await page.locator('.practice-strip').waitFor()
    await shot(page, 'learn-strip')
    await page.locator('.practice-strip').getByRole('link', { name: 'Puzzle of the day' }).click()
    await page.waitForURL('**/daily')
    const title = await page.locator('.bench h1').innerText()
    const task = TASKS.daily.find((t) => t.title === title)
    assert(task, `the puzzle is one of ours: ${title}`)
    assertEqual(await page.title(), 'Puzzle of the day · Mind to Code', 'the title')
    // The gap is still there; then a wrong answer; then the right one.
    await page.locator('.bench .step-run').click()
    await page.locator('.bench .step-feedback.is-info').waitFor()
    await write(page, `def ${task.def}:\n    return "surely not"`)
    await page.locator('.bench .step-run').click()
    await page.locator('.bench .step-feedback.is-no').waitFor({ timeout: 60_000 })
    await shot(page, 'daily')
    await page.locator('.bench').getByRole('button', { name: 'Hint', exact: true }).click()
    await page.reload()
    assertIncludes(await page.locator('.bench .cm-content').innerText(), 'surely not', 'a reload keeps what was typed')
    await write(page, task.solution)
    await page.locator('.bench .step-run').click()
    await page.locator('.bench .complete-card:not([hidden])').waitFor({ timeout: 60_000 })
    assertIncludes(await feedback(page).innerText(), '+20 XP', 'the points of a puzzle without a hint')
    await shot(page, 'daily-solved')
    await page.getByRole('button', { name: 'Copy your result' }).click()
    await page.locator('.share-said:not(:empty)').waitFor()
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    assertIncludes(copied, task.title, 'the result names the puzzle')
    assert(!copied.includes('def '), 'and does not give the answer away')
    assertEqual(Object.keys((await stored(page)).progress.daily), [localDay()], 'kept with the progress')
    // Solving it again earns nothing.
    await page.locator('.bench .step-run').click()
    await page.waitForFunction(() => /^Correct\.$/.test(document.querySelector('.bench .step-feedback')?.innerText.trim() ?? ''))
    await page.locator('.site-nav').getByRole('link', { name: 'Practice' }).click()
    await page.locator('.puzzle-card').waitFor()
    assertEqual(await page.locator('.puzzle-week').getAttribute('aria-label'), '1 puzzle solved this week', 'the week')
    assertEqual(await page.locator('.site-nav [aria-current=page]').innerText(), 'Practice', 'the navigation marks the page')
    await shot(page, 'practice', { fullPage: true })
    assertEqual(problems, [], 'nothing in the console')
    await ctx.close()
  })

  suite.test('practice: a step that needed help comes back for review, is run with the steps before it, and moves on when it is solved', async () => {
    const ctx = await context()
    const lesson = lessonOf('tokens')
    const last = lesson.steps[lesson.steps.length - 1]
    const at = Date.now() - 3 * 86_400_000
    await plant(ctx, {
      lessons: { tokens: { steps: lesson.steps.map((s) => s.id), code: {}, hints: 1, revealed: 0, startedAt: at, completedAt: at } },
      reviews: { [`tokens/${last.id}`]: { streak: 0, due: localDay(-1), at } },
    })
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${url}/practice`)
    assertEqual(oneLine(await page.locator('.review-count').innerText()), '1 step due today', 'the review list')
    await page.getByRole('link', { name: 'Start the review' }).click()
    await page.locator('.bench .cm-content').waitFor()
    assertEqual(await page.locator('.bench h1').innerText(), lesson.title, 'the lesson it is from')
    await shot(page, 'review')
    await write(page, last.solution)
    await page.locator('.bench .step-run').click()
    await page.locator('.bench .step-feedback.is-ok').waitFor({ timeout: 60_000 })
    assertIncludes(await feedback(page).innerText(), 'It comes back in 3 days.', 'when it comes back')
    await page.getByRole('button', { name: 'Finish' }).click()
    await page.getByRole('heading', { level: 1, name: 'Review done' }).waitFor()
    assertEqual((await stored(page)).progress.reviews[`tokens/${last.id}`].streak, 1, 'the list knows it')
    await page.reload()
    await page.getByText('Nothing to review today').waitFor()
    assertEqual(problems, [], 'nothing in the console')
    await ctx.close()
  })

  suite.test('practice: the skills test needs no account, says nothing until the end, and names a level and a first lesson', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${url}/test`)
    await shot(page, 'test-start')
    await page.getByRole('button', { name: 'Start the test' }).click()
    for (const [i, task] of TASKS.test.slice(0, 4).entries()) {
      await page.locator('.bench h1', { hasText: task.title }).waitFor({ timeout: 60_000 })
      assertIncludes(await page.locator('.bench .lesson-tags').innerText(), `Task ${i + 1} of 12`, 'where it is')
      if (i === 2) {
        await page.reload()
        await page.getByRole('button', { name: 'Go on with task 3' }).click()
      }
      if (i === 3) await page.getByRole('button', { name: 'Leave empty' }).click()
      else {
        await write(page, task.solution)
        if (i === 0) {
          await page.locator('.bench .step-run').click()
          await page.locator('.bench .step-feedback:not(:empty)').waitFor({ timeout: 60_000 })
          assert(!/correct|right/i.test(await feedback(page).innerText()), 'running does not say whether it is right')
          await shot(page, 'test-task')
        }
        await page.getByRole('button', { name: 'Hand in and go on' }).click()
      }
    }
    await page.locator('.bench h1', { hasText: TASKS.test[4].title }).waitFor({ timeout: 60_000 })
    await page.getByRole('button', { name: 'Stop here and see my level' }).click()
    await page.getByRole('heading', { level: 1, name: 'Beginner' }).waitFor()
    assertEqual(await page.locator('.result-note').innerText(), '3 of 12 right', 'the count')
    assertEqual(await page.locator('.outcomes li.is-right').count(), 3, 'task by task')
    await shot(page, 'test-result', { fullPage: true })
    assertEqual(problems, [], 'nothing in the console')
    await ctx.close()
  })

  suite.test('practice: an exam goes on after a reload, is marked by the server, and gives a certificate that anybody can open', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    page.on('dialog', (dialog) => dialog.accept())
    await page.goto(`${url}/exam`)
    await page.getByText('You need an account').waitFor()
    await shot(page, 'exam-signed-out', { fullPage: true })
    await signUp(page, 'Ada Student', 'ada.exam@lab.test')
    const row = page.locator('.exam-row', { hasText: 'Python exam' })
    await row.getByRole('button', { name: 'Start' }).click()
    await page.locator('.exam-clock').waitFor()
    for (let i = 0; i < 10; i++) {
      await page.waitForFunction((n) => document.querySelector('.bench .lesson-tags')?.textContent.includes(`Task ${n} of 10`), i + 1, { timeout: 60_000 })
      if (i === 4) {
        await page.reload()
        await page.waitForFunction(() => document.querySelector('.bench .lesson-tags')?.textContent.includes('Task 5 of 10'))
        assert(/^4[345]:\d\d left$/.test(await page.locator('.exam-clock').innerText()), 'the clock went on')
      }
      const title = await page.locator('.bench h1').innerText()
      const task = TASKS['exam-python'].find((t) => t.title === title)
      if (i === 8) await page.getByRole('button', { name: 'Leave empty' }).click()
      else {
        await write(page, task.solution)
        if (i === 1) await shot(page, 'exam-task')
        await page.getByRole('button', { name: i === 9 ? 'Hand in and finish' : 'Hand in and go on' }).click()
      }
    }
    await page.getByRole('heading', { level: 1, name: 'Passed with distinction' }).waitFor({ timeout: 60_000 })
    assertEqual(await page.locator('.result-note').innerText(), '9 of 10 right', 'the score')
    await shot(page, 'exam-result', { fullPage: true })
    assertEqual(await page.getByLabel('Name on the certificate').inputValue(), 'Ada Student', 'the name to begin with')
    await page.getByLabel('Name on the certificate').fill('Ada L. Student')
    await page.getByRole('button', { name: 'Make the certificate' }).click()
    await page.waitForURL('**/certificate?id=*')
    await page.locator('.certificate').waitFor()
    assertEqual(await page.locator('.certificate-name').innerText(), 'Ada L. Student', 'the name on it')
    const linkedIn = new URL(await page.getByRole('link', { name: 'Add to your LinkedIn profile' }).getAttribute('href'))
    assertEqual(linkedIn.hostname, 'www.linkedin.com', 'the form at LinkedIn')
    await shot(page, 'certificate', { fullPage: true })
    // Its owner may correct the name; the address stays.
    await page.getByText('Change the name').click()
    await page.getByLabel('Name on the certificate').fill('Ada Lovelace Student')
    await page.getByRole('button', { name: 'Save the name' }).click()
    await page.locator('.certificate-name', { hasText: 'Ada Lovelace Student' }).waitFor()

    // Somebody else.
    const other = await context()
    const visitor = await other.newPage()
    await visitor.goto(page.url())
    await visitor.locator('.certificate-name', { hasText: 'Ada Lovelace Student' }).waitFor()
    assertEqual(await visitor.getByText('Change the name').count(), 0, 'a visitor changes nothing')
    assertIncludes(await visitor.locator('.certificate').innerText(), 'without supervision', 'it says how the exam was taken')
    await other.close()

    await page.goto(`${url}/exam`)
    await row.getByText('You can take it again from').waitFor()
    assertEqual(await row.getByRole('button', { name: 'Start' }).count(), 0, 'one attempt a day')
    await page.goto(`${url}/certificates`)
    await page.locator('.certificate-list li').waitFor()
    await shot(page, 'certificates')
    assertEqual(problems, [], 'nothing in the console')
    await ctx.close()
  })

  suite.test('practice: when the time of an exam is over, the code on the bench is handed in and the result shows', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    page.on('dialog', (dialog) => dialog.accept())
    await page.goto(`${url}/exam`)
    await signUp(page, 'Tim Late', 'tim.late@lab.test')
    await page.locator('.exam-row', { hasText: 'Python exam' }).getByRole('button', { name: 'Start' }).click()
    await page.locator('.exam-clock').waitFor()
    const title = await page.locator('.bench h1').innerText()
    await write(page, TASKS['exam-python'].find((t) => t.title === title).solution)
    // Python is started before the end, as it is for somebody who has run something.
    await page.locator('.bench .step-run').click()
    await page.locator('.bench .step-feedback:not(:empty)').waitFor({ timeout: 60_000 })
    db.prepare('UPDATE exam_attempts SET ends_at = ? WHERE finished_at IS NULL').run(Date.now() + 9_000)
    await page.reload()
    await page.locator('.exam-clock.is-short').waitFor()
    await shot(page, 'exam-last-minutes')
    await page.getByRole('heading', { level: 1, name: 'Not passed' }).waitFor({ timeout: 40_000 })
    assertEqual(await page.locator('.result-note').innerText(), '1 of 10 right', 'the task on the bench counted')
    await ctx.close()
  })

  suite.test('practice: a finished track gives a certificate too', async () => {
    const ctx = await context()
    const track = TRACKS[0]
    const at = Date.now() - 86_400_000
    await plant(ctx, { lessons: Object.fromEntries(track.lessons.map((slug) => [slug, { steps: lessonOf(slug).steps.map((s) => s.id), code: {}, hints: 0, revealed: 0, startedAt: at, completedAt: at }])) })
    const page = await ctx.newPage()
    await page.goto(`${url}/learn`)
    await signUp(page, 'Lea Learner', 'lea.track@lab.test')
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key))?.dirty === false, STORE_KEY)
    await page.goto(`${url}/progress`)
    await page.getByRole('link', { name: 'Certificates' }).click()
    await page.getByText(track.title).click()
    await page.getByRole('button', { name: 'Make the certificate' }).click()
    await page.locator('.certificate h1', { hasText: track.title }).waitFor()
    assertIncludes(await page.locator('.certificate').innerText(), `Finished all ${track.lessons.length} lessons.`, 'what it is for')
    await ctx.close()
  })

  suite.test('practice: the guide to errors opens at the error that a lesson names, and finds it in a pasted message', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${url}/errors#keyerror`)
    await page.waitForFunction(() => Math.abs((document.getElementById('keyerror')?.getBoundingClientRect().top ?? 9999) - 70) < 90)
    await page.getByLabel('Paste the last line of your error').fill("NameError: name 'price' is not defined")
    assertEqual(await page.locator('.error-guide:not([hidden]) h2').allInnerTexts(), ['NameError'], 'the pasted error')
    await page.getByLabel('Paste the last line of your error').fill('')
    await shot(page, 'errors')
    assertEqual(problems, [], 'nothing in the console')
    await ctx.close()
  })

  suite.test('practice: the tutor in the corner gets the question and the words in view, and answers with places to go', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${url}/errors`)
    const ask = page.locator('.ask')
    await ask.getByRole('button', { name: 'Ask the tutor' }).click()
    await ask.getByText('It is free, for people with an account.').waitFor()
    await page.keyboard.press('Escape')
    await signUp(page, 'Zoe Asker', 'zoe.asks@lab.test')
    await ask.getByRole('button', { name: 'Ask the tutor' }).click()
    await ask.getByLabel('Your question').fill('Why is price not defined?')
    await page.keyboard.press('Enter')
    await ask.locator('.ask-reply').waitFor()
    const sent = JSON.stringify(asked.at(-1))
    assertIncludes(sent, 'Why is price not defined?', 'the question')
    assertIncludes(sent, 'An error message is read from the bottom', 'the text in view')
    assert(!sent.includes('Zoe') && !sent.includes('zoe.asks'), 'and not who asks')
    await shot(page, 'ask')
    await ask.locator('.ask-pages a').first().click()
    await page.waitForURL('**/lesson/**')
    assertEqual(await ask.isVisible(), false, 'a lesson has its own tutor')
    await page.goto(`${url}/exam`)
    await page.locator('.exam-list').waitFor()
    assertEqual(await ask.isVisible(), false, 'no tutor in an exam')
    assertEqual(problems, [], 'nothing in the console')
    await ctx.close()
  })

  suite.test('practice: the pages fit a phone, in light and in dark', async () => {
    for (const colorScheme of ['light', 'dark']) {
      const ctx = await context({ viewport: { width: 390, height: 844 }, colorScheme })
      const page = await ctx.newPage()
      for (const path of ['practice', 'daily', 'review', 'test', 'exam', 'errors', 'learn']) {
        await page.goto(`${url}/${path}`)
        await page.locator('#main').waitFor()
        await page.waitForLoadState('networkidle')
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assertEqual(over, 0, `/${path} is not wider than the phone (${colorScheme})`)
        await shot(page, `phone-${path}-${colorScheme}`)
      }
      await ctx.close()
    }
  })
}
