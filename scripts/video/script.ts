/**
 * What a lesson video is made of, and the arithmetic of its timing. Nothing here touches a browser
 * or a file, so it is tested on its own (tests/unit/video-script.test.ts).
 *
 * A video is a list of beats. A beat is a sentence of the narration and what the picture does while
 * it is spoken. The narration is the clock: once it has been recorded, the time of every word is
 * known, and with it the time of every beat, caption and action.
 */

import { phrasesOf, type Phrase, type Word } from '../../shared/captions.ts'

export { phrasesOf, type Phrase, type Word }

/** What is on the screen: the opening question, the title, the lesson itself, the course page, another page (`open`), or the ending. */
export type Scene = 'hook' | 'title' | 'lesson' | 'course' | 'page' | 'outro'

/** Something that happens in the lesson or on another page. Exactly one of the verbs is set. */
export interface Action {
  /** Replace the next gap (`...`) of the step being worked on with this code, typed letter by letter. */
  fill?: string
  /** Press Run, and wait for Python and the step's check. */
  run?: true
  /** Do the next step off camera: its cell appears finished. Use it while the camera is about to move on. */
  skip?: string
  /** Draw a highlighter over this text, in the setup, the code or the output of the step on show. */
  mark?: string
  /** Where to look for `mark`: `cell` (the step on show, the default), `setup` or `text` (the step's explanation). */
  in?: 'cell' | 'setup' | 'text'
  /** Which one, when the text is there more than once: 1 is the first, -1 the last. */
  nth?: number
  /** Move the camera: to the whole page, the setup, the code on show, its explanation, or the end of the lesson. */
  look?: 'page' | 'setup' | 'cell' | 'text' | 'end'

  // On another page of the site (a beat with `open`, and the ones after it). `mark` works there too, for any text.
  // Each takes a CSS selector: the first thing it matches that can be seen.
  /** Draw around something with a pen. */
  ring?: string
  /** Move the pointer to something, without pressing it. */
  point?: string
  /** Press a button, or put the cursor in a field. */
  press?: string
  /** With `press`: go on when this is on the page. The video stands still until then. */
  until?: string
  /** Type into the field that was pressed. */
  type?: string
  /** Go down the page by this many of its pixels until the next action; two numbers are for wide and tall. */
  scroll?: number | [number, number]
  /** Move the camera close to something. */
  zoom?: string

  /** Start when this word of the sentence is spoken. Left out, it starts with the sentence. */
  on?: string
}

export interface PageSetup {
  /** The width of the page in the wide cut, 1160 unless given: a smaller number makes everything larger. */
  width?: number
  /** The height of the page. For one that fills the window whatever its height. */
  height?: number
  /** A notebook to open on the playground first. */
  notebook?: { name: string; content: unknown }
}

export interface PageShot extends PageSetup {
  open: string
}

export interface Beat extends Action {
  /**
   * The sentence. `[pause]`, `[curious]` and the like are directions to the voice and are never
   * shown. `{print()|print}` is shown as the first part and spoken as the second.
   */
  say: string
  scene?: Scene
  /** Show another page of the site from here on. `{name}` in the address is an id of the sample site (sample.ts). */
  open?: string
  /** With `open`, how the page is set up. */
  page?: PageSetup
  /** More than one action in one sentence. */
  do?: Action[]
}

export interface VideoScript {
  /** The lesson that is filmed: the name of its file in /lessons. */
  lesson: string
  /** The words on the title card, in front of "in 60 seconds". */
  title: string
  /** One sentence for the lesson page and for wherever the video is posted. */
  description: string
  /** The opening card: a question in one or two lines, and code that shows the problem. */
  hook: { ask: string[]; code: string; note?: string }
  /** Steps that are done before the camera rolls, by their names in the lesson. */
  before?: string[]
  /** The width of the page in the vertical cut. Give it more than the usual 540 when the code has long lines. */
  phone?: number
  /** The video is about the site, not about its lesson: somebody made up is signed in (sample.ts), with a course and a certificate. */
  sample?: true
  /** The words in the corner of the vertical cut, and the handwriting on the last card, if not the usual ones. */
  corner?: string
  ending?: string
  beats: Beat[]
}

export interface Token {
  /** As it is written in a caption. */
  text: string
  /** The words it is spoken as. */
  spoken: string[]
}

/** The words of a sentence, without the directions to the voice. */
export function tokensOf(say: string): Token[] {
  const tokens: Token[] = []
  for (const m of say.matchAll(/\[[^\]]*\]|\{([^|{}]+)\|([^|{}]+)\}([.,?!:;]*)|(\S+)/g)) {
    if (m[1] !== undefined) tokens.push({ text: m[1].trim() + m[3], spoken: m[2].trim().split(/\s+/) })
    else if (m[4] !== undefined) tokens.push({ text: m[4], spoken: [m[4]] })
  }
  return tokens
}

/** The whole narration, as it is given to the voice. */
export const narrationOf = (script: VideoScript): string => script.beats.map((beat) => beat.say.replace(/\{[^|{}]+\|([^|{}]+)\}/g, '$1').trim()).join(' ')

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const TENS: Record<string, string> = { twenty: '20', thirty: '30', forty: '40', fifty: '50', sixty: '60', seventy: '70', eighty: '80', ninety: '90', hundred: '100' }
/** A word as it is compared: a transcript may write "60" where the script says "sixty". */
export function plain(word: string): string {
  const bare = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const number = NUMBERS.indexOf(bare)
  return number >= 0 ? String(number) : (TENS[bare] ?? bare)
}

/**
 * The time of every word of the script, from the transcript of the narration. The two are matched
 * word by word; a word that the transcript heard differently takes its time from its neighbours.
 * Throws when they differ so much that the recording must be of another text.
 */
export function alignWords(spoken: string[], heard: Word[]): Word[] {
  const words = heard.filter((w) => !/^\[.*\]$/.test(w.text.trim()) && plain(w.text) !== '')
  const a = spoken.map(plain)
  const b = words.map((w) => plain(w.text))
  // The longest common subsequence of the two texts.
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1])
  const times: Array<Word | null> = new Array(a.length).fill(null)
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) {
      times[i] = { text: spoken[i], start: words[j].start, end: words[j].end }
      i++
      j++
    } else if (best[i + 1][j] >= best[i][j + 1]) i++
    else j++
  }
  const missed = times.filter((t) => t === null).length
  if (missed > Math.max(3, a.length * 0.12)) throw new Error(`The recording does not match the script: ${missed} of ${a.length} words were not heard. First: "${spoken[times.indexOf(null)]}".`)
  for (let i = 0; i < times.length; i++) {
    if (times[i]) continue
    let to = i
    while (to < times.length && !times[to]) to++
    const from = times[i - 1]?.end ?? words[0]?.start ?? 0
    const until = times[to]?.start ?? words.at(-1)?.end ?? from
    const share = Math.max(0, until - from) / (to - i)
    for (let k = i; k < to; k++) times[k] = { text: spoken[k], start: from + share * (k - i), end: from + share * (k - i + 1) }
    i = to
  }
  return times as Word[]
}

export interface TimedAction extends Action {
  at: number
}

/** A stretch of the video with one scene on the screen. */
export interface Shot {
  scene: Scene
  start: number
  end: number
  /** For the scene "page": which one. */
  page?: PageShot
}

export interface Plan {
  lesson: string
  title: string
  hook: VideoScript['hook']
  before: string[]
  phone: number
  corner: string
  ending?: string
  seconds: number
  shots: Shot[]
  actions: TimedAction[]
  captions: Phrase[]
  /** When the voice starts and ends. */
  voice: [number, number]
  /** When the words of the title are spoken, for the title card. */
  titleAt: number
}

/** The voice starts this long into the video. */
export const LEAD = 0.5
/** How long one scene takes to fade into the next. */
export const FADE = 0.35
/** The ending stays this long after the last word. */
const TAIL = 1.9

const round = (n: number) => Math.round(n * 1000) / 1000
const IN_LESSON = ['fill', 'run', 'skip', 'mark', 'look'] as const
const ON_PAGE = ['mark', 'ring', 'point', 'press', 'type', 'scroll', 'zoom'] as const
const VERBS = [...new Set([...IN_LESSON, ...ON_PAGE])]

/** When everything happens. `most` is the number of letters that fit in a caption. */
export function planOf(script: VideoScript, heard: Word[], most: number): Plan {
  const beats = script.beats.map((beat) => ({ beat, tokens: tokensOf(beat.say) }))
  const timed = alignWords(beats.flatMap(({ tokens }) => tokens.flatMap((t) => t.spoken)), heard).map((w) => ({ ...w, start: w.start + LEAD, end: w.end + LEAD }))
  let next = 0
  const lines = beats.map(({ beat, tokens }) => ({
    beat,
    words: tokens.map((token): Word => {
      const said = timed.slice(next, (next += token.spoken.length))
      return { text: token.text, start: said[0].start, end: said.at(-1)!.end }
    }),
  }))

  const shots: Shot[] = []
  const actions: TimedAction[] = []
  let scene: Scene = 'hook'
  for (const { beat, words } of lines) {
    if (words.length === 0) throw new Error(`A beat has no words: "${beat.say}"`)
    scene = beat.open ? 'page' : (beat.scene ?? scene)
    const start = shots.length === 0 ? 0 : round(words[0].start - 0.3)
    if (shots.at(-1)?.scene !== scene || beat.open) {
      if (shots.length > 0) shots.at(-1)!.end = start
      shots.push({ scene, start, end: start, ...(beat.open && { page: { open: beat.open, ...beat.page } }) })
    }
    const { say, scene: _scene, open: _open, page: _page, do: more = [], ...first } = beat
    for (const action of [...(VERBS.some((verb) => first[verb] !== undefined) ? [first] : []), ...more]) {
      if (VERBS.filter((verb) => action[verb] !== undefined).length !== 1) throw new Error(`An action needs exactly one of ${VERBS.join(', ')}: "${say}"`)
      if (scene !== 'lesson' && scene !== 'page') throw new Error(`Actions belong to the lesson or to another page: "${say}"`)
      if (!(scene === 'lesson' ? IN_LESSON : ON_PAGE).some((verb) => action[verb] !== undefined)) throw new Error(`That cannot be done ${scene === 'lesson' ? 'in the lesson' : 'on this page'}: "${say}"`)
      const cue = action.on === undefined ? words[0] : words.find((w) => w.text.toLowerCase().replace(/^\W+|\W+$/g, '') === action.on!.toLowerCase())
      if (!cue) throw new Error(`"${action.on}" is not a word of "${say}"`)
      actions.push({ ...action, at: round(cue.start - 0.1) })
    }
  }
  const voice: [number, number] = [round(timed[0].start), round(timed.at(-1)!.end)]
  const seconds = round(voice[1] + TAIL)
  shots.at(-1)!.end = seconds
  actions.sort((a, b) => a.at - b.at)
  const title = lines.find(({ beat }) => beat.scene === 'title')
  return {
    lesson: script.lesson,
    title: script.title,
    hook: script.hook,
    before: script.before ?? [],
    phone: script.phone ?? 540,
    corner: script.corner ?? `${script.title.toLowerCase()} in 60 seconds`,
    ending: script.ending,
    seconds,
    shots,
    actions,
    captions: lines.flatMap(({ words }) => phrasesOf(words, most)),
    voice,
    titleAt: title ? title.words[0].start : 0,
  }
}
