/**
 * A video of a notebook, as a list of times: when each cell is typed, when it runs and shows its
 * output, which words are on the screen, and which sound is heard. Nothing here draws or plays;
 * draw.ts paints any moment of it and record.ts turns it into a file.
 */
import { VIDEO_LIMITS, type SpokenLine } from '../../shared/video.ts'
import { paced, phrasesOf, type Phrase, type Word } from '../../shared/captions.ts'
import { CHECK_TAG, hasTag, type Cell, type DisplayOutput, type ErrorOutput, type Notebook, type StreamOutput } from '../notebook/ipynb.ts'
import { terminalText } from '../ui/output.ts'

export type Shape = 'wide' | 'tall'
export const SIZES: Record<Shape, { width: number; height: number }> = { wide: { width: 1280, height: 720 }, tall: { width: 720, height: 1280 } }

/** What a cell shows when it has run. A picture is an address that an <img> can load. */
export type Shown = { kind: 'text' | 'error'; text: string } | { kind: 'picture'; src: string } | null

export interface Scene {
  /** The cell's id in the notebook. */
  id: string
  code: string
  shown: Shown
  /** The text above the cell in the notebook, without its formatting. */
  notes: string
  /** The sentence of this scene. May be empty. */
  line: string
  /** Whether it is in the video unless the person says otherwise. */
  picked: boolean
}

const bare = (markdown: string): string =>
  markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/^\s*(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[`*_$]/g, '')

/** The first sentence of a text, when it is short enough to be a caption. */
function firstSentence(markdown: string): string {
  const paragraph = bare(markdown.replace(/^#{1,6}\s.*$/gm, '')).split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).find(Boolean) ?? ''
  const sentence = /^.*?[.!?](?=\s|$)/.exec(paragraph)?.[0] ?? paragraph
  return sentence.length <= VIDEO_LIMITS.line ? sentence.replace(/:$/, '.') : ''
}

const headingOf = (markdown: string): string => bare(/^#{1,3}\s+(.+)$/m.exec(markdown)?.[0] ?? '').replace(/\s+/g, ' ').trim()

const html = (text: string): Shown => {
  const page = new DOMParser().parseFromString(text, 'text/html')
  const svg = page.querySelector('svg')
  if (svg) {
    // On its own it needs the namespace that HTML leaves out, and a size.
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    const box = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
    if (box.length === 4) for (const [i, side] of (['width', 'height'] as const).entries()) if (!/^\d/.test(svg.getAttribute(side) ?? '') || svg.getAttribute(side)!.endsWith('%')) svg.setAttribute(side, String(box[i + 2]))
    return { kind: 'picture', src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}` }
  }
  const rows = [...page.querySelectorAll('tr')].map((row) => [...row.children].map((cell) => (cell.textContent ?? '').replace(/\s+/g, ' ').trim()))
  if (rows.length) {
    const widths = rows.reduce<number[]>((most, row) => row.map((cell, i) => Math.max(most[i] ?? 0, cell.length)).concat(most.slice(row.length)), [])
    return { kind: 'text', text: rows.map((row) => row.map((cell, i) => cell.padEnd(widths[i])).join('  ').trimEnd()).join('\n') }
  }
  const words = (page.body.textContent ?? '').trim()
  return words ? { kind: 'text', text: words } : null
}

/** What a cell's outputs come to in a video: its last picture, else its error, else all it printed. */
export function shownOf(cell: Cell): Shown {
  let picture: Shown = null
  let error: Shown = null
  const texts: string[] = []
  for (const output of cell.outputs) {
    if (output.output_type === 'stream') texts.push(terminalText((output as StreamOutput).text))
    else if (output.output_type === 'error') {
      const { ename, evalue } = output as ErrorOutput
      error = { kind: 'error', text: `${ename}: ${evalue}` }
    } else if (output.output_type === 'display_data' || output.output_type === 'execute_result') {
      const { data } = output as DisplayOutput
      const image = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].find((type) => typeof data[type] === 'string')
      const rich = typeof data['text/html'] === 'string' ? html(data['text/html']) : typeof data['image/svg+xml'] === 'string' ? html(data['image/svg+xml']) : null
      if (image) picture = { kind: 'picture', src: `data:${image};base64,${(data[image] as string).replace(/\s/g, '')}` }
      else if (rich?.kind === 'picture') picture = rich
      else if (rich?.kind === 'text') texts.push(rich.text)
      else if (typeof data['text/plain'] === 'string') texts.push(data['text/plain'])
    }
  }
  const text = texts.map((t) => t.replace(/\s+$/, '')).filter(Boolean).join('\n')
  return picture ?? error ?? (text ? { kind: 'text', text } : null)
}

/** The scenes a notebook offers: every cell with code, the first few of them picked. */
export function scenesOf(notebook: Notebook): { title: string; scenes: Scene[] } {
  let title = ''
  let notes = ''
  const scenes: Scene[] = []
  for (const cell of notebook.cells) {
    if (cell.cell_type === 'markdown') {
      title ||= headingOf(cell.source)
      notes = cell.source
      continue
    }
    if (cell.cell_type !== 'code' || !cell.source.trim()) continue
    // A check is for the person who does the exercise, not for a video about it.
    const check = hasTag(cell, CHECK_TAG)
    scenes.push({ id: cell.id, code: cell.source.replace(/\s+$/, ''), shown: shownOf(cell), notes: bare(notes).trim().slice(0, VIDEO_LIMITS.notes), line: firstSentence(notes), picked: !check })
    notes = ''
  }
  let left = 5
  for (const scene of scenes) scene.picked = scene.picked && left-- > 0
  return { title: title.slice(0, VIDEO_LIMITS.title), scenes }
}

export interface SceneTimes {
  start: number
  /** The code is typed from here to there. */
  type: [number, number]
  /** The cell runs, and its output is on the page a moment later. */
  run: number
  end: number
}

export interface SoundCue {
  sound: string
  at: number
  gain: number
  most: number
  peak?: boolean
}

export interface VideoPlan {
  shape: Shape
  title: string
  scenes: Scene[]
  times: SceneTimes[]
  /** The title card ends here, and the closing card starts there. */
  titleEnd: number
  outroStart: number
  seconds: number
  captions: Phrase[]
  sounds: SoundCue[]
  /** The level of the music as [second, level], joined by straight lines. */
  music: Array<[number, number]>
  /** The parts of the narration, and when each is heard. */
  voice: Array<{ at: number; from: number; seconds: number }>
}

/** Fade between two cards, in seconds. */
export const FADE = 0.3
const SAID_BEFORE = 0.35

export function planVideo(input: { title: string; scenes: Scene[]; shape: Shape }, spoken: SpokenLine[] | null = null): VideoPlan {
  const { title, scenes, shape } = input
  const sounds: SoundCue[] = []
  const captions: Phrase[] = []
  const voice: VideoPlan['voice'] = []
  const most = shape === 'wide' ? 40 : 25
  let nth = 0

  sounds.push({ sound: 'pop2', at: 0.75, gain: 0.16, most: 0.5 })
  const titleEnd = 2.4
  let t = titleEnd
  const times = scenes.map((scene, i): SceneTimes => {
    const start = t
    sounds.push({ sound: 'whoosh1', at: start + FADE / 2, gain: 0.22, most: 3, peak: true })
    const typeFrom = start + 0.45
    // The longer the code, the faster it is typed: a cell takes a few seconds, never half a minute.
    const typing = Math.min(5, Math.max(0.7, scene.code.length * 0.032))
    const keys = Math.min(Math.round(typing / 0.11), 44)
    for (let k = 0; k < keys; k++) sounds.push({ sound: `key${1 + (nth++ % 4)}`, at: typeFrom + (typing * k) / keys, gain: 0.12, most: 0.2 })
    const run = typeFrom + typing + 0.4
    sounds.push({ sound: 'key4', at: run, gain: 0.14, most: 0.2 })
    if (scene.shown?.kind === 'error') sounds.push({ sound: 'pop4', at: run + 0.25, gain: 0.2, most: 0.5 })
    else if (scene.shown) sounds.push({ sound: 'chime1', at: run + 0.25, gain: 0.18, most: 1.5 })
    // Time to read what came out of it.
    const reading = !scene.shown ? 0.7 : scene.shown.kind === 'picture' ? 2.8 : Math.min(3.6, 1.3 + scene.shown.text.length * 0.014)

    const saidAt = start + SAID_BEFORE
    const line = scene.line.trim()
    let words: Word[] = []
    const heard = spoken?.[i]
    if (line && heard) {
      const shown = line.split(/\s+/)
      words = shown.map((text, k) => {
        const word = heard.words[Math.min(k, heard.words.length - 1)]
        return { text, start: saidAt + word.start - heard.start, end: saidAt + word.end - heard.start }
      })
      // A little of what is around the line, so that no first or last sound is cut off.
      voice.push({ at: saidAt - 0.04, from: Math.max(0, heard.start - 0.04), seconds: heard.end - heard.start + 0.14 })
    } else if (line) words = paced(line, saidAt)
    const phrases = phrasesOf(words, most)
    const end = Math.max(run + 0.3 + reading, (words.at(-1)?.end ?? 0) + 0.55)
    // The end of the sentence stays under the output it is about.
    if (phrases.length) phrases[phrases.length - 1].end = end
    captions.push(...phrases)
    t = end
    return { start, type: [typeFrom, typeFrom + typing], run, end }
  })
  const outroStart = t
  const seconds = outroStart + 2.6
  sounds.push({ sound: 'whoosh1', at: outroStart + FADE / 2, gain: 0.22, most: 3, peak: true }, { sound: 'chime3', at: outroStart + 0.5, gain: 0.24, most: 2 })
  const under = voice.length ? 0.09 : 0.26
  const music: VideoPlan['music'] = [[0, 0.3], [titleEnd, 0.3], [titleEnd + 0.4, under], [outroStart, under], [outroStart + 0.5, 0.4], [seconds - 1.1, 0.4], [seconds, 0]]
  return { shape, title, scenes, times, titleEnd, outroStart, seconds, captions, sounds, music, voice }
}
