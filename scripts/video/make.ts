/**
 * Makes a lesson video. See README.md in this folder.
 *
 *   npm run video -- loops                     both cuts, then the files for the lesson page
 *   npm run video -- loops wide|tall           one cut
 *   npm run video -- loops tall --draft        without a narration: timed at reading pace, to try a script out
 *   npm run video -- loops wide --stills 9,14  pictures of these moments only, in scripts/video/out/stills
 *   npm run video -- loops say                 print the narration, to give to the voice
 *   npm run video -- loops words <file.json>   keep the words of a transcript (narration.json)
 *   npm run video -- loops page                write the files for the lesson page from the finished wide cut
 */
import { spawn } from 'node:child_process'
import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'
import { loadPlaywright } from '../../tests/e2e/helpers.mjs'
import { effects, ffmpeg, mix } from './mix.ts'
import { startSample } from './sample.ts'
import { LEAD, narrationOf, planOf, tokensOf, type Plan, type VideoScript, type Word } from './script.ts'

const HERE = import.meta.dirname
const REPO = resolve(HERE, '../..')
const FPS = 30
const CUTS = { wide: { width: 1920, height: 1080, caption: 32 }, tall: { width: 1080, height: 1920, caption: 24 } }
type Cut = keyof typeof CUTS

const [name = '', ...rest] = process.argv.slice(2)
const draft = rest.includes('--draft')
const stills = rest.includes('--stills') ? rest[rest.indexOf('--stills') + 1].split(',').map(Number) : null
const folder = join(HERE, name)
if (!name || !existsSync(join(folder, 'video.ts'))) {
  console.error('usage: npm run video -- <name of a folder in scripts/video> [wide|tall] [--draft] [--stills 9,14] | say | words <file.json> | page')
  process.exit(1)
}
const script = ((await import(join(folder, 'video.ts'))) as { default: VideoScript }).default
const outFile = (cut: Cut) => join(HERE, 'out', `mindtocode-${name}-${cut}.mp4`)

/** The words at reading pace, for a draft: a script can be looked at before anything is spent on a voice. */
function guess(): Word[] {
  let t = 0
  return script.beats.flatMap((beat) => {
    const words = tokensOf(beat.say).flatMap((token) => token.spoken.map((text) => {
      const word = { text, start: t, end: t + 0.1 + text.length * 0.045 }
      t = word.end + (/[.?!]$/.test(text) ? 0.45 : /[,;:]$/.test(text) ? 0.22 : 0.07)
      return word
    }))
    if (beat.say.includes('[pause]')) t += 0.35
    return words
  })
}

async function film(cut: Cut): Promise<void> {
  const { width, height, caption } = CUTS[cut]
  const words = draft ? guess() : (JSON.parse(readFileSync(join(folder, 'narration.json'), 'utf8')) as Word[])
  const plan: Plan = planOf(script, words, caption)
  if (plan.seconds > 60 && !draft) console.warn(`The video is ${plan.seconds.toFixed(1)} s long: over a minute.`)
  const work = join(HERE, '.work', `${name}-${cut}`)
  mkdirSync(work, { recursive: true })
  mkdirSync(join(HERE, 'out', 'stills'), { recursive: true })

  // For a video of the whole site, an account and its courses.
  const sample = script.sample ? await startSample() : null
  for (const shot of plan.shots) if (shot.page) shot.page.open = shot.page.open.replace(/\{(\w+)\}/g, (all, id: string) => sample?.names[id] ?? all)

  // The app as it is in this folder, with Python and the model stand-ins from node_modules: nothing is fetched from a CDN.
  const server = await createServer({ root: REPO, mode: 'e2e', logLevel: 'error', server: { port: 0, hmr: false, ...(sample && { proxy: { '/api': { target: sample.server.url, changeOrigin: false } } }) } })
  await server.listen()
  const address = server.resolvedUrls!.local[0]
  const browser = await loadPlaywright().chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    if (sample) await page.context().addCookies([{ ...sample.cookie, domain: new URL(address).hostname, path: '/api' }])
    page.on('pageerror', (error: Error) => console.warn(`page: ${error.message}`))
    await page.goto(`${address}scripts/video/stage.html`)
    await page.waitForFunction(() => 'stage' in window)
    await page.evaluate(([given, storage]: [Plan, Record<string, string>]) => window.stage.load(given, storage), [plan, sample?.storage ?? {}] as [Plan, Record<string, string>])
    const lens = await page.context().newCDPSession(page)
    const shoot = async (): Promise<Buffer> => Buffer.from((await lens.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true })).data, 'base64')

    const total = Math.round(plan.seconds * FPS)
    const wanted = stills?.map((s) => Math.round(s * FPS))
    const encoder = wanted ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-r', String(FPS), join(work, 'picture.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] })
    let picture: Buffer | null = null
    let drawn = 0
    const began = Date.now()
    for (let i = 0; i < total; i++) {
      const { changed, notes } = await page.evaluate((t: number) => window.stage.frame(t), i / FPS)
      for (const note of notes) console.warn(note)
      if (wanted) {
        if (wanted.includes(i)) writeFileSync(join(HERE, 'out', 'stills', `${name}-${cut}-${(i / FPS).toFixed(1)}.jpg`), await shoot())
        if (i >= Math.max(...wanted)) break
        continue
      }
      if (changed || !picture) {
        picture = await shoot()
        drawn++
      }
      if (!encoder!.stdin.write(picture)) await once(encoder!.stdin, 'drain')
      if (i % (FPS * 10) === 0 && i) console.log(`${cut}: ${i / FPS} of ${plan.seconds.toFixed(0)} s, after ${Math.round((Date.now() - began) / 1000)} s`)
    }
    if (!encoder) return
    encoder.stdin.end()
    const [code] = (await once(encoder, 'close')) as [number]
    if (code !== 0) throw new Error('ffmpeg could not write the picture.')
    effects(await page.evaluate(() => window.stage.cues()), plan.seconds, join(work, 'effects.wav'))
    mix(plan, draft ? null : join(folder, 'narration.mp3'), LEAD, join(work, 'effects.wav'), join(work, 'sound.wav'))
    ffmpeg(['-i', join(work, 'picture.mp4'), '-i', join(work, 'sound.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outFile(cut)])
    console.log(`${outFile(cut)}: ${plan.seconds.toFixed(1)} s, ${drawn} of ${total} pictures drawn, in ${Math.round((Date.now() - began) / 1000)} s`)
    if (cut === 'wide') writeFileSync(join(work, 'poster.txt'), String(plan.shots.find((s) => s.scene === 'title')!.end - 0.1))
  } finally {
    await browser.close()
    await server.close()
    await sample?.server.close()
  }
}

/** The video as the lesson page plays it (public/videos), and its poster: smaller files than the ones to upload elsewhere. */
function forPage(): void {
  const to = join(REPO, 'public/videos')
  mkdirSync(to, { recursive: true })
  const wide = outFile('wide')
  const file = script.sample ? name : script.lesson
  ffmpeg(['-i', wide, '-vf', 'scale=1280:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', join(to, `${file}.mp4`)])
  const moment = readFileSync(join(HERE, '.work', `${name}-wide`, 'poster.txt'), 'utf8')
  ffmpeg(['-ss', moment, '-i', wide, '-frames:v', '1', '-vf', 'scale=960:-2:flags=lanczos', '-q:v', '4', join(to, `${file}.jpg`)])
  console.log(`public/videos/${file}.mp4 and .jpg are written.${script.sample ? '' : ' List the video in src/learn/videos.ts.'}`)
}

if (rest[0] === 'say') console.log(narrationOf(script))
else if (rest[0] === 'words') {
  // ElevenLabs lists words, spaces and sounds, on their own or under "words".
  const given = JSON.parse(readFileSync(rest[1], 'utf8')) as Array<Word & { type?: string }> | { words: Array<Word & { type?: string }> }
  const words = (Array.isArray(given) ? given : given.words).filter((w) => (w.type ?? 'word') === 'word').map(({ text, start, end }) => ({ text, start, end }))
  planOf(script, words, 30)
  writeFileSync(join(folder, 'narration.json'), `[\n${words.map((w) => `  ${JSON.stringify(w)}`).join(',\n')}\n]\n`)
  console.log(`narration.json: ${words.length} words, ${words.at(-1)?.end} s`)
} else if (rest[0] === 'page') forPage()
else {
  const cuts = (Object.keys(CUTS) as Cut[]).filter((cut) => !rest.some((r) => r in CUTS) || rest.includes(cut))
  if (stills) for (const cut of cuts) for (const old of globSync(join(HERE, 'out', 'stills', `${name}-${cut}-*.jpg`))) rmSync(old)
  for (const cut of cuts) await film(cut)
  // A video of the site has no lesson page of its own: `page` writes its files when there is a place for them.
  if (cuts.length === 2 && !draft && !stills && !script.sample) forPage()
}
process.exit(0)
