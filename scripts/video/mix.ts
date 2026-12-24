/** The sound of a lesson video: narration, music held under it, and the keys, pops and whooshes of what happens. */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plan } from './script.ts'
import type { Cue } from './stage.ts'

const RATE = 48_000
export const SOUNDS = resolve(import.meta.dirname, '../../public/video-sounds')
export const ffmpeg = (args: string[]): Buffer => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 })

interface Clip {
  data: Float32Array
  onset: number
  peak: number
}

/** A sound at full height, with where it begins and where it is loudest: the files open with a little silence. */
function clip(name: string): Clip {
  const raw = ffmpeg(['-i', join(SOUNDS, `${name}.mp3`), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'])
  const data = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  const top = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1
  for (let i = 0; i < data.length; i++) data[i] /= top
  const span = RATE * 0.05
  let sum = 0
  let best = 0
  let peak = 0
  for (let i = 0; i < data.length; i++) {
    sum += data[i] ** 2 - (i >= span ? data[i - span] ** 2 : 0)
    if (sum > best) [best, peak] = [sum, (i - span / 2) / RATE]
  }
  return { data, onset: Math.max(0, data.findIndex((x) => Math.abs(x) >= 0.12) / RATE - 0.006), peak }
}

/** Every effect on one track, as a WAV file. */
export function effects(cues: Cue[], seconds: number, file: string): void {
  const clips = new Map<string, Clip>()
  const track = new Float32Array(Math.ceil(seconds * RATE))
  for (const cue of cues) {
    if (!clips.has(cue.sound)) clips.set(cue.sound, clip(cue.sound))
    const c = clips.get(cue.sound)!
    const from = cue.peak ? 0 : Math.round(c.onset * RATE)
    const at = Math.round((cue.at - (cue.peak ? c.peak : 0)) * RATE)
    const count = Math.min(c.data.length - from, Math.round(cue.most * RATE))
    const fade = Math.min(0.3, cue.most / 4) * RATE
    for (let i = 0; i < count; i++) if (at + i >= 0 && at + i < track.length) track[at + i] += c.data[from + i] * cue.gain * Math.min(1, (count - i) / fade)
  }
  const pcm = Buffer.alloc(44 + track.length * 2)
  pcm.write('RIFF', 0)
  pcm.writeUInt32LE(36 + track.length * 2, 4)
  pcm.write('WAVEfmt ', 8)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(1, 22)
  pcm.writeUInt32LE(RATE, 24)
  pcm.writeUInt32LE(RATE * 2, 28)
  pcm.writeUInt16LE(2, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(track.length * 2, 40)
  track.forEach((x, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2))
  writeFileSync(file, pcm)
}

/** The three tracks together, as loud as the other videos on the web. `narration` is left out of a draft. */
export function mix(plan: Plan, narration: string | null, lead: number, effectsFile: string, file: string): void {
  const [from, until] = plan.voice
  const end = plan.seconds
  const stereo = `aresample=${RATE},aformat=channel_layouts=stereo`
  // Let up before the voice starts and after it ends.
  const level = `0.075+0.17*clip((${from + 0.1}-t)/0.4,0,1)+0.42*clip((t-${until})/0.8,0,1)`
  const voice = narration ? ['-i', narration] : ['-f', 'lavfi', '-i', `anullsrc=r=${RATE}:cl=stereo`]
  ffmpeg([
    ...voice, '-stream_loop', '-1', '-i', join(SOUNDS, 'music.mp3'), '-i', effectsFile,
    '-filter_complex',
    [
      `[0:a]${stereo},adelay=${Math.round(lead * 1000)}:all=1,apad=whole_dur=${end},atrim=0:${end}[v]`,
      `[1:a]${stereo},atrim=0:${end},volume='${level}':eval=frame,afade=t=in:d=0.25,afade=t=out:st=${end - 1.1}:d=1.1[m]`,
      `[2:a]${stereo}[s]`,
      `[v][m][s]amix=inputs=3:normalize=0:duration=longest,atrim=0:${end},loudnorm=I=-15:TP=-1.5:LRA=11,aresample=${RATE}[a]`,
    ].join(';'),
    '-map', '[a]', '-c:a', 'pcm_s16le', file,
  ])
}
