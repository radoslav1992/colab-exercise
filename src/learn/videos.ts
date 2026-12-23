/**
 * The lessons that have a video, by the name of the lesson. The files are public/videos/<name>.mp4
 * and .jpg; scripts/video makes them (see its README.md). A test checks that both are there.
 */
export interface LessonVideo {
  /** What it is about, as its title card says it. */
  title: string
  seconds: number
}

export const VIDEOS: Record<string, LessonVideo> = {
  loops: { title: 'The for loop', seconds: 54 },
  'agent-loop': { title: 'The agent loop', seconds: 52 },
}
