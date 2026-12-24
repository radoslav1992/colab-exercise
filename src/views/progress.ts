/**
 * What a learner has done (/progress): the level, today's goal and quests with the choice of goal,
 * the numbers, the last weeks day by day, the badges, and every track. Like the lessons it needs
 * no account: all of it is worked out from the progress in this browser (src/learn/game.ts).
 */
import { accountsAvailable, currentUser, onSessionChange } from '../session.ts'
import { LESSONS, TRACKS } from '../learn/content.ts'
import { achievementStatus, BADGE_COUNT, dayKey, levelInfo, RANKS, shiftDay, streakInfo, tierName, TIER_NAMES, totalXp } from '../learn/game.ts'
import { getProgress, onProgress } from '../learn/store.ts'
import { link } from '../router.ts'
import { openAuthDialog } from '../ui/auth.ts'
import { el } from '../ui/dom.ts'
import { doodle } from '../ui/doodle.ts'
import { bar, medal, ring, todayPanel } from '../ui/game.ts'
import type { View } from './notebook.ts'

const WEEKS = 26
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function section(title: string, note: string, content: Node[], className = ''): HTMLElement {
  const heading = el('h2', {}, [title])
  return el('section', { class: `progress-section ${className}`.trim() }, [el('header', { class: 'section-head' }, [heading, note ? el('p', {}, [note]) : null]), ...content])
}

export class ProgressView implements View {
  readonly root = el('main', { class: 'page progress-page' })
  private readonly body = el('div', { class: 'progress-body' })
  private readonly stops: Array<() => void>

  constructor() {
    this.root.id = 'main'
    document.title = 'Your progress · Mind to Code'
    this.root.append(
      el('header', { class: 'progress-head' }, [
        el('h1', {}, ['Your ', el('span', { class: 'underlined' }, ['progress', doodle('squiggle')])]),
        el('p', { class: 'learn-lead' }, ['Every step you solve earns XP, keeps your streak going and counts towards today’s goal.']),
      ]),
      this.body,
    )
    this.draw()
    this.stops = [onProgress(() => this.draw()), onSessionChange(() => this.draw())]
  }

  private draw(): void {
    const progress = getProgress()
    const xp = totalXp(progress)
    const level = levelInfo(xp)
    const streak = streakInfo(progress)
    const lessonsDone = LESSONS.filter((lesson) => progress.lessons[lesson.slug]?.completedAt).length
    const stepsDone = Math.max(
      Object.values(progress.activity ?? {}).reduce((a, n) => a + n, 0),
      Object.values(progress.lessons).reduce((a, lesson) => a + lesson.steps.length, 0),
    )

    // The level, large.
    const levelNumber = el('span', { class: 'lh-num' }, [el('small', {}, ['Level']), String(level.level)])
    const path = el(
      'ol',
      { class: 'rank-path', ariaLabel: 'Ranks' },
      RANKS.map((rank) => {
        const item = el('li', { class: level.level >= rank.level ? 'is-reached' : '', title: `${rank.title}: level ${rank.level}` }, [el('span', { class: 'visually-hidden' }, [`${rank.title}, level ${rank.level}${level.level >= rank.level ? ' (reached)' : ''}`])])
        return item
      }),
    )
    const hero = el('section', { class: 'level-hero card' }, [
      ring(level.progress, 112, 10, 'level-ring', levelNumber),
      el('div', { class: 'lh-copy' }, [
        el('h2', {}, [level.rank]),
        el('p', {}, [`Level ${level.level} with ${xp.toLocaleString('en')} XP. ${level.next - xp} XP to level ${level.level + 1}.`]),
        level.nextRank ? el('p', {}, [`Next rank at level ${level.nextRank.level}: ${level.nextRank.title}.`]) : el('p', {}, ['You hold the highest rank.']),
        path,
      ]),
    ])
    hero.setAttribute('aria-label', 'Your level')

    const stat = (value: string, label: string) => el('li', { class: 'stat-card card' }, [el('strong', {}, [value]), el('span', {}, [label])])
    const stats = el('ul', { class: 'stat-grid' }, [
      stat(`${lessonsDone}/${LESSONS.length}`, 'lessons finished'),
      stat(stepsDone.toLocaleString('en'), 'steps solved'),
      stat(String(streak.current), 'day streak'),
      stat(String(streak.best), 'days in your longest streak'),
      stat(xp.toLocaleString('en'), 'XP'),
    ])

    const statuses = achievementStatus(progress)
    const earnedCount = statuses.reduce((n, status) => n + status.earned, 0)
    const badges = el(
      'ul',
      { class: 'badge-grid' },
      statuses.map((status) => {
        const a = status.achievement
        const single = a.tiers.length === 1
        // The sentence is about the tier being worked towards, or the last one when all are earned.
        const tierIndex = Math.min(status.earned, a.tiers.length - 1)
        const tier = status.earned > 0 ? (single ? 'Earned' : TIER_NAMES[status.earned - 1]) : null
        const head = el('div', { class: 'bc-head' }, [el('strong', {}, [a.title]), tier ? el('span', { class: `bc-tier ${single ? 't-single' : `t-${status.earned}`}` }, [tier]) : null])
        const body = el('div', { class: 'bc-body' }, [head, el('small', {}, [a.describe(a.tiers[tierIndex])])])
        if (status.next !== null && status.next > 1) {
          const nextName = tierName(a, status.earned + 1)
          body.append(el('div', { class: 'bc-progress' }, [bar(Math.min(1, status.value / status.next)), el('span', {}, [`${Math.min(status.value, status.next).toLocaleString('en')}/${status.next.toLocaleString('en')}${nextName ? ` for ${nextName}` : ''}`])]))
        }
        return el('li', { class: `badge-card${status.earned > 0 ? ' is-earned' : ''}` }, [medal(a.icon, status.earned, single), body])
      }),
    )

    const tracks = el(
      'ul',
      { class: 'track-rows' },
      TRACKS.map((track) => {
        const done = track.lessons.filter((slug) => progress.lessons[slug]?.completedAt).length
        const name = el('a', { href: `/learn#track-${track.id}` }, [track.title])
        return el('li', {}, [name, bar(track.lessons.length ? done / track.lessons.length : 0), el('span', { class: 'track-count' }, [`${done}/${track.lessons.length}`])])
      }),
    )

    this.body.replaceChildren(
      hero,
      todayPanel(progress, { picker: true, level: false }),
      stats,
      section(`The last ${WEEKS} weeks`, 'A square for each day; the darker, the more steps you solved. A step passed with the shown answer is not counted here.', [this.calendar()], 'activity'),
      section('Badges', `${earnedCount} of ${BADGE_COUNT} earned.`, [badges]),
      section('Tracks', '', [tracks, el('p', { class: 'form-buttons' }, [link({ view: 'certificates' }, 'Certificates', 'button')])]),
      this.saveNote(),
    )
  }

  /** The last weeks as a grid: a column per week, a row per weekday, Monday first. */
  private calendar(): HTMLElement {
    const activity = getProgress().activity ?? {}
    const today = dayKey()
    const [y, m, d] = today.split('-').map(Number)
    // Monday of this week, in the learner's calendar.
    const weekday = (new Date(y, m - 1, d).getDay() + 6) % 7
    const start = shiftDay(today, -weekday - (WEEKS - 1) * 7)
    const grid = el('div', { class: 'cal-grid', role: 'img' })
    let active = 0
    let total = 0
    for (let week = 0; week < WEEKS; week++) {
      for (let row = 0; row < 7; row++) {
        const day = shiftDay(start, week * 7 + row)
        const steps = activity[day] ?? 0
        const cell = el('span', { class: 'cal-day' })
        if (day > today) cell.classList.add('is-future')
        else {
          if (steps > 0) {
            active += 1
            total += steps
          }
          cell.dataset.level = steps === 0 ? '0' : steps < 5 ? '1' : steps < 10 ? '2' : steps < 20 ? '3' : '4'
          cell.title = `${day}: ${steps} ${steps === 1 ? 'step' : 'steps'}`
        }
        if (day === today) cell.classList.add('is-today')
        cell.style.gridColumn = String(week + 2)
        cell.style.gridRow = String(row + 1)
        grid.append(cell)
      }
    }
    WEEKDAYS.forEach((name, row) => {
      if (row % 2 === 1) return
      const label = el('span', { class: 'cal-label' }, [name])
      label.style.gridRow = String(row + 1)
      label.setAttribute('aria-hidden', 'true')
      grid.append(label)
    })
    grid.setAttribute('aria-label', `In the last ${WEEKS} weeks you practised on ${active} ${active === 1 ? 'day' : 'days'} and solved ${total} ${total === 1 ? 'step' : 'steps'}.`)
    const legend = el('p', { class: 'cal-legend' }, ['Fewer', ...['0', '1', '2', '3', '4'].map((level) => {
      const swatch = el('span', { class: 'cal-day' })
      swatch.dataset.level = level
      return swatch
    }), 'More'])
    legend.setAttribute('aria-hidden', 'true')
    const sum = el('div', { class: 'cal-side' }, [
      el('p', { class: 'cal-sum' }, [el('strong', {}, [String(active)]), ` ${active === 1 ? 'day' : 'days'} with practice`]),
      el('p', { class: 'cal-sum' }, [el('strong', {}, [String(total)]), ` ${total === 1 ? 'step' : 'steps'} solved yourself`]),
      legend,
    ])
    return el('div', { class: 'cal card' }, [grid, sum])
  }

  /** Where the progress is kept, and the way on to the lessons. */
  private saveNote(): HTMLElement {
    const note = el('p', { class: 'lesson-save-note' })
    if (currentUser()) note.textContent = 'Your progress is saved to your account.'
    else if (accountsAvailable()) {
      const signUp = el('button', { type: 'button', class: 'link-button' }, ['Create a free account'])
      signUp.addEventListener('click', () => void openAuthDialog('signup', 'student'))
      note.append('Your progress is saved in this browser. ', signUp, ' to keep it on every device.')
    } else note.textContent = 'Your progress is saved in this browser.'
    return el('div', { class: 'progress-foot' }, [note, link({ view: 'learn' }, 'Back to the course', 'button primary')])
  }

  destroy(): void {
    for (const stop of this.stops) stop()
    this.root.remove()
  }
}
