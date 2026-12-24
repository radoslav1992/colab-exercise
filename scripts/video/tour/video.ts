import type { VideoScript } from '../script.ts'

const markdown = (id: string, source: string) => ({ cell_type: 'markdown', id, metadata: {}, source })
const code = (id: string, source: string) => ({ cell_type: 'code', id, metadata: {}, execution_count: null, outputs: [], source })

/** What somebody might try on the playground: real Python, and a picture made of text. */
const DICE = {
  cells: [
    markdown('dice', '# Two dice, 500 throws\n\nWhich total comes up most often?'),
    code('throws', 'from random import randint, seed\n\nseed(6)\ndef throw():\n    return randint(1, 6) + randint(1, 6)\n\nthrows = [throw() for _ in range(500)]\nfor total in range(2, 13):\n    print(f"{total:2}", "█" * (throws.count(total) // 3))'),
  ],
  metadata: {},
  nbformat: 4,
  nbformat_minor: 5,
}

/** For the pages with one narrow column: a narrower window, so everything in it is larger. */
const LARGE = { width: 1000 }

/** The whole site in a minute: one short shot for each page, from the first lesson to a class of one's own. */
export default {
  lesson: 'first-program',
  title: 'Mind to Code',
  description: 'A tour of Mind to Code: lessons that check your Python as you go, a puzzle every day, a playground, exams with a certificate, and courses for teachers.',
  sample: true,
  corner: 'the tour, in 60 seconds',
  ending: 'write your first line today',
  before: ['hello'],
  hook: {
    ask: ["You don't learn", 'Python by', 'watching.'],
    code: 'for day in week:\n    write_code()',
    note: 'you learn it by typing',
  },
  beats: [
    { say: "[confident] You don't learn Python by watching. You learn it by typing. [pause]", scene: 'hook' },
    { say: 'This is Mind to Code, in {60 seconds|sixty seconds}. [pause]', scene: 'title' },
    { say: 'Every lesson runs real Python.', scene: 'lesson', look: 'page' },
    { say: 'Fill the gap,', fill: '4 * 9 + 6' },
    { say: 'press Run,', run: true },
    { say: 'and your answer is checked on the spot. [pause]', mark: '42', on: 'answer' },
    { say: 'There are more than {120|a hundred and twenty} short lessons,', open: '/learn', mark: '122 bite-sized lessons' },
    { say: 'from your first line of code to {AI|A.I.} agents of your own. [pause]', zoom: '.track-jump', do: [{ mark: 'Python from zero', on: 'line' }, { mark: 'Build your first agent', on: 'agents' }] },
    { say: 'Stuck on an error?', open: '/errors', page: LARGE, press: '.error-search input' },
    { say: 'Type it in, and read what it means in plain English. [pause]', type: "KeyError: 'tea'", do: [{ mark: 'The dictionary has no such key.', on: 'plain' }] },
    { say: 'A new puzzle every day, plus streaks and levels, keeps you practicing. [pause]', open: '/practice', page: LARGE, point: '.puzzle-card .button', on: 'puzzle', do: [{ ring: '.stat-pill', on: 'streaks' }] },
    { say: 'The playground is a whole notebook, for your own ideas. [pause]', open: '/playground', page: { ...LARGE, notebook: { name: 'dice.ipynb', content: DICE } }, press: '.actions .button.primary', until: '.cell-outputs pre', on: 'playground', do: [{ scroll: [230, 190], on: 'notebook' }] },
    { say: 'Take the skills test to find your level.', open: '/test', page: LARGE, point: '.test-page .button.primary', on: 'level' },
    { say: 'Then sit an exam,', open: '/exam', page: LARGE, ring: '.exam-row', on: 'exam' },
    { say: 'and earn a certificate with your name on it. [pause]', open: '/certificate?id={certificate}', mark: 'Your Name', on: 'name' },
    { say: 'Teaching a class? Send everyone a notebook, see who handed it in, and grade it online. [pause]', open: '/assignment?id={assignment}', page: LARGE, ring: '.counts', on: 'handed' },
    { say: '[warmly] It all runs in your browser, with nothing to install.', open: '/', point: '.hero .button.primary', on: 'nothing' },
    { say: 'Start your first lesson, at {mindtocode.com|mind to code dot com}.', scene: 'outro' },
  ],
} satisfies VideoScript
