/**
 * "Make a video" of a notebook: what the page may send to the server and what comes back
 * (server/video.ts, src/ui/video.ts). The video itself is drawn and recorded in the browser; the
 * server only writes the sentences and, where it has a voice, speaks them.
 */
export const VIDEO_LIMITS = {
  /** Cells in one video: about a minute. */
  scenes: 8,
  title: 60,
  /** One sentence, shown as the caption of a cell and spoken by the voice. */
  line: 160,
  /** Of each cell, as it is sent to the model. */
  code: 1_500,
  output: 500,
  notes: 600,
} as const

/** Voice-overs an account may make in a day, and everyone together: each costs the site real money. */
export const VOICES_PER_USER = 2
export const VOICES_PER_DAY = 40

export interface VideoCell {
  code: string
  output: string
  /** The text above the cell in the notebook. */
  notes: string
}

export interface StoryAsk {
  title: string
  cells: VideoCell[]
}

export interface Story {
  title: string
  /** One for each cell. */
  lines: string[]
}

export interface StoryReply extends Story {
  /** Questions to the tutor that are left: a story uses one. */
  left: number
}

export interface VideoStatus {
  /** Whether the server can write the sentences. */
  story: boolean
  /** Whether it can speak them. */
  voice: boolean
  signedIn: boolean
  /** Stories and voice-overs this account has left today. */
  stories: number
  voices: number
}

export interface SpokenLine {
  start: number
  end: number
  /** When each word of the line starts and ends, in the order of the text. */
  words: Array<{ start: number; end: number }>
}

export interface VoiceReply {
  /** An MP3 of all the lines, in base64. */
  audio: string
  lines: SpokenLine[]
  left: number
}
