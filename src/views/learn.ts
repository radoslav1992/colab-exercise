/**
 * The course (/learn): the tracks of the self-paced lessons, their lessons, and what this learner
 * has done. It needs no account: progress is in this browser, and for somebody who is signed in
 * also in their account (src/learn/store.ts).
 *
 * The page is laid out like the course page of Cell by Cell: how far the learner is and where to
 * continue at the top, then each track with its drawing and its own progress, and the lessons as
 * cards.
 */
import { accountsAvailable, currentUser, onSessionChange } from '../session.ts'
import { LESSONS, TRACKS, findLesson } from '../learn/content.ts'
import { getProgress, getSyncState, onProgress } from '../learn/store.ts'
import type { LessonInfo, Level } from '../learn/types.ts'
import { link } from '../router.ts'
import { openAuthDialog } from '../ui/auth.ts'
import { el } from '../ui/dom.ts'
import { icon } from '../ui/icons.ts'
import type { View } from './notebook.ts'

type LessonState = 'done' | 'started' | 'new'

/** The drawing of each track, by the name in src/learn/tracks.ts. */
const ART = Object.fromEntries(
  Object.entries(import.meta.glob('../doodles/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).map(([path, svg]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.svg'.length),
    svg,
  ]),
)

const LEVELS: Array<Level | 'All'> = ['All', 'Beginner', 'Intermediate', 'Advanced']

function stateOf(lesson: LessonInfo): { state: LessonState; steps: number } {
  const progress = getProgress().lessons[lesson.slug]
  // A lesson that was finished once stays done, also while it is being done again.
  if (progress?.completedAt) return { state: 'done', steps: lesson.steps.length }
  const steps = progress ? lesson.steps.filter((step) => progress.steps.includes(step)).length : 0
  // Only a finished step starts a lesson: having looked at it does not.
  return { state: steps > 0 ? 'started' : 'new', steps }
}

/** Markup of this project's own (a drawing, the ring), never anything a person typed. */
function fromMarkup(markup: string): Element {
  const holder = document.createElement('template')
  holder.innerHTML = markup
  return holder.content.firstElementChild as Element
}

/** Hidden from screen readers: the text next to it says the same in words. */
function decoration<T extends Element>(node: T): T {
  node.setAttribute('aria-hidden', 'true')
  return node
}

/** A ring that is filled as far as `share` (0 to 1), with a few characters in the middle. */
function ring(share: number, label: string): HTMLElement {
  const size = 64
  const stroke = 7
  const radius = (size - stroke) / 2
  const around = 2 * Math.PI * radius
  const filled = Math.max(0, Math.min(1, share))
  const circle = (name: string, extra = '') => `<circle class="${name}" cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke-width="${stroke}"${extra}/>`
  const dash = ` stroke-dasharray="${around.toFixed(2)}" stroke-dashoffset="${(around * (1 - filled)).toFixed(2)}"`
  const svg = fromMarkup(`<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${circle('ring-bg')}${circle('ring-fg', dash)}</svg>`)
  return decoration(el('span', { class: 'ring-wrap' }, [svg, el('span', { class: 'ring-label' }, [label])]))
}

/** A bar that is filled as far as `share` (0 to 1). */
function bar(share: number): HTMLElement {
  const fill = el('span')
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`
  return decoration(el('span', { class: 'progress-bar' }, [fill]))
}

export class LearnView implements View {
  readonly root = el('main', { class: 'page learn-page' })
  private readonly stops: Array<() => void>
  private readonly heroEl = el('header', { class: 'learn-hero' })
  private readonly jumpEl = el('nav', { class: 'track-jump', ariaLabel: 'Tracks' })
  private readonly tracksEl = el('div', { class: 'learn-tracks' })
  private readonly noteEl = el('div')
  private readonly searchInput = el('input', { type: 'search', class: 'learn-search-input', placeholder: 'Filter by topic, e.g. agents, NumPy, attention', autocomplete: 'off' })
  private readonly levelButtons: HTMLButtonElement[]
  private readonly hideDoneBox = el('input', { type: 'checkbox' })
  private level: Level | 'All' = 'All'

  constructor() {
    this.root.id = 'main'
    document.title = 'Learn · Notebook Lab'
    this.levelButtons = LEVELS.map((level) => {
      const choice = el('button', { type: 'button', class: 'seg-button' }, [level])
      choice.addEventListener('click', () => {
        this.level = level
        this.draw()
      })
      return choice
    })
    this.searchInput.setAttribute('aria-label', 'Filter lessons')
    this.searchInput.addEventListener('input', () => this.draw())
    this.hideDoneBox.addEventListener('change', () => this.draw())
    const filters = el('div', { class: 'learn-filters', role: 'search' }, [
      el('label', { class: 'learn-search' }, [this.searchInput]),
      el('div', { class: 'seg', role: 'group', ariaLabel: 'Level' }, this.levelButtons),
      el('label', { class: 'learn-hide-done' }, [this.hideDoneBox, ' Hide finished lessons']),
    ])
    this.root.append(
      this.heroEl,
      filters,
      this.jumpEl,
      this.tracksEl,
      this.noteEl,
      el('p', { class: 'learn-more' }, ['Want the long version, with real models on your own graphics card? The ', link({ view: 'playground' }, 'playground'), ' has six full notebooks.']),
    )
    this.draw()
    // Progress can arrive from the account, and whether this site has accounts is known a moment after the page opens.
    this.stops = [onProgress(() => this.draw()), onSessionChange(() => this.draw())]
  }

  private draw(): void {
    const states = new Map(LESSONS.map((lesson) => [lesson.slug, stateOf(lesson)]))
    const stateFor = (lesson: LessonInfo) => states.get(lesson.slug)!
    const done = LESSONS.filter((lesson) => stateFor(lesson).state === 'done').length
    const next = LESSONS.find((lesson) => stateFor(lesson).state !== 'done')
    const begun = LESSONS.some((lesson) => stateFor(lesson).state !== 'new')

    const summary = el('div', { class: 'learn-summary' }, [
      ring(done / LESSONS.length, `${Math.round((done / LESSONS.length) * 100)}%`),
      el('div', { class: 'learn-summary-text' }, [
        el('p', { class: 'learn-count' }, [el('strong', {}, [`${done} of ${LESSONS.length} lessons done`])]),
        next
          ? link({ view: 'lesson', slug: next.slug }, `${begun ? 'Continue' : 'Start'}: ${next.title}`, 'button primary')
          : el('p', { class: 'learn-all-done' }, ['You have finished every lesson.']),
      ]),
    ])

    const intro = el('div', { class: 'learn-hero-text' }, [
      el('h1', {}, ['Learn Python and AI by building it']),
      el('p', { class: 'learn-lead' }, [
        `${TRACKS.length} tracks and ${LESSONS.length} bite-sized lessons in real Python that runs in your browser: from your very first line of code, through NumPy, neural networks and transformers, to building your own AI agents. Go in order or jump to whatever you need today. Every step is checked as you go, with hints when you are stuck.`,
      ]),
    ])
    // The other half of the site, for whoever teaches. It needs accounts.
    if (accountsAvailable()) {
      const teachers = el('a', { href: '/#teachers' }, ['For teachers'])
      intro.append(el('p', { class: 'learn-teachers' }, ['Teaching a class? ', teachers, ': set notebooks as assignments, build them with the assistant, and see and grade what your students hand in.']))
    }
    this.heroEl.replaceChildren(intro, summary)

    for (const [i, choice] of this.levelButtons.entries()) {
      const on = LEVELS[i] === this.level
      choice.classList.toggle('is-on', on)
      choice.setAttribute('aria-pressed', String(on))
    }
    const query = this.searchInput.value.trim().toLowerCase()
    const hideDone = this.hideDoneBox.checked
    const filtering = query !== '' || this.level !== 'All' || hideDone
    const matches = (lesson: LessonInfo) =>
      (this.level === 'All' || lesson.level === this.level) &&
      (!hideDone || stateFor(lesson).state !== 'done') &&
      (!query || `${lesson.title} ${lesson.summary} ${lesson.concepts.join(' ')}`.toLowerCase().includes(query))

    // Every track, for jumping to it, while nothing is filtered.
    this.jumpEl.hidden = filtering
    this.jumpEl.replaceChildren(
      el(
        'ol',
        {},
        TRACKS.map((track) => {
          const lessons = track.lessons.flatMap((slug) => findLesson(slug) ?? [])
          const doneHere = lessons.filter((lesson) => stateFor(lesson).state === 'done').length
          return el('li', {}, [
            el('a', { href: `#track-${track.id}` }, [el('span', {}, [track.title]), el('small', {}, [`${doneHere}/${lessons.length}`])]),
          ])
        }),
      ),
    )

    const tracks = TRACKS.flatMap((track) => {
      const lessons = track.lessons.flatMap((slug) => findLesson(slug) ?? [])
      const shown = lessons.filter(matches)
      if (!shown.length) return []
      const items = shown.map((lesson) => {
        const { state, steps } = stateFor(lesson)
        const status =
          state === 'done'
            ? el('span', { class: 'lesson-state is-done' }, [icon('check'), 'Done'])
            : state === 'started'
              ? el('span', { class: 'lesson-state is-started' }, [`${steps} of ${lesson.steps.length} steps`])
              : el('span', { class: 'lesson-time' }, [`${lesson.minutes} min`])
        const tags = el('ul', { class: 'lesson-tags' }, [
          el('li', { class: `tag level-${lesson.level.toLowerCase()}` }, [lesson.level]),
          ...lesson.concepts.slice(0, 3).map((concept) => el('li', { class: 'tag' }, [concept])),
        ])
        const item = el('li', { class: 'lesson-card' }, [
          el('div', { class: 'lesson-card-top' }, [el('span', { class: 'lesson-number' }, [String(LESSONS.indexOf(lesson) + 1)]), status]),
          // The link covers the whole card (src/styles.css).
          el('h3', {}, [link({ view: 'lesson', slug: lesson.slug }, lesson.title)]),
          el('p', { class: 'lesson-summary' }, [lesson.summary]),
          tags,
        ])
        item.dataset.state = state
        return item
      })
      const doneHere = lessons.filter((lesson) => stateFor(lesson).state === 'done').length
      const art = ART[track.doodle] ? decoration(fromMarkup(ART[track.doodle])) : null
      art?.classList.add('learn-track-art')
      const section = el('section', { class: 'learn-track' }, [
        el('header', { class: 'learn-track-head' }, [
          art,
          el('div', { class: 'learn-track-title' }, [el('h2', {}, [track.title]), el('p', { class: 'learn-track-text' }, [track.description])]),
          el('p', { class: 'track-progress' }, [
            el('span', { class: 'visually-hidden' }, [`${doneHere} of ${lessons.length} lessons done`]),
            decoration(el('span', { class: 'track-count' }, [`${doneHere}/${lessons.length}`])),
            bar(lessons.length ? doneHere / lessons.length : 0),
          ]),
        ]),
        el('ol', { class: 'lesson-grid' }, items),
      ])
      section.id = `track-${track.id}`
      section.dataset.track = track.id
      return [section]
    })
    this.tracksEl.replaceChildren(...(tracks.length ? tracks : [el('p', { class: 'learn-none' }, ['No lessons match. Try another word or level.'])]))
    this.noteEl.replaceChildren(this.saveNote())
  }

  /** Where the progress is saved, in one line. */
  private saveNote(): HTMLElement {
    const note = el('p', { class: 'lesson-save-note' })
    note.setAttribute('role', 'status')
    const user = currentUser()
    const { state, error } = getSyncState()
    if (user) {
      note.textContent =
        state === 'saving'
          ? 'Saving your progress to your account…'
          : state === 'offline'
            ? 'Your progress is saved in this browser. It goes to your account when the connection is back.'
            : state === 'failed'
              ? `Your progress is saved in this browser, but not in your account: ${error || 'the server refused it.'}`
              : 'Your progress is saved to your account.'
    } else if (accountsAvailable()) {
      const signUp = el('button', { type: 'button', class: 'link-button' }, ['Create a free account'])
      signUp.addEventListener('click', () => void openAuthDialog('signup', 'student'))
      note.append('Your progress is saved in this browser. ', signUp, ' to keep it on every device.')
    } else note.textContent = 'Your progress is saved in this browser.'
    return note
  }

  destroy(): void {
    for (const stop of this.stops) stop()
    this.root.remove()
  }
}
