/**
 * Plays a notebook's video on a canvas, with its sound, and records it if asked. Everything happens
 * in this browser: the canvas and the mixed sound go to the browser's own recorder, so a video of a
 * minute takes a minute to make. The sound is the clock, so picture and sound cannot drift apart.
 */
import { FADE, SIZES, type VideoPlan } from './plan.ts'
import type { Film } from './draw.ts'

export interface Format {
  mime: string
  ext: 'mp4' | 'webm'
}

// MP4 first: every phone and every site that takes videos plays it. Firefox records WebM only.
const FORMATS: Format[] = [
  { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
  { mime: 'video/mp4;codecs=avc1.42E01E,opus', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
]

/** The kind of file this browser can record, or null when it cannot record a canvas at all. */
export function recordable(): Format | null {
  if (typeof MediaRecorder === 'undefined' || typeof AudioContext === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype)) return null
  return FORMATS.find((f) => MediaRecorder.isTypeSupported(f.mime)) ?? null
}

interface Clip {
  buffer: AudioBuffer
  /** Where the sound begins in its file and where it is loudest, and what brings its highest point to 1. */
  onset: number
  peak: number
  lift: number
}

const files = new Map<string, Promise<ArrayBuffer>>()
function file(name: string): Promise<ArrayBuffer> {
  let loading = files.get(name)
  if (!loading) {
    loading = fetch(`/video-sounds/${name}.mp3`).then((r) => {
      if (!r.ok) throw new Error(`The sound ${name} could not be loaded.`)
      return r.arrayBuffer()
    })
    // A failure is not kept: the next try asks again.
    loading.catch(() => files.delete(name))
    files.set(name, loading)
  }
  return loading
}

function measure(buffer: AudioBuffer): Clip {
  const data = buffer.getChannelData(0)
  const top = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1
  const first = Math.max(0, data.findIndex((x) => Math.abs(x) >= top * 0.12))
  const span = Math.round(buffer.sampleRate * 0.05)
  let sum = 0
  let best = 0
  let at = 0
  for (let i = 0; i < data.length; i++) {
    sum += data[i] ** 2 - (i >= span ? data[i - span] ** 2 : 0)
    if (sum > best) [best, at] = [sum, i]
  }
  return { buffer, onset: Math.max(0, first / buffer.sampleRate - 0.006), peak: Math.max(0, at - span / 2) / buffer.sampleRate, lift: 1 / top }
}


export interface PlayOptions {
  /** Record it as this kind of file. */
  record?: Format
  /** The narration's MP3, for the times in the plan. */
  voice?: ArrayBuffer | null
  /** Music and the sounds of keys and pages. */
  sounds: boolean
  /** Hear it, too. */
  listen: boolean
  onProgress(share: number): void
  signal: AbortSignal
}

/**
 * Somewhere for the sound to play. Open it in the click that starts the video: a browser lets sound
 * start only when somebody has just asked for something, and what follows waits for files.
 */
export const openSound = (): AudioContext => new AudioContext()

const stopped = () => new DOMException('The video was stopped.', 'AbortError')

/** Play the film once on the canvas, and record it if asked. Closes the sound at the end. */
export async function play(film: Film, canvas: HTMLCanvasElement, audio: AudioContext, options: PlayOptions): Promise<Blob | null> {
  const { plan } = film
  const { signal } = options
  try {
    const c = canvas.getContext('2d')
    if (!c) throw new Error('This browser cannot draw the video.')
    const { width, height } = SIZES[plan.shape]
    canvas.width = width
    canvas.height = height
    film.frame(c, 0)
    const { stream, clock } = await startSound(plan, audio, options)
    if (signal.aborted) throw stopped()
    return await new Promise<Blob | null>((resolve, reject) => {
      const parts: Blob[] = []
      let recorder: MediaRecorder | null = null
      let picture: MediaStream | null = null
      if (options.record) {
        picture = canvas.captureStream(30)
        recorder = new MediaRecorder(new MediaStream([...picture.getVideoTracks(), ...stream.getAudioTracks()]), { mimeType: options.record.mime, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 160_000 })
        recorder.ondataavailable = (event) => event.data.size > 0 && parts.push(event.data)
      }
      // A timer, not animation frames: those stop when another tab is in front, and a recording must go on.
      let timer = 0
      let failed: Error | null = null
      const finish = () => {
        window.clearInterval(timer)
        signal.removeEventListener('abort', abort)
        for (const track of picture?.getTracks() ?? []) track.stop()
        if (failed) reject(failed)
        else resolve(recorder ? new Blob(parts, { type: options.record!.mime.split(';')[0] }) : null)
      }
      const end = () => {
        window.clearInterval(timer)
        if (recorder && recorder.state !== 'inactive') recorder.stop()
        else finish()
      }
      const abort = () => {
        failed = stopped()
        end()
      }
      if (recorder) {
        recorder.onstop = finish
        recorder.onerror = () => {
          failed = new Error('The browser could not record the video.')
          end()
        }
        recorder.start(1000)
      }
      signal.addEventListener('abort', abort)
      const tick = () => {
        try {
          const t = Math.max(0, clock())
          film.frame(c, Math.min(t, plan.seconds))
          options.onProgress(Math.min(1, t / plan.seconds))
          // A little longer than the video, so that its last frame is in the file.
          if (t >= plan.seconds + 0.15) end()
        } catch (error) {
          failed = error as Error
          end()
        }
      }
      timer = window.setInterval(tick, 1000 / 30)
    })
  } finally {
    void audio.close().catch(() => undefined)
  }
}

async function startSound(plan: VideoPlan, audio: AudioContext, options: PlayOptions): Promise<{ stream: MediaStream; clock(): number }> {
  const names = options.sounds ? [...new Set(['music', ...plan.sounds.map((s) => s.sound)])] : []
  const [spoken, ...loaded] = await Promise.all([
    options.voice && plan.voice.length ? audio.decodeAudioData(options.voice.slice(0)) : null,
    // decodeAudioData empties the bytes it is given, so each time it gets a copy.
    ...names.map(async (name) => measure(await audio.decodeAudioData((await file(name)).slice(0)))),
  ])
  const clips = new Map(names.map((name, i) => [name, loaded[i]]))
  if (audio.state === 'suspended') await audio.resume()

  // Everything meets in one place, and a limiter keeps a loud moment from distorting.
  const mix = audio.createDynamicsCompressor()
  mix.threshold.value = -10
  mix.knee.value = 6
  mix.ratio.value = 6
  mix.attack.value = 0.003
  mix.release.value = 0.12
  const out = audio.createMediaStreamDestination()
  mix.connect(out)
  if (options.listen) mix.connect(audio.destination)
  // Silence that never stops: a recorder waits for sound that has not begun.
  const silence = audio.createConstantSource()
  silence.offset.value = 0
  silence.connect(out)
  silence.start()

  const zero = audio.currentTime + 0.25
  const start = (buffer: AudioBuffer, at: number, from: number, seconds: number, level: number, fade: number) => {
    const source = audio.createBufferSource()
    source.buffer = buffer
    const gain = audio.createGain()
    const begin = Math.max(zero, zero + at)
    const long = Math.max(0.03, Math.min(seconds, buffer.duration - from))
    gain.gain.setValueAtTime(0, begin)
    gain.gain.linearRampToValueAtTime(level, begin + 0.006)
    gain.gain.setValueAtTime(level, begin + Math.max(0.008, long - fade))
    gain.gain.linearRampToValueAtTime(0, begin + long)
    source.connect(gain).connect(mix)
    source.start(begin, from, long)
  }
  for (const cue of options.sounds ? plan.sounds : []) {
    const clip = clips.get(cue.sound)!
    if (cue.peak) start(clip.buffer, cue.at - clip.peak, 0, cue.most, cue.gain * clip.lift, 0.03)
    else start(clip.buffer, cue.at, clip.onset, cue.most, cue.gain * clip.lift, Math.min(0.3, cue.most / 3))
  }
  if (spoken) for (const cue of plan.voice) start(spoken, cue.at, cue.from, cue.seconds, 1, 0.03)
  if (options.sounds) {
    const music = audio.createBufferSource()
    music.buffer = clips.get('music')!.buffer
    music.loop = true
    const level = audio.createGain()
    level.gain.setValueAtTime(0, zero)
    for (const [t, gain] of plan.music) level.gain.linearRampToValueAtTime(gain, zero + Math.max(t, FADE))
    music.connect(level).connect(mix)
    music.start(zero)
    music.stop(zero + plan.seconds + 0.3)
  }
  return { stream: out.stream, clock: () => audio.currentTime - zero }
}

/** A narration as it came from the server, as bytes. */
export function voiceBytes(base64: string): ArrayBuffer {
  const text = atob(base64)
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return bytes.buffer
}
