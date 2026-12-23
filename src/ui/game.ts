/**
 * The pieces of the game that pages show (the rules are in src/learn/game.ts): a ring, the level
 * bar, the pill in the header, the "Today" panel with the daily goal and quests, medals, and the
 * small messages that say what was just earned.
 *
 * Every piece is drawn from the progress it is given, and drawn again when the progress changes.
 * Numbers that a ring or a bar shows are also there as text for screen readers.
 */
import { DAILY_GOALS, type CourseProgress } from '../../shared/progress.ts'
import { dailyGoal, levelInfo, questsFor, streakInfo, totalXp, type BadgeIcon, type LevelInfo, type Reward } from '../learn/game.ts'
import { onRewards, setDailyGoal } from '../learn/store.ts'
import { link } from '../router.ts'
import { el } from './dom.ts'
import { icon, type IconName } from './icons.ts'

/** Markup of this project's own, never anything a person typed. */
function fromMarkup(markup: string): Element {
  const holder = document.createElement('template')
  holder.innerHTML = markup
  return holder.content.firstElementChild as Element
}

/** A ring that is filled as far as `share` (0 to 1), with something small in the middle. Decoration: say the number in text as well. */
export function ring(share: number, size = 64, stroke = 7, className = '', label: Node | string | null = null): HTMLElement {
  const radius = (size - stroke) / 2
  const around = 2 * Math.PI * radius
  const filled = Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0))
  const circle = (name: string, extra = '') => `<circle class="${name}" cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke-width="${stroke}"${extra}/>`
  const dash = ` stroke-dasharray="${around.toFixed(2)}" stroke-dashoffset="${(around * (1 - filled)).toFixed(2)}"`
  const svg = fromMarkup(`<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${circle('ring-bg')}${circle('ring-fg', dash)}</svg>`)
  const node = el('span', { class: `ring-wrap ${className}`.trim() }, [svg, label !== null ? el('span', { class: 'ring-label' }, [label]) : null])
  node.style.width = `${size}px`
  node.style.height = `${size}px`
  node.setAttribute('aria-hidden', 'true')
  return node
}

/** A bar that is filled as far as `share` (0 to 1). Decoration, like the ring. */
export function bar(share: number, className = ''): HTMLElement {
  const fill = el('span')
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`
  const node = el('span', { class: `progress ${className}`.trim() }, [fill])
  node.setAttribute('aria-hidden', 'true')
  return node
}

/** The level, its name, and how far it is to the next one. */
export function levelBar(info: LevelInfo, className = ''): HTMLElement {
  const number = el('span', { class: 'level-num' }, [String(info.level)])
  number.setAttribute('aria-hidden', 'true')
  return el('div', { class: `level-bar ${className}`.trim() }, [
    number,
    el('div', { class: 'level-body' }, [
      el('div', { class: 'level-line' }, [el('strong', {}, [`Level ${info.level}: ${info.rank}`]), el('span', {}, [`${info.next - info.xp} XP to level ${info.level + 1}`])]),
      bar(info.progress, 'level-progress'),
    ]),
  ])
}

export function streakText(current: number, safe: boolean): string {
  if (current === 0) return 'Solve a step to start a streak.'
  const days = `${current}-day streak`
  return safe ? `${days}. Safe for today.` : `${days}. Practise today to keep it.`
}

const GOAL_NAMES: Record<number, string> = { 3: 'Casual', 5: 'Regular', 10: 'Serious', 20: 'Intense' }

/** The four daily goals to choose from. */
export function goalPicker(progress: CourseProgress): HTMLElement {
  const chosen = dailyGoal(progress).goal
  const group = el(
    'div',
    { class: 'seg goal-picker', role: 'group', ariaLabel: 'Daily goal' },
    DAILY_GOALS.map((steps) => {
      const choice = el('button', { type: 'button', class: `seg-button${steps === chosen ? ' is-on' : ''}`, title: `${steps} steps a day` }, [GOAL_NAMES[steps], ' ', el('small', {}, [String(steps)])])
      choice.setAttribute('aria-pressed', String(steps === chosen))
      choice.addEventListener('click', () => setDailyGoal(steps))
      return choice
    }),
  )
  return group
}

/** Today's goal, the streak and the daily quests, with the level underneath. `picker` puts the choice of goal into the panel. */
export function todayPanel(progress: CourseProgress, options: { picker?: boolean; level?: boolean } = {}): HTMLElement {
  const goal = dailyGoal(progress)
  const streak = streakInfo(progress)
  const quests = questsFor(progress)
  const left = goal.goal - goal.steps
  const middle = goal.met ? icon('check') : el('span', { class: 'goal-count' }, [el('strong', {}, [String(goal.steps)]), `/${goal.goal}`])
  const streakLine = el('p', { class: `today-streak${streak.safe ? ' is-safe' : streak.atRisk ? ' is-risk' : ''}` }, [icon('flame'), ` ${streakText(streak.current, streak.safe)}`])
  const title = el('h2', { id: 'today-title' }, ['Today'])
  const copy = el('div', { class: 'today-copy' }, [
    title,
    el('p', {}, [goal.met ? `Daily goal reached: ${goal.steps} steps.` : `${left} more ${left === 1 ? 'step' : 'steps'} to reach your daily goal.`]),
    streakLine,
    options.picker ? goalPicker(progress) : link({ view: 'progress' }, 'Change daily goal', 'today-change'),
  ])
  const done = quests.filter((quest) => quest.done).length
  const items = quests.map((quest) => {
    const mark = el('span', { class: 'q-icon' }, [icon(quest.done ? 'check' : 'target')])
    mark.setAttribute('aria-hidden', 'true')
    const titleEl = el('span', { class: 'q-title' }, [quest.title, el('span', { class: 'visually-hidden' }, [quest.done ? ' (done)' : ` (${quest.value} of ${quest.target})`])])
    const body = el('span', { class: 'q-body' }, [titleEl, !quest.done && quest.target > 1 ? bar(quest.value / quest.target, 'q-progress') : null])
    const count = !quest.done && quest.target > 1 ? el('span', { class: 'q-count' }, [`${quest.value}/${quest.target}`]) : null
    count?.setAttribute('aria-hidden', 'true')
    return el('li', { class: quest.done ? 'is-done' : '' }, [mark, body, count, el('span', { class: 'q-xp' }, [`+${quest.xp} XP`])])
  })
  const section = el('section', { class: 'today card' }, [
    el('div', { class: 'today-main' }, [
      el('div', { class: 'today-goal' }, [ring(goal.steps / goal.goal, 88, 9, `goal-ring${goal.met ? ' is-met' : ''}`, middle), copy]),
      el('div', { class: 'today-quests' }, [el('h3', {}, ['Daily quests ', el('small', {}, [`${done} of ${quests.length} done, new ones at midnight`])]), el('ul', { class: 'quests' }, items)]),
    ]),
    options.level === false ? null : levelBar(levelInfo(totalXp(progress)), 'today-level'),
  ])
  section.setAttribute('aria-labelledby', title.id)
  return section
}

/** The pill in the header: streak, today's goal and the level. It leads to the progress page. */
export function statPill(progress: CourseProgress): HTMLAnchorElement {
  const xp = totalXp(progress)
  const level = levelInfo(xp)
  const streak = streakInfo(progress)
  const goal = dailyGoal(progress)
  const node = link({ view: 'progress' }, '', 'stat-pill')
  const streakNote = streak.current === 0 ? 'No streak yet' : streak.safe ? `${streak.current}-day streak` : `${streak.current}-day streak, practise today to keep it`
  node.title = `${streakNote}. Daily goal: ${Math.min(goal.steps, goal.goal)} of ${goal.goal} steps. Level ${level.level}, ${xp} XP. See your progress.`
  const chip = el('span', { class: 'lvl-chip' }, [`Lv ${level.level}`])
  chip.style.setProperty('--p', String(level.progress))
  node.append(
    // The name read out includes the numbers on screen.
    el('span', { class: `stat stat-streak${streak.safe && streak.current > 0 ? ' is-hot' : streak.atRisk ? ' is-risk' : ''}` }, [icon('flame'), String(streak.current), el('span', { class: 'visually-hidden' }, [' day streak, '])]),
    el('span', { class: 'stat stat-goal' }, [
      ring(goal.steps / goal.goal, 18, 3, `goal-ring${goal.met ? ' is-met' : ''}`),
      el('span', { class: 'stat-extra' }, [`${Math.min(goal.steps, goal.goal)}/${goal.goal}`]),
      el('span', { class: 'visually-hidden' }, [' steps of today’s goal, ']),
    ]),
    el('span', { class: 'stat stat-level' }, [chip, el('span', { class: 'visually-hidden' }, [`, ${xp} XP. See your progress.`])]),
  )
  return node
}

const BADGE_ICONS: Record<BadgeIcon, IconName> = {
  puzzle: 'puzzle',
  review: 'restart',
  steps: 'steps',
  cap: 'cap',
  flame: 'flame',
  bolt: 'bolt',
  gem: 'gem',
  map: 'map',
  rocket: 'rocket',
  target: 'target',
  calendar: 'calendar',
  moon: 'moon',
  sun: 'sun',
  weekend: 'weekend',
  crown: 'crown',
}

/** A medal: bronze, silver or gold (tier 1 to 3), violet for a badge without tiers, grey with a lock while it is not earned. */
export function medal(badge: BadgeIcon, tier: number, single: boolean, size = 40): HTMLElement {
  const locked = tier <= 0
  const node = el('span', { class: `medal ${locked ? 'is-locked' : single ? 'is-single' : `tier-${tier}`}` }, [icon(BADGE_ICONS[badge])])
  node.style.width = `${size}px`
  node.style.height = `${size}px`
  if (locked) node.append(el('span', { class: 'medal-lock' }, [icon('lock')]))
  node.setAttribute('aria-hidden', 'true')
  return node
}

// --- What was just earned -----------------------------------------------------------------------------

type BadgeReward = Extract<Reward, { kind: 'badge' }>
type Item = Reward | { kind: 'badges'; badges: BadgeReward[] }

/** Several badges from one step become one message, so they do not push quests and a new level off the screen. */
function group(rewards: Reward[]): Item[] {
  const badges = rewards.filter((reward): reward is BadgeReward => reward.kind === 'badge')
  if (badges.length < 2) return rewards
  const out: Item[] = []
  for (const reward of rewards) {
    if (reward.kind !== 'badge') out.push(reward)
    else if (reward === badges[0]) out.push({ kind: 'badges', badges })
  }
  return out
}

interface ToastContent {
  mark: Node
  tone: string
  title: string
  text: string
  xp?: number
  more?: string
}

function content(item: Item): ToastContent {
  switch (item.kind) {
    case 'badges':
      return {
        mark: el('span', { class: 'medal-stack' }, item.badges.slice(0, 3).map((badge) => medal(badge.icon, badge.tierNumber, badge.single, 26))),
        tone: 'amber',
        title: `${item.badges.length} badges unlocked`,
        text: item.badges.map((badge) => `${badge.title}${badge.tier ? ` (${badge.tier})` : ''}`).join(', '),
        more: 'See all badges',
      }
    case 'quest':
      return { mark: icon('target'), tone: 'blue', title: 'Quest complete', text: item.title, xp: item.xp }
    case 'goal':
      return { mark: icon('calendar'), tone: 'green', title: 'Daily goal reached', text: `${item.goal} steps today. See you tomorrow?`, xp: item.xp }
    case 'streak':
      return { mark: icon('flame'), tone: 'rose', title: `${item.days}-day streak`, text: 'You practised again today. Keep it going.' }
    case 'badge':
      return {
        mark: medal(item.icon, item.tierNumber, item.single, 34),
        tone: 'amber',
        title: 'Badge unlocked',
        text: `${item.title}${item.tier ? `, ${item.tier}` : ''}: ${item.description}`,
        more: 'See all badges',
      }
    case 'level':
      return { mark: icon('levelup'), tone: 'violet', title: `Level ${item.level}`, text: item.newRank ? `New rank: ${item.rank}.` : `Rank: ${item.rank}. Keep going.`, more: 'See your progress' }
  }
}

const MAX_TOASTS = 4

/** The list in the corner that says what was just earned. One for the whole app. */
export class Toaster {
  readonly root = el('ol', { class: 'toasts', ariaLabel: 'Rewards' })
  private readonly stop: () => void

  constructor() {
    this.root.setAttribute('aria-live', 'polite')
    this.stop = onRewards((rewards) => {
      for (const item of group(rewards)) this.show(item)
    })
  }

  private show(item: Item): void {
    const c = content(item)
    const big = item.kind === 'level'
    const medalMark = item.kind === 'badge' || item.kind === 'badges'
    const mark = el('span', { class: `toast-icon${medalMark ? ' is-medal' : ''}` }, [c.mark])
    mark.setAttribute('aria-hidden', 'true')
    const toast = el('li', { class: `toast tone-${c.tone}${big ? ' is-big' : ''}` })
    const dismiss = () => {
      window.clearTimeout(timer)
      toast.remove()
    }
    const more = c.more ? link({ view: 'progress' }, c.more, 'toast-link') : null
    more?.addEventListener('click', dismiss)
    const close = el('button', { type: 'button', class: 'toast-close', ariaLabel: 'Dismiss' }, [icon('cross')])
    close.addEventListener('click', dismiss)
    if (big) {
      const confetti = el('div', { class: 'confetti' }, Array.from({ length: 14 }, (_, i) => {
        const piece = el('span')
        piece.style.setProperty('--i', String(i))
        return piece
      }))
      confetti.setAttribute('aria-hidden', 'true')
      toast.append(confetti)
    }
    toast.append(mark, el('div', { class: 'toast-body' }, [el('strong', {}, [c.title]), el('span', {}, [c.text]), more]))
    if (c.xp) toast.append(el('span', { class: 'toast-xp' }, [`+${c.xp} XP`]))
    toast.append(close)
    const timer = window.setTimeout(dismiss, big ? 7000 : 5500)
    this.root.append(toast)
    while (this.root.children.length > MAX_TOASTS) this.root.firstElementChild?.remove()
  }

  destroy(): void {
    this.stop()
    this.root.remove()
  }
}
