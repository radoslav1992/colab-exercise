/**
 * Light or dark, for the landing page and the app. The choice is kept in this browser; without a
 * choice the page follows the system. public/theme.js applies a saved choice before the first
 * paint, so a page never flashes in the other theme.
 */
import { savedTheme, saveTheme, type Theme } from './storage.ts'
import { icon } from './ui/icons.ts'

function effectiveTheme(): Theme {
  const set = document.documentElement.dataset.theme
  if (set === 'light' || set === 'dark') return set
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Make `button` the theme switch: it shows the theme it switches to (a moon on a light page), and says so in words to screen readers. */
export function themeSwitch(button: HTMLButtonElement): void {
  const show = () => {
    const now = effectiveTheme()
    const label = now === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme'
    button.replaceChildren(icon(now === 'dark' ? 'sun' : 'moon'))
    button.setAttribute('aria-label', label)
    button.title = label
    button.dataset.theme = now
  }
  const saved = savedTheme()
  if (saved) document.documentElement.dataset.theme = saved
  show()
  button.addEventListener('click', () => {
    const next: Theme = effectiveTheme() === 'dark' ? 'light' : 'dark'
    saveTheme(next)
    document.documentElement.dataset.theme = next
    show()
  })
  // Without a choice the page follows the system, and so does the label.
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', show)
}
