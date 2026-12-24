import { existsSync, readdirSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LESSON_ORDER } from './tracks.ts'
import { VIDEOS } from './videos.ts'

describe('lesson videos', () => {
  it('belong to a lesson, and have a film and a poster of a size to load on a phone', () => {
    for (const [slug, video] of Object.entries(VIDEOS)) {
      expect(LESSON_ORDER).toContain(slug)
      expect(video.seconds).toBeLessThanOrEqual(62)
      expect(statSync(`public/videos/${slug}.mp4`).size).toBeLessThan(6_000_000)
      expect(statSync(`public/videos/${slug}.jpg`).size).toBeLessThan(200_000)
    }
  })

  it('are all listed, and no script was left without its narration', () => {
    expect(readdirSync('public/videos').sort()).toEqual(Object.keys(VIDEOS).flatMap((slug) => [`${slug}.jpg`, `${slug}.mp4`]).sort())
    for (const name of readdirSync('scripts/video', { withFileTypes: true })) {
      if (name.isDirectory() && existsSync(`scripts/video/${name.name}/video.ts`)) for (const file of ['narration.mp3', 'narration.json']) expect(existsSync(`scripts/video/${name.name}/${file}`)).toBe(true)
    }
  })
})
