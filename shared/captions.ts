/** The captions of a video, one line at a time with the spoken word marked: for the lesson videos (scripts/video) and for the videos people make of a notebook (src/video). */

/** One spoken word, as the transcript of the narration times it. */
export interface Word {
  text: string
  start: number
  end: number
}

/** A caption: a few words shown together, each lit as it is spoken. */
export interface Phrase {
  start: number
  end: number
  words: Array<{ text: string; start: number }>
}

/** Caption lines: a new one after a comma, a full stop or a pause; what is still too long is cut into lines of about the same length. */
export function phrasesOf(words: Word[], most: number): Phrase[] {
  const parts: Word[][] = []
  for (const word of words) {
    const last = parts.at(-1)?.at(-1)
    if (!last || /[.,?!;:]$/.test(last.text) || word.start - last.end > 0.45) parts.push([word])
    else parts.at(-1)!.push(word)
  }
  const width = (line: Word[]) => line.reduce((n, w) => n + w.text.length + 1, -1)
  const lines = parts.flatMap((part) => {
    const count = Math.ceil(width(part) / most)
    const cut: Word[][] = [[]]
    for (const word of part) {
      const line = cut.at(-1)!
      // On to the next line when this one has its share, or when the word does not fit.
      const full = line.length > 0 && (width([...line, word]) > most || (cut.length < count && width(line) + word.text.length / 2 > width(part) / count))
      if (full) cut.push([word])
      else line.push(word)
    }
    return cut
  })
  return lines.map((line, i) => {
    const end = line.at(-1)!.end + 0.35
    const next = lines[i + 1]?.[0].start
    return { start: line[0].start - 0.05, end: next !== undefined && next - 0.05 < end ? next - 0.05 : end, words: line.map((w) => ({ text: w.text, start: w.start })) }
  })
}

/** The words of a sentence at the pace of somebody who reads it aloud, for a video without a voice. */
export function paced(text: string, start = 0): Word[] {
  let t = start
  return text.split(/\s+/).filter(Boolean).map((word) => {
    const timed = { text: word, start: round(t), end: round(t + 0.13 + Math.min(word.length, 14) * 0.045) }
    t = timed.end + (/[.?!]$/.test(word) ? 0.4 : /[,;:]$/.test(word) ? 0.2 : 0.06)
    return timed
  })
}

const round = (n: number) => Math.round(n * 1000) / 1000
