/**
 * Review (/review): steps of finished lessons that needed a hint or the answer, to be solved again
 * from the start. Each comes back later when it goes well and tomorrow when it does not
 * (src/learn/game.ts). A session is a handful of steps.
 */
import { REVIEW_DAYS, type ReviewItem } from '../../shared/progress.ts'
import { findLesson, loadLesson } from '../learn/content.ts'
import { reviewCount, reviewOpen, reviewsDue, unlistedReviews } from '../learn/game.ts'
import { completeReview, getProgress } from '../learn/store.ts'
import { CHECK_PRELUDE, type Lesson, type Step } from '../learn/types.ts'
import { link } from '../router.ts'
import { Bench, HelpBox, levelTag, markdown, tag } from '../ui/bench.ts'
import { button, el, fillWindow } from '../ui/dom.ts'
import { emptyState } from '../ui/doodle.ts'
import { plural } from '../ui/practice.ts'
import { GAP } from './lesson.ts'
import type { View } from './notebook.ts'

const SESSION = 5

/** The steps of this session as "<lesson>/<step>". */
function queue(): string[] {
  const progress = getProgress()
  const unlisted = unlistedReviews(progress).flatMap((slug) => {
    const steps = findLesson(slug)?.steps ?? []
    return steps.length ? [`${slug}/${steps[steps.length - 1]}`] : []
  })
  return [...reviewsDue(progress), ...unlisted].slice(0, SESSION)
}

export function whenText(item: ReviewItem): string {
  if (!reviewOpen(item)) return 'Learned: it does not come back.'
  const days = REVIEW_DAYS[item.streak]
  return days === 1 ? 'It comes back tomorrow.' : `It comes back in ${days} days.`
}

export class RecallView implements View {
  readonly root = el('div', { class: 'view-switch' })
  private readonly items = queue()
  private readonly results: Array<{ title: string; text: string }> = []
  private at = 0
  private xp = 0
  private bench: Bench | null = null

  constructor() {
    document.title = 'Review · Mind to Code'
    if (this.items.length) void this.open()
    else this.showEmpty()
  }

  private page(...content: Array<Node | string>): void {
    this.bench?.destroy()
    this.bench = null
    fillWindow(false)
    this.root.replaceChildren(el('main', { class: 'page review-page', id: 'main' }, content))
  }

  private showEmpty(): void {
    const items = Object.values(getProgress().reviews ?? {}).filter(reviewOpen)
    const next = items.map((item) => item.due).sort()[0]
    this.page(
      el('h1', {}, ['Review']),
      emptyState('all-done', next ? `Nothing to review today. The next step comes back on ${next}.` : 'Nothing to review. When you need a hint or the answer in a lesson, that step comes back here the next day, so that you can solve it on your own.'),
      el('p', { class: 'form-buttons' }, [link({ view: 'learn' }, 'Go to the lessons', 'button primary'), link({ view: 'practice' }, 'More practice', 'button')]),
    )
  }

  private showEnd(): void {
    const left = reviewCount(getProgress())
    this.page(
      el('h1', {}, ['Review done']),
      el('p', { class: 'learn-lead' }, [this.results.length ? `${plural(this.results.length, 'step')} solved again${this.xp ? `, ${this.xp} XP` : ''}.` : 'You skipped every step. They are still here when you come back.']),
      el('ul', { class: 'outcomes' }, this.results.map((result) => el('li', {}, [el('strong', {}, [result.title]), el('span', {}, [result.text])]))),
      el('p', { class: 'form-buttons' }, [
        left > 0 && this.results.length > 0 ? button(`Do the next ${Math.min(left, SESSION)}`, () => this.again(), 'button primary') : null,
        link({ view: 'learn' }, 'Go to the lessons', 'button'),
      ]),
    )
  }

  private again(): void {
    this.items.splice(0, this.items.length, ...queue())
    this.results.length = 0
    this.at = 0
    this.xp = 0
    void this.open()
  }

  private async open(): Promise<void> {
    this.bench?.destroy()
    this.bench = null
    const key = this.items[this.at]
    if (!key) return this.showEnd()
    const [slug, stepId] = key.split('/')
    const at = this.at
    const lesson = await loadLesson(slug)
    const index = lesson?.steps.findIndex((step) => step.id === stepId) ?? -1
    if (at !== this.at) return
    if (!lesson || index < 0) {
      this.at += 1
      return this.open()
    }
    this.draw(lesson, lesson.steps[index], index)
  }

  private draw(lesson: Lesson, step: Step, index: number): void {
    let ready = false
    let done = false
    const bench = new Bench({ crumbs: [[{ view: 'practice' }, 'Practice']], here: `Review, ${this.at + 1} of ${this.items.length}`, onRun: () => void run() })
    this.bench = bench
    const next = () => {
      this.at += 1
      void this.open()
    }
    const help = new HelpBox(step.hints, step.solution, bench)
    const before = [lesson.setup.trim(), ...lesson.steps.slice(0, index).map((s) => s.solution.trim())].filter(Boolean).join('\n\n')
    const after = el('div', { class: 'complete-card', hidden: true })
    bench.title.textContent = lesson.title
    bench.tags.append(tag(`Step ${index + 1} of ${lesson.steps.length}`), levelTag(lesson.level))
    bench.text.append(
      markdown(step.text, 'step-text'),
      ...(before ? [el('details', { class: 'intro' }, [el('summary', {}, ['Already run for you']), el('div', { class: 'intro-body' }, [el('pre', { class: 'step-answer-code' }, [el('code', {}, [before])])])])] : []),
      help.root,
      after,
    )
    bench.foot.append(el('p', { class: 'lesson-save-note' }, ['You needed help with this step before. Solve it without, and it comes back later each time.']), button('Skip for now', next, 'button small'))
    bench.open(step.starter)
    this.root.replaceChildren(bench.root)
    fillWindow(true)

    const run = () =>
      bench.work('Running…', async () => {
        if (done) return
        if (GAP.test(bench.code)) return bench.say('info', 'Replace the `...` with your code, then run the step.')
        if (!ready) {
          for (const code of [CHECK_PRELUDE, before]) {
            const failed = code ? await bench.quiet(code) : null
            if (failed) return failed.ename === 'RuntimeRestarted' ? undefined : bench.say('error', `The step could not be set up: ${failed.ename} ${failed.evalue}`)
          }
          ready = true
        }
        if (!(await bench.show(bench.code))) {
          // Stopping Python empties its memory: the next run sets the step up again.
          ready = !['stopped', 'failed'].includes(bench.pythonState)
          return
        }
        const failed = await bench.quiet(step.check)
        if (bench.destroyed) return
        if (failed) {
          ready = !['stopped', 'failed'].includes(bench.pythonState)
          if (failed.ename === 'AssertionError') bench.say('no', failed.evalue || 'Not yet. Read the step again and compare it with your code.')
          else if (failed.ename !== 'RuntimeRestarted') bench.say('no', `The check stopped on your code with \`${failed.ename}: ${failed.evalue}\`.`)
          return
        }
        done = true
        const { item, xp } = completeReview(lesson.slug, step.id, help.help)
        this.xp += xp
        this.results.push({ title: lesson.title, text: whenText(item) })
        bench.say('ok', `**Correct.**${xp ? ` +${xp} XP` : ''} ${whenText(item)}`)
        help.root.hidden = true
        after.replaceChildren(
          ...(step.success ? [markdown(step.success, 'step-success-text')] : []),
          el('p', { class: 'form-buttons complete-actions' }, [button(this.at + 1 < this.items.length ? 'Next step' : 'Finish', next, 'button primary')]),
        )
        after.hidden = false
        after.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      })
  }

  destroy(): void {
    this.at = -1
    this.bench?.destroy()
    this.root.remove()
  }
}
