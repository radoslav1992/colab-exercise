/**
 * End-to-end tests of the self-paced lessons: the map (/learn), a lesson (/lesson/<name>) from its
 * first step to its recap, the points it earns and the progress page (/progress), and progress that
 * follows an account from one browser to another.
 *
 * The lessons that run here are "tokens" and "counting-next-words", which are plain Python: the
 * offline test bundle has no NumPy. Every step of every lesson, NumPy included, is run by
 * tests/python/test_lessons.py. What the course page lists comes from src/learn/tracks.ts and the
 * lesson files, so these tests follow the course as it grows.
 */
import { readFileSync } from 'node:fs'
import { parseLesson } from '../../src/learn/parse.ts'
import { LESSON_ORDER, TRACKS } from '../../src/learn/tracks.ts'
import { assert, assertEqual, assertIncludes } from './helpers.mjs'

const lessonOf = (slug) => parseLesson(slug, readFileSync(new URL(`../../lessons/${slug}.md`, import.meta.url), 'utf8'))
/** How many lessons the course has, and the line at the top of the map. */
const COUNT = LESSON_ORDER.length
const done = (n) => `${n} of ${COUNT} lessons done`
/** Where "tokens", the lesson these tests walk through, is in the course. */
const TOKENS_AT = LESSON_ORDER.indexOf('tokens') + 1

const STORE_KEY = 'notebook-lab:lessons'

function watch(page) {
  const problems = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  return problems
}

const oneLine = (text) => text.replace(/\s+/g, ' ').trim()

/** The step the learner is on, on the line of steps: what to do, the hints, the answer. */
const current = (page) => page.locator('.step.is-current')

/** Its code in the workspace: the editor, "Run", the verdict and what the code printed. */
const cell = (page) => page.locator('.work-cell.is-current')

/** The cells of the steps, in order (the lesson's setup, when it has one, is a cell before them). */
const cells = (page) => page.locator('.work-cell[data-step]')

/** The steps that are done or being worked on; the ones to come are listed after them in one line each. */
const openSteps = (page) => page.locator('.step:not(.is-todo)')

/** Its heading, as written (the page shows it in capitals). */
const stepTitle = (page) => current(page).locator('.step-title').textContent()

/** Replace the code of the current step, the way pasting does (typing would be indented by the editor). */
async function write(page, code) {
  await cell(page).locator('.cm-content').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(code)
}

const doneSteps = (page) => page.locator('.step.is-done').count()

async function waitDone(page, count) {
  await page.waitForFunction((n) => document.querySelectorAll('.step.is-done').length === n, count, { timeout: 60_000 })
}

/** Pass the current step with the lesson's own answer: "Show answer", "Put it in the editor", "Run". */
async function passWithAnswer(page) {
  const before = await doneSteps(page)
  await current(page).getByRole('button', { name: 'Show answer' }).click()
  await current(page).getByRole('button', { name: 'Put it in the editor' }).click()
  await cell(page).locator('.step-run').click()
  await waitDone(page, before + 1)
}

/** What the map says: the count at the top, and the state of each lesson that has one. */
async function mapState(page) {
  return {
    count: oneLine(await page.locator('.learn-count').innerText()),
    states: await page.locator('.lesson-card').evaluateAll((cards) => cards.filter((card) => card.dataset.state !== 'new').map((card) => `${card.querySelector('h3 a').textContent}: ${card.querySelector('.lesson-state').textContent}`)),
  }
}

/** The progress as this browser keeps it. */
const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), STORE_KEY)

export function register(suite, env) {
  const context = (options = {}) => env.browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, ...options })

  suite.test('lessons: the course page shows every track and lesson as cards, with progress and filters, without starting Python, and fits a phone', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    const requests = []
    page.on('request', (request) => requests.push(new URL(request.url()).pathname))
    const response = await page.goto(`${env.url}/learn`)
    assertEqual(response.status(), 200, 'the map is a page of its own')
    assertIncludes(await response.text(), 'name="robots" content="noindex"', 'like the rest of the app, it stays out of search engines')
    await page.getByRole('heading', { level: 1, name: 'Learn Python and AI by building it' }).waitFor()
    await page.waitForLoadState('networkidle')
    assertEqual(await page.title(), 'Learn · Mind to Code', 'the title')
    assertEqual(await page.locator('.learn-track h2').allInnerTexts(), TRACKS.map((track) => track.title), 'every track')
    assertEqual(await page.locator('.learn-track').evaluateAll((tracks) => tracks.map((track) => track.querySelectorAll('.lesson-card').length)), TRACKS.map((track) => track.lessons.length), 'every lesson')
    assertEqual(await page.locator('.lesson-number').allInnerTexts(), LESSON_ORDER.map((_, i) => String(i + 1)), 'numbered through')
    assertEqual(await mapState(page), { count: done(0), states: [] }, 'nothing is done yet')
    // A card: the lesson's number, how long it takes, what it is about, its level and its ideas.
    const first = lessonOf(LESSON_ORDER[0])
    const card = page.locator('.lesson-card').first()
    assertEqual(
      [await card.locator('.lesson-number').innerText(), await card.locator('.lesson-time').innerText(), await card.locator('h3').innerText(), await card.locator('.lesson-summary').innerText()],
      ['1', `${first.minutes} min`, first.title, first.summary],
      'a card says what the lesson is and how long it takes',
    )
    assertEqual(await card.locator('.lesson-tags .tag').allInnerTexts(), [first.level, ...first.concepts.slice(0, 3)], 'with its level and its ideas')
    assertEqual(first.level, 'Beginner', 'the course starts at the beginning')
    // Progress: a ring for the course, a count and a bar for each track, and the same in words for screen readers.
    assertEqual(await page.locator('.course-ring .ring-label').innerText(), '0%', 'the ring')
    assertEqual(await page.locator('.learn-track .track-count').allInnerTexts(), TRACKS.map((track) => `0/${track.lessons.length}`), 'each track counts its lessons')
    assertEqual(await page.locator('.track-progress .visually-hidden').allTextContents(), TRACKS.map((track) => `0 of ${track.lessons.length} lessons done`), 'in words too')
    assertEqual(await page.locator('.learn-track-head > svg.learn-track-art[aria-hidden=true]').count(), TRACKS.length, 'every track has its drawing, as decoration')
    assertEqual(await page.locator('.learn-track').first().locator('.lesson-card').evaluateAll((cards) => new Set(cards.map((node) => Math.round(node.getBoundingClientRect().left))).size), 3, 'the cards stand three in a row at 1280 px')
    // A link to every track, and filters.
    assertEqual(await page.locator('.track-jump a').evaluateAll((links) => links.map((link) => link.getAttribute('href'))), TRACKS.map((track) => `#track-${track.id}`), 'a link to every track')
    await page.locator('.learn-search-input').fill('agent')
    assert(await page.locator('.track-jump').isHidden(), 'the links to the tracks hide while a filter is on')
    const agentTracks = await page.locator('.learn-track').evaluateAll((tracks) => tracks.map((track) => track.dataset.track))
    assert(agentTracks.includes('agents-start') && !agentTracks.includes('python-start'), `a word finds its lessons (${agentTracks.join(', ')})`)
    await page.locator('.learn-search-input').fill('')
    await page.getByRole('button', { name: 'Advanced', exact: true }).click()
    const levels = await page.locator('.lesson-card .tag[class*=level-]').allInnerTexts()
    assert(levels.length > 0 && levels.every((level) => level === 'Advanced'), 'a level shows only its lessons')
    await page.getByRole('button', { name: 'All', exact: true }).click()
    await page.locator('.learn-search-input').fill('no lesson has this word')
    await page.locator('.learn-none').waitFor()
    await page.locator('.learn-search-input').fill('')
    assertEqual(await page.locator('.lesson-card').count(), COUNT, 'and every lesson is back')
    // The other half of the site is one link away.
    assertEqual(await page.locator('.learn-teachers a').getAttribute('href'), '/#teachers', 'teachers are pointed to their part')
    const start = page.locator('.learn-summary a')
    assertEqual([await start.innerText(), await start.getAttribute('href')], [`Start: ${first.title}`, `/lesson/${LESSON_ORDER[0]}`], 'the button leads to the first lesson')
    assertEqual(await page.locator('.site-nav a').evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('aria-current')])), [['Learn', 'page'], ['Practice', null], ['Playground', null]], 'the navigation marks the lessons')
    assert(requests.every((path) => !/pyodide|worker/.test(path)), 'the map does not load Python')
    assertEqual(await page.evaluate(() => document.cookie), '', 'no cookie')

    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/learn-1280.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    const sizes = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))
    assert(sizes.scrollWidth <= sizes.innerWidth, `no sideways scrolling at 390 px (${sizes.scrollWidth})`)
    assertEqual(await page.locator('.learn-track').first().locator('.lesson-card').evaluateAll((cards) => new Set(cards.map((node) => Math.round(node.getBoundingClientRect().left))).size), 1, 'one card per row on a phone')
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/learn-390.png`, fullPage: true })

    // Only the lessons of the course have an address.
    for (const path of ['/lesson/nope', '/lesson/Tokens', '/lesson']) assertEqual((await ctx.request.get(`${env.url}${path}`)).status(), 404, `${path} is not a page`)
    assertEqual(problems, [], 'console problems')
    await ctx.close()
  })

  suite.test('lessons: a lesson from the first step to the recap: a nudge, a wrong answer, an error, hints, the answer, a reload', async () => {
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    const requests = []
    page.on('request', (request) => requests.push(new URL(request.url()).pathname))
    await page.goto(`${env.url}/learn`)
    await page.locator('.lesson-card').getByRole('link', { name: 'Text becomes tokens' }).click()
    await page.waitForURL(`${env.url}/lesson/tokens`)
    await page.getByRole('heading', { level: 1, name: 'Text becomes tokens' }).waitFor()
    assertEqual(await page.title(), 'Text becomes tokens · Mind to Code', 'the title')
    assertEqual(await page.locator('.lesson-meta .tag').allInnerTexts(), [`Lesson ${TOKENS_AT} of ${COUNT}`, 'Beginner', '6 min'], 'where the lesson is in the course, its level and its length')
    assertEqual([await page.locator('.lesson-progress-count').innerText(), await page.locator('.lesson-progress .visually-hidden').textContent()], ['0/5', '0 of 5 steps done'], 'no step is done yet')
    assertEqual([await openSteps(page).count(), await cells(page).count()], [1, 1], 'only the first step is open, with one cell for its code')
    assertEqual(await page.locator('.step.is-todo .step-title').allInnerTexts(), ['Step 2 of 5', 'Step 3 of 5', 'Step 4 of 5', 'Step 5 of 5'], 'the steps to come are on the line, a sentence each')
    assertEqual(await page.locator('.steps-more').textContent(), '4 more steps after this one.', 'and how many follow, for a narrow screen')
    assertEqual(await page.locator('.work-title').innerText(), 'Your code: step 1 of 5', 'the workspace says which step its cell belongs to')
    assertEqual(await page.locator('.lesson-setup .cell-note').innerText(), 'Already run for you', 'what the lesson prepared is the first cell')
    assertIncludes(await page.locator('.lesson-setup pre').innerText(), 'text =', 'with the text the steps work on')
    // Two panes at 1280 px: the lesson on the left, the code on the right, and the page itself does not scroll.
    const panes = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect()
      return { panel: box('.lesson-panel'), work: box('.lesson-work'), page: document.documentElement.scrollHeight - window.innerHeight }
    })
    assert(panes.panel.right <= panes.work.left + 1 && panes.work.width > panes.panel.width, 'the code stands to the right of the lesson and has more room')
    assert(panes.page <= 0, `the two panes fill the window and scroll on their own (${panes.page})`)
    assertEqual(await stepTitle(page), 'Step 1 of 5', 'the step')
    assertEqual(await cell(page).locator('.cm-content').innerText(), 'words = ...\nprint(words)', 'the starter is in the editor')

    // The starter as it is: a nudge, and Python is not even started.
    await cell(page).locator('.step-run').click()
    await cell(page).locator('.step-feedback.is-info').waitFor()
    assertIncludes(await cell(page).locator('.step-feedback').innerText(), '...', 'the nudge names the gap')
    assert(requests.every((path) => !path.includes('pyodide')), 'nothing was run')

    // A wrong answer: the message of the check, in words.
    await write(page, 'words = text')
    await cell(page).locator('.step-run').click()
    await cell(page).locator('.step-feedback.is-no').waitFor({ timeout: 60_000 })
    assertEqual(oneLine(await cell(page).locator('.step-feedback').innerText()), 'words should be a list. text.split() gives one.', 'what the check says')
    assertEqual(await doneSteps(page), 0, 'the step is not done')

    // A mistake that stops Python: the traceback, with the step's number, and no check.
    await write(page, 'words = tex.split()')
    await page.keyboard.press('Shift+Enter')
    await cell(page).locator('.step-feedback.is-error').waitFor()
    const traceback = await cell(page).locator('.output-error').innerText()
    assertIncludes(traceback, "NameError: name 'tex' is not defined", 'the error of Python')
    assertIncludes(traceback, '<cell [1]>', 'the traceback points at this step')
    assertIncludes(oneLine(await cell(page).locator('.step-feedback').innerText()), 'Your code uses a name that Python does not know yet.', 'the feedback says what the error means')
    assertEqual(await cell(page).locator('.step-feedback a').getAttribute('href'), '/errors#nameerror', 'and where to read more')

    // Hints, one at a time.
    await current(page).getByRole('button', { name: 'Hint', exact: true }).click()
    assertEqual(await current(page).locator('.step-hints li').allInnerTexts(), ['A string has a method that cuts it at the spaces.'], 'the first hint')
    await current(page).getByRole('button', { name: 'Another hint' }).click()
    assertEqual((await current(page).locator('.step-hints li').allInnerTexts()).length, 2, 'the second hint')
    assertEqual(await current(page).getByRole('button', { name: /hint/i }).count(), 0, 'there are two hints, and no button for a third')
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/lesson-step.png`, fullPage: true })

    // The right answer: the step is done, says so, and the next one opens with the keyboard in it.
    await write(page, 'words = text.split()\nprint(words)')
    await page.keyboard.press('Shift+Enter')
    await waitDone(page, 1)
    const first = cells(page).first()
    assertEqual((await first.locator('.output-text').innerText()).trim(), "['the', 'cat', 'sat', 'on', 'the', 'mat']", 'what the code printed')
    // Two hints were read on the way, so the step earns the smaller amount.
    assertEqual(oneLine(await first.locator('.step-feedback.is-ok').innerText()), 'Correct. +6 XP', 'the verdict, and what the step earned')
    assertIncludes(oneLine(await page.locator('.step.is-done .step-success').innerText()), 'Six words, but "the" is there twice.', 'the step says what was found')
    assertEqual([await openSteps(page).count(), await cells(page).count()], [2, 2], 'the second step opens, with its cell')
    assertEqual(await page.locator('.work-title').innerText(), 'Your code: step 2 of 5', 'the workspace moves on')
    assertEqual(await page.locator('.lesson-progress-count').innerText(), '1/5', 'the bar under the title moves on')
    // The line of steps down the left: a tick for the one that is done, the number for the one to do.
    assertEqual(await page.locator('.step .step-marker').evaluateAll((markers) => markers.map((node) => (node.querySelector('svg') ? 'tick' : node.textContent))), ['tick', '2', '3', '4', '5'], 'a tick and the numbers')
    // The points show at the top of the page at once: 6 XP, one step towards the daily goal of 5, a streak of one day.
    assertEqual([oneLine(await page.locator('.stat-pill .stat-streak').textContent()), await page.locator('.stat-pill .stat-extra').textContent(), oneLine(await page.locator('.stat-pill .stat-level').textContent())], ['1 day streak,', '1/5', 'Lv 1, 6 XP. See your progress.'], 'the streak, the goal and the level in the header')
    assertEqual(await stepTitle(page), 'Step 2 of 5', 'it is the current one')
    assert(await cell(page).evaluate((node) => node.contains(document.activeElement)), 'the keyboard is in the new cell')
    assert(await first.locator('.step-run').isHidden(), 'a finished step cannot be run again')

    // "Show answer" shows one way to do it, and puts it in the editor on request.
    await current(page).getByRole('button', { name: 'Show answer' }).click()
    assertEqual(await current(page).locator('.step-answer-code').innerText(), 'vocab = sorted(set(words))\nprint(vocab)', 'the answer')
    await current(page).getByRole('button', { name: 'Put it in the editor' }).click()
    await cell(page).locator('.step-run').click()
    await waitDone(page, 2)

    // A reload keeps the finished steps and their code. Python starts empty, so the next step
    // needs what the earlier ones made: the page runs them again first.
    await page.reload()
    await cell(page).locator('.cm-content').waitFor()
    assertEqual(await doneSteps(page), 2, 'two steps are still done')
    assertEqual(await cells(page).first().locator('.cm-content').innerText(), 'words = text.split()\nprint(words)', 'with the code that passed')
    assertEqual(await stepTitle(page), 'Step 3 of 5', 'the third step is next')
    await write(page, 'word_to_id = {}\nfor i, word in enumerate(vocab):\n    word_to_id[word] = i\nprint(word_to_id)')
    await page.keyboard.press('Shift+Enter')
    await waitDone(page, 3)
    assertEqual((await cells(page).nth(2).locator('.output-text').innerText()).trim(), "{'cat': 0, 'mat': 1, 'on': 2, 'sat': 3, 'the': 4}", 'it used the vocabulary of step 2')

    // What is typed for an unfinished step is kept too.
    await write(page, 'def encode(text):\n    return []  # half done')
    await page.waitForFunction((key) => localStorage.getItem(key)?.includes('half done'), STORE_KEY)
    await page.reload()
    await cell(page).locator('.cm-content').waitFor()
    assertIncludes(await cell(page).locator('.cm-content').innerText(), 'half done', 'the draft is back')
    await cell(page).getByRole('button', { name: 'Start this step again' }).click()
    assertIncludes(await cell(page).locator('.cm-content').innerText(), 'ids = []', 'and the starter on request')

    // The last two steps, and the end of the lesson.
    assert(await page.locator('.lesson-end').isHidden(), 'no recap before the last step')
    await passWithAnswer(page)
    await passWithAnswer(page)
    await page.locator('.lesson-end').waitFor()
    assertEqual(await page.locator('.lesson-end h2').innerText(), 'Lesson finished', 'the end')
    assertIncludes(await page.locator('.lesson-end').innerText(), 'You built a tokenizer', 'with the recap')
    assertEqual(await page.locator('.steps-more').textContent(), '', 'nothing follows')
    assertEqual(await page.locator('.lesson-progress-count').innerText(), '5/5', 'the bar is full')
    // What it earned: 6 XP for the step with hints, 10 for the one without help, nothing for the three with the shown
    // answer, and 40 for the lesson. No bonus, because hints and answers were opened. 56 XP is level 2.
    assertEqual(oneLine(await page.locator('.lesson-end .xp-lines').innerText()), 'All steps done +40 XP', 'what finishing the lesson earned')
    assertEqual(oneLine(await page.locator('.lesson-end .level-line').innerText()), 'Level 2: Blank Notebook 94 XP to level 3', 'the level, on the card')
    assertEqual(oneLine(await page.locator('.stat-pill .stat-level').textContent()), 'Lv 2, 56 XP. See your progress.', 'and in the header')
    await page.locator('.toast').filter({ hasText: 'Level 2' }).waitFor()
    assertIncludes((await page.locator('.toast').allInnerTexts()).join(' | '), 'Scholar, Bronze: Finish 1 lesson.', 'a note says which badge the lesson earned')
    const next = page.locator('.lesson-end').getByRole('link', { name: 'Next: A model that counts' })
    assertEqual(await next.getAttribute('href'), '/lesson/counting-next-words', 'the next lesson is offered')
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/lesson-end.png`, fullPage: true })

    // The map knows.
    await page.locator('.lesson-end').getByRole('link', { name: 'All lessons' }).click()
    await page.waitForURL(`${env.url}/learn`)
    assertEqual(await mapState(page), { count: done(1), states: ['Text becomes tokens: Done'] }, 'one lesson done')
    assertEqual(await page.locator('.learn-summary a').innerText(), `Continue: ${lessonOf(LESSON_ORDER[0]).title}`, 'and the first lesson not yet done is next')
    assertEqual([await page.locator('.course-ring .ring-label').innerText(), await page.locator('[data-track=next-word] .track-count').innerText()], [`${Math.round(100 / COUNT)}%`, '1/5'], 'the ring and the track show it')
    const saved = await stored(page)
    assertEqual([saved.owner, Object.keys(saved.progress.lessons), saved.progress.lessons.tokens.steps.length, saved.progress.lessons.tokens.hints, saved.progress.lessons.tokens.revealed], [null, ['tokens'], 5, 2, 3], 'the progress is in this browser, and belongs to nobody')

    // "Do this lesson again" starts it over, and it stays done on the map.
    await page.goto(`${env.url}/lesson/tokens`)
    await page.locator('.lesson-end').waitFor()
    page.once('dialog', (dialog) => void dialog.accept())
    await page.getByRole('button', { name: 'Do this lesson again' }).click()
    await cell(page).locator('.cm-content').waitFor()
    assertEqual([await doneSteps(page), await openSteps(page).count(), await page.locator('.lesson-progress-count').innerText()], [0, 1, '0/5'], 'back at the first step')
    assertEqual(await cell(page).locator('.cm-content').innerText(), 'words = ...\nprint(words)', 'with the starter')
    await page.goto(`${env.url}/learn`)
    assertEqual(await mapState(page), { count: done(1), states: ['Text becomes tokens: Done'] }, 'a lesson that was finished once stays done')
    assertEqual(problems, [], 'console problems')
    await ctx.close()
  })

  suite.test('lessons: the second lesson passes with its own answers in the browser, at 390 px', async () => {
    const ctx = await context({ viewport: { width: 390, height: 844 } })
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${env.url}/lesson/counting-next-words`)
    await page.getByRole('heading', { level: 1, name: 'A model that counts' }).waitFor()
    const total = Number(/of (\d+)/.exec(await stepTitle(page))[1])
    for (let i = 0; i < total; i++) await passWithAnswer(page)
    await page.locator('.lesson-end').waitFor()
    assertEqual(await page.locator('.output-error').count(), 0, 'no step raised')
    assertIncludes(await cells(page).last().locator('.cell-outputs').innerText(), 'the cat sat on the cat sat on the', 'the model of the lesson writes its sentence')
    const sizes = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      wide: Array.from(document.querySelectorAll('#app *'))
        .filter((node) => node.getBoundingClientRect().right > window.innerWidth + 1 && !node.closest('.cm-scroller, pre, .output-rich, .table-wrap, .katex-display'))
        .map((node) => `${node.tagName.toLowerCase()}.${node.className}`)
        .slice(0, 5),
    }))
    assert(sizes.scrollWidth <= sizes.innerWidth, `no sideways scrolling at 390 px (${sizes.scrollWidth}; ${sizes.wide.join(', ')})`)
    assertEqual(sizes.wide, [], 'nothing sticks out at 390 px')
    // One column on a phone: the text of the steps, then the code. Of the finished cells only the last two stay open.
    const stacked = await page.evaluate(() => [document.querySelector('.lesson-scroll').getBoundingClientRect().bottom <= document.querySelector('.lesson-work').getBoundingClientRect().top + 1, Array.from(document.querySelectorAll('.work-cell[data-step]')).filter((node) => node.getBoundingClientRect().height > 0).length])
    assertEqual(stacked, [true, 2], 'the code comes after the text, and earlier cells fold away')
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/lesson-390.png`, fullPage: true })
    assertEqual(problems, [], 'console problems')
    await ctx.close()
  })

  suite.test('lessons: the progress page shows the level, the day with its goal and quests, the calendar, the badges and every track', async () => {
    const ctx = await context()
    // Somebody who finished "tokens" today, every step without help: 5 x 10 + 40 + 20 = 110 XP.
    await ctx.addInitScript((key) => {
      if (localStorage.getItem(key)) return
      const now = new Date()
      const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      const tokens = { steps: ['split', 'vocabulary', 'ids', 'encode', 'decode'], code: {}, hints: 0, revealed: 0, startedAt: 5, completedAt: Date.now(), perfect: true, xp: 110 }
      localStorage.setItem(key, JSON.stringify({ owner: null, dirty: false, progress: { version: 1, resetAt: 0, lessons: { tokens }, activity: { [day]: 5 } } }))
    }, STORE_KEY)
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${env.url}/learn`)
    // On the course page: the day at a glance, and the pill in the header leads to the progress page.
    assertEqual(oneLine(await page.locator('.learn-today .today-copy p').first().innerText()), 'Daily goal reached: 5 steps.', 'the day, on the course page')
    assertEqual(await page.locator('.learn-today .quests li').count(), 3, 'three quests a day')
    await page.locator('.stat-pill').click()
    await page.waitForURL(`${env.url}/progress`)
    await page.getByRole('heading', { level: 1, name: 'Your progress' }).waitFor()
    assertEqual(await page.title(), 'Your progress · Mind to Code', 'the title')
    assertEqual([await page.locator('.level-hero h2').innerText(), oneLine(await page.locator('.level-hero .lh-copy p').first().innerText())], ['Blank Notebook', 'Level 2 with 110 XP. 40 XP to level 3.'], 'the level and its rank')
    assertEqual(await page.locator('.stat-card strong').allInnerTexts(), [`1/${COUNT}`, '5', '1', '1', '110'], 'lessons, steps, streak, longest streak and XP')
    assertEqual(await page.locator('.cal-grid').getAttribute('aria-label'), 'In the last 26 weeks you practised on 1 day and solved 5 steps.', 'the calendar, in words')
    assertEqual(await page.locator('.cal-grid .cal-day.is-today').getAttribute('data-level'), '2', 'today is coloured by its five steps')
    assertEqual(await page.locator('.badge-card.is-earned .bc-head strong').allInnerTexts(), ['First run', 'Scholar', 'Flawless'], 'the badges earned so far')
    assertEqual(await page.locator('.badge-card').count(), 15, 'among all the badges')
    assertEqual(await page.locator('.track-rows .track-count').allInnerTexts(), TRACKS.map((track) => `${track.id === 'next-word' ? 1 : 0}/${track.lessons.length}`), 'every track, with its count')
    // The daily goal is the learner's choice, and is kept.
    assertEqual(await page.locator('.goal-picker [aria-pressed=true]').innerText(), 'Regular 5', 'five steps a day to begin with')
    await page.getByRole('button', { name: 'Intense 20' }).click()
    assertEqual(oneLine(await page.locator('.today-copy p').first().innerText()), '15 more steps to reach your daily goal.', 'a larger goal is not reached yet')
    assertEqual(await page.locator('.stat-pill .stat-extra').textContent(), '5/20', 'the header follows')
    assertEqual((await stored(page)).progress.goal.steps, 20, 'the choice is kept with the progress')
    await page.reload()
    assertEqual(await page.locator('.goal-picker [aria-pressed=true]').innerText(), 'Intense 20', 'and is still there after a reload')
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/progress-1280.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    const sizes = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))
    assert(sizes.scrollWidth <= sizes.innerWidth, `no sideways scrolling at 390 px (${sizes.scrollWidth})`)
    assertIncludes(await (await ctx.request.get(`${env.url}/progress`)).text(), 'name="robots" content="noindex"', 'the page stays out of search engines')
    assertEqual(problems, [], 'console problems')
    await ctx.close()
  })

  // --- With an account ------------------------------------------------------------------------------

  const base = env.site.url
  const lea = { name: 'Lea Learner', email: 'lea@lab.test', password: 'learner password' }

  /** A save of the progress to the account, answered by the server. */
  const saved = (page) => page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lessons/progress' && response.request().method() === 'PUT' && response.status() === 200)

  async function signInFromHeader(page, who) {
    await page.locator('.site-tools').getByRole('button', { name: 'Sign in' }).click()
    const dialog = page.locator('dialog[open]')
    await dialog.getByLabel('Email').fill(who.email)
    await dialog.getByLabel('Password').fill(who.password)
    await dialog.getByRole('button', { name: 'Sign in' }).click()
    await page.locator('.account-link').waitFor()
  }

  suite.test('lessons: progress made without an account joins the account, follows it to another browser, and leaves this one on sign-out', async () => {
    // --- A visitor does the first step, then makes an account -----------------------------------
    const ctx = await context()
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${base}/lesson/tokens`)
    await cell(page).locator('.cm-content').waitFor()
    await write(page, 'words = text.split()\nprint(words)')
    await cell(page).locator('.step-run').click()
    await waitDone(page, 1)
    await page.goto(`${base}/learn`)
    assertEqual(await mapState(page), { count: done(0), states: ['Text becomes tokens: 1 of 5 steps'] }, 'one step done, as a visitor')
    assertEqual(await page.locator('.lesson-save-note').innerText(), 'Your progress is saved in this browser. Create a free account to keep it on every device.', 'where it is saved, and the offer')

    const firstSave = saved(page)
    await page.locator('.lesson-save-note').getByRole('button', { name: 'Create a free account' }).click()
    const dialog = page.locator('dialog[open]')
    await dialog.getByRole('heading', { name: 'Create an account' }).waitFor()
    assert(await dialog.locator('input[type=radio][value=student]').isChecked(), 'a student account')
    await dialog.getByLabel('Your name').fill(lea.name)
    await dialog.getByLabel('Email').fill(lea.email)
    await dialog.getByLabel('Password').fill(lea.password)
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await page.locator('.account-link').waitFor()
    assertEqual(new URL(page.url()).pathname, '/learn', 'signing up keeps the learner on the lessons')
    const answer = await (await firstSave).json()
    assertEqual(answer.progress.lessons.tokens.steps, ['split'], 'the step went to the account')
    await page.waitForFunction(() => document.querySelector('.lesson-save-note')?.textContent === 'Your progress is saved to your account.')
    assertEqual(await mapState(page), { count: done(0), states: ['Text becomes tokens: 1 of 5 steps'] }, 'nothing was lost by signing up')
    assertEqual(await page.locator('.site-nav a').allInnerTexts(), ['Learn', 'Practice', 'My courses', 'Playground'], 'the navigation of a learner with an account')
    assertEqual(await page.locator('.brand').getAttribute('href'), '/learn', 'for a learner the brand leads to the lessons')
    const mine = await stored(page)
    assert(typeof mine.owner === 'string' && mine.dirty === false, 'the browser knows whose progress it holds, and that the account has it')

    // --- The same person in another browser ------------------------------------------------------
    const ctx2 = await context()
    const page2 = await ctx2.newPage()
    const problems2 = watch(page2)
    await page2.goto(`${base}/learn`)
    assertEqual(await mapState(page2), { count: done(0), states: [] }, 'a new browser starts empty')
    await signInFromHeader(page2, lea)
    await page2.waitForFunction(() => document.querySelector('.lesson-card[data-state=started]') !== null)
    assertEqual(await mapState(page2), { count: done(0), states: ['Text becomes tokens: 1 of 5 steps'] }, 'the progress came with the account')
    await page2.locator('.lesson-card').getByRole('link', { name: 'Text becomes tokens' }).click()
    await cell(page2).locator('.cm-content').waitFor()
    assertEqual(await cells(page2).first().locator('.cm-content').innerText(), 'words = text.split()\nprint(words)', 'with the code that passed on the other browser')
    assertEqual(await stepTitle(page2), 'Step 2 of 5', 'and the next step is open')
    // The second step needs `words` from the first, which ran in another browser: it is run again here.
    // Opening the answer is saved too, and may go first: this waits for the save that has the step.
    const secondSave = page2.waitForResponse(async (response) => {
      if (new URL(response.url()).pathname !== '/api/lessons/progress' || response.request().method() !== 'PUT' || response.status() !== 200) return false
      return (await response.json()).progress.lessons.tokens.steps.includes('vocabulary')
    })
    await passWithAnswer(page2)
    assertEqual((await (await secondSave).json()).progress.lessons.tokens.steps, ['split', 'vocabulary'], 'both steps are in the account')

    // --- Back on the first browser -----------------------------------------------------------------
    // It still holds one step. The lesson opens with that, and the second step arrives from the account.
    await page.goto(`${base}/lesson/tokens`)
    await waitDone(page, 2)
    assertEqual(await cells(page).nth(1).locator('.cm-content').innerText(), 'vocab = sorted(set(words))\nprint(vocab)', 'the step done on the other browser, with its code')
    assertEqual(await stepTitle(page), 'Step 3 of 5', 'the third step is the one to work on')
    // It needs `vocab`, which this browser's Python never made: the finished steps are run first.
    // The connection fails just then, so the account does not get the third step.
    await page.route('**/api/lessons/progress', (route) => route.abort())
    await passWithAnswer(page)
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).dirty === true, STORE_KEY)
    await page.unroute('**/api/lessons/progress')

    // Signing out first sends what the account does not have yet, then takes the progress out of this browser.
    await page.goto(`${base}/account`)
    const waiting = await stored(page)
    assertEqual([waiting.progress.lessons.tokens.steps.length, waiting.dirty], [3, true], 'the browser holds three steps, and the third is still waiting to be sent')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL(`${base}/`)
    assertEqual(await stored(page), null, 'signed out, the browser holds no progress')
    await page.goto(`${base}/learn`)
    await page.locator('.lesson-card').first().waitFor()
    assertEqual(await mapState(page), { count: done(0), states: [] }, 'and shows none')
    assertEqual(await stored(page), null, 'visiting the lessons does not bring it back')
    // Signing in brings it back.
    await signInFromHeader(page, lea)
    await page.waitForFunction(() => document.querySelector('.lesson-state')?.textContent === '3 of 5 steps')
    assertEqual(problems.filter((line) => !line.includes('net::ERR_FAILED')), [], 'console problems, apart from the connection that this test cut')
    assertEqual(problems2, [], 'console problems in the second browser')
    await ctx.close()
    await ctx2.close()
  })

  suite.test('lessons: what another account left in a browser is not given to the next person', async () => {
    const ctx = await context()
    const left = {
      owner: 'somebody-else',
      dirty: true,
      progress: { version: 1, resetAt: 0, lessons: { tokens: { steps: ['split', 'vocabulary'], code: { split: { text: 'words = text.split()', at: 5 } }, hints: 0, revealed: 0, startedAt: 5 } } },
    }
    await ctx.addInitScript(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value), [STORE_KEY, JSON.stringify(left)])
    const page = await ctx.newPage()
    const problems = watch(page)
    await page.goto(`${base}/learn`)
    await page.locator('.lesson-card').first().waitFor()
    // Until somebody signs in, the browser shows what it holds.
    assertEqual(await mapState(page), { count: done(0), states: ['Text becomes tokens: 2 of 5 steps'] }, 'the leftovers show')
    const firstSave = saved(page)
    await page.locator('.site-tools').getByRole('button', { name: 'Sign in' }).click()
    const dialog = page.locator('dialog[open]')
    await dialog.getByRole('button', { name: 'Create an account' }).click()
    await dialog.getByLabel('Your name').fill('Nora Next')
    await dialog.getByLabel('Email').fill('nora@lab.test')
    await dialog.getByLabel('Password').fill('another password')
    await dialog.getByRole('button', { name: 'Create account' }).click()
    await page.locator('.account-link').waitFor()
    assertEqual((await (await firstSave).json()).progress.lessons, {}, 'nothing of it goes to the new account')
    await page.waitForFunction(() => document.querySelector('.lesson-save-note')?.textContent === 'Your progress is saved to your account.')
    assertEqual(await mapState(page), { count: done(0), states: [] }, 'the new person starts empty')
    assertEqual(problems, [], 'console problems')
    await ctx.close()
  })
}
