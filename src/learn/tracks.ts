/**
 * The tracks of the course and the order of their lessons. Each name is a file in /lessons
 * (the lesson's address is /lesson/<name>). A test checks that every file is listed once.
 */
import type { Track } from './types.ts'

export const TRACKS: Track[] = [
  {
    id: 'next-word',
    title: 'How a language model picks the next word',
    description: 'Text becomes numbers, numbers become probabilities, and one word is drawn. You build each part yourself.',
    doodle: 'language-model',
    lessons: ['tokens', 'counting-next-words', 'softmax', 'temperature', 'sampling'],
  },
  {
    id: 'meaning',
    title: 'Meaning as vectors',
    description: 'Words become lists of numbers, and words with similar meanings end up close together.',
    doodle: 'sparkle',
    lessons: ['word-vectors', 'nearest-words', 'embedding-table'],
  },
  {
    id: 'attention',
    title: 'Attention',
    description: 'The step at the heart of the transformer: every word decides how much to look at every other word.',
    doodle: 'attention',
    lessons: ['attention-weights', 'self-attention'],
  },
]

/** Every lesson's name, in course order. */
export const LESSON_ORDER: string[] = TRACKS.flatMap((track) => track.lessons)
