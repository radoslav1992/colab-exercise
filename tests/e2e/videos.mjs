/**
 * End-to-end tests of the videos: the player on a lesson's page, and "Make a video" of a notebook.
 * The words and the voice come from stand-ins (run.mjs); the drawing and the recording are real, so
 * the saved file is played back here to see that there is something in it.
 */
import { readFileSync } from 'node:fs'
import { assert, assertEqual, assertIncludes, notebook, openNotebook, runAll } from './helpers.mjs'

const NOTEBOOK = notebook([
  { md: '# My monthly budget\n\nWhere does the money go? Four prices tell it. More text that is not for the video.' },
  'prices = {"rent": 420, "food": 260, "fun": 90}\ntotal = sum(prices.values())\nprint("total:", total)',
  { code: 'assert total == 770', tags: ['check'] },
  { md: '## Each share' },
  'for name, price in prices.items():\n    share = price / total\n    print(f"{name:6} {share:.0%}")',
  'rows = "".join(f\'<rect x="{20 + 60 * i}" y="{130 - p / 4}" width="44" height="{p / 4}" fill="#2450c4"/>\' for i, p in enumerate(prices.values()))\nimport lab\nlab.html(f\'<svg viewBox="0 0 210 140">{rows}</svg>\')',
  'prices["travel"] + 1',
])

export function register(suite, env) {
  const { url, asked, spoken } = env.practice
  const shot = async (page, name) => {
    if (env.screenshotDir) await page.screenshot({ path: `${env.screenshotDir}/${name}.png` })
  }

  async function playground(options = {}) {
    const context = await env.browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: env.screenshotDir ? 2 : 1, acceptDownloads: true, ...options })
    const page = await context.newPage()
    const problems = []
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text())
    })
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
    await page.goto(`${url}/playground`)
    await page.waitForSelector('.cell')
    await openNotebook(page, NOTEBOOK, 'budget.ipynb')
    await runAll(page)
    await page.getByRole('button', { name: 'Make a video' }).click()
    const dialog = page.locator('.video-dialog')
    await dialog.locator('.video-length', { hasText: 'seconds' }).waitFor()
    return { context, page, dialog, problems }
  }
  /** How many colours a row of points of the canvas has: a blank picture has one or two. */
  const drawn = (page) =>
    page.locator('.video-canvas').evaluate((canvas) => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      const seen = new Set()
      for (let i = 0; i < data.length; i += 4 * 97) seen.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`)
      return seen.size
    })

  suite.test('videos: a lesson plays its video in the page, and the server sends the parts a player asks for', async () => {
    const context = await env.browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: env.screenshotDir ? 2 : 1 })
    const page = await context.newPage()
    await page.goto(`${url}/lesson/loops`)
    const start = page.getByRole('button', { name: /Watch the video: The for loop/ })
    await start.waitFor()
    await shot(page, 'lesson-video')
    await start.click()
    const video = page.locator('.lesson-video video')
    await video.waitFor()
    assertEqual(await video.getAttribute('src'), '/videos/loops.mp4', 'the lesson’s own video')
    const part = await page.evaluate(async () => {
      const answer = await fetch('/videos/loops.mp4', { headers: { Range: 'bytes=0-1' } })
      return [answer.status, (await answer.arrayBuffer()).byteLength, answer.headers.get('Content-Type')]
    })
    assertEqual(part, [206, 2, 'video/mp4'], 'the first two bytes, as Safari asks')
    await page.goto(`${url}/lesson/lists`)
    await page.locator('.steps').waitFor()
    assertEqual(await page.locator('.lesson-video').count(), 0, 'a lesson without a video has no player')
    await context.close()
  })

  suite.test('videos: a notebook becomes a video that can be saved, with its cells, outputs and sentences', async () => {
    const { context, page, dialog, problems } = await playground()
    assertEqual(await dialog.getByLabel('Title').inputValue(), 'My monthly budget', 'the title is the notebook’s heading')
    const boxes = dialog.locator('.video-scenes input[type=checkbox]')
    assertEqual(await boxes.evaluateAll((all) => all.map((box) => box.checked)), [true, false, true, true, true], 'the check cell is left out')
    assertEqual(await dialog.getByLabel('Sentence for cell 1').inputValue(), 'Where does the money go?', 'a sentence from the text above the cell')
    await dialog.getByLabel('Sentence for cell 3').fill('Rent takes more than half of it.')
    await page.waitForTimeout(400)
    assert((await drawn(page)) > 6, 'the cell is on the picture')
    await shot(page, 'video-dialog')
    for (const n of [4, 5]) {
      await dialog.getByLabel(`Sentence for cell ${n}`).focus()
      await page.waitForTimeout(200)
      await shot(page, `video-cell-${n}`)
    }
    await dialog.getByLabel('Tall, for a phone').check()
    await page.waitForFunction(() => document.querySelector('.video-canvas').height === 1280)
    await dialog.getByLabel('Sentence for cell 3').focus()
    await page.waitForTimeout(200)
    await shot(page, 'video-tall')
    await dialog.getByLabel('Wide, for a lecture or YouTube').check()
    // One short cell, so that the test does not take a minute: a video is recorded as it plays.
    for (const n of [2, 3, 4]) await boxes.nth(n).uncheck()
    await dialog.locator('.video-length', { hasText: '1 cell' }).waitFor()
    const seconds = Number(/(\d+) seconds/.exec(await dialog.locator('.video-length').textContent())[1])
    const waiting = page.waitForEvent('download', { timeout: 60_000 })
    await dialog.getByRole('button', { name: 'Save the video' }).click()
    await dialog.getByText('Recording.').waitFor()
    assertEqual(await dialog.getByLabel('Title').isDisabled(), true, 'nothing can change while it records')
    const file = await waiting
    assert(/^budget\.(mp4|webm)$/.test(file.suggestedFilename()), `named after the notebook: ${file.suggestedFilename()}`)
    const saved = await file.path()
    assert(readFileSync(saved).length > 60_000, 'there is something in it')
    if (env.screenshotDir) await file.saveAs(`${env.screenshotDir}/${file.suggestedFilename()}`)
    await dialog.getByText('Saved as budget.').waitFor()
    // Played back: as long as the page said, and with a picture and a sound.
    const played = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const video = document.createElement('video')
      video.muted = true
      video.src = URL.createObjectURL(new Blob([bytes]))
      await new Promise((done, failed) => ((video.onloadeddata = done), (video.onerror = () => failed(new Error('it cannot be played')))))
      // A recording says how long it is only once it has been read to its end.
      if (!Number.isFinite(video.duration)) await new Promise((done) => ((video.ondurationchange = () => Number.isFinite(video.duration) && done()), (video.currentTime = 1e6)))
      const context = new AudioContext()
      const sound = await context.decodeAudioData(bytes.buffer.slice(0))
      const loudest = sound.getChannelData(0).reduce((most, x) => Math.max(most, Math.abs(x)), 0)
      return { width: video.videoWidth, height: video.videoHeight, seconds: video.duration, loudest }
    }, readFileSync(saved).toString('base64'))
    assertEqual([played.width, played.height], [1280, 720], 'its size')
    assert(Math.abs(played.seconds - seconds) < 1.5, `it lasts ${played.seconds} s, and the page said ${seconds}`)
    assert(played.loudest > 0.05, `there is sound in it (${played.loudest})`)
    await page.keyboard.press('Escape')
    assertEqual(await dialog.count(), 0, 'closed')
    assertEqual(problems, [], 'nothing in the console')
    await context.close()
  })

  suite.test('videos: with an account the sentences are written and spoken, from the chosen cells only', async () => {
    const { context, page, dialog, problems } = await playground()
    await dialog.getByText('Sign in to have the sentences written for you').waitFor()
    await dialog.getByRole('button', { name: 'Write the sentences for me' }).click()
    const account = page.locator('dialog[open]').last()
    await account.getByRole('button', { name: 'Create an account' }).click()
    await account.getByLabel('Your name').fill('Vera Video')
    await account.getByLabel('Email').fill('vera@lab.test')
    await account.getByLabel('Password').fill('a long password for tests')
    await account.getByRole('button', { name: 'Create account' }).click()
    await dialog.getByText('5 left today').waitFor()
    await dialog.getByRole('button', { name: 'Write the sentences for me' }).click()
    await dialog.getByText('4 left today').waitFor()
    assertEqual(await dialog.getByLabel('Title').inputValue(), 'A budget in Python', 'the title')
    assertEqual(await dialog.getByLabel('Sentence for cell 3').inputValue(), 'This is what cell 2 is for, in one short sentence.', 'the second chosen cell')
    const sent = asked.at(-1).user
    assertIncludes(sent, 'total: 770', 'the output of a cell')
    assert(!sent.includes('assert total') && !sent.includes('vera'), 'neither a cell that was left out, nor who asks')
    await dialog.getByRole('button', { name: 'Add a voice' }).click()
    await dialog.getByRole('button', { name: 'Voice added' }).waitFor()
    assertEqual(spoken.at(-1).split('\n\n').length, 4, 'one line for each cell')
    await shot(page, 'video-voice')
    await dialog.getByRole('button', { name: 'Play' }).click()
    await page.waitForFunction(() => document.querySelector('.video-stage progress').value > 0.05)
    await dialog.getByRole('button', { name: 'Stop' }).click()
    await dialog.getByRole('button', { name: 'Play' }).waitFor()
    assertEqual(await dialog.locator('.form-error').textContent(), '', 'stopping is not an error')
    await dialog.getByLabel('Sentence for cell 1').fill('Another sentence.')
    await dialog.getByRole('button', { name: 'Add a voice' }).waitFor()
    assertEqual(problems, [], 'nothing in the console')
    await context.close()
  })

  suite.test('videos: the maker fits a phone, and a notebook without code says what to do', async () => {
    const { context, page, dialog } = await playground({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' })
    const over = await dialog.evaluate((node) => node.scrollWidth - node.clientWidth)
    assertEqual(over, 0, 'nothing is wider than the phone')
    await shot(page, 'video-phone')
    await dialog.getByRole('button', { name: 'Close' }).click()
    await openNotebook(page, notebook([{ md: '# Only words' }]), 'words.ipynb')
    await page.getByRole('button', { name: 'Make a video' }).click()
    await dialog.getByText('There is no code in this notebook yet.').waitFor()
    await context.close()
  })
}
