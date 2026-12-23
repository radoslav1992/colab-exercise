/** The few icons of the page, as inline SVG that takes the text colour. */
const PATHS = {
  play: '<path d="M5 3.5v9l7.5-4.5z" fill="currentColor" stroke="none"/>',
  spinner: '<path d="M8 2a6 6 0 1 0 6 6" class="spin"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  up: '<path d="M8 13V3M4 7l4-4 4 4"/>',
  down: '<path d="M8 3v10M4 9l4 4 4-4"/>',
  trash: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M6.8 7v3.5M9.2 7v3.5"/>',
  check: '<path d="M3 8.5l3.2 3.2L13 4.8"/>',
  cross: '<path d="M4 4l8 8M12 4l-8 8"/>',
  dot: '<circle cx="8" cy="8" r="2.5" fill="currentColor" stroke="none"/>',
  edit: '<path d="M3 13l.6-2.8L10.8 3l2.2 2.2-7.2 7.2zM9.5 4.3l2.2 2.2"/>',
  done: '<path d="M3 8.5l3.2 3.2L13 4.8"/>',
  // The game, the theme switch and the lesson's buttons.
  flame: '<path d="M8 14c2.6 0 4.5-1.9 4.5-4.4 0-2-1.2-3.3-2.3-4.6-.3 1.2-1 1.9-1.8 2.2C8.6 5.2 8 3.2 6.2 2c.2 1.8-.6 3-1.5 4.2C4 7.2 3.5 8.3 3.5 9.6 3.5 12.1 5.4 14 8 14z"/>',
  bolt: '<path d="M9 1.8L3.5 9H8l-1 5.2L12.5 7H8z"/>',
  target: '<circle cx="8" cy="8" r="5.8"/><circle cx="8" cy="8" r="2.6"/><circle cx="8" cy="8" r=".7" fill="currentColor" stroke="none"/>',
  calendar: '<rect x="2.5" y="3.5" width="11" height="10" rx="1.8"/><path d="M2.5 6.8h11M5.5 2v3M10.5 2v3M6 10.2l1.4 1.4 2.8-2.8"/>',
  weekend: '<rect x="2.5" y="3.5" width="11" height="10" rx="1.8"/><path d="M2.5 6.8h11M5.5 2v3M10.5 2v3"/><circle cx="6" cy="10.2" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="10.2" r="1" fill="currentColor" stroke="none"/>',
  sun: '<circle cx="8" cy="8" r="2.8"/><path d="M8 1.6v1.5M8 12.9v1.5M1.6 8h1.5M12.9 8h1.5M3.5 3.5l1 1M11.5 11.5l1 1M12.5 3.5l-1 1M4.5 11.5l-1 1"/>',
  moon: '<path d="M13.2 9.4A5.6 5.6 0 0 1 6.6 2.8a5.6 5.6 0 1 0 6.6 6.6z"/>',
  monitor: '<rect x="2" y="3" width="12" height="8" rx="1.5"/><path d="M6 13.5h4M8 11v2.5"/>',
  steps: '<path d="M2.5 13.5H6v-3.2h3.4V7h3.4V3.5"/>',
  cap: '<path d="M1.5 6.2L8 3l6.5 3.2L8 9.4zM4.2 7.8v3c1 1 2.3 1.5 3.8 1.5s2.8-.5 3.8-1.5v-3"/>',
  gem: '<path d="M4.5 2.5h7L14 6l-6 7.5L2 6zM2 6h12M6 6l2 7.5L10 6"/>',
  map: '<path d="M1.8 4l4-1.5 4.4 1.5 4-1.5V12l-4 1.5L5.8 12l-4 1.5zM5.8 2.5V12M10.2 4v9.5"/>',
  rocket: '<path d="M8 1.8c2 1.6 3 3.7 3 6.2v2.5H5V8c0-2.5 1-4.6 3-6.2zM5 9l-2 2v2.3l2-.9M11 9l2 2v2.3l-2-.9M8 12v2.2"/><circle cx="8" cy="6.6" r="1.1"/>',
  crown: '<path d="M2 5l3 3 3-4.5L11 8l3-3-1.2 7.5H3.2z"/>',
  bulb: '<path d="M5.5 9.8a4 4 0 1 1 5 0c-.5.4-.8 1-.8 1.7H6.3c0-.7-.3-1.3-.8-1.7zM6.5 13.8h3"/>',
  chat: '<path d="M2.5 3.5h11V11H8l-3.5 2.5V11h-2z"/>',
  eye: '<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="1.8"/>',
  restart: '<path d="M2.8 8a5.2 5.2 0 1 0 1.6-3.7M2.5 2.5v2.8h2.8"/>',
  chevron: '<path d="M4 6l4 4 4-4"/>',
  arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
  book: '<path d="M2.5 3.5c2-.6 3.8-.4 5.5.7 1.7-1.1 3.5-1.3 5.5-.7V12c-2-.6-3.8-.4-5.5.7-1.7-1.1-3.5-1.3-5.5-.7zM8 4.2v8.5"/>',
  lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
  sparkle: '<path d="M7 2.5l1.2 3.3 3.3 1.2-3.3 1.2L7 11.5 5.8 8.2 2.5 7l3.3-1.2zM12.2 10.5v3M10.7 12h3"/>',
  levelup: '<path d="M4 8.5l4-4 4 4M4 12.5l4-4 4 4"/>',
  puzzle: '<path d="M2.5 5.5h3.2a1.7 1.7 0 1 1 2.6 0h3.2v3a1.7 1.7 0 1 1 0 2.4v2.6h-9z"/>',
  clock: '<circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.6"/>',
  award: '<circle cx="8" cy="6" r="4"/><path d="M5.6 9.3L4.5 14 8 12.2 11.5 14l-1.1-4.7"/>',
  code: '<path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5"/>',
} as const

export type IconName = keyof typeof PATHS

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('icon', `icon-${name}`)
  // Static markup from the table above, never from a notebook.
  svg.innerHTML = PATHS[name]
  return svg
}
