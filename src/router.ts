/**
 * Addresses of the views of the app. Each view is a real file on the server (app.html is written
 * as playground.html, courses.html, course.html, ... when the site is built, see vite.config.ts),
 * so reload and back/forward work everywhere and an unknown address is a real 404. Which course
 * or assignment a view shows is in the query string.
 *
 * The start page "/" is not a view of the app: it is the landing page, a document of its own
 * (index.html), and a link to it loads that document.
 *
 * A lesson of the self-paced course has its name in the path, /lesson/tokens, and a file of its
 * own like every other page (lesson/tokens.html), so a lesson that does not exist is a real 404.
 */
import { LESSON_ORDER } from './learn/tracks.ts'

export type Route =
  /** `sample` opens one of the sample notebooks: its file name without ".ipynb" (src/samples.ts). */
  | { view: 'playground'; sample?: string }
  /** The course map of the self-paced lessons. */
  | { view: 'learn' }
  /** One lesson: its file name in /lessons without ".md". */
  | { view: 'lesson'; slug: string }
  /** What a learner has done: level, streak, daily goal, badges and every track. */
  | { view: 'progress' }
  /** What there is to practise besides the lessons: the puzzle of the day, review, the skills test and the exams. */
  | { view: 'practice' }
  | { view: 'daily' }
  | { view: 'review' }
  | { view: 'test' }
  | { view: 'exam' }
  /** Python's error messages in plain words. */
  | { view: 'errors' }
  /** The learner's certificates, and those they can make. */
  | { view: 'certificates' }
  /** One certificate, for anybody who has its address. */
  | { view: 'certificate'; id: string }
  | { view: 'courses' }
  | { view: 'course'; id: string }
  | { view: 'assignment'; id: string }
  | { view: 'starter'; id: string }
  | { view: 'submission'; assignment: string; student: string }
  /** The assistant that helps a teacher build a notebook or an assignment. */
  | { view: 'assistant' }
  | { view: 'account' }
  | { view: 'privacy' }
  | { view: 'reset' }
  | { view: 'not-found' }

/** The pages of the app, which the build writes next to index.html. Keep in step with `parseRoute`. */
export const PAGES = ['playground', 'learn', 'progress', 'practice', 'daily', 'review', 'test', 'exam', 'errors', 'certificates', 'certificate', 'courses', 'course', 'assignment', 'starter', 'submission', 'assistant', 'account', 'privacy', 'reset'] as const

/** The lessons' pages, which the build also writes: "lesson/tokens" is the file lesson/tokens.html. */
export const LESSON_PAGES: string[] = LESSON_ORDER.map((slug) => `lesson/${slug}`)

const ID = /^[a-z0-9]{20}$/
/** The shape of a sample's name. Whether there is such a sample is decided where the list is (src/app.ts). */
const SAMPLE = /^[a-z0-9][a-z0-9-]{0,60}$/

export function parseRoute(location: { pathname: string; search: string }): Route {
  const path = location.pathname.replace(/\/+$/, '') || '/'
  const query = new URLSearchParams(location.search)
  const id = query.get('id') ?? ''
  if (path.startsWith('/lesson/')) {
    const slug = path.slice('/lesson/'.length)
    return LESSON_ORDER.includes(slug) ? { view: 'lesson', slug } : { view: 'not-found' }
  }
  switch (path) {
    case '/playground': {
      const sample = query.get('sample') ?? ''
      return SAMPLE.test(sample) ? { view: 'playground', sample } : { view: 'playground' }
    }
    case '/learn':
      return { view: 'learn' }
    case '/progress':
      return { view: 'progress' }
    case '/practice':
    case '/daily':
    case '/review':
    case '/test':
    case '/exam':
    case '/errors':
    case '/certificates':
      return { view: path.slice(1) as 'practice' | 'daily' | 'review' | 'test' | 'exam' | 'errors' | 'certificates' }
    case '/certificate':
      return ID.test(id) ? { view: 'certificate', id } : { view: 'not-found' }
    case '/courses':
      return { view: 'courses' }
    case '/course':
      return ID.test(id) ? { view: 'course', id } : { view: 'not-found' }
    case '/assignment':
      return ID.test(id) ? { view: 'assignment', id } : { view: 'not-found' }
    case '/starter':
      return ID.test(id) ? { view: 'starter', id } : { view: 'not-found' }
    case '/submission': {
      const student = query.get('student') ?? ''
      return ID.test(id) && ID.test(student) ? { view: 'submission', assignment: id, student } : { view: 'not-found' }
    }
    case '/assistant':
      return { view: 'assistant' }
    case '/account':
      return { view: 'account' }
    case '/privacy':
      return { view: 'privacy' }
    case '/reset':
      return { view: 'reset' }
    default:
      return { view: 'not-found' }
  }
}

export function hrefFor(route: Route): string {
  switch (route.view) {
    case 'not-found':
      return '/'
    case 'playground':
      return route.sample ? `/playground?sample=${route.sample}` : '/playground'
    case 'lesson':
      return `/lesson/${route.slug}`
    case 'course':
    case 'assignment':
    case 'starter':
    case 'certificate':
      return `/${route.view}?id=${route.id}`
    case 'submission':
      return `/submission?id=${route.assignment}&student=${route.student}`
    default:
      return `/${route.view}`
  }
}

type Listener = (route: Route) => void
let listener: Listener | null = null

/** Start routing: `onRoute` is called now and after every navigation, back and forward included. */
export function startRouter(onRoute: Listener): void {
  listener = onRoute
  window.addEventListener('popstate', () => onRoute(parseRoute(window.location)))
  onRoute(parseRoute(window.location))
}

export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const href = hrefFor(route)
  if (options.replace) window.history.replaceState(null, '', href)
  else if (href !== window.location.pathname + window.location.search) window.history.pushState(null, '', href)
  listener?.(parseRoute(window.location))
}

/** A link to a view. A plain click navigates inside the page; anything else (new tab, ...) is the browser's. */
export function link(route: Route, text: string, className = ''): HTMLAnchorElement {
  const node = document.createElement('a')
  node.href = hrefFor(route)
  node.textContent = text
  if (className) node.className = className
  node.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(route)
  })
  return node
}
