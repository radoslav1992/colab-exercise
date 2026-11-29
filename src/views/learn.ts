/**
 * The course map (/learn): the tracks of the self-paced course, their lessons, and what this
 * learner has done. It needs no account: progress is in this browser, and for somebody who is
 * signed in also in their account (src/learn/store.ts).
 */
import { accountsAvailable, currentUser, onSessionChange } from '../session.ts'
import { LESSONS, TRACKS, findLesson } from '../learn/content.ts'
import { getProgress, getSyncState, onProgress } from '../learn/store.ts'
import type { Lesson } from '../learn/types.ts'
import { link } from '../router.ts'
import { openAuthDialog } from '../ui/auth.ts'
import { el } from '../ui/dom.ts'
import { icon } from '../ui/icons.ts'
import type { View } from './notebook.ts'

type LessonState = 'done' | 'started' | 'new'

function stateOf(lesson: Lesson): { state: LessonState; steps: number } {
  const progress = getProgress().lessons[lesson.slug]
  // A lesson that was finished once stays done, also while it is being done again.
  if (progress?.completedAt) return { state: 'done', steps: lesson.steps.length }
  const steps = progress ? lesson.steps.filter((step) => progress.steps.includes(step.id)).length : 0
  return { state: steps > 0 || progress?.startedAt ? 'started' : 'new', steps }
}

export class LearnView implements View {
  readonly root = el('main', { class: 'page learn-page' })
  private readonly stops: Array<() => void>

  constructor() {
    this.root.id = 'main'
    document.title = 'Learn · Notebook Lab'
    this.draw()
    // Progress can arrive from the account, and whether this site has accounts is known a moment after the page opens.
    this.stops = [onProgress(() => this.draw()), onSessionChange(() => this.draw())]
  }

  private draw(): void {
    const done = LESSONS.filter((lesson) => stateOf(lesson).state === 'done').length
    const next = LESSONS.find((lesson) => stateOf(lesson).state !== 'done')
    const started = LESSONS.some((lesson) => stateOf(lesson).state !== 'new')

    const summary = el('div', { class: 'learn-summary' }, [
      el('p', { class: 'learn-count' }, [el('strong', {}, [String(done)]), ` of ${LESSONS.length} lessons done`]),
      next
        ? link({ view: 'lesson', slug: next.slug }, `${started ? 'Continue' : 'Start'}: ${next.title}`, 'button primary')
        : el('p', { class: 'learn-all-done' }, ['You have finished every lesson.']),
    ])

    const tracks = TRACKS.map((track) => {
      const lessons = track.lessons.flatMap((slug) => findLesson(slug) ?? [])
      const items = lessons.map((lesson) => {
        const { state, steps } = stateOf(lesson)
        const title = link({ view: 'lesson', slug: lesson.slug }, lesson.title)
        const status =
          state === 'done'
            ? el('span', { class: 'lesson-state is-done' }, [icon('check'), 'Done'])
            : state === 'started'
              ? el('span', { class: 'lesson-state is-started' }, [`${steps} of ${lesson.steps.length} steps`])
              : null
        const item = el('li', { class: 'lesson-card' }, [
          el('span', { class: 'lesson-number' }, [String(LESSONS.indexOf(lesson) + 1)]),
          el('div', { class: 'lesson-card-body' }, [
            el('h3', {}, [title, status]),
            el('p', { class: 'lesson-summary' }, [lesson.summary]),
            el('p', { class: 'card-meta' }, [`${lesson.steps.length} steps · about ${lesson.minutes} minutes · ${lesson.level}`]),
          ]),
        ])
        item.dataset.state = state
        return item
      })
      const doneHere = lessons.filter((lesson) => stateOf(lesson).state === 'done').length
      return el('section', { class: 'page-section learn-track' }, [
        el('div', { class: 'learn-track-head' }, [el('h2', {}, [track.title]), el('span', { class: 'card-meta' }, [`${doneHere} of ${lessons.length} done`])]),
        el('p', { class: 'learn-track-text' }, [track.description]),
        el('ol', { class: 'lesson-list' }, items),
      ])
    })

    this.root.replaceChildren(
      el('h1', {}, ['Learn how AI works by building it']),
      el('p', { class: 'learn-lead' }, [
        'Short lessons in real Python that runs in your browser. Every step is checked as you go, with hints when you are stuck. Nothing to install, and no account needed.',
      ]),
      summary,
      ...tracks,
      this.saveNote(),
      el('p', { class: 'learn-more' }, ['Want the long version, with real models on your own graphics card? The ', link({ view: 'playground' }, 'playground'), ' has six full notebooks.']),
    )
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
