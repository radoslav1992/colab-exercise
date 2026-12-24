/** Paints any moment of a notebook's video (plan.ts) on a canvas: squared paper, a white sheet of code, its output, and the caption with the word that is being said marked. */
import { pythonLanguage } from '@codemirror/lang-python'
import { classHighlighter, highlightTree } from '@lezer/highlight'
import { FADE, SIZES, type Scene, type VideoPlan } from './plan.ts'

const INK = '#14181d'
const BLUE = '#2450c4'
const YELLOW = '#ffe27a'
const NIGHT = '#101a3a'
const COLOURS: Array<[RegExp, string]> = [
  [/tok-(keyword|bool|null)/, '#8a1ea8'],
  [/tok-string/, '#a3401a'],
  [/tok-number/, '#0b6e58'],
  [/tok-comment/, '#647080'],
  [/tok-(definition|className)/, '#1d4fc0'],
]
const MONO = "'JetBrains Mono Variable', monospace"
const SERIF = "'Fraunces', serif"
const HAND = "'Caveat', cursive"
const SANS = "'Inter Variable', system-ui, sans-serif"
const FONTS = [`500 20px ${MONO}`, `640 60px ${SERIF}`, `600 40px ${HAND}`, `700 30px ${SANS}`]

const clamp = (n: number, from = 0, to = 1) => Math.max(from, Math.min(to, n))
const part = (t: number, from: number, long: number) => clamp((t - from) / long)
const out = (k: number) => 1 - (1 - k) ** 3
/** The place of the last entry that passes, or -1. */
const lastOf = <T>(list: T[], passes: (entry: T) => boolean): number => list.reduce((last, entry, i) => (passes(entry) ? i : last), -1)
const inOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)

interface Glyphs {
  text: string
  colour: string
  /** The place of its first letter in the code: the typing stops there. */
  from: number
}

/** The colour of every letter of the code. */
function colours(code: string): string[] {
  const all = new Array<string>(code.length).fill(INK)
  highlightTree(pythonLanguage.parser.parse(code), classHighlighter, (from, to, classes) => {
    const colour = COLOURS.find(([name]) => name.test(classes))?.[1]
    if (colour) all.fill(colour, from, to)
  })
  return all
}

/** The code as rows of a sheet that is `columns` letters wide. A line that is longer goes on in the next row, a little further in. */
export function rowsOf(code: string, columns: number): Glyphs[][] {
  const colour = colours(code)
  const rows: Glyphs[][] = []
  let from = 0
  for (const line of code.split('\n')) {
    const indent = /^ */.exec(line)![0].length
    let at = 0
    do {
      const hang = at === 0 ? 0 : Math.min(indent + 4, Math.floor(columns / 2))
      let to = Math.min(line.length, at + columns - hang)
      if (to < line.length) {
        const space = line.lastIndexOf(' ', to)
        if (space > at + indent && space > at + (columns - hang) / 2) to = space + 1
      }
      const row: Glyphs[] = hang ? [{ text: ' '.repeat(hang), colour: INK, from: from + at }] : []
      for (let i = at; i < to; i++) {
        const last = row.at(-1)
        if (last && last.colour === colour[from + i] && !(hang && row.length === 1)) last.text += line[i]
        else row.push({ text: line[i], colour: colour[from + i], from: from + i })
      }
      rows.push(row)
      at = to
    } while (at < line.length)
    from += line.length + 1
  }
  return rows
}

interface Sheet {
  x: number
  y: number
  w: number
  h: number
}

interface Laid {
  code: Sheet
  output: Sheet | null
  font: number
  rows: Glyphs[][]
  outFont: number
  outRows: string[]
}

const PAD = 26
const LEADING = 1.5

/** The largest type in which the text fits its sheet, within reason. */
function fit(longest: number, lines: number, sheet: Sheet, most: number, least: number): number {
  return clamp(Math.min((sheet.w - PAD * 2) / (longest * 0.6), (sheet.h - PAD * 2) / (lines * LEADING)), least, most)
}

function layOut(scene: Scene, plan: VideoPlan): Laid {
  const { width, height } = SIZES[plan.shape]
  const wide = plan.shape === 'wide'
  const area: Sheet = wide ? { x: 56, y: 92, w: width - 112, h: height - 92 - 128 } : { x: 36, y: 118, w: width - 72, h: 790 }
  const lines = scene.code.split('\n')
  const longest = Math.max(...lines.map((l) => l.length))
  const text = scene.shown && scene.shown.kind !== 'picture' ? scene.shown.text.split('\n') : []
  const outLong = Math.max(1, ...text.map((l) => l.length))
  let code = area
  let output: Sheet | null = null
  if (scene.shown && wide) {
    // Beside each other, each as wide as it needs.
    const share = scene.shown.kind === 'picture' ? 0.52 : clamp(longest / (longest + outLong), 0.5, 0.72)
    const w = Math.round((area.w - 24) * share)
    code = { ...area, w }
    output = { ...area, x: area.x + w + 24, w: area.w - 24 - w }
  } else if (scene.shown) {
    const share = scene.shown.kind === 'picture' ? 0.46 : clamp(lines.length / (lines.length + Math.min(text.length, 14) + 1), 0.4, 0.7)
    const h = Math.round((area.h - 20) * share)
    code = { ...area, h }
    output = { ...area, y: area.y + h + 20, h: area.h - 20 - h }
  }
  const font = fit(longest, lines.length, code, wide ? 34 : 30, wide ? 17 : 18)
  const rows = rowsOf(scene.code, Math.floor((code.w - PAD * 2) / (font * 0.6)))
  const outFont = output ? fit(outLong, text.length, output, wide ? 32 : 28, wide ? 16 : 17) : 16
  const outRows: string[] = []
  if (output) {
    const columns = Math.floor((output.w - PAD * 2) / (outFont * 0.6))
    // Tables stay tables: a long row is cut, a long sentence goes on in the next row.
    for (const line of text) for (let i = 0; i === 0 || i < line.length; i += columns) outRows.push(line.slice(i, i + columns))
    const fits = Math.max(1, Math.floor((output.h - PAD * 2) / (outFont * LEADING)))
    if (outRows.length > fits) outRows.splice(fits - 1, outRows.length, `… ${outRows.length - fits + 1} more lines`)
    // A sheet is no taller than what is on it, the two of a wide picture the same.
    if (scene.shown!.kind !== 'picture') output.h = Math.max(PAD * 2 + outRows.length * outFont * LEADING, wide ? 0 : 90)
  }
  code.h = Math.min(code.h, PAD * 2 + rows.length * font * LEADING)
  if (output && wide && scene.shown!.kind !== 'picture') code.h = output.h = Math.max(code.h, output.h)
  if (output && !wide) output.y = code.y + code.h + 20
  // Little code stands in the middle of the picture, not under its upper edge.
  const bottom = output ? Math.max(code.y + code.h, output.y + output.h) : code.y + code.h
  const down = Math.max(0, (area.y + area.h - bottom) * (wide ? 0.42 : 0.3))
  code = { ...code, y: code.y + down }
  if (output) output = { ...output, y: output.y + down }
  return { code, output, font, rows, outFont, outRows }
}

/** A video that can be painted: its pictures are loaded and its scenes laid out. */
export interface Film {
  plan: VideoPlan
  frame(context: CanvasRenderingContext2D, t: number): void
}

export async function prepare(plan: VideoPlan): Promise<Film> {
  await Promise.all(FONTS.map((font) => document.fonts.load(font, 'abc Абв')))
  const load = (src: string) =>
    new Promise<HTMLImageElement | null>((done) => {
      const image = new Image()
      image.onload = () => done(image)
      // A picture the browser cannot read leaves its sheet empty; the rest of the video is still a video.
      image.onerror = () => done(null)
      image.src = src
    })
  const pictures = await Promise.all(plan.scenes.map((scene) => (scene.shown?.kind === 'picture' ? load(scene.shown.src) : null)))
  const logo = await load('/favicon.svg')
  const laid = plan.scenes.map((scene) => layOut(scene, plan))
  return { plan, frame: (context, t) => paint(context, t, plan, laid, pictures, logo) }
}

function paper(c: CanvasRenderingContext2D, width: number, height: number): void {
  c.fillStyle = '#fbfcfe'
  c.fillRect(0, 0, width, height)
  c.fillStyle = '#e4eaf8'
  for (let x = 0; x < width; x += 40) c.fillRect(x, 0, 1.5, height)
  for (let y = 0; y < height; y += 40) c.fillRect(0, y, width, 1.5)
}

function sheet(c: CanvasRenderingContext2D, { x, y, w, h }: Sheet): void {
  c.save()
  c.shadowColor = 'rgb(36 80 196 / 0.14)'
  c.shadowBlur = 26
  c.shadowOffsetY = 10
  c.fillStyle = '#fff'
  c.beginPath()
  c.roundRect(x, y, w, h, 9)
  c.fill()
  c.restore()
  c.strokeStyle = '#cdd3db'
  c.lineWidth = 1.5
  c.stroke()
}

/** Break a text into lines that fit, by words. */
function wrap(c: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  for (const word of text.split(/\s+/)) {
    const line = lines.at(-1)
    if (line !== undefined && c.measureText(`${line} ${word}`).width <= width) lines[lines.length - 1] = `${line} ${word}`
    else lines.push(word)
  }
  return lines
}

function paint(c: CanvasRenderingContext2D, t: number, plan: VideoPlan, laid: Laid[], pictures: Array<HTMLImageElement | null>, logo: HTMLImageElement | null): void {
  const { width, height } = SIZES[plan.shape]
  c.globalAlpha = 1
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
  paper(c, width, height)
  // The page before stays under the one that fades in.
  const now = lastOf(plan.times, (s) => t >= s.start)
  if (now < 0 || t < plan.times[0].start + FADE) titleCard(c, t, plan, width, height)
  const over = (start: number, draw: () => void) => {
    const k = inOut(part(t, start, FADE))
    if (k === 0) return
    if (k === 1) {
      c.globalAlpha = 1
      return draw()
    }
    c.save()
    c.globalAlpha = k
    paper(c, width, height)
    draw()
    c.restore()
  }
  if (now >= 0 && t < plan.outroStart + FADE) {
    if (now > 0 && t < plan.times[now].start + FADE) scene(c, t, plan, now - 1, laid[now - 1], pictures[now - 1], logo)
    over(plan.times[now].start, () => scene(c, t, plan, now, laid[now], pictures[now], logo))
  }
  if (t >= plan.outroStart) over(plan.outroStart, () => closingCard(c, t, plan, width, height, logo))
  caption(c, t, plan, width, height)
}

function titleCard(c: CanvasRenderingContext2D, t: number, plan: VideoPlan, width: number, height: number): void {
  const wide = plan.shape === 'wide'
  let size = wide ? 92 : 78
  let lines: string[]
  for (;;) {
    c.font = `640 ${size}px ${SERIF}`
    lines = wrap(c, plan.title || 'My notebook', width - (wide ? 220 : 110))
    if ((lines.length <= 3 && Math.max(...lines.map((l) => c.measureText(l).width)) <= width - 80) || size <= 40) break
    size -= 6
  }
  const step = size * 1.14
  const top = height * (wide ? 0.5 : 0.42) - ((lines.length - 1) * step) / 2
  c.textAlign = 'center'
  const alpha = c.globalAlpha
  lines.forEach((line, i) => {
    const y = top + i * step + size * 0.32
    const w = c.measureText(line).width
    const swipe = inOut(part(t, 0.55 + i * 0.25, 0.5))
    c.fillStyle = YELLOW
    c.save()
    c.translate(width / 2 - w / 2 - 14, y - size * 0.22)
    c.rotate(-0.008)
    c.beginPath()
    c.roundRect(0, 0, (w + 28) * swipe, size * 0.4, 7)
    c.fill()
    c.restore()
    const k = out(part(t, 0.1 + i * 0.12, 0.45))
    c.globalAlpha = alpha * k
    c.fillStyle = INK
    c.fillText(line, width / 2, y + (1 - k) * 26)
    c.globalAlpha = alpha
  })
  c.textAlign = 'left'
}

function closingCard(c: CanvasRenderingContext2D, t: number, plan: VideoPlan, width: number, height: number, logo: HTMLImageElement | null): void {
  const s = t - plan.outroStart
  const middle = height * (plan.shape === 'wide' ? 0.46 : 0.42)
  const alpha = c.globalAlpha
  const step = (at: number, draw: (rise: number) => void) => {
    const k = out(part(s, at, 0.45))
    c.globalAlpha = alpha * k
    draw((1 - k) * 22)
  }
  c.textAlign = 'center'
  step(0.05, (rise) => logo && c.drawImage(logo, width / 2 - 42, middle - 150 + rise, 84, 84))
  step(0.2, (rise) => {
    c.fillStyle = INK
    c.font = `640 66px ${SERIF}`
    c.fillText('Mind to Code', width / 2, middle + 8 + rise)
  })
  c.font = `700 40px ${SANS}`
  const w = c.measureText('mindtocode.com').width
  c.globalAlpha = alpha
  c.fillStyle = YELLOW
  c.beginPath()
  c.roundRect(width / 2 - w / 2 - 12, middle + 62, (w + 24) * inOut(part(s, 0.75, 0.5)), 20, 5)
  c.fill()
  step(0.45, (rise) => {
    c.fillStyle = BLUE
    c.fillText('mindtocode.com', width / 2, middle + 76 + rise)
  })
  step(0.95, () => {
    c.fillStyle = '#4a5360'
    c.font = `600 38px ${HAND}`
    c.fillText('made from a notebook that runs in the browser', width / 2, middle + 138, width - 60)
  })
  c.textAlign = 'left'
  c.globalAlpha = alpha
}

function scene(c: CanvasRenderingContext2D, t: number, plan: VideoPlan, index: number, laid: Laid, picture: HTMLImageElement | null, logo: HTMLImageElement | null): void {
  const { width } = SIZES[plan.shape]
  const wide = plan.shape === 'wide'
  const times = plan.times[index]
  const { shown, code } = plan.scenes[index]
  const alpha = c.globalAlpha

  // The name of the video, and how far along it is.
  const y = wide ? 58 : 76
  const left = wide ? 56 : 36
  if (logo) c.drawImage(logo, left, y - 27, 36, 36)
  c.fillStyle = INK
  c.font = `640 27px ${SERIF}`
  c.fillText(plan.title || 'My notebook', left + 50, y, width - left * 2 - 50 - 130)
  const count = plan.scenes.length
  for (let i = 0; i < count; i++) {
    c.fillStyle = i <= index ? BLUE : '#ccd6ee'
    c.beginPath()
    c.roundRect(width - left - (count - i) * 15 + 5, y - 14, 10, 10, 3)
    c.fill()
  }

  // The code, as far as it is typed.
  sheet(c, laid.code)
  c.save()
  c.beginPath()
  c.rect(laid.code.x, laid.code.y + 6, laid.code.w, laid.code.h - 12)
  c.clip()
  const typed = Math.floor(code.length * part(t, times.type[0], times.type[1] - times.type[0]))
  const line = laid.font * LEADING
  const room = Math.floor((laid.code.h - PAD * 2) / line + 0.01)
  const reached = Math.max(0, lastOf(laid.rows, (row) => row.length > 0 && row[0].from <= typed))
  // Long code moves up under the pen.
  const up = Math.max(0, reached + 1 - room) * line
  c.font = `500 ${laid.font}px ${MONO}`
  const letter = c.measureText('0').width
  let caret: [number, number] = [laid.code.x + PAD, laid.code.y + PAD]
  laid.rows.forEach((row, r) => {
    const top = laid.code.y + PAD + r * line - up
    let x = laid.code.x + PAD
    for (const run of row) {
      const count = Math.min(run.text.length, typed - run.from)
      if (count <= 0 && typed < code.length) break
      const text = typed >= code.length ? run.text : run.text.slice(0, count)
      c.fillStyle = run.colour
      c.fillText(text, x, top + laid.font * 1.08)
      x += text.length * letter
      caret = [x, top]
    }
  })
  if (t < times.run && (t < times.type[1] || Math.floor(t * 2.5) % 2 === 0)) {
    c.fillStyle = BLUE
    c.fillRect(caret[0] + 1, caret[1] + laid.font * 0.16, 2.5, laid.font * 1.2)
  }
  c.restore()
  // A ring of ink around the sheet as it runs.
  const ran = part(t, times.run, 0.5)
  if (ran > 0 && ran < 1) {
    c.globalAlpha = alpha * (1 - ran)
    c.strokeStyle = BLUE
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(laid.code.x - 3 - ran * 8, laid.code.y - 3 - ran * 8, laid.code.w + 6 + ran * 16, laid.code.h + 6 + ran * 16, 12)
    c.stroke()
    c.globalAlpha = alpha
  }

  // Its output.
  const k = out(part(t, times.run + 0.2, 0.4))
  if (!laid.output || !shown || k === 0) return
  c.save()
  c.globalAlpha = alpha * k
  c.translate(0, (1 - k) * 24)
  sheet(c, laid.output)
  const { x, y: top, w, h } = laid.output
  c.fillStyle = shown.kind === 'error' ? '#c02c1c' : '#0b7a48'
  c.beginPath()
  c.roundRect(x, top + 14, 5, h - 28, 3)
  c.fill()
  if (shown.kind === 'picture') {
    if (picture) {
      const scale = Math.min((w - PAD * 2) / picture.width, (h - PAD * 2) / picture.height)
      c.imageSmoothingQuality = 'high'
      c.drawImage(picture, x + (w - picture.width * scale) / 2, top + (h - picture.height * scale) / 2, picture.width * scale, picture.height * scale)
    }
  } else {
    c.font = `500 ${laid.outFont}px ${MONO}`
    c.fillStyle = shown.kind === 'error' ? '#a3261a' : INK
    laid.outRows.forEach((row, r) => c.fillText(row, x + PAD, top + PAD + laid.outFont * (1.08 + r * LEADING)))
  }
  c.restore()
}

function caption(c: CanvasRenderingContext2D, t: number, plan: VideoPlan, width: number, height: number): void {
  const phrase = plan.captions.find((p) => t >= p.start && t < p.end)
  if (!phrase) return
  const wide = plan.shape === 'wide'
  let size = wide ? 36 : 38
  const texts = phrase.words.map((w) => w.text)
  const measure = () => {
    c.font = `700 ${size}px ${SANS}`
    return texts.map((text) => c.measureText(text).width + size * 0.34)
  }
  let widths = measure()
  const total = () => widths.reduce((a, b) => a + b, 0)
  if (total() > width - 90) {
    size *= (width - 90) / total()
    widths = measure()
  }
  const enter = out(part(t, phrase.start, 0.15))
  const h = size * 1.72
  const y = (wide ? height - 104 : 960) + (1 - enter) * 12
  let x = (width - total()) / 2
  c.globalAlpha = enter
  c.fillStyle = NIGHT
  c.beginPath()
  c.roundRect(x - size * 0.4, y, total() + size * 0.8, h, 10)
  c.fill()
  const current = Math.max(0, lastOf(phrase.words, (w) => t >= w.start - 0.05))
  texts.forEach((text, i) => {
    if (i === current) {
      c.fillStyle = YELLOW
      c.beginPath()
      c.roundRect(x, y + size * 0.26, widths[i], h - size * 0.52, 6)
      c.fill()
    }
    c.fillStyle = i === current ? INK : '#fff'
    c.globalAlpha = enter * (i > current ? 0.6 : 1)
    c.fillText(text, x + size * 0.17, y + size * 1.2)
    c.globalAlpha = enter
    x += widths[i]
  })
  c.globalAlpha = 1
}
