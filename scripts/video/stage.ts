/**
 * The film set. It holds the real lesson in a frame, a camera over it, a pointer, a highlighter,
 * the title cards and the captions, and it draws any moment of the video when asked:
 * `stage.frame(t)` does what is due by then and puts everything where it belongs at `t`.
 *
 * Time is the video's own. Nothing here waits for a clock, so a slow machine makes a slow render
 * and never a late picture, and Python may take as long as it likes: the video stands still while
 * a step runs. The page's own animations are paused and set to the video's time too.
 */
import type { EditorView } from '@codemirror/view'
import { Page } from './pages.ts'
import { FADE, type Action, type Plan, type Scene, type Shot } from './script.ts'

export interface Cue {
  sound: string
  at: number
  gain: number
  most: number
  /** Put the loudest point there, not the start: where a whoosh lands. */
  peak?: boolean
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}
/** The camera: a point of the page, and how much larger than life it is. */
interface View {
  x: number
  y: number
  s: number
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const clamp = (n: number, from = 0, to = 1) => Math.max(from, Math.min(to, n))
const part = (t: number, from: number, long: number) => clamp((t - from) / long)
const out = (k: number) => 1 - (1 - k) ** 3
const inOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
const back = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2

let plan: Plan
let tall = false
/** The part of the picture where the lesson is looked at: above the captions, below the bar. */
let safe: Box = { x: 0, y: 0, w: 0, h: 0 }
const cues: Cue[] = []
const notes: string[] = []
const sound = (name: string, at: number, gain: number, most: number, peak = false) => cues.push({ sound: name, at: Math.round(at * 1000) / 1000, gain, most, ...(peak && { peak }) })

const app = $<HTMLIFrameElement>('app')
const map = $<HTMLIFrameElement>('map')
const doc = () => app.contentDocument!
/** The other pages, by the shot that shows them. */
const pages = new Map<Shot, Page>()
const real = (ms: number) => new Promise((done) => setTimeout(done, ms))

async function until(what: string, ready: () => unknown, ms = 90_000): Promise<void> {
  for (const end = Date.now() + ms; !ready(); await real(20)) if (Date.now() > end) throw new Error(`Waited too long for ${what}.`)
}

// --- The lesson -----------------------------------------------------------------------------------

/** The step on show. It stays after it has passed, until the next one is worked on. */
let shown = ''
const cellOf = (step: string) => doc().querySelector<HTMLElement>(`.work-cell[data-step="${step}"]`)!
const currentStep = () => doc().querySelector<HTMLElement>('.work-cell.is-current')?.dataset.step ?? ''
const editorOf = (step: string): EditorView => {
  const content = cellOf(step).querySelector('.cm-content') as (Element & { cmTile?: { view: EditorView } }) | null
  const view = content?.cmTile?.view
  if (!view) throw new Error('The editor of the step was not found: CodeMirror may have changed.')
  return view
}
const isDone = (step: string) => cellOf(step).classList.contains('is-done')

async function runStep(step: string): Promise<void> {
  const cell = cellOf(step)
  cell.querySelector<HTMLButtonElement>('.step-run')!.click()
  await until(`the step "${step}"`, () => isDone(step) || (!cell.querySelector<HTMLButtonElement>('.step-run')!.disabled && cell.querySelector('.step-feedback')!.textContent !== ''))
  if (!isDone(step)) throw new Error(`The step "${step}" did not pass: ${cell.querySelector('.step-feedback')!.textContent} ${cell.querySelector('.step-outputs')!.textContent}`)
  // Let the page finish drawing what follows from it.
  await real(60)
}

/** Do a step with the lesson's own answer, unseen. */
async function skip(step: string): Promise<void> {
  if (currentStep() !== step) throw new Error(`"${step}" is not the next step of the lesson: that is "${currentStep()}".`)
  const view = editorOf(step)
  const buttons = () => [...doc().querySelectorAll<HTMLButtonElement>('.step.is-current .step-actions button')]
  buttons().find((b) => b.textContent?.includes('Show answer'))!.click()
  const answer = doc().querySelector('.step.is-current .step-answer-code code')!.textContent!
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: answer } })
  await runStep(step)
}

const GAP = /(?<![\w.])\.\.\.(?![\w.])/

/** The rectangles of a text on the page of the lesson, one for each line of it. */
function find(text: string, root: Element, nth = 1): DOMRect[] {
  const editor = root.querySelector('.cm-content')
  const boxes: DOMRect[][] = []
  const spaces = (s: string) => s.replace(/\u00a0/g, ' ')
  const look = (holder: Element, wanted: string): DOMRect[][] => {
    const walker = doc().createTreeWalker(holder, NodeFilter.SHOW_TEXT)
    const nodes: Array<{ node: Text; from: number }> = []
    let all = ''
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      nodes.push({ node, from: all.length })
      all += spaces(node.data)
    }
    const at = (index: number, end: boolean) => {
      const entry = nodes.filter((n) => (end ? n.from < index : n.from <= index)).at(-1)!
      return { node: entry.node, offset: index - entry.from }
    }
    const found: DOMRect[][] = []
    for (let i = all.indexOf(wanted); i >= 0; i = all.indexOf(wanted, i + 1)) {
      const range = doc().createRange()
      const [a, b] = [at(i, false), at(i + wanted.length, true)]
      range.setStart(a.node, a.offset)
      range.setEnd(b.node, b.offset)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0)
      const [left, top, right, bottom] = [Math.min(...rects.map((r) => r.left)), Math.min(...rects.map((r) => r.top)), Math.max(...rects.map((r) => r.right)), Math.max(...rects.map((r) => r.bottom))]
      found.push([new DOMRect(left, top, right - left, bottom - top)])
    }
    return found
  }
  // An editor keeps each line in an element of its own, so a text of several lines is looked for line by line.
  const wanted = text.split('\n').filter((line) => line.trim())
  if (editor) {
    const lines = [...editor.querySelectorAll('.cm-line')]
    lines.forEach((_, i) => {
      const rects = wanted.map((line, j) => (lines[i + j] ? look(lines[i + j], line.trim())[0] : undefined))
      if (rects.every((r) => r !== undefined)) boxes.push(rects.flat() as DOMRect[])
    })
  }
  for (const holder of root.querySelectorAll('.step-outputs, .step-answer-code, .step-text')) if (wanted.length === 1) boxes.push(...look(holder, text))
  const chosen = boxes.at(nth > 0 ? nth - 1 : nth)
  if (!chosen) throw new Error(`"${text}" is not on the page there.`)
  return chosen
}

const rootOf = (place: Action['in']) => (place === 'setup' ? doc().querySelector('.lesson-setup')! : place === 'text' ? doc().querySelector(`.step[data-step="${shown}"]`)! : cellOf(shown))

// --- The camera -----------------------------------------------------------------------------------

let camera: { from: View; to: View; at: number; long: number }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const viewAt = (t: number): View => {
  const k = camera.long ? inOut(part(t, camera.at, camera.long)) : 1
  // Zooming by a steady factor looks steadier than zooming by a steady amount.
  return { x: lerp(camera.from.x, camera.to.x, k), y: lerp(camera.from.y, camera.to.y, k), s: camera.from.s * (camera.to.s / camera.from.s) ** k }
}
const place = (box: Box | DOMRect, view: View): Box => {
  const [x, y] = 'left' in box ? [box.left, box.top] : [box.x, box.y]
  const [w, h] = 'left' in box ? [box.width, box.height] : [box.w, box.h]
  return { x: (x - view.x) * view.s + safe.x + safe.w / 2, y: (y - view.y) * view.s + safe.y + safe.h / 2, w: w * view.s, h: h * view.s }
}

/** What the camera shows for a `look`, as a rectangle of the page. */
function subject(look: NonNullable<Action['look']>): { box: Box; most: number; top?: boolean } {
  const rect = (el: Element): Box => ({ x: el.getBoundingClientRect().left, y: el.getBoundingClientRect().top, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height })
  if (look === 'page') return { box: { x: 0, y: 0, w: app.clientWidth, h: tall ? 545 : 573 }, most: 9, top: true }
  if (look === 'end') return { box: rect(doc().querySelector('.lesson-end')!), most: tall ? 2.1 : 2 }
  if (look === 'text') return { box: rect(doc().querySelector(`.step[data-step="${shown}"]`)!), most: 2 }
  const cell = look === 'setup' ? doc().querySelector('.lesson-setup')! : cellOf(shown)
  const box = rect(cell)
  // As close as the longest line allows: the empty space to the right of the code tells nothing.
  const range = doc().createRange()
  let right = box.x + (tall ? 330 : 420)
  for (const part of cell.querySelectorAll(look === 'setup' ? 'code' : '.cm-content, .step-outputs, .step-feedback')) {
    const walker = doc().createTreeWalker(part, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      range.selectNodeContents(walker.currentNode)
      for (const r of range.getClientRects()) if (r.width > 0) right = Math.max(right, r.right + 30)
    }
  }
  return { box: { ...box, w: Math.min(box.w, right - box.x) }, most: tall ? 2.7 : 2.9 }
}

function framed(look: NonNullable<Action['look']>): View {
  const { box, most, top } = subject(look)
  const pad = top ? 0 : tall ? 14 : 26
  const s = Math.min(most, safe.w / (box.w + pad * 2), look === 'cell' || look === 'setup' ? Math.max(tall ? safe.w / app.clientWidth : 1.75, safe.h / (box.h + pad * 2)) : safe.h / (box.h + pad * 2))
  const half = { w: safe.w / 2 / s, h: safe.h / 2 / s }
  // Never past the edges of the page, and of something too tall for the picture, its last part: that is where things happen.
  // Beside the code there is empty paper on its right, and on its left half a sentence of the explanation: rather the first.
  const middle = look === 'cell' || look === 'setup' ? Math.max(box.x + box.w / 2, box.x - pad / 2 + half.w) : box.x + box.w / 2
  const x = clamp(middle, half.w, Math.max(half.w, app.clientWidth - half.w))
  const y = box.h + pad * 2 > half.h * 2 && !top ? box.y + box.h + pad - half.h : box.y + box.h / 2
  return { x, y: Math.max(half.h, y), s }
}

let looking: NonNullable<Action['look']> = 'page'
function moveCamera(look: NonNullable<Action['look']>, t: number, long = 0.9): void {
  const to = framed(look)
  const now = viewAt(t)
  looking = look
  if (Math.hypot((to.x - now.x) * now.s, (to.y - now.y) * now.s) < 6 && Math.abs(to.s / now.s - 1) < 0.01) return
  camera = { from: now, to, at: t, long }
  if (long > 0) sound('whoosh4', t + long / 2, 0.08, 3, true)
}

// --- Marks and the pointer ------------------------------------------------------------------------

const marks: Array<{ text: string; root: Element; nth: number; at: number; until: number }> = []
/** Where the pointer is: a point of the lesson's page, so that it moves with the camera. */
let pointer: { from: { x: number; y: number }; to: { x: number; y: number }; at: number; long: number } | null = null
let clicked = -9
const pointerAt = (t: number) => {
  if (!pointer) return null
  const k = inOut(part(t, pointer.at, pointer.long))
  const bend = Math.sin(Math.PI * k) * Math.min(26, Math.hypot(pointer.to.x - pointer.from.x, pointer.to.y - pointer.from.y) * 0.12)
  return { x: lerp(pointer.from.x, pointer.to.x, k), y: lerp(pointer.from.y, pointer.to.y, k) - bend }
}
function movePointer(to: { x: number; y: number }, t: number, long: number): void {
  const from = pointerAt(t) ?? { x: to.x + 130, y: to.y + 90 }
  pointer = { from, to, at: t, long }
}

/** Rest the pointer on empty paper, right of the code and below its middle. */
function aside(t: number): void {
  const box = subject('cell').box
  const view = camera.to
  const edge = view.x + (safe.w / 2 - (tall ? 110 : 190)) / view.s
  movePointer({ x: edge, y: Math.min(box.y + box.h * (tall ? 1 : 0.72) + (tall ? 6 : 0), view.y + (safe.h / 2 - 90) / view.s) }, t, 0.45)
}

// --- Actions --------------------------------------------------------------------------------------

/** An action is a script of its own: each `yield` is the wish to go on at that moment of the video. */
async function* perform(action: Action & { at: number }, ends: number): AsyncGenerator<number, void, void> {
  let t = action.at
  if (action.look) {
    if (action.look === 'cell') shown = currentStep() || shown
    moveCamera(action.look, t)
    return
  }
  if (action.mark !== undefined) {
    find(action.mark, rootOf(action.in), action.nth)
    marks.push({ text: action.mark, root: rootOf(action.in), nth: action.nth ?? 1, at: t, until: Math.max(t + 1.3, Math.min(ends, t + 3.4)) })
    sound(`pop${1 + (marks.length % 4)}`, t + 0.05, 0.12, 0.5)
    return
  }
  if (action.skip) return skip(action.skip)
  if (action.fill !== undefined) {
    shown = currentStep()
    if (!shown) throw new Error('Every step of the lesson is done: there is no gap to fill.')
    const view = editorOf(shown)
    const gap = GAP.exec(view.state.doc.toString())
    if (!gap) throw new Error(`The step "${shown}" has no gap left for "${action.fill}".`)
    if (looking !== 'cell' || viewMoved()) moveCamera('cell', t)
    const spot = view.coordsAtPos(gap.index + 1)!
    movePointer({ x: spot.left + 6, y: (spot.top + spot.bottom) / 2 }, t, 0.5)
    yield (t += 0.55)
    clicked = t
    sound('key2', t, 0.11, 0.18)
    view.focus()
    view.dispatch({ selection: { anchor: gap.index, head: gap.index + 3 } })
    yield (t += 0.2)
    // Out of the way of what is typed.
    aside(t)
    yield (t += 0.05)
    // As fast as the sentence asks for, and never faster than can be followed.
    const code = action.fill.replace(/\n/g, `\n${/^ */.exec(view.state.doc.lineAt(gap.index).text)![0]}`)
    const each = clamp((ends - t - 0.35) / code.length, 0.028, 0.095)
    let typed = 0
    view.dispatch({ changes: { from: gap.index, to: gap.index + 3 }, selection: { anchor: gap.index } })
    for (const letter of code) {
      view.dispatch({ changes: { from: gap.index + typed, insert: letter }, selection: { anchor: gap.index + typed + 1 }, userEvent: 'input.type' })
      typed++
      // Not every key of a fast typist can be told apart.
      if (letter !== ' ' && (each > 0.05 || typed % 2)) sound(`key${1 + (typed % 4)}`, t, 0.14, 0.22)
      yield (t += each * (typed % 5 === 0 ? 1.25 : typed % 3 === 0 ? 0.8 : 1))
    }
    return
  }
  // Run.
  const button = cellOf(shown).querySelector('.step-run')!.getBoundingClientRect()
  movePointer({ x: button.left + button.width * 0.62, y: button.top + button.height * 0.6 }, t, 0.4)
  yield (t += 0.45)
  clicked = t
  sound('key4', t, 0.13, 0.2)
  yield (t += 0.12)
  const last = !doc().querySelector('.step.is-todo')
  const step = shown
  await runStep(step)
  sound(last ? 'chime3' : 'chime1', t + 0.05, 0.22, last ? 2 : 1.5)
  editorOf(step).contentDOM.blur()
  ;(doc().activeElement as HTMLElement | null)?.blur()
  moveCamera('cell', t + 0.1, 0.7)
  aside(t + 0.1)
}
/** Whether the camera is on another step than the one shown. */
let framedStep = ''
const viewMoved = () => framedStep !== shown && ((framedStep = shown), true)

let running: AsyncGenerator<number, void, void> | null = null
let resume = 0
let next = 0

/** Do everything that is due by `t`, one action after the other. */
async function direct(t: number): Promise<void> {
  for (;;) {
    if (running) {
      if (resume > t) return
      const step = await running.next()
      if (step.done) running = null
      else resume = step.value
      continue
    }
    const action = plan.actions[next]
    if (!action || action.at > t) return
    if (t - action.at > 0.35) notes.push(`${(t - action.at).toFixed(2)} s late: ${JSON.stringify(action)}`)
    // How long it has: until the next thing that needs the lesson to stand still.
    const ends = plan.actions.slice(next + 1).find((a) => a.at > action.at)?.at ?? plan.shots.find((s) => s.start > action.at)?.start ?? plan.seconds
    next++
    const due = { ...action, at: Math.max(action.at, t - 1 / 30) }
    const shot = plan.shots.find((s) => s.start <= action.at + 0.25 && s.end > action.at + 0.25)
    const page = shot && pages.get(shot)
    running = page ? page.perform(due, ends) : perform(due, ends)
    resume = 0
  }
}

// --- Drawing --------------------------------------------------------------------------------------

/** Animations of the pages in the frames: each starts when it is first seen, and is set to the video's time. */
const born = new WeakMap<Animation, number>()
function animate(t: number): boolean {
  let moving = false
  const seen = [...pages].filter(([shot]) => t >= shot.start - 0.05 && t < shot.end + FADE).map(([, page]) => page.document)
  for (const page of [app.contentDocument, map.contentDocument, ...seen]) {
    for (const animation of page?.getAnimations() ?? []) {
      if (!born.has(animation)) {
        born.set(animation, t)
        animation.pause()
      }
      const at = (t - born.get(animation)!) * 1000
      const end = Number(animation.effect?.getComputedTiming().endTime ?? 0)
      if (at >= end) animation.finish()
      else {
        animation.currentTime = at
        // A blinking caret is looked at five times a second, everything else in every frame.
        moving ||= (animation as CSSAnimation).animationName?.startsWith('cm-blink') !== true
      }
    }
  }
  return moving
}

const show = (el: HTMLElement, k: number, rise = 40, grow = 1) => {
  el.style.opacity = String(clamp(k * 1.6))
  el.style.transform = `translateY(${(1 - out(k)) * rise}px) scale(${grow + (1 - grow) * back(k)})`
}

function drawCards(t: number): void {
  const at = (scene: Scene) => plan.shots.find((s) => s.scene === scene)?.start ?? 0
  const lines = [...$('hook-ask').children] as HTMLElement[]
  const voice = plan.voice[0]
  lines.forEach((line, i) => show(line, part(t, voice - 0.25 + i * 0.75, 0.5)))
  const code = [...$('hook-code').children] as HTMLElement[]
  const until = (plan.shots[0].end - voice) * 0.55
  show($('hook-code'), part(t, 0.15, 0.5), 60)
  code.forEach((line, i) => (line.style.opacity = t >= voice + 0.2 + (until * i) / code.length ? '1' : '0'))
  show($('hook-note'), part(t, voice + until + 0.35, 0.35), 0, 0.6)

  const title = Math.max(at('title') + 0.1, plan.titleAt)
  show($('title-text'), part(t, title - 0.15, 0.4), 30)
  $('title-swipe').style.transform = `scaleX(${inOut(part(t, title + 0.35, 0.55))}) rotate(-0.6deg)`
  show($('title-hand'), part(t, title + 1.05, 0.4), 0, 0.7)

  const outro = at('outro')
  show($('outro-logo'), part(t, outro + 0.05, 0.45), 0, 0.6)
  show($('outro-name'), part(t, outro + 0.25, 0.5))
  show($('outro-line'), part(t, outro + 0.5, 0.5), 24)
  show($('outro-url'), part(t, outro + 0.9, 0.45), 30)
  $('outro-swipe').style.transform = `scaleX(${inOut(part(t, outro + 1.35, 0.55))}) rotate(-0.4deg)`
  show($('outro-hand'), part(t, outro + 1.9, 0.4), 0, 0.7)
}

let drawnCaption = -1
function drawCaption(t: number): void {
  const pill = $('caption')
  const index = plan.captions.findIndex((p) => t >= p.start && t < p.end)
  pill.style.visibility = index < 0 ? 'hidden' : 'visible'
  if (index < 0) return
  const phrase = plan.captions[index]
  if (index !== drawnCaption) {
    drawnCaption = index
    const chip = document.createElement('b')
    pill.replaceChildren(chip, ...phrase.words.map(({ text }) => Object.assign(document.createElement('span'), { textContent: text })))
    pill.style.zoom = '1'
    pill.style.zoom = String(Math.min(1, (innerWidth - 60) / pill.offsetWidth))
  }
  const enter = out(part(t, phrase.start, 0.16))
  pill.style.opacity = String(enter)
  pill.style.transform = `translateY(${(1 - enter) * 18}px)`
  const spans = [...pill.querySelectorAll('span')]
  const now = Math.max(0, phrase.words.filter((w) => t >= w.start - 0.05).length - 1)
  const k = now === 0 ? 1 : out(part(t, phrase.words[now].start - 0.05, 0.13))
  const from = spans[Math.max(0, now - 1)]
  const chip = pill.querySelector('b')!
  chip.style.left = `${lerp(from.offsetLeft, spans[now].offsetLeft, k)}px`
  chip.style.width = `${lerp(from.offsetWidth, spans[now].offsetWidth, k)}px`
  spans.forEach((span, i) => {
    span.style.color = i === (k > 0.5 ? now : now - 1) ? '#14181d' : '#fff'
    span.style.opacity = i <= now ? '1' : '0.62'
  })
}

function drawLesson(t: number): void {
  const view = viewAt(t)
  const origin = place({ x: 0, y: 0, w: 0, h: 0 }, view)
  app.style.transform = `translate(${origin.x}px, ${origin.y}px) scale(${view.s})`
  const holder = $('marks')
  holder.replaceChildren()
  for (const mark of marks) {
    if (t < mark.at || t > mark.until) continue
    const boxes = find(mark.text, mark.root, mark.nth)
    boxes.forEach((rect, i) => {
      const box = place(rect, view)
      const node = document.createElement('div')
      const swipe = inOut(part(t, mark.at + i * 0.22, 0.38))
      node.style.cssText = `left:${box.x - 7}px;top:${box.y + box.h * 0.02}px;width:${box.w + 14}px;height:${box.h * 0.98}px;transform:scaleX(${swipe}) rotate(-.25deg);opacity:${1 - part(t, mark.until - 0.25, 0.25)}`
      holder.append(node)
    })
  }
  const lesson = plan.shots.filter((s) => s.scene === 'lesson')
  const on = pointerAt(t)
  const visible = on !== null && lesson.some((s) => t >= s.start && t < s.end)
  $('pointer').style.opacity = visible ? '1' : '0'
  if (!on) return
  const at = place({ ...on, w: 0, h: 0 }, view)
  const press = 1 - 0.14 * Math.sin(Math.PI * part(t, clicked - 0.05, 0.2))
  $('pointer').style.transform = `translate(${at.x - 12}px, ${at.y - 7}px) scale(${press})`
  const ring = part(t, clicked, 0.42)
  $('ring').style.opacity = visible && ring > 0 && ring < 1 ? String(0.9 * (1 - ring)) : '0'
  $('ring').style.transform = `translate(${at.x}px, ${at.y}px) scale(${0.35 + ring})`
}

/** Pages come in from the side, one over the other, like the leaves of a notebook. */
function drawPages(t: number): void {
  for (const [shot, page] of pages) {
    const on = t >= shot.start && t < shot.end + FADE
    page.node.style.visibility = on ? 'visible' : 'hidden'
    if (!on) continue
    const k = inOut(part(t, shot.start, FADE))
    page.node.style.transform = k < 1 ? `translateX(${(1 - k) * 100}%)` : 'none'
    const hand = page.draw(t)
    if (t >= shot.end) continue
    $('pointer').style.opacity = hand ? String(k) : '0'
    $('ring').style.opacity = hand && hand.ring > 0 && hand.ring < 1 ? String(0.9 * (1 - hand.ring)) : '0'
    if (!hand) continue
    $('pointer').style.transform = `translate(${hand.x - 12}px, ${hand.y - 7}px) scale(${hand.press})`
    $('ring').style.transform = `translate(${hand.x}px, ${hand.y}px) scale(${0.35 + hand.ring})`
  }
}

let mapReady = false
async function drawCourse(t: number): Promise<void> {
  const shot = plan.shots.find((s) => s.scene === 'course')
  if (!shot || t < shot.start - 0.1) return
  if (!mapReady) {
    // Opened only now, so that it shows the lesson that was just done.
    map.src = '/learn'
    await until('the course page', () => map.contentDocument?.querySelector('.lesson-card, .track, main h1'))
    await map.contentDocument!.fonts.ready
    await real(400)
    mapReady = true
  }
  const scale = tall ? 2 : 1.5
  const top = tall ? 176 : 0
  const most = map.contentDocument!.documentElement.scrollHeight * scale - innerHeight
  const far = Math.min(most, tall ? 2300 : 1500)
  // A look at the top first, then down the page.
  const k = inOut(part(t, shot.start + 0.7, Math.max(2, shot.end - shot.start - 0.6)))
  map.style.transform = `translate(0, ${top - far * k}px) scale(${scale})`
}

let last = ''
/** Draw the moment `t`. Resolves to whether the picture may have changed since the last one. */
async function frame(t: number): Promise<{ changed: boolean; notes: string[] }> {
  await direct(t)
  await drawCourse(t)
  const moving = animate(t)
  for (const scene of ['hook', 'title', 'lesson', 'course', 'outro'] as const) {
    const shots = plan.shots.filter((s) => s.scene === scene)
    // The scenes lie on each other in the order they come: one fades in over the one before.
    let opacity = 0
    for (const shot of shots) if (t >= shot.start && t < shot.end + FADE) opacity = plan.shots[0] === shot ? 1 : inOut(part(t, shot.start, FADE))
    const node = $(scene)
    node.style.visibility = opacity > 0 ? 'visible' : 'hidden'
    node.style.opacity = String(opacity)
    // The scene that came last lies on top.
    node.style.zIndex = String(Math.max(0, ...plan.shots.map((s, i) => (s.scene === scene && t >= s.start ? i + 1 : 0))))
  }
  drawCards(t)
  drawLesson(t)
  drawPages(t)
  drawCaption(t)
  const cardOn = plan.shots.some((s) => ['hook', 'title'].includes(s.scene) && t >= s.start && t < s.end)
  $('corner').style.opacity = cardOn ? '1' : '0'
  const caret = Math.floor(t * 5)
  const state = [...document.querySelectorAll<HTMLElement>('#stage *')].map((n) => n.getAttribute('style') ?? '').join('|') + $('caption').textContent + caret + doc().body.textContent!.length + [...pages].map(([shot, page]) => (t >= shot.start && t < shot.end + FADE ? page.document.body.innerHTML.length : 0)).join()
  const changed = moving || state !== last
  last = state
  return { changed, notes: notes.splice(0) }
}

/** Colour a few lines of Python for the opening card, as the site's editor would. */
function colour(line: string): Node[] {
  const rules: Array<[RegExp, string]> = [[/^("[^"]*"|'[^']*')/, 'string'], [/^(while|for|in|if|return|def|True|False|import)\b/, 'keyword'], [/^\d+/, 'number'], [/^#.*/, 'comment']]
  const nodes: Node[] = []
  for (let rest = line; rest; ) {
    const rule = rules.find(([re]) => re.test(rest))
    const text = rule ? rule[0].exec(rest)![0] : /^(\w+|\W)/.exec(rest)![0]
    const node = Object.assign(document.createElement('i'), { textContent: text })
    if (rule) node.style.color = `var(--tok-${rule[1]})`
    nodes.push(node)
    rest = rest.slice(text.length)
  }
  return nodes
}

async function load(given: Plan, storage: Record<string, string> = {}): Promise<void> {
  plan = given
  tall = innerHeight > innerWidth
  document.documentElement.classList.toggle('tall', tall)
  safe = tall ? { x: 0, y: 176, w: 1080, h: 1090 } : { x: 0, y: 0, w: 1920, h: 860 }
  const line = (text: string, nodes: Node[] = [document.createTextNode(text)]) => {
    const span = document.createElement('span')
    span.append(...nodes)
    return span
  }
  $('hook-ask').replaceChildren(...plan.hook.ask.map((text) => line(text)))
  $('hook-code').replaceChildren(...plan.hook.code.split('\n').map((text) => line(text, colour(text || ' '))))
  $('hook-note').textContent = plan.hook.note ?? ''
  $('title-text').textContent = plan.title
  $('bar-title').textContent = plan.corner
  if (plan.ending) $('outro-hand').textContent = plan.ending

  // The lesson, on a page so tall that nothing in it has to scroll: the camera moves instead.
  const css = tall ? { w: plan.phone, h: 9000 } : { w: 1280, h: 4200 }
  for (const [node, height] of [[app, css.h], [map, tall ? 7000 : 4200]] as const) Object.assign(node.style, { width: `${node === map && tall ? 540 : css.w}px`, height: `${height}px` })
  localStorage.clear()
  for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
  app.src = `/lesson/${plan.lesson}`
  await until('the lesson', () => app.contentDocument?.querySelector('.work-cell.is-current .cm-content'))
  const view = app.contentWindow as Window & typeof globalThis
  // The camera does the scrolling.
  view.Element.prototype.scrollIntoView = () => {}
  view.Element.prototype.scrollTo = () => {}
  view.scrollTo = () => {}
  // On a phone the code is the last thing on the page: nothing of the page's end, only paper under it.
  const dress = doc().createElement('style')
  dress.textContent = `.lesson-foot, .lesson-video, .site-footer { display: none !important } ${tall ? 'body, .lesson-work { background: #fff !important; box-shadow: none !important }' : ''}`
  doc().head.append(dress)
  await Promise.all([document.fonts.ready, doc().fonts.ready])
  await Promise.all(['600 78px Caveat', '640 100px Fraunces', '500 40px "JetBrains Mono Variable"', '700 50px "Inter Variable"'].map((font) => document.fonts.load(font)))
  for (const step of plan.before) await skip(step)
  for (const [i, shot] of plan.shots.entries()) {
    if (!shot.page) continue
    const page = new Page(shot.page, tall, sound)
    pages.set(shot, page)
    page.node.style.zIndex = String(i + 1)
    $('course').after(page.node)
    await page.open()
  }
  shown = currentStep()
  camera = { from: { x: 0, y: 0, s: 1 }, to: { x: 0, y: 0, s: 1 }, at: 0, long: 0 }
  const first = plan.actions[0]?.look ?? 'cell'
  camera.from = camera.to = framed(first)
  looking = first
  framedStep = shown

  // Sounds of the cards and of the cuts.
  plan.shots.forEach((shot, i) => i > 0 && (shot.page && plan.shots[i - 1].page ? sound('whoosh4', shot.start + FADE / 2, 0.2, 3, true) : sound('whoosh1', shot.start + FADE / 2, 0.26, 3, true)))
  const lines = plan.hook.code.split('\n').length
  const until55 = (plan.shots[0].end - plan.voice[0]) * 0.55
  for (let i = 0; i < lines; i++) sound(`key${1 + (i % 4)}`, plan.voice[0] + 0.2 + (until55 * i) / lines, 0.11, 0.22)
  sound('pop2', plan.titleAt + 1.1, 0.16, 0.5)
  const outro = plan.shots.find((s) => s.scene === 'outro')
  if (outro) {
    sound('pop1', outro.start + 0.95, 0.18, 0.5)
    sound('pop3', outro.start + 1.95, 0.12, 0.5)
  }
}

export interface Stage {
  load(plan: Plan, storage?: Record<string, string>): Promise<void>
  frame(t: number): Promise<{ changed: boolean; notes: string[] }>
  cues(): Cue[]
}
declare global {
  interface Window {
    stage: Stage
  }
}
window.stage = { load, frame, cues: () => cues }
