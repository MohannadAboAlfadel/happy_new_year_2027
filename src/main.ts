import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-sans/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import './style.css'
import { AudioDesign, isTypingAt } from './audio/Audio'
import { brand, chapterAt, duration, frame, quality, type Quality } from './config'
import { CodeEditor } from './editor/CodeEditor'
import { compileFuture } from './future'
import { mount, View } from './studio/View'
import { exposeExport } from './export'

const theme = {
  night: brand.midnight, slate: brand.slate, amber: brand.amber,
  teal: brand.teal, white: brand.white, mist: brand.mist,
  sans: `"${brand.sans}", sans-serif`, mono: `"${brand.mono}", monospace`,
}
for (const [name, value] of Object.entries(theme)) document.documentElement.style.setProperty(`--${name}`, value)

const params = new URLSearchParams(location.search)
const previewTime = 1.83
const validQuality = (value: string | null): value is Quality =>
  value !== null && Object.hasOwn(quality, value)

async function run() {
  const app = document.querySelector<HTMLElement>('#app')!
  mount(app)
  const view = new View()
  const audio = new AudioDesign()
  const exporting = params.get('export') === '1'
  let recording = exporting || params.get('record') === '1'
  const requestedQuality = params.get('quality')
  let automatic = !validQuality(requestedQuality)
  let preset: Quality = validQuality(requestedQuality) ? requestedQuality : 'medium'
  let time = recording ? 0 : previewTime
  let preview = !recording
  let playing = false
  let raf = 0
  let dirty = true
  let previousFrame = 0
  let startedAt = 0
  let lastType = 0
  let fpsFrames = 0
  let fpsWindow = 0
  let slowWindows = 0
  let audioPending = false

  document.body.classList.toggle('recording', recording)
  view.mode.setAttribute('aria-pressed', String(recording))
  try {
    await Promise.all([
      document.fonts.load(`700 270px "${brand.sans}"`),
      document.fonts.load(`400 16px "${brand.mono}"`),
    ])
  } catch (error) {
    view.notice.textContent = error instanceof Error ? error.message : 'Local font loading failed.'
  }
  let engine = compileFuture(view.visual, preset)
  engine.renderer.setRecording(recording, view.visual.clientWidth)
  const editor = new CodeEditor(view.source)
  editor.resize(view.reel.clientWidth)
  view.setPreset(preset, automatic)

  function setPlaying(next: boolean) {
    if (playing === next) return
    playing = next
    view.setPlaying(playing)
    dirty = true
    if (playing) {
      startedAt = performance.now() - time * 1000
      fpsFrames = 0
      fpsWindow = 0
      audio.resumeAt(time)
    } else {
      audio.stop()
    }
  }

  function seek(t: number) {
    time = Math.min(duration, Math.max(0, t))
    preview = false
    startedAt = performance.now() - time * 1000
    dirty = true
  }

  function restart() {
    audio.stop()
    seek(0)
    previousFrame = 0
    lastType = 0
    startedAt = performance.now()
    setPlaying(true)
  }

  function toggle() {
    if (playing) setPlaying(false)
    else if (preview || time >= duration) restart()
    else setPlaying(true)
  }

  function setQuality(next: Quality) {
    if (next !== preset) {
      const replacement = compileFuture(view.visual, next)
      replacement.renderer.setRecording(recording, view.visual.clientWidth)
      engine.dispose()
      engine = replacement
      preset = next
    }
    view.setPreset(preset, automatic)
    dirty = true
  }

  function setRecording(next: boolean, reset: boolean) {
    recording = next
    document.body.classList.toggle('recording', recording)
    view.mode.setAttribute('aria-pressed', String(recording))
    engine.renderer.setRecording(recording, view.visual.clientWidth)
    if (reset) {
      setPlaying(false)
      seek(0)
    }
    dirty = true
  }

  const sizeObserver = new ResizeObserver(() => {
    editor.resize(view.reel.clientWidth)
    dirty = true
  })
  sizeObserver.observe(view.reel)

  function drawFrame(current: number, motion: boolean) {
    engine.render(current)
    editor.render(current, engine.cues, motion)
    view.update(current, chapterAt(current), engine.countdownFrom, engine.message, engine.previousYear)
  }

  function animate(now: number) {
    raf = requestAnimationFrame(animate)
    if (!playing && !dirty) return
    const old = time
    if (playing) {
      const elapsedFrames = Math.floor((now - startedAt) * frame.fps / 1000)
      time = Math.min(duration, Math.max(old, elapsedFrames / frame.fps))
      audio.process(old, time)
      if (isTypingAt(time) && time - lastType > .067) {
        audio.type(time)
        lastType = time
      }
      if (!fpsWindow) fpsWindow = now
      if (time !== old) fpsFrames++
      if (now - fpsWindow >= 1100) {
        const fps = Math.round((fpsFrames - 1) * 1000 / (now - fpsWindow))
        view.setFps(fps)
        fpsFrames = 1
        fpsWindow = now
        slowWindows = fps < 46 ? slowWindows + 1 : 0
        if (!recording && automatic && preset !== 'low' && slowWindows >= 2) setQuality('low')
      }
    }
    if (time !== previousFrame || dirty) {
      drawFrame(time, playing)
      previousFrame = time
    }
    if (time === duration) setPlaying(false)
    dirty = false
  }

  function selectTime(t: number) {
    setPlaying(false)
    seek(t)
  }

  async function toggleAudio() {
    if (audioPending) return
    audioPending = true
    try {
      await audio.toggle()
      view.setAudio(audio.enabled)
      if (playing) audio.resumeAt(time)
    } catch {
      view.notice.textContent = 'Audio could not start in this browser.'
    } finally {
      audioPending = false
    }
  }

  let fullscreenPrevious = false
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
        return
      }
      if (!document.fullscreenEnabled) throw Error()
      fullscreenPrevious = recording
      await app.requestFullscreen()
      setRecording(true, false)
    } catch {
      view.notice.textContent = 'Fullscreen is unavailable in this browser.'
      if (recording) setRecording(false, false)
    }
  }
  function fullscreenChanged() {
    if (!document.fullscreenElement) setRecording(fullscreenPrevious, false)
  }

  view.onChapter(selectTime)
  view.seek.oninput = () => selectTime(Number(view.seek.value))
  view.playButton.onclick = toggle
  document.getElementById('restart')!.onclick = restart
  document.getElementById('fullscreen')!.onclick = () => void toggleFullscreen()
  view.audioButton.onclick = () => void toggleAudio()
  view.mode.onclick = () => setRecording(!recording, true)
  view.reel.ondblclick = () => {
    if (recording && !document.fullscreenElement) setRecording(false, false)
  }
  view.quality.onchange = () => {
    const next = view.quality.value
    automatic = next === 'auto'
    slowWindows = 0
    setQuality(validQuality(next) ? next : 'medium')
  }

  function keydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
    const target = event.target
    if (target instanceof HTMLElement && (target.matches('input, select, textarea') || target.isContentEditable)) return
    const code = event.code
    if (code === 'Space' && target instanceof HTMLElement && target.closest('button')) return
    const actions: Record<string, () => void> = {
      Space: toggle, KeyR: restart, KeyM: () => void toggleAudio(), KeyF: () => void toggleFullscreen(),
      KeyH: () => setRecording(!recording, false),
    }
    if (!actions[code]) return
    event.preventDefault()
    actions[code]()
  }

  function visibility() {
    if (document.hidden && playing) setPlaying(false)
  }
  document.addEventListener('keydown', keydown)
  document.addEventListener('fullscreenchange', fullscreenChanged)
  document.addEventListener('visibilitychange', visibility)
  if (exporting) exposeExport(view.reel, drawFrame)
  else raf = requestAnimationFrame(animate)
  app.dataset.ready = 'true'
  app.dataset.targetFps = String(frame.fps)

  function dispose() {
    cancelAnimationFrame(raf)
    sizeObserver.disconnect()
    editor.dispose()
    engine.dispose()
    audio.dispose()
    document.removeEventListener('keydown', keydown)
    document.removeEventListener('fullscreenchange', fullscreenChanged)
    document.removeEventListener('visibilitychange', visibility)
  }
  window.addEventListener('pagehide', event => { if (!event.persisted) dispose() }, { once: true })
  import.meta.hot?.dispose(dispose)
}

void run().catch(error => new View().showError(error))
