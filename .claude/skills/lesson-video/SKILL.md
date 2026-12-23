---
name: lesson-video
description: Make a lesson video for Mind to Code, from picking a lesson to the finished wide and tall cuts and the player on the lesson page. Use when asked for a new lesson video, an educational video or a video for a lesson.
---

# Make a lesson video

Read `scripts/video/README.md` first and follow its steps in order; `scripts/video/loops/video.ts` is the example to write from.

- Pick the lesson yourself if none was named: one that is not in `src/learn/videos.ts`, that a beginner would search for, and that does not import NumPy.
- Write about 150 words. Open with a problem the viewer has, not with the name of the topic. Read every number and claim off the lesson's real output.
- Look at `--draft` stills of both cuts before anything is spent on a voice: is the marked text on the screen, is a line cut off, does a caption cover the code?
- The narration uses the ElevenLabs connector and spends the owner's credits (about 450 for one video). Generate it once. If the connector is missing, stop after the draft and say what is needed.
- After filming, check the length (under a minute), the loudness, and stills from the beginning, the middle and the end of both cuts. Compare the transcript with the script word for word.
- Add the video to `src/learn/videos.ts`, run `npm test` and `E2E_SUITE=practice npm run test:e2e -- videos:`.
- Send the person both cuts. Do not post them anywhere, and do not open a pull request, unless they asked for it.
