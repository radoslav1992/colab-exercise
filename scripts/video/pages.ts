/**
 * The other pages of the site on the film set (stage.ts): each has a frame of its own, with a camera,
 * a pointer, a highlighter and a pen that draws around things. The page is as tall as everything on it, so that
 * nothing scrolls by itself: the camera goes down the page.
 */
import type { Action, PageShot } from './script.ts'

export interface Hand {
  x: number
  y: number
  press: number
  /** 0 to 1 while the ring of a click spreads. */
  ring: number
}
interface View {
  x: number
  y: number
  s: number
}
type Sound = (name: string, at: number, gain: number, most: number, peak?: boolean) => void

const clamp = (n: number, from = 0, to = 1) => Math.max(from, Math.min(to, n))
const part = (t: number, from: number, long: number) => (long ? clamp((t - from) / long) : t >= from ? 1 : 0)
const inOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const real = (ms: number) => new Promise((done) => setTimeout(done, ms))

export class Page {
  readonly node = Object.assign(document.createElement('section'), { className: 'scene page-shot' })
  private readonly frame = Object.assign(document.createElement('iframe'), { title: 'A page of the site' })
  private readonly marksNode = Object.assign(document.createElement('div'), { className: 'marks' })
  private readonly pen = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  private readonly shot: PageShot
  private readonly tall: boolean
  private readonly sound: Sound
  /** Where the page starts below the bar, and the part of the picture above the captions. */
  private readonly top: number
  private readonly safe: { w: number; h: number }
  private camera: { from: View; to: View; at: number; long: number }
  private pointer: { from: { x: number; y: number }; to: { x: number; y: number }; at: number; long: number } | null = null
  private clicked = -9
  private field: HTMLInputElement | null = null
  private readonly marks: Array<{ text: string; nth: number; at: number; until: number }> = []
  private readonly rings: Array<{ css: string; at: number; until: number }> = []

  constructor(shot: PageShot, tall: boolean, sound: Sound) {
    this.shot = shot
    this.tall = tall
    this.sound = sound
    this.top = tall ? 176 : 0
    this.safe = tall ? { w: 1080, h: 1090 } : { w: 1920, h: 860 }
    const width = tall ? 540 : (shot.width ?? 1160)
    const home = { x: 0, y: 0, s: this.safe.w / width }
    this.camera = { from: home, to: home, at: 0, long: 0 }
    Object.assign(this.frame.style, { width: `${width}px`, height: `${shot.height ?? 5000}px` })
    this.pen.classList.add('pen')
    this.node.append(this.frame, this.marksNode, this.pen)
  }

  get document(): Document {
    return this.frame.contentDocument!
  }

  /** Open the page and wait until it stands still. Done before the camera rolls. */
  async open(): Promise<void> {
    this.frame.src = this.shot.open
    await this.until('the page', () => this.frame.contentDocument?.querySelector('main h1, main .cell'))
    const view = this.frame.contentWindow as Window & typeof globalThis
    view.Element.prototype.scrollIntoView = () => {}
    if (this.shot.notebook) {
      const files = new view.DataTransfer()
      files.items.add(new view.File([JSON.stringify(this.shot.notebook.content)], this.shot.notebook.name, { type: 'application/json' }))
      const input = this.document.querySelector<HTMLInputElement>('input[type=file]')!
      input.files = files.files
      input.dispatchEvent(new view.Event('change', { bubbles: true }))
      await this.until('the notebook', () => this.document.title.startsWith(this.shot.notebook!.name))
    }
    await this.document.fonts.ready
    await real(500)
    // Everything a script points at must be there now, not in the middle of a render.
  }

  private async until(what: string, ready: () => unknown): Promise<void> {
    for (const end = Date.now() + 90_000; !ready(); await real(20)) if (Date.now() > end) throw new Error(`Waited too long for ${what} (${this.shot.open}).`)
  }

  private get(css: string): HTMLElement {
    const all = [...this.document.querySelectorAll<HTMLElement>(css)]
    const found = all.find((node) => node.getClientRects().length > 0)
    if (!found) throw new Error(`Nothing on ${this.shot.open} matches "${css}".`)
    return found
  }

  /** The lines of a text on the page. */
  private lines(text: string, nth: number): DOMRect[] {
    const doc = this.document
    let count = 0
    for (const block of doc.querySelectorAll('main h1, main h2, main h3, main p, main li, main td, main span, main strong, main summary, main a, main pre, main button')) {
      const walker = doc.createTreeWalker(block, NodeFilter.SHOW_TEXT)
      const nodes: Array<{ node: Text; from: number }> = []
      let all = ''
      for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        nodes.push({ node, from: all.length })
        all += node.data.replace(/\s/g, ' ')
      }
      const from = all.indexOf(text)
      if (from < 0 || ++count < nth) continue
      const at = (index: number, end: boolean) => {
        const entry = nodes.filter((n) => (end ? n.from < index : n.from <= index)).at(-1)!
        return [entry.node, index - entry.from] as const
      }
      const range = doc.createRange()
      range.setStart(...at(from, false))
      range.setEnd(...at(from + text.length, true))
      const rows: DOMRect[] = []
      for (const r of [...range.getClientRects()].filter((r) => r.width > 1)) {
        const row = rows.at(-1)
        if (row && Math.abs(row.top - r.top) < r.height / 2) rows[rows.length - 1] = new DOMRect(row.left, Math.min(row.top, r.top), r.right - row.left, Math.max(row.height, r.height))
        else rows.push(r)
      }
      if (rows.length) return rows
    }
    throw new Error(`"${text}" is not on ${this.shot.open}.`)
  }

  private viewAt(t: number): View {
    const { from, to, at, long } = this.camera
    const k = inOut(part(t, at, long))
    return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), s: lerp(from.s, to.s, k) }
  }
  private move(to: View, t: number, long: number): void {
    this.camera = { from: this.viewAt(t), to, at: t, long }
  }
  private pointerAt(t: number) {
    if (!this.pointer) return null
    const { from, to, at, long } = this.pointer
    const k = inOut(part(t, at, long))
    return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) - Math.sin(Math.PI * k) * Math.min(26, Math.hypot(to.x - from.x, to.y - from.y) * 0.12) }
  }
  private pointAt(css: string, t: number, long: number): void {
    const r = this.get(css).getBoundingClientRect()
    const to = { x: r.left + Math.min(r.width * 0.6, r.width - 8), y: r.top + r.height * 0.6 }
    this.pointer = { from: this.pointerAt(t) ?? { x: to.x + 130, y: to.y + 100 }, to, at: t, long }
  }

  /** An action, as in stage.ts: each `yield` is the wish to go on at that moment of the video. */
  async *perform(action: Action & { at: number }, ends: number): AsyncGenerator<number, void, void> {
    let t = action.at
    const until = Math.min(ends + 0.5, t + 2.6)
    if (action.mark !== undefined) {
      this.lines(action.mark, action.nth ?? 1)
      this.marks.push({ text: action.mark, nth: action.nth ?? 1, at: t, until: Math.max(t + 1.4, until) })
      this.sound(`pop${1 + (this.marks.length % 4)}`, t + 0.05, 0.12, 0.5)
    } else if (action.ring !== undefined) {
      this.get(action.ring)
      this.rings.push({ css: action.ring, at: t, until: Math.max(t + 1.5, until) })
      this.sound(`pop${1 + (this.rings.length % 4)}`, t + 0.1, 0.12, 0.5)
    } else if (action.scroll !== undefined) {
      const far = typeof action.scroll === 'number' ? action.scroll : action.scroll[this.tall ? 1 : 0]
      const now = this.viewAt(t)
      this.move({ ...now, y: now.y + far }, t, Math.max(0.6, ends - t + 0.3))
    } else if (action.zoom !== undefined) {
      const r = this.get(action.zoom).getBoundingClientRect()
      const pad = this.tall ? 14 : 30
      const least = this.safe.w / this.frame.clientWidth
      const s = clamp(Math.min(this.safe.w / (r.width + pad * 2), this.safe.h / (r.height + pad * 2)), least, least * 1.7)
      const [w, h] = [this.safe.w / s, this.safe.h / s]
      this.move({ x: clamp(r.left + r.width / 2 - w / 2, 0, this.frame.clientWidth - w), y: Math.max(0, r.height + pad * 2 > h ? r.top - pad : r.top + r.height / 2 - h / 2), s }, t, 0.8)
      this.sound('whoosh4', t + 0.4, 0.08, 3, true)
    } else if (action.point !== undefined) this.pointAt(action.point, t, 0.55)
    else if (action.press !== undefined) {
      this.pointAt(action.press, t, 0.45)
      yield (t += 0.5)
      this.clicked = t
      this.sound('key4', t, 0.13, 0.2)
      const node = this.get(action.press)
      if (node instanceof (this.frame.contentWindow as Window & typeof globalThis).HTMLInputElement) {
        this.field = node
        node.focus()
      } else {
        yield (t += 0.1)
        node.click()
      }
      if (action.until) await this.until(`"${action.until}"`, () => this.document.querySelector(action.until!))
      await real(80)
    } else if (action.type !== undefined) {
      const field = this.field
      if (!field) throw new Error(`Press a field of ${this.shot.open} before typing in it.`)
      const each = clamp((ends - t - 0.3) / action.type.length, 0.03, 0.085)
      let typed = 0
      for (const letter of action.type) {
        field.value += letter
        field.dispatchEvent(new Event('input', { bubbles: true }))
        if (letter !== ' ' && (each > 0.05 || ++typed % 2)) this.sound(`key${1 + (field.value.length % 4)}`, t, 0.14, 0.22)
        yield (t += each)
      }
    }
  }

  /** Put everything where it belongs at `t`. Returns where the pointer is, in the picture. */
  draw(t: number): Hand | null {
    const view = this.viewAt(t)
    const place = (x: number, y: number) => ({ x: (x - view.x) * view.s, y: (y - view.y) * view.s + this.top })
    const origin = place(0, 0)
    this.frame.style.transform = `translate(${origin.x}px, ${origin.y}px) scale(${view.s})`

    this.marksNode.replaceChildren()
    for (const mark of this.marks) {
      if (t < mark.at || t > mark.until) continue
      for (const [i, r] of this.lines(mark.text, mark.nth).entries()) {
        const { x, y } = place(r.left, r.top)
        const node = document.createElement('div')
        node.style.cssText = `left:${x - 7}px;top:${y + 2}px;width:${r.width * view.s + 14}px;height:${r.height * view.s - 2}px;transform:scaleX(${inOut(part(t, mark.at + i * 0.22, 0.38))}) rotate(-.25deg);opacity:${1 - part(t, mark.until - 0.25, 0.25)}`
        this.marksNode.append(node)
      }
    }

    const drawn = this.rings.filter((ring) => t >= ring.at && t <= ring.until).map((ring) => {
      const r = this.get(ring.css).getBoundingClientRect()
      const { x, y } = place(r.left, r.top)
      return `<path pathLength="1" d="${loop(x, y, r.width * view.s, r.height * view.s)}" style="stroke-dashoffset:${1 - inOut(part(t, ring.at, 0.5))};opacity:${1 - part(t, ring.until - 0.25, 0.25)}"/>`
    }).join('')
    if (this.pen.innerHTML !== drawn) this.pen.innerHTML = drawn

    const at = this.pointerAt(t)
    return at && { ...place(at.x, at.y), press: 1 - 0.14 * Math.sin(Math.PI * part(t, this.clicked - 0.05, 0.2)), ring: part(t, this.clicked, 0.42) }
  }
}

/** A box as a pen goes around it: corners not quite square, and the end past the beginning. */
function loop(x: number, y: number, w: number, h: number): string {
  const p = 14
  const [l, t, r, b] = [x - p, y - p, x + w + p, y + h + p]
  const c = Math.min(26, h / 2 + p)
  return `M${l + c * 1.4} ${t + 3} L${r - c} ${t - 3} Q${r + 2} ${t - 2} ${r + 1} ${t + c} L${r - 2} ${b - c} Q${r - 1} ${b + 3} ${r - c} ${b + 1} L${l + c} ${b + 4} Q${l - 3} ${b + 2} ${l - 1} ${b - c} L${l + 2} ${t + c} Q${l + 2} ${t - 4} ${l + c * 2.2} ${t - 5}`
}
