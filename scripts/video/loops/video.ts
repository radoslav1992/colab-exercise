import type { VideoScript } from '../script.ts'

export default {
  lesson: 'loops',
  title: 'The for loop',
  description: 'Print every item of a list with two lines of code, then add the numbers up, in a real lesson that checks each step.',
  hook: {
    ask: ['Seven days.', 'Seven lines?'],
    code: 'print("Mon")\nprint("Tue")\nprint("Wed")\nprint("Thu")\nprint("Fri")\nprint("Sat")\nprint("Sun")',
    note: 'and for a whole year?',
  },
  beats: [
    { say: '[curious] You want to print every day of the week. Seven lines? And for a whole year? [pause]', scene: 'hook' },
    { say: '[confident] This is the for loop, in {60 seconds|sixty seconds}. [pause]', scene: 'title' },
    { say: 'Here is a list of seven days.', scene: 'lesson', look: 'page', do: [{ look: 'setup', on: 'list' }, { mark: 'days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]', in: 'setup', on: 'seven' }] },
    { say: 'Fill the first gap with days, the list to walk through. [pause]', fill: 'days' },
    { say: 'Fill the second with day, one item at a time. [pause]', fill: 'day' },
    { say: 'Press Run.', run: true },
    { say: 'Two lines of code, seven lines of output. [pause]', mark: 'for day in days:\n    print(day)' },
    { say: 'Python takes the first day, runs the indented line, and goes back for the next. [pause]', mark: 'Mon', do: [{ mark: 'print(day)', on: 'indented' }, { mark: 'Tue', on: 'next' }] },
    { say: 'Now add numbers up. Total starts at {0|zero}.', skip: 'range', do: [{ look: 'cell', on: 'add' }, { mark: 'total = 0', on: 'starts' }] },
    { say: 'In every round, add the temperature to it. [pause]', fill: 'total = total + temp' },
    { say: 'Run it.', run: true },
    { say: '{119|One hundred and nineteen} in all, {17|seventeen} on average. [pause]', mark: 'total: 119', do: [{ mark: 'average: 17.0', on: '17' }] },
    { say: '[warmly] That was one lesson from Mind to Code, a free course in Python and AI.', scene: 'course' },
    { say: 'It runs in your browser, and checks every step. [pause]' },
    { say: 'Try the next one, at {mindtocode.com|mind to code dot com}.', scene: 'outro' },
  ],
} satisfies VideoScript
