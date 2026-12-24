# Lesson videos

A lesson video is under a minute long and shows one idea of one lesson, in the lesson itself: code is typed into the real page, Python runs it, the check passes. `loops` and `agent-loop` are finished examples.

```
npm run video -- loops                     both cuts, then the files for the lesson page
npm run video -- loops wide                one cut (wide is 1920 x 1080, tall is 1080 x 1920)
npm run video -- loops tall --draft        without a narration, timed at reading pace
npm run video -- loops wide --stills 9,14  only pictures of these moments, in out/stills
npm run video -- loops say                 print the narration, to give to the voice
npm run video -- loops words <file.json>   keep the words of a transcript as narration.json
npm run video -- loops page                write the files for the lesson page from the wide cut
npm run video -- tour                      the tour of the whole site (see below)
```

It needs ffmpeg and Playwright's Chromium. A cut takes two to three minutes. The finished files are in `out/` (not committed).

## Making one

1. **Pick a lesson** without a video (`src/learn/videos.ts`) and one idea in it that can be shown in two or three steps. Lessons that import NumPy cannot be filmed where the network blocks the CDN of Pyodide.
2. **Write `scripts/video/<name>/video.ts`.** The format is in `script.ts`, with a comment on every field. In short: `hook` is the opening question with code that shows the problem; each beat is one spoken sentence with what happens while it is said (`fill` a gap, `run`, `skip` a step off camera, `mark` a text, `look` somewhere). `on` starts an action at a word. About 150 words make 55 seconds. `[pause]`, `[curious]`, `[warmly]` direct the voice; `{print()|print}` is shown one way and spoken another. Every claim must be true of what is on the screen. No dashes in the text: the voice stumbles over them.
3. **Try it without a voice**: `--draft` with `--stills`. Look at the pictures. A text that is to be marked and is not on the page stops the program with a message.
4. **Record the narration.** `say` prints it. The voice of the first videos is ElevenLabs `Q1QcmfZPmFDVUWmzASdy` ("Matt") with the model `eleven_v4`; keep one voice for the series. Save it as `narration.mp3` in the folder. It costs about one credit for two characters, so agree on the text first, and never generate again just to retry a download.
5. **Get the time of every word**: transcribe the recording with word timestamps and give the JSON, a list of `{text, start, end}` in seconds, to `words`. The program refuses a transcript that is of another text.
6. **Film it**: `npm run video -- <name>`. Watch both cuts to the end, with sound.
7. **Publish it on the lesson page**: add the lesson, the title and the length to `src/learn/videos.ts`. `public/videos/<lesson>.mp4` and `.jpg` are written by step 6. Run `npm test`.

### With the ElevenLabs connector

`creative_generate_speech` starts the recording; `creative_get_flow_run_status` returns its links when it is done. Where `elevenlabsusercontent.com` is blocked, use the `fallback_download_url` next to it. Then `creative_transcribe_audio` on the same flow returns the words with their times.

## How it works

`script.ts` matches the script to the transcript and gives every caption and action its time. `make.ts` starts the app, opens `stage.html` in Chromium and asks it for one picture per frame; `stage.ts` holds the real lesson in a frame, moves the camera over it and draws the pointer, the marks, the cards and the captions. Time stands still between two frames, so a slow computer makes the same video as a fast one. `mix.ts` adds the sounds, puts music under the voice and brings the whole to -15 LUFS.

## The tour

`tour` shows the whole site in a minute: one short shot for each page. It has `sample: true`, so somebody made up is signed in: `sample.ts` starts the real API on a database in memory and fills it with a course, six students, their submissions and a certificate for "Your Name". A beat with `open` shows another page from there on, in a frame of its own (`pages.ts`); on it a script can `ring` or `mark` something, `press`, `point`, `type`, `scroll` and `zoom`.

The narration says counts as "more than", so that it stays true when lessons are added, and it does not say what costs nothing. Its files are not put in `public/videos` by themselves: `npm run video -- tour page` writes them when a page is to show it.

The sounds and the music in `public/video-sounds/` are the ones of Cell by Cell.
