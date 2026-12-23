/**
 * "Make a video": turns the notebook on the page into a short captioned video. The person picks the
 * cells and writes a sentence for each (or has them written), watches the result on the canvas and
 * saves it. The picture is drawn and recorded in this browser; the server sees only the text of the
 * chosen cells when it is asked for sentences, and only the sentences when it is asked for a voice.
 */
import { VIDEO_LIMITS, type SpokenLine, type VideoStatus } from '../../shared/video.ts'
import { api, ApiError } from '../api.ts'
import type { Notebook } from '../notebook/ipynb.ts'
import { accountsAvailable } from '../session.ts'
import { prepare, type Film } from '../video/draw.ts'
import { planVideo, scenesOf, SIZES, type Scene, type Shape } from '../video/plan.ts'
import { openSound, play, recordable, voiceBytes } from '../video/record.ts'
import { openAuthDialog } from './auth.ts'
import { button, downloadBlob, el, field, formatBytes, messageBox, uid } from './dom.ts'
import { icon } from './icons.ts'

let open = false

export function openVideoDialog(notebook: Notebook, fileName: string): void {
  if (open) return
  open = true
  new VideoDialog(notebook, fileName)
}

class VideoDialog {
  private readonly scenes: Scene[]
  private shape: Shape = 'wide'
  private film: Film | null = null
  /** What is on the canvas while nothing plays: a moment of this scene, or the title. */
  private showing: Scene | null = null
  private drawTimer = 0
  private building = 0
  private playing: AbortController | null = null
  private status: VideoStatus | null = null
  private voice: { lines: string; bytes: ArrayBuffer; spoken: SpokenLine[] } | null = null
  private busy = false
  private readonly format = recordable()

  private readonly dialog = el('dialog', { class: 'dialog video-dialog' })
  private readonly canvas = el('canvas', { class: 'video-canvas' })
  private readonly title: ReturnType<typeof field<HTMLInputElement>>
  private readonly list = el('ol', { class: 'video-scenes' })
  private readonly length = el('p', { class: 'video-length' })
  private readonly bar = el('progress', { max: 1, value: 0, hidden: true, ariaLabel: 'How far the video is' })
  private readonly error = messageBox('error')
  private readonly state = messageBox('status')
  private readonly playButton = button('Play', () => void this.run(false))
  private readonly saveButton = button('Save the video', () => void this.run(true), 'button primary')
  private readonly stopButton = button('Stop', () => this.playing?.abort())
  private readonly storyButton = button('Write the sentences for me', () => void this.writeStory())
  private readonly voiceButton = button('Add a voice', () => void this.addVoice())
  private readonly music = el('input', { type: 'checkbox', checked: true, id: uid('video-music') })
  private readonly helpers = el('div', { class: 'video-helpers' })
  private readonly helpNote = el('p', { class: 'field-help' })
  private readonly lines = new Map<Scene, HTMLTextAreaElement>()

  constructor(
    notebook: Notebook,
    private readonly fileName: string,
  ) {
    const { title, scenes } = scenesOf(notebook)
    this.scenes = scenes
    const heading = el('h2', { id: uid('video-title') }, ['Make a video of this notebook'])
    this.dialog.setAttribute('aria-labelledby', heading.id)
    this.title = field('Title', el('input', { type: 'text', maxLength: VIDEO_LIMITS.title, value: title || fileName.replace(/\.ipynb$/, '') }))
    this.canvas.setAttribute('role', 'img')
    const close = el('button', { type: 'button', class: 'icon-button', ariaLabel: 'Close' }, [icon('cross')])
    close.addEventListener('click', () => this.close())
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      this.close()
    })

    const head = el('div', { class: 'video-head' }, [heading, close])
    if (!scenes.length) {
      this.dialog.append(head, el('p', {}, ['There is no code in this notebook yet. Write a cell or two, run them, and come back: the video shows each cell being typed and what comes out of it.']), el('div', { class: 'dialog-buttons' }, [button('Close', () => this.close())]))
    } else {
      const shapes = el('fieldset', { class: 'video-shapes' }, [el('legend', {}, ['Shape'])])
      for (const [shape, label] of [['wide', 'Wide, for a lecture or YouTube'], ['tall', 'Tall, for a phone']] as const) {
        const input = el('input', { type: 'radio', name: 'video-shape', id: uid('shape'), value: shape, checked: shape === this.shape })
        input.addEventListener('change', () => {
          this.shape = shape
          this.changed(0)
        })
        shapes.append(el('label', { htmlFor: input.id }, [input, label]))
      }
      this.stopButton.hidden = true
      this.music.addEventListener('change', () => this.changed())
      this.title.input.addEventListener('input', () => {
        this.showing = null
        this.changed()
      })
      this.title.input.addEventListener('focus', () => this.look(null))
      const stage = el('div', { class: 'video-stage' }, [
        el('div', { class: 'video-frame' }, [this.canvas]),
        this.bar,
        this.length,
        el('div', { class: 'video-buttons' }, [this.playButton, this.stopButton, this.saveButton]),
        this.state,
        this.error,
      ])
      this.helpers.append(this.storyButton, this.voiceButton)
      this.helpers.hidden = true
      this.helpNote.hidden = true
      const form = el('div', { class: 'video-form' }, [
        this.title.row,
        shapes,
        el('label', { class: 'video-check', htmlFor: this.music.id }, [this.music, 'Music and the sound of typing']),
        el('h3', {}, ['Cells']),
        el('p', { class: 'field-help' }, ['Each cell is typed, runs, and shows the output it has now. The sentence is its caption.']),
        this.helpers,
        this.helpNote,
        this.list,
      ])
      this.dialog.append(head, el('div', { class: 'video-columns' }, [stage, form]))
      scenes.forEach((scene, i) => this.list.append(this.row(scene, i)))
      if (!this.format) {
        this.saveButton.disabled = true
        this.state.textContent = 'This browser can play the video but not save it. A current Chrome, Edge, Safari or Firefox can.'
      }
      this.changed(0)
      void this.askServer()
    }
    document.body.append(this.dialog)
    this.dialog.showModal()
  }

  private close(): void {
    this.playing?.abort()
    window.clearTimeout(this.drawTimer)
    this.building++
    open = false
    this.dialog.close()
    this.dialog.remove()
  }

  private get picked(): Scene[] {
    return this.scenes.filter((scene) => scene.picked)
  }

  private row(scene: Scene, index: number): HTMLElement {
    const check = el('input', { type: 'checkbox', checked: scene.picked, id: uid('scene') })
    const line = el('textarea', { rows: 2, maxLength: VIDEO_LIMITS.line, value: scene.line, placeholder: 'What does this cell show?', hidden: !scene.picked, ariaLabel: `Sentence for cell ${index + 1}` })
    this.lines.set(scene, line)
    const first = scene.code.split('\n').find((l) => l.trim() && !l.trim().startsWith('#')) ?? scene.code.split('\n')[0]
    const kind = !scene.shown ? 'no output' : scene.shown.kind === 'picture' ? 'shows a picture' : scene.shown.kind === 'error' ? 'shows an error' : 'prints text'
    check.addEventListener('change', () => {
      if (check.checked && this.picked.length >= VIDEO_LIMITS.scenes) {
        check.checked = false
        this.error.textContent = `A video has at most ${VIDEO_LIMITS.scenes} cells. Take one out first.`
        return
      }
      scene.picked = check.checked
      line.hidden = !check.checked
      this.showing = check.checked ? scene : null
      this.changed(0)
    })
    line.addEventListener('focus', () => this.look(scene))
    line.addEventListener('input', () => {
      scene.line = line.value.replace(/\s+/g, ' ').trim()
      this.changed()
    })
    return el('li', {}, [el('label', { htmlFor: check.id }, [check, el('code', {}, [first.trim()]), el('span', {}, [kind])]), line])
  }

  // --- The picture ------------------------------------------------------------------------------

  private look(scene: Scene | null): void {
    this.showing = scene
    this.still()
  }

  /** Something about the video is different: lay it out again, a moment after the last key. */
  private changed(wait = 250): void {
    this.error.textContent = ''
    window.clearTimeout(this.drawTimer)
    this.drawTimer = window.setTimeout(() => void this.build(), wait)
    this.showControls()
  }

  private spokenNow(): { bytes: ArrayBuffer; spoken: SpokenLine[] } | null {
    return this.voice && this.voice.lines === JSON.stringify(this.picked.map((s) => s.line)) ? this.voice : null
  }

  private async build(): Promise<Film | null> {
    window.clearTimeout(this.drawTimer)
    const turn = ++this.building
    const { picked } = this
    const { width, height } = SIZES[this.shape]
    this.canvas.dataset.shape = this.shape
    if (!picked.length) {
      this.film = null
      this.length.textContent = 'Choose at least one cell.'
      this.canvas.width = width
      this.canvas.height = height
      return null
    }
    const film = await prepare(planVideo({ title: this.title.input.value.replace(/\s+/g, ' ').trim(), scenes: picked, shape: this.shape }, this.spokenNow()?.spoken))
    if (turn !== this.building) return null
    this.film = film
    const seconds = Math.round(film.plan.seconds)
    this.length.textContent = `${picked.length} ${picked.length === 1 ? 'cell' : 'cells'}, ${seconds} seconds`
    this.canvas.setAttribute('aria-label', `The video: ${film.plan.title}, ${seconds} seconds`)
    this.still()
    return film
  }

  private still(): void {
    if (this.playing || !this.film) return
    const { plan } = this.film
    const { width, height } = SIZES[plan.shape]
    this.canvas.width = width
    this.canvas.height = height
    const index = this.showing ? plan.scenes.indexOf(this.showing) : -1
    // The title when it is written, or the cell as it stands when its output and its caption are there.
    this.film.frame(this.canvas.getContext('2d')!, index < 0 ? 1.9 : plan.times[index].end - 0.05)
  }

  // --- Playing and saving -----------------------------------------------------------------------

  private showControls(): void {
    const playing = this.playing !== null
    this.playButton.hidden = playing
    this.saveButton.hidden = playing
    this.stopButton.hidden = !playing
    this.bar.hidden = !playing
    this.playButton.disabled = this.busy || !this.picked.length
    this.saveButton.disabled = this.busy || !this.picked.length || !this.format
    const signedOut = this.status !== null && !this.status.signedIn
    this.storyButton.disabled = playing || this.busy || !this.picked.length || (!signedOut && (this.status?.stories ?? 0) === 0)
    this.voiceButton.disabled = playing || this.busy || !this.picked.length || (!signedOut && ((this.status?.voices ?? 0) === 0 || this.spokenNow() !== null))
    this.voiceButton.textContent = this.spokenNow() ? 'Voice added' : 'Add a voice'
    for (const input of this.dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.video-form input, .video-form textarea')) input.disabled = playing || this.busy
  }

  private async run(save: boolean): Promise<void> {
    if (this.playing || this.busy) return
    // In the click itself: a browser lets sound start only then.
    let audio: AudioContext
    try {
      audio = openSound()
    } catch {
      this.error.textContent = 'This browser cannot play the video.'
      return
    }
    const stop = new AbortController()
    this.playing = stop
    this.error.textContent = ''
    this.state.textContent = save ? 'Recording. It takes as long as the video: keep this tab in front.' : ''
    this.bar.value = 0
    this.showControls()
    this.stopButton.focus()
    let saved = ''
    try {
      const film = (await this.build()) ?? this.film
      if (!film) return
      const format = save ? this.format! : undefined
      const file = await play(film, this.canvas, audio, { record: format, voice: this.spokenNow()?.bytes, sounds: this.music.checked, listen: true, signal: stop.signal, onProgress: (share) => (this.bar.value = share) })
      if (file && format) {
        const name = `${this.fileName.replace(/\.ipynb$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '-') || 'notebook'}.${format.ext}`
        downloadBlob(file, name)
        saved = `Saved as ${name} (${formatBytes(file.size)}).`
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) this.error.textContent = `The video could not be ${save ? 'saved' : 'played'}: ${(error as Error).message}`
    } finally {
      void audio.close().catch(() => undefined)
      this.playing = null
      this.state.textContent = saved
      this.showControls()
      this.still()
      if (this.dialog.isConnected) (save ? this.saveButton : this.playButton).focus()
    }
  }

  // --- What the server adds ---------------------------------------------------------------------

  private async askServer(): Promise<void> {
    if (!accountsAvailable()) return
    try {
      this.status = await api.videoStatus()
    } catch {
      // Without it, people write the sentences themselves.
      return
    }
    this.showHelpers()
  }

  private showHelpers(): void {
    const { status } = this
    if (!status || (!status.story && !status.voice)) return
    this.helpers.hidden = this.helpNote.hidden = false
    this.storyButton.hidden = !status.story
    this.voiceButton.hidden = !status.voice
    const left: string[] = []
    if (status.story) left.push(`Writing the sentences uses one of your questions to the tutor (${status.stories} left today) and sends it the text of the cells you picked.`)
    if (status.voice) left.push(`A voice reads the sentences aloud (${status.voices} left today).`)
    this.helpNote.textContent = status.signedIn ? left.join(' ') : `Sign in to have ${status.story ? 'the sentences written for you' : ''}${status.story && status.voice ? ', or ' : ''}${status.voice ? 'a voice read them' : ''}.`
    this.showControls()
  }

  /** Do something that needs the server, for somebody who is signed in. The work resolves with what went wrong, if anything did. */
  private async withServer(doing: string, work: () => Promise<string | void>): Promise<void> {
    if (this.busy || this.playing) return
    if (!this.status?.signedIn) {
      if (await openAuthDialog()) await this.askServer()
      return
    }
    this.busy = true
    this.error.textContent = ''
    this.state.textContent = doing
    this.showControls()
    let failed = ''
    try {
      failed = (await work()) ?? ''
    } catch (error) {
      failed = error instanceof ApiError ? error.message : 'The server could not be reached. Try again in a minute.'
    }
    this.busy = false
    this.state.textContent = ''
    this.showHelpers()
    this.changed(0)
    this.error.textContent = failed
  }

  private writeStory(): Promise<void> {
    return this.withServer('Writing the sentences…', async () => {
      const { picked } = this
      const cells = picked.map((scene) => ({
        code: scene.code.slice(0, VIDEO_LIMITS.code),
        output: (scene.shown?.kind === 'picture' ? '(a picture)' : (scene.shown?.text ?? '')).slice(0, VIDEO_LIMITS.output),
        notes: scene.notes,
      }))
      const story = await api.videoStory({ title: this.title.input.value.trim(), cells })
      this.status!.stories = story.left
      if (story.lines.length !== picked.length) return 'The tutor could not write about these cells. Write the sentences yourself, or pick other cells.'
      if (story.title) this.title.input.value = story.title
      picked.forEach((scene, i) => {
        scene.line = story.lines[i]
        this.lines.get(scene)!.value = scene.line
      })
      this.showing = picked[0]
    })
  }

  private addVoice(): Promise<void> {
    const missing = this.picked.find((scene) => !scene.line)
    if (missing && this.status?.signedIn) {
      this.error.textContent = 'Write a sentence for every cell first: they are what the voice reads.'
      this.lines.get(missing)!.focus()
      return Promise.resolve()
    }
    return this.withServer('The voice is reading the sentences…', async () => {
      const lines = this.picked.map((scene) => scene.line)
      const reply = await api.videoVoice(lines)
      this.status!.voices = reply.left
      this.voice = { lines: JSON.stringify(lines), bytes: voiceBytes(reply.audio), spoken: reply.lines }
    })
  }
}
