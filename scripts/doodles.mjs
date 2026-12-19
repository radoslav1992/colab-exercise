// Draws the doodles of the site: `node scripts/doodles.mjs` writes src/doodles/*.svg, which are
// committed. Nothing is drawn in the browser. The drawings come from simple geometry that
// rough.js (https://roughjs.com, MIT) wobbles like a hand would; every doodle has fixed seeds, so
// running the script again gives the same files.
//
// One pen everywhere: 2 px, round caps, ink = currentColor. Accents are classes that the style
// sheet colours (src/base.css), so the doodles follow the light and the dark theme:
//   dy / fy   highlighter yellow (stroke / flat fill)       db / fb   ballpoint blue
//   dr / fr   the teacher's red pen                         dg / fg   green, "check passed"
//   fk        filled with ink                               dt        handwriting (Caveat)
// A doodle is drawn at the size it is shown, so one unit is one CSS pixel.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import rough from 'roughjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** DOODLES_OUT=folder writes everything there instead (the tests compare it with the committed files). */
const out = process.env.DOODLES_OUT ?? join(root, 'src', 'doodles')
const gen = rough.generator()

/** A small deterministic random generator (mulberry32) for the places where the script itself scatters points. */
function random(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (n) => String(Math.round(n * 10) / 10)

/** rough.js writes "M1 2 C3 4, 5 6, 7 8"; the same path without the spaces it does not need. */
function compact(d) {
  return d
    .replace(/,/g, '')
    .replace(/\s*([MCLQZ])\s*/g, '$1')
    .replace(/ -/g, '-')
    .trim()
}

class Doodle {
  constructor(name, width, height, seed, options = {}) {
    this.name = name
    this.width = width
    this.height = height
    this.seed = seed * 1000
    this.parts = []
    this.roughness = options.roughness ?? 1
    this.pen = options.pen ?? 2
    /** Stretched ornaments (underline, swash) keep their pen width whatever their size. */
    this.stretch = options.stretch === true
  }

  options(o = {}) {
    this.seed += 1
    return {
      seed: this.seed,
      roughness: o.roughness ?? this.roughness,
      bowing: o.bowing ?? 1,
      disableMultiStroke: o.double !== true,
      preserveVertices: true,
      fixedDecimalPlaceDigits: 1,
      maxRandomnessOffset: o.wobble ?? 1.6,
      curveStepCount: 7,
    }
  }

  emit(drawable, o = {}) {
    for (const set of drawable.sets) {
      if (set.type !== 'path') continue
      const attributes = [`d="${compact(gen.opsToPath(set, 1))}"`]
      if (o.cls) attributes.push(`class="${o.cls}"`)
      if (o.width && o.width !== this.pen) attributes.push(`stroke-width="${o.width}"`)
      if (o.dash) attributes.push(`stroke-dasharray="${o.dash}"`)
      if (o.shift) attributes.push(`transform="translate(${o.shift[0]} ${o.shift[1]})"`)
      this.parts.push(`<path ${attributes.join(' ')}/>`)
    }
    return this
  }

  line(x1, y1, x2, y2, o = {}) {
    return this.emit(gen.line(x1, y1, x2, y2, this.options(o)), o)
  }

  /** A smooth line through the points. */
  curve(points, o = {}) {
    return this.emit(gen.curve(points, this.options(o)), o)
  }

  /** Straight lines from point to point; `close` joins the last to the first. */
  poly(points, o = {}) {
    if (o.close !== false) return this.emit(gen.polygon(points, this.options(o)), o)
    return this.emit(gen.linearPath(points, this.options(o)), o)
  }

  rect(x, y, w, h, o = {}) {
    return this.emit(gen.rectangle(x, y, w, h, this.options(o)), o)
  }

  ellipse(cx, cy, w, h, o = {}) {
    return this.emit(gen.ellipse(cx, cy, w, h, this.options({ ...o, roughness: o.roughness ?? this.roughness * 0.8 })), o)
  }

  /** Part of a circle, from one angle to another (radians, clockwise from the right). */
  arc(cx, cy, r, from, to, o = {}) {
    const points = []
    const steps = Math.max(4, Math.round((Math.abs(to - from) * r) / 9))
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
    }
    return this.curve(points, o)
  }

  /** An SVG path as it is written (for shapes that need exact corners), wobbled a little. */
  path(d, o = {}) {
    return this.emit(gen.path(d, this.options(o)), o)
  }

  /** A flat patch of colour behind a shape, a little off-register like a quick marker fill. */
  fill(points, cls = 'fy', shift = [2.5, 2.5]) {
    const d = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${round(x + shift[0])} ${round(y + shift[1])}`).join('') + 'Z'
    this.parts.push(`<path d="${d}" class="${cls}"/>`)
    return this
  }

  fillRect(x, y, w, h, cls = 'fy', shift = [2.5, 2.5]) {
    return this.fill(
      [
        [x, y + 1],
        [x + w, y],
        [x + w - 1, y + h],
        [x + 1, y + h - 1],
      ],
      cls,
      shift,
    )
  }

  dot(x, y, r = 1.7, cls = 'fk') {
    this.parts.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${r}" class="${cls}"/>`)
    return this
  }

  /** Many dots at once, as one path: each dot is a stroke with no length and a round end. */
  dots(points, size = 3) {
    const d = points.map(([x, y]) => `M${round(x)} ${round(y)}h.1`).join('')
    this.parts.push(`<path d="${d}" stroke-width="${size}"/>`)
    return this
  }

  /** Handwriting. The text is decoration: everything it says is also said in the page next to the doodle. */
  text(x, y, value, o = {}) {
    const attributes = [`x="${x}"`, `y="${y}"`, `font-size="${o.size ?? 22}"`, `class="${['dt', o.cls].filter(Boolean).join(' ')}"`]
    if (o.anchor) attributes.push(`text-anchor="${o.anchor}"`)
    if (o.rotate) attributes.push(`transform="rotate(${o.rotate} ${x} ${y})"`)
    this.parts.push(`<text ${attributes.join(' ')}>${value.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`)
    return this
  }

  /** A line through the points that ends in an arrow head. */
  arrow(points, o = {}) {
    this.curve(points, o)
    const [x2, y2] = points[points.length - 1]
    const [x1, y1] = points[points.length - 2]
    const angle = Math.atan2(y2 - y1, x2 - x1)
    const size = o.head ?? 8
    for (const turn of [2.55, -2.55]) {
      this.line(x2, y2, x2 + size * Math.cos(angle + turn), y2 + size * Math.sin(angle + turn), { ...o, roughness: 0.5 })
    }
    return this
  }

  svg() {
    const stretch = this.stretch ? ' preserveAspectRatio="none"' : ''
    const head = `<svg xmlns="http://www.w3.org/2000/svg" class="doodle doodle-${this.name}" viewBox="0 0 ${this.width} ${this.height}" width="${this.width}" height="${this.height}"${stretch} fill="none" stroke="currentColor" stroke-width="${this.pen}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">`
    return `${head}${this.parts.join('')}</svg>\n`
  }
}

const doodles = []
function draw(name, width, height, seed, options, body) {
  if (typeof options === 'function') [options, body] = [{}, options]
  const d = new Doodle(name, width, height, seed, options)
  body(d)
  doodles.push(d)
}

// --- The five topics --------------------------------------------------------------------------------

// Speech to text: a waveform turns into written words.
draw('speech-to-text', 240, 120, 11, (d) => {
  const heights = [5, 12, 22, 15, 30, 19, 9, 25, 34, 17, 8, 21, 12, 5]
  heights.forEach((h, i) => d.line(14 + i * 6.6, 58 - h, 14 + i * 6.6, 58 + h, { cls: 'db', roughness: 0.6, width: 2.4 }))
  d.arrow(
    [
      [110, 60],
      [121, 57],
      [133, 59],
    ],
    { roughness: 0.6 },
  )
  d.line(146, 51, 205, 49, { cls: 'dy', width: 15, roughness: 0.8 })
  d.text(146, 56, 'ask not', { size: 25 })
  d.text(146, 88, 'what your…', { size: 25 })
  d.line(144, 64, 228, 62, { width: 1.2, roughness: 0.5 })
  d.line(144, 96, 230, 95, { width: 1.2, roughness: 0.5 })
})

// Text to speech: a speech bubble turns into sound waves from a speaker.
draw('text-to-speech', 240, 120, 23, (d) => {
  const bubble = [
    [14, 22],
    [100, 20],
    [102, 74],
    [50, 76],
    [30, 94],
    [32, 76],
    [13, 75],
  ]
  d.fill(bubble, 'fy', [3, 3])
  d.poly(bubble, { double: true, roughness: 0.9 })
  d.text(57, 57, 'Hello!', { size: 27, anchor: 'middle' })
  d.arrow(
    [
      [112, 50],
      [123, 47],
      [135, 50],
    ],
    { roughness: 0.6 },
  )
  d.poly(
    [
      [146, 40],
      [158, 40],
      [178, 24],
      [179, 80],
      [158, 64],
      [146, 64],
    ],
    { double: true, roughness: 0.8 },
  )
  d.line(158, 41, 158, 63, { roughness: 0.5 })
  for (const [r, width] of [
    [13, 2.2],
    [25, 2.2],
    [37, 2.2],
  ]) {
    d.arc(182, 52, r, -0.85, 0.85, { cls: 'db', width, roughness: 0.6 })
  }
})

// Language model: a row of token boxes, and the probabilities of the next token as bars.
draw('language-model', 240, 132, 31, (d) => {
  const tokens = [
    ['The', 10, 40],
    ['cat', 56, 40],
    ['sat', 102, 40],
  ]
  for (const [word, x, w] of tokens) {
    d.rect(x, 10, w, 28, { roughness: 0.8 })
    d.text(x + w / 2, 30, word, { size: 22, anchor: 'middle' })
  }
  d.fillRect(148, 10, 34, 28, 'fy', [2.5, 2.5])
  d.rect(148, 10, 34, 28, { roughness: 0.8, dash: '5 5' })
  d.text(165, 31, '?', { size: 26, anchor: 'middle' })
  d.arrow(
    [
      [190, 26],
      [212, 36],
      [206, 62],
      [190, 72],
    ],
    { roughness: 0.5 },
  )
  const bars = [
    ['on', 112],
    ['down', 62],
    ['up', 30],
  ]
  bars.forEach(([word, w], i) => {
    const y = 62 + i * 23
    d.text(58, y + 12, word, { size: 21, anchor: 'end' })
    if (i === 0) d.fillRect(66, y, w, 13, 'fb', [0, 0])
    d.rect(66, y, w, 13, { roughness: 0.7, cls: i === 0 ? '' : '' })
  })
  d.line(66, 56, 66, 128, { roughness: 0.5, width: 1.4 })
})

// Attention: a sentence, and arcs of different weight from one word to the others.
draw('attention', 240, 120, 47, (d) => {
  const words = [
    ['the', 22],
    ['cat', 64],
    ['sat', 106],
    ['on', 142],
    ['the', 176],
    ['mat', 216],
  ]
  d.line(92, 97, 121, 96, { cls: 'dy', width: 15, roughness: 0.8 })
  for (const [word, x] of words) d.text(x, 104, word, { size: 25, anchor: 'middle' })
  const arcs = [
    [106, 64, 4.2],
    [106, 216, 2.6],
    [106, 22, 1.3],
    [106, 142, 1.3],
  ]
  for (const [from, to, width] of arcs) {
    const middle = (from + to) / 2
    const reach = Math.abs(to - from) / 2
    const height = 14 + reach * 0.62
    const points = []
    for (let i = 0; i <= 8; i++) {
      const a = (Math.PI * i) / 8
      points.push([middle + (from < to ? -1 : 1) * reach * Math.cos(a), 80 - height * Math.sin(a)])
    }
    d.curve(points, { cls: 'db', width, roughness: 0.35 })
    d.dot(to, 81, width > 2 ? 2.8 : 2.1, 'fb')
  }
})

// Diffusion: a few frames from noise to a clear shape.
draw('diffusion', 240, 96, 59, (d) => {
  const next = random(5)
  const size = 46
  const xs = [6, 67, 128, 189]
  const star = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? 18 : 7.8
    star.push([r * Math.cos(a), r * Math.sin(a) + 1])
  }
  // Points along the outline of the star, and a random start for each of them.
  const targets = []
  for (let i = 0; i < 30; i++) {
    const a = star[Math.floor(i / 3)]
    const b = star[(Math.floor(i / 3) + 1) % 10]
    const t = (i % 3) / 3
    targets.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  const starts = targets.map(() => [(next() - 0.5) * 36, (next() - 0.5) * 36])
  const frames = [
    [0, 0],
    [0.62, 2.2],
    [1, 0.7],
  ]
  xs.forEach((x, k) => {
    const y = 22
    const cx = x + size / 2
    const cy = y + size / 2
    if (k === 3) d.fill(star.map(([px, py]) => [cx + px, cy + py]), 'fy', [2, 2])
    d.rect(x, y, size, size, { roughness: 0.7, width: 1.5 })
    if (k < 3) {
      const [t, noise] = frames[k]
      d.dots(
        targets.map((target, i) => [
          cx + starts[i][0] + (target[0] - starts[i][0]) * t + (next() - 0.5) * noise * 2,
          cy + starts[i][1] + (target[1] - starts[i][1]) * t + (next() - 0.5) * noise * 2,
        ]),
      )
      d.arrow(
        [
          [x + size + 4, cy],
          [x + size + 12, cy],
        ],
        { roughness: 0.3, head: 4.5, width: 1.5 },
      )
    } else {
      d.poly(star.map(([px, py]) => [cx + px, cy + py]), { roughness: 0.6 })
    }
  })
  d.text(xs[0] + size / 2, 90, 'noise', { size: 20, anchor: 'middle' })
  d.text(xs[3] + size / 2, 90, 'a star', { size: 20, anchor: 'middle' })
})

// --- How it works for a teacher ---------------------------------------------------------------------

// A notebook file.
draw('file', 120, 110, 61, (d) => {
  const page = [
    [28, 8],
    [70, 8],
    [90, 28],
    [90, 102],
    [28, 102],
  ]
  d.fill(page, 'fy', [3, 3])
  d.poly(page, { double: true, roughness: 0.8 })
  d.poly(
    [
      [70, 8],
      [70, 28],
      [90, 28],
    ],
    { close: false, roughness: 0.6 },
  )
  d.line(38, 40, 76, 40, { roughness: 0.5, width: 1.6 })
  d.line(38, 50, 66, 50, { roughness: 0.5, width: 1.6 })
  d.rect(38, 60, 43, 16, { roughness: 0.6, cls: 'db', width: 1.6 })
  d.poly(
    [
      [43, 64],
      [43, 72],
      [50, 68],
    ],
    { roughness: 0.3, cls: 'db', width: 1.6 },
  )
  d.text(59, 96, '.ipynb', { size: 20, anchor: 'middle' })
  d.line(104, 14, 104, 26, { roughness: 0.4, width: 1.6 })
  d.line(98, 20, 110, 20, { roughness: 0.4, width: 1.6 })
  d.line(12, 78, 12, 86, { roughness: 0.4, width: 1.6 })
  d.line(8, 82, 16, 82, { roughness: 0.4, width: 1.6 })
})

// A join code on a ticket.
draw('join-code', 120, 110, 67, (d) => {
  const ticket = [
    [8, 44],
    [110, 34],
    [114, 72],
    [12, 82],
  ]
  d.fill(ticket, 'fy', [3, 3])
  d.poly(ticket, { roughness: 0.8, dash: '6 6' })
  d.text(61, 66, 'K7QM-2XPA', { size: 23, anchor: 'middle', rotate: -5.5 })
  for (const [x1, y1, x2, y2] of [
    [48, 24, 44, 12],
    [62, 22, 63, 9],
    [76, 21, 82, 10],
  ]) {
    d.line(x1, y1, x2, y2, { roughness: 0.4, cls: 'db', width: 1.8 })
  }
})

// A laptop with the notebook open.
draw('laptop', 120, 110, 71, (d) => {
  d.fillRect(22, 18, 76, 54, 'fy', [3, 3])
  d.rect(22, 18, 76, 54, { double: true, roughness: 0.8 })
  d.poly(
    [
      [16, 76],
      [104, 76],
      [114, 92],
      [6, 92],
    ],
    { double: true, roughness: 0.8 },
  )
  d.line(48, 86, 72, 86, { roughness: 0.4, width: 1.6 })
  d.line(31, 29, 62, 29, { roughness: 0.4, cls: 'db', width: 1.8 })
  d.line(31, 38, 78, 38, { roughness: 0.4, cls: 'db', width: 1.8 })
  d.line(31, 47, 54, 47, { roughness: 0.4, cls: 'db', width: 1.8 })
  d.poly(
    [
      [31, 59],
      [36, 64],
      [45, 54],
    ],
    { close: false, roughness: 0.4, cls: 'dg', width: 2.4 },
  )
  d.line(52, 60, 88, 60, { roughness: 0.4, cls: 'dg', width: 2.4 })
})

// A paper plane: handing in.
draw('plane', 120, 110, 73, (d) => {
  const a = [22, 46]
  const b = [110, 16]
  const c = [70, 90]
  const fold = [56, 60]
  d.fill([a, b, fold], 'fy', [2, 3])
  d.poly([a, b, c, fold], { double: true, roughness: 0.7 })
  d.line(fold[0], fold[1], b[0], b[1], { roughness: 0.5 })
  d.line(fold[0], fold[1], 58, 80, { roughness: 0.4 })
  d.line(58, 80, c[0] - 4, c[1] - 12, { roughness: 0.4 })
  d.curve(
    [
      [6, 98],
      [18, 86],
      [30, 90],
      [28, 100],
      [18, 98],
      [24, 82],
      [42, 72],
    ],
    { roughness: 0.4, dash: '3 6', width: 1.8 },
  )
})

// The grade, in red pen.
draw('grade', 120, 110, 79, (d) => {
  d.text(52, 62, '8.5/10', { size: 34, anchor: 'middle', rotate: -7, cls: 'tr' })
  d.ellipse(53, 50, 92, 50, { cls: 'dr', double: true, roughness: 1.6 })
  d.poly(
    [
      [72, 88],
      [82, 100],
      [108, 68],
    ],
    { close: false, cls: 'dr', roughness: 0.6, width: 3 },
  )
})

// --- Ornaments ---------------------------------------------------------------------------------------

draw('squiggle', 200, 12, 83, { stretch: true }, (d) => {
  const points = []
  for (let i = 0; i <= 12; i++) points.push([4 + i * 16, i % 2 === 0 ? 8 : 4])
  d.curve(points, { roughness: 0.5 })
})

draw('underline', 200, 12, 85, { stretch: true }, (d) => {
  d.curve(
    [
      [3, 7],
      [60, 4],
      [130, 5],
      [197, 3],
    ],
    { roughness: 0.6 },
  )
  d.curve(
    [
      [22, 10],
      [90, 8],
      [176, 8],
    ],
    { roughness: 0.6 },
  )
})

// The highlighter: three passes of a broad marker.
draw('swash', 200, 40, 89, { stretch: true, pen: 15 }, (d) => {
  d.line(10, 12, 190, 10, { cls: 'dy', roughness: 1.2 })
  d.line(8, 21, 193, 20, { cls: 'dy', roughness: 1.2 })
  d.line(13, 30, 187, 30, { cls: 'dy', roughness: 1.2 })
})

// The arrows of the hero. Each starts at a handwritten note and ends at what the note is about
// (the places are set in src/landing.css): 1 comes down the left margin to the code cell, 2 loops
// in from the right to the output, 3 comes up from below to "Check passed".
draw('arrow-1', 64, 190, 97, (d) => {
  d.arrow(
    [
      [56, 8],
      [30, 16],
      [13, 52],
      [9, 112],
      [20, 156],
      [50, 176],
    ],
    { roughness: 0.4, head: 10 },
  )
})

draw('arrow-2', 80, 64, 101, (d) => {
  d.arrow(
    [
      [66, 6],
      [68, 26],
      [52, 38],
      [40, 30],
      [48, 20],
      [58, 30],
      [44, 48],
      [8, 50],
    ],
    { roughness: 0.3, head: 10 },
  )
})

draw('arrow-3', 70, 64, 103, (d) => {
  d.arrow(
    [
      [62, 54],
      [40, 52],
      [22, 36],
      [14, 8],
    ],
    { roughness: 0.4, head: 10 },
  )
})

// A short arrow that points up, for the notes under the mock on narrow screens.
draw('arrow-short', 30, 30, 105, (d) => {
  d.arrow(
    [
      [8, 26],
      [10, 15],
      [18, 6],
    ],
    { roughness: 0.4, head: 7 },
  )
})

draw('sparkle', 40, 40, 107, (d) => {
  const star = 'M20 4 C21 14 26 19 36 20 C26 21 21 26 20 36 C19 26 14 21 4 20 C14 19 19 14 20 4 Z'
  d.parts.push(`<path d="M22 6C23 16 28 21 38 22C28 23 23 28 22 38C21 28 16 23 6 22C16 21 21 16 22 6Z" class="fy"/>`)
  d.path(star, { roughness: 0.5 })
})

draw('circle', 120, 56, 109, { stretch: true }, (d) => {
  d.ellipse(60, 28, 108, 44, { double: true, roughness: 1.5 })
})

draw('tick', 32, 28, 113, (d) => {
  d.poly(
    [
      [5, 15],
      [12, 23],
      [27, 5],
    ],
    { close: false, roughness: 0.5, width: 3 },
  )
})

// The brand mark of Mind to Code: a thought (the bubble and its two dots) that has become a line of
// code (the prompt and the cursor). It is drawn exactly, not by hand: a mark has to stay the same at 16 pixels.
draw('mark', 32, 32, 127, { pen: 2.4 }, (d) => {
  d.parts.push('<path d="M7.5 0H24.5Q32 0 32 7.5V24.5Q32 32 24.5 32H7.5Q0 32 0 24.5V7.5Q0 0 7.5 0Z" class="fb"/>')
  d.parts.push('<path d="M9.5 6H22.5Q27 6 27 10.5V16.5Q27 21 22.5 21H9.5Q5 21 5 16.5V10.5Q5 6 9.5 6Z" class="fw"/>')
  d.parts.push('<circle cx="10.4" cy="24.6" r="2" class="fy"/>')
  d.parts.push('<circle cx="6.6" cy="27.6" r="1.2" class="fy"/>')
  d.parts.push('<path d="M10 10.2L13.6 13.5L10 16.8M16.4 16.8H22" class="db"/>')
})

// --- Moments in the app -----------------------------------------------------------------------------

// No courses yet: an open notebook with nothing in it, and a pencil.
draw('no-courses', 200, 140, 131, (d) => {
  const right = [
    [100, 34],
    [130, 26],
    [168, 30],
    [170, 100],
    [132, 96],
    [100, 106],
  ]
  d.fill(right, 'fy', [3, 3])
  d.path('M100 36 C86 26 56 24 30 30 L30 100 C56 94 86 96 100 106', { double: true, roughness: 0.6 })
  d.path('M100 36 C114 26 144 24 170 30 L170 100 C144 94 114 96 100 106', { double: true, roughness: 0.6 })
  d.line(100, 37, 100, 105, { roughness: 0.5 })
  d.path('M30 100 L31 108 C56 102 86 104 100 114 C114 104 144 102 169 108 L170 100', { roughness: 0.5, width: 1.6 })
  d.line(44, 46, 86, 44, { roughness: 0.5, width: 1.3, dash: '2 6' })
  d.line(44, 60, 86, 58, { roughness: 0.5, width: 1.3, dash: '2 6' })
  d.line(44, 74, 86, 72, { roughness: 0.5, width: 1.3, dash: '2 6' })
  // The pencil
  d.poly(
    [
      [140, 122],
      [178, 76],
      [186, 82],
      [148, 128],
    ],
    { roughness: 0.5 },
  )
  d.poly(
    [
      [140, 122],
      [136, 134],
      [148, 128],
    ],
    { close: false, roughness: 0.4 },
  )
  d.line(173, 82, 181, 88, { roughness: 0.3, cls: 'dr', width: 2.4 })
  d.path('M20 4 C21 14 26 19 36 20 C26 21 21 26 20 36 C19 26 14 21 4 20 C14 19 19 14 20 4 Z', { roughness: 0.4, shift: [2, -2], width: 1.6 })
})

// No assignments yet: a clipboard with room for the first one.
draw('no-assignments', 200, 140, 137, (d) => {
  d.fillRect(66, 26, 70, 100, 'fy', [3, 3])
  d.rect(58, 16, 86, 116, { double: true, roughness: 0.8 })
  d.rect(66, 26, 70, 98, { roughness: 0.6, width: 1.5 })
  d.rect(84, 8, 34, 18, { roughness: 0.6 })
  d.parts.push('<path d="M85 9L117 9L117 25L85 25Z" class="fp"/>')
  d.rect(84, 8, 34, 18, { roughness: 0.6 })
  d.rect(82, 56, 38, 38, { roughness: 0.7, cls: 'db', dash: '5 6', width: 1.8 })
  d.line(101, 66, 101, 84, { roughness: 0.4, cls: 'db' })
  d.line(92, 75, 110, 75, { roughness: 0.4, cls: 'db' })
  d.line(78, 108, 124, 107, { roughness: 0.5, width: 1.3, dash: '2 6' })
  d.line(160, 40, 160, 52, { roughness: 0.4, width: 1.6 })
  d.line(154, 46, 166, 46, { roughness: 0.4, width: 1.6 })
  d.line(36, 96, 36, 104, { roughness: 0.4, width: 1.6 })
  d.line(32, 100, 40, 100, { roughness: 0.4, width: 1.6 })
})

// Everything handed in: a pile of papers with a tick, and a hot drink.
draw('all-done', 200, 140, 139, (d) => {
  d.poly(
    [
      [86, 44],
      [158, 36],
      [166, 112],
      [94, 120],
    ],
    { roughness: 0.7, width: 1.6 },
  )
  d.parts.push('<path d="M80 38L152 34L156 110L84 114Z" class="fp"/>')
  d.fillRect(80, 36, 74, 76, 'fy', [3, 3])
  d.poly(
    [
      [80, 38],
      [152, 34],
      [156, 110],
      [84, 114],
    ],
    { double: true, roughness: 0.8 },
  )
  d.poly(
    [
      [98, 76],
      [112, 92],
      [142, 54],
    ],
    { close: false, roughness: 0.6, cls: 'dg', width: 4 },
  )
  // The mug
  d.parts.push('<path d="M24 86L60 86L57 124L27 124Z" class="fp"/>')
  d.poly(
    [
      [24, 86],
      [60, 86],
      [57, 124],
      [27, 124],
    ],
    { double: true, roughness: 0.7 },
  )
  d.arc(59, 102, 10, -1.2, 1.3, { roughness: 0.4 })
  d.curve(
    [
      [34, 76],
      [30, 68],
      [37, 62],
      [33, 54],
    ],
    { roughness: 0.4, width: 1.6 },
  )
  d.curve(
    [
      [48, 76],
      [44, 68],
      [51, 62],
      [47, 54],
    ],
    { roughness: 0.4, width: 1.6 },
  )
})

// Page not found: a magnifying glass over an empty page.
draw('not-found', 200, 140, 149, (d) => {
  const page = [
    [44, 14],
    [102, 14],
    [124, 36],
    [124, 126],
    [44, 126],
  ]
  d.fill(page, 'fy', [3, 3])
  d.poly(page, { double: true, roughness: 0.8 })
  d.poly(
    [
      [102, 14],
      [102, 36],
      [124, 36],
    ],
    { close: false, roughness: 0.6 },
  )
  d.line(56, 52, 96, 51, { roughness: 0.5, width: 1.3, dash: '2 6' })
  d.line(56, 66, 84, 65, { roughness: 0.5, width: 1.3, dash: '2 6' })
  d.parts.push('<circle cx="118" cy="86" r="25" class="fp"/>')
  d.ellipse(118, 86, 52, 52, { double: true, roughness: 0.9 })
  d.line(137, 105, 164, 131, { roughness: 0.5, width: 5 })
  d.text(118, 98, '?', { size: 40, anchor: 'middle', cls: 'tr' })
  d.text(170, 44, '404', { size: 26, anchor: 'middle', rotate: 8 })
})

// --- The tracks of the course (src/learn/tracks.ts) -------------------------------------------------

// Python from zero: a first line of code and what it prints.
draw('first-code', 240, 120, 151, (d) => {
  d.fillRect(14, 14, 212, 44, 'fy', [3, 3])
  d.rect(14, 14, 212, 44, { roughness: 0.8 })
  d.text(26, 44, 'print("hello")', { size: 27 })
  d.arrow(
    [
      [56, 64],
      [52, 80],
      [66, 94],
    ],
    { roughness: 0.5, cls: 'db' },
  )
  d.text(78, 104, 'hello', { size: 30, cls: 'tb' })
  d.line(150, 100, 150, 82, { roughness: 0.4, width: 2.4 })
})

// Python building blocks: a few blocks that stack.
draw('blocks', 240, 120, 157, (d) => {
  d.fillRect(40, 70, 70, 36, 'fb', [3, 3])
  d.rect(40, 70, 70, 36, { roughness: 0.9 })
  d.rect(112, 70, 70, 36, { roughness: 0.9 })
  d.fillRect(76, 32, 70, 36, 'fy', [3, 3])
  d.rect(76, 32, 70, 36, { roughness: 0.9 })
  d.text(75, 96, '{ }', { size: 26, anchor: 'middle' })
  d.text(147, 96, '[ ]', { size: 26, anchor: 'middle' })
  d.text(111, 58, 'def', { size: 25, anchor: 'middle' })
  d.rect(170, 14, 46, 30, { roughness: 0.9, dash: '5 5' })
  d.arrow(
    [
      [190, 48],
      [186, 58],
      [172, 64],
    ],
    { roughness: 0.5 },
  )
})

// NumPy: a grid of numbers, with one row marked.
draw('grid', 240, 120, 163, (d) => {
  const x0 = 54
  const y0 = 12
  const cell = 32
  d.fillRect(x0, y0 + cell, cell * 4, cell, 'fy', [2, 2])
  for (let i = 0; i <= 3; i++) d.line(x0, y0 + i * cell, x0 + 4 * cell, y0 + i * cell, { roughness: 0.6 })
  for (let j = 0; j <= 4; j++) d.line(x0 + j * cell, y0, x0 + j * cell, y0 + 3 * cell, { roughness: 0.6 })
  const numbers = [
    ['1', '2', '3', '4'],
    ['5', '6', '7', '8'],
    ['9', '0', '1', '2'],
  ]
  numbers.forEach((row, i) => row.forEach((n, j) => d.text(x0 + j * cell + cell / 2, y0 + i * cell + 24, n, { size: 24, anchor: 'middle' })))
  d.text(34, y0 + cell + 24, '×2', { size: 24, anchor: 'middle', cls: 'tb' })
})

// Machine learning: points and the line that fits them.
draw('fit-line', 240, 120, 167, (d) => {
  d.line(30, 104, 222, 104, { roughness: 0.5 })
  d.line(30, 104, 30, 12, { roughness: 0.5 })
  const points = [
    [48, 90],
    [66, 78],
    [84, 82],
    [100, 64],
    [122, 60],
    [140, 46],
    [158, 50],
    [178, 32],
    [198, 28],
  ]
  for (const [x, y] of points) d.dot(x, y, 3, 'fk')
  d.line(40, 96, 212, 20, { cls: 'db', width: 3, roughness: 0.7 })
})

// Tokenizers: a word cut into pieces.
draw('pieces', 240, 120, 173, (d) => {
  const parts = [
    ['token', 12, 78],
    ['iz', 98, 40],
    ['ation', 146, 80],
  ]
  parts.forEach(([text, x, w], i) => {
    if (i === 1) d.fillRect(x, 40, w, 38, 'fy', [2.5, 2.5])
    d.rect(x, 40, w, 38, { roughness: 0.8 })
    d.text(x + w / 2, 68, text, { size: 27, anchor: 'middle' })
  })
  d.line(94, 22, 94, 96, { cls: 'dr', dash: '5 6', roughness: 0.4 })
  d.line(142, 22, 142, 96, { cls: 'dr', dash: '5 6', roughness: 0.4 })
})

// Gradient descent: a ball rolls down a curve, step by step.
draw('downhill', 240, 120, 179, (d) => {
  // A bowl: lowest at x = 140.
  const height = (x) => Math.round(18 + (1 - ((x - 140) / 120) ** 2) * 84)
  const curve = []
  for (let i = 0; i <= 12; i++) curve.push([Math.round(20 + i * 16.6), height(Math.round(20 + i * 16.6))])
  d.curve(curve, { roughness: 0.5, width: 2.4 })
  const steps = [36, 66, 92, 112, 128].map((x) => [x, height(x) - 8])
  steps.forEach(([x, y], i) => {
    if (i < steps.length - 1) d.dot(x, y, 3.2, 'fk')
  })
  for (let i = 0; i < steps.length - 2; i++) d.arrow([steps[i], [(steps[i][0] + steps[i + 1][0]) / 2, steps[i][1] - 8], steps[i + 1]], { cls: 'db', roughness: 0.4, head: 6 })
  const [bx, by] = steps[steps.length - 1]
  d.parts.push(`<circle cx="${bx + 8}" cy="${by + 1}" r="7" class="fy"/>`)
  d.ellipse(bx + 6, by - 1, 14, 14, { roughness: 0.6 })
})

// A neural network: three layers of neurons, joined up.
draw('network', 240, 120, 181, (d) => {
  const layers = [
    [36, [28, 60, 92]],
    [120, [18, 46, 74, 102]],
    [204, [44, 76]],
  ]
  for (let l = 0; l < layers.length - 1; l++) {
    const [x1, ys1] = layers[l]
    const [x2, ys2] = layers[l + 1]
    for (const y1 of ys1) for (const y2 of ys2) d.line(x1 + 9, y1, x2 - 9, y2, { roughness: 0.4, width: 1.1 })
  }
  d.line(45, 60, 111, 46, { cls: 'db', width: 3, roughness: 0.4 })
  d.line(129, 46, 195, 44, { cls: 'db', width: 3, roughness: 0.4 })
  layers.forEach(([x, ys], l) => {
    for (const y of ys) {
      if (l === 1 && y === 46) d.parts.push(`<circle cx="${x + 2}" cy="${y + 2}" r="9" class="fy"/>`)
      d.ellipse(x, y, 18, 18, { roughness: 0.7 })
    }
  })
})

// A transformer: blocks stacked on each other, tokens in at the bottom, the next one out at the top.
draw('stack', 240, 120, 191, (d) => {
  const labels = ['block', 'block', 'block']
  labels.forEach((label, i) => {
    const y = 76 - i * 26
    if (i === 1) d.fillRect(70, y, 100, 22, 'fy', [2.5, 2.5])
    d.rect(70, y, 100, 22, { roughness: 0.8 })
    d.text(120, y + 17, label, { size: 20, anchor: 'middle' })
  })
  d.arrow(
    [
      [44, 110],
      [50, 96],
      [64, 90],
    ],
    { roughness: 0.5, head: 6 },
  )
  d.text(14, 116, 'the cat', { size: 20 })
  d.arrow(
    [
      [176, 34],
      [192, 30],
      [200, 20],
    ],
    { roughness: 0.5, head: 6, cls: 'db' },
  )
  d.text(206, 22, 'sat', { size: 22, cls: 'tb' })
})

// Evaluation: answers marked right and wrong, and the score.
draw('score', 240, 120, 193, (d) => {
  const rows = [
    [22, true],
    [50, true],
    [78, false],
    [106, true],
  ]
  for (const [y, right] of rows) {
    d.line(24, y, 118, y - 1, { roughness: 0.5, width: 1.4, dash: '2 6' })
    if (right) d.poly([[130, y - 6], [136, y + 1], [148, y - 12]], { close: false, cls: 'dg', width: 3, roughness: 0.5 })
    else {
      d.line(130, y - 10, 144, y + 2, { cls: 'dr', width: 3, roughness: 0.5 })
      d.line(144, y - 10, 130, y + 2, { cls: 'dr', width: 3, roughness: 0.5 })
    }
  }
  d.ellipse(196, 60, 60, 44, { cls: 'dr', double: true, roughness: 1 })
  d.text(196, 69, '3/4', { size: 28, anchor: 'middle', cls: 'tr' })
})

// Prompting: a message goes to the model, and a reply comes back.
draw('messages', 240, 120, 197, (d) => {
  d.fillRect(14, 12, 130, 40, 'fb', [3, 3])
  d.path('M14 12 L144 12 L144 52 L44 52 L30 64 L32 52 L14 52 Z', { roughness: 0.7 })
  d.line(28, 26, 126, 25, { roughness: 0.5, width: 1.4 })
  d.line(28, 38, 104, 37, { roughness: 0.5, width: 1.4 })
  d.fillRect(96, 66, 130, 40, 'fy', [3, 3])
  d.path('M96 66 L226 66 L226 106 L212 106 L214 117 L198 106 L96 106 Z', { roughness: 0.7 })
  d.line(110, 80, 208, 79, { roughness: 0.5, width: 1.4 })
  d.line(110, 92, 180, 91, { roughness: 0.5, width: 1.4 })
})

// Retrieval: a magnifying glass finds the right page among several.
draw('search', 240, 120, 199, (d) => {
  const pages = [
    [18, 22],
    [74, 14],
    [130, 22],
  ]
  pages.forEach(([x, y], i) => {
    if (i === 1) d.fillRect(x, y, 46, 60, 'fy', [3, 3])
    d.rect(x, y, 46, 60, { roughness: 0.8 })
    for (let k = 0; k < 4; k++) d.line(x + 8, y + 14 + k * 11, x + 38 - (k % 2) * 8, y + 14 + k * 11, { roughness: 0.4, width: 1.3 })
  })
  d.ellipse(182, 62, 44, 44, { double: true, roughness: 0.8, cls: 'db' })
  d.line(198, 79, 222, 106, { roughness: 0.5, width: 5, cls: 'db' })
  d.arrow(
    [
      [160, 66],
      [140, 74],
      [124, 68],
    ],
    { roughness: 0.5, head: 6 },
  )
})

// An agent: think, act, look at the result, and round again.
draw('agent-loop', 240, 120, 211, (d) => {
  const stops = [
    ['think', 120, 24],
    ['act', 196, 88],
    ['look', 44, 88],
  ]
  d.parts.push('<circle cx="122" cy="20" r="19" class="fy"/>')
  for (const [word, x, y] of stops) {
    d.ellipse(x, y - 6, 64, 32, { roughness: 0.8 })
    d.text(x, y + 1, word, { size: 23, anchor: 'middle' })
  }
  d.arrow(
    [
      [154, 28],
      [182, 42],
      [194, 62],
    ],
    { cls: 'db', roughness: 0.4, width: 2.4 },
  )
  d.arrow(
    [
      [162, 92],
      [120, 102],
      [80, 92],
    ],
    { cls: 'db', roughness: 0.4, width: 2.4 },
  )
  d.arrow(
    [
      [44, 62],
      [56, 40],
      [84, 26],
    ],
    { cls: 'db', roughness: 0.4, width: 2.4 },
  )
})

// Agents that remember and plan: a notepad with a list, some of it ticked off.
draw('notes', 240, 120, 223, (d) => {
  d.fillRect(66, 12, 108, 98, 'fy', [3, 3])
  d.rect(66, 12, 108, 98, { roughness: 0.8 })
  for (let i = 0; i < 6; i++) d.ellipse(80 + i * 16, 12, 6, 9, { roughness: 0.4, width: 1.4 })
  const rows = [36, 58, 80, 100]
  rows.forEach((y, i) => {
    d.rect(78, y - 9, 11, 11, { roughness: 0.6, width: 1.5 })
    d.line(98, y - 3, 160 - (i % 2) * 16, y - 4, { roughness: 0.5, width: 1.4 })
    if (i < 2) d.poly([[79, y - 5], [83, y], [92, y - 13]], { close: false, cls: 'dg', width: 2.6, roughness: 0.4 })
  })
  d.arrow(
    [
      [200, 30],
      [190, 50],
      [180, 76],
    ],
    { roughness: 0.5, head: 6, cls: 'db' },
  )
  d.text(206, 26, 'next', { size: 21, anchor: 'middle', cls: 'tb' })
})

// Agents you can trust: a shield with a tick, and a limit that is not crossed.
draw('shield', 240, 120, 227, (d) => {
  d.parts.push('<path d="M123 15L160 27L160 63C160 87 143 101 123 111C103 101 86 87 86 63L86 27Z" class="fy"/>')
  d.path('M120 12 L157 24 L157 60 C157 84 140 98 120 108 C100 98 83 84 83 60 L83 24 Z', { roughness: 0.7, width: 2.4 })
  d.poly([[102, 58], [115, 72], [140, 40]], { close: false, cls: 'dg', width: 4, roughness: 0.5 })
  d.line(24, 100, 24, 22, { cls: 'dr', dash: '6 6', roughness: 0.4 })
  d.line(216, 100, 216, 22, { cls: 'dr', dash: '6 6', roughness: 0.4 })
  d.arrow(
    [
      [44, 60],
      [56, 60],
      [68, 60],
    ],
    { roughness: 0.4, head: 6 },
  )
  d.arrow(
    [
      [196, 60],
      [184, 60],
      [172, 60],
    ],
    { roughness: 0.4, head: 6 },
  )
})

// Large pre-trained models: one big model that is already trained, and the small part you add for your own task.
draw('pretrained', 240, 120, 229, (d) => {
  for (const y of [34, 52, 70]) d.line(8, y, 30, y - 1, { roughness: 0.5, width: 1.4 })
  d.arrow(
    [
      [34, 53],
      [42, 51],
      [50, 53],
    ],
    { roughness: 0.4, head: 6 },
  )
  d.rect(58, 18, 100, 70, { double: true, roughness: 0.9 })
  d.text(108, 48, 'pre-', { size: 23, anchor: 'middle' })
  d.text(108, 72, 'trained', { size: 23, anchor: 'middle' })
  d.arrow(
    [
      [163, 53],
      [171, 51],
      [179, 53],
    ],
    { roughness: 0.4, head: 6 },
  )
  d.fillRect(186, 36, 44, 34, 'fy', [2.5, 2.5])
  d.rect(186, 36, 44, 34, { roughness: 0.8 })
  d.text(208, 60, 'task', { size: 21, anchor: 'middle' })
  d.line(60, 104, 156, 103, { cls: 'db', dash: '5 6', roughness: 0.4 })
  d.text(108, 118, 'frozen', { size: 17, anchor: 'middle', cls: 'tb' })
})

// Sound as numbers: a wave, and the samples a microphone takes of it.
draw('wave', 240, 120, 233, (d) => {
  d.line(12, 60, 228, 59, { roughness: 0.4, width: 1.4 })
  const y = (x) => 60 - 36 * Math.sin(((x - 16) / 104) * 2 * Math.PI) * (0.7 + 0.3 * Math.cos(((x - 16) / 208) * Math.PI))
  const points = []
  for (let x = 16; x <= 224; x += 13) points.push([x, y(x)])
  d.curve(points, { cls: 'db', width: 2.4, roughness: 0.5 })
  const samples = []
  for (let x = 16; x <= 224; x += 26) samples.push([x, y(x)])
  for (const [x, v] of samples) if (Math.abs(v - 60) > 4) d.line(x, 60, x, v, { roughness: 0.3, width: 1.4 })
  for (const [x, v] of samples) d.dot(x, v, 3)
})

// An agent for business data: a table of orders, and the one cell a question asks for.
draw('table', 240, 120, 239, (d) => {
  d.fill([[40, 20], [200, 20], [200, 42], [40, 42]], 'fy', [2, 2])
  d.fill([[148, 64], [200, 64], [200, 84], [148, 84]], 'fb', [0, 0])
  d.rect(40, 20, 160, 86, { roughness: 0.7 })
  d.line(40, 42, 200, 42, { roughness: 0.4 })
  d.line(40, 64, 200, 63, { roughness: 0.4, width: 1.4 })
  d.line(40, 85, 200, 84, { roughness: 0.4, width: 1.4 })
  d.line(94, 20, 94, 106, { roughness: 0.4, width: 1.4 })
  d.line(148, 20, 148, 106, { roughness: 0.4, width: 1.4 })
})

mkdirSync(out, { recursive: true })
for (const file of readdirSync(out)) if (file.endsWith('.svg')) rmSync(join(out, file))
let total = 0
for (const d of doodles) {
  const svg = d.svg()
  total += svg.length
  writeFileSync(join(out, `${d.name}.svg`), svg)
}
// The icon of the site is the brand mark with its colours written in: an icon cannot follow the theme of the page.
const mark = doodles.find((d) => d.name === 'mark')
const icon = mark
  .svg()
  .replace(/ class="doodle doodle-mark"| aria-hidden="true"| focusable="false"| width="32" height="32"/g, '')
  .replace('stroke="currentColor"', 'stroke="#2450c4"')
  .replace(/class="fb"/g, 'fill="#2450c4" stroke="none"')
  .replace(/class="fw"/g, 'fill="#ffffff" stroke="none"')
  .replace(/class="fy"/g, 'fill="#ffd84d" stroke="none"')
  .replace(/ class="db"/g, '')
writeFileSync(process.env.DOODLES_OUT ? join(out, 'favicon.svg') : join(root, 'public', 'favicon.svg'), icon)

console.log(`${doodles.length} doodles, ${(total / 1000).toFixed(1)} kB, in ${process.env.DOODLES_OUT ?? 'src/doodles/'}`)
