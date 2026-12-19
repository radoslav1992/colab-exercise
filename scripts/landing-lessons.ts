/**
 * Writes the list of lessons on the landing page (index.html, the <ul class="track-list"> in the
 * section "The lessons") from src/learn/tracks.ts and the titles in /lessons, and the numbers of
 * tracks and lessons where the page states them (the comments "count:tracks" and "count:lessons"). Run it after adding,
 * renaming or moving a lesson: `npm run landing`. A test (tests/unit/site.test.ts) fails while the
 * page and the course disagree.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseLesson } from '../src/learn/parse.ts'
import { TRACKS } from '../src/learn/tracks.ts'

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const page = readFileSync('index.html', 'utf8')
const start = page.indexOf('<ul class="track-list">')
const end = page.indexOf('</ul>', start)
if (start < 0 || end < 0) throw new Error('index.html has no <ul class="track-list">.')
const indent = page.slice(page.lastIndexOf('\n', start) + 1, start)

let number = 1
const items = TRACKS.map((track) => {
  const first = number
  number += track.lessons.length
  const lessons = track.lessons.map((slug) => {
    const { title } = parseLesson(slug, readFileSync(`lessons/${slug}.md`, 'utf8'))
    return `${indent}      <li><a href="/lesson/${slug}">${escape(title)}</a></li>`
  })
  return [
    `${indent}  <li class="track">`,
    `${indent}    <!-- doodle:${track.doodle} -->`,
    `${indent}    <h3>${escape(track.title)}</h3>`,
    `${indent}    <p>${escape(track.description)}</p>`,
    `${indent}    <ol${first === 1 ? '' : ` start="${first}"`}>`,
    ...lessons,
    `${indent}    </ol>`,
    `${indent}  </li>`,
  ].join('\n')
})

const list = `<ul class="track-list">\n${items.join('\n')}\n${indent}`
// The numbers the page states in words: "<!-- count:lessons -->122<!-- /count --> interactive lessons".
const counts: Record<string, number> = { tracks: TRACKS.length, lessons: number - 1 }
const written = (page.slice(0, start) + list + page.slice(end)).replace(/<!-- count:(tracks|lessons) -->\d+<!-- \/count -->/g, (_match, name: string) => `<!-- count:${name} -->${counts[name]}<!-- /count -->`)
writeFileSync('index.html', written)
console.log(`${TRACKS.length} tracks and ${number - 1} lessons written to index.html.`)
