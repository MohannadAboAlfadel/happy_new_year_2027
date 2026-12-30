import { archiveLog, brand, chapters, duration, frame, ordinal, quality, tagline, timecode, type Quality } from '../config'

export function mount(app: HTMLElement) {
  app.innerHTML = `
    <header class="masthead">
      <div class="wordmark"><span class="code-mark" aria-hidden="true">&lt;/&gt;</span><span>${brand.handle}</span></div>
      <span class="masthead-meta">CREATIVE CODING <span></span> REEL STUDIO</span>
      <button id="mode" class="mode-button" type="button" aria-pressed="false"><span class="record-dot"></span> Recording mode</button>
    </header>
    <main class="studio">
      <aside class="editorial">
        <p class="eyebrow"><span class="signal-line"></span> NEW YEAR / 2027</p>
        <h1>Compiling<br>the <em>Future.</em></h1>
        <p class="intro">The new year, compiled into existence.</p>
        <nav class="chapter-nav" aria-label="Animation chapters">
          ${chapters.map((chapter, i) => `<button type="button" class="chapter" data-time="${chapter.start}">
            <span class="chapter-index">${ordinal(i)}</span><span>${chapter.name}</span><small>${String(chapter.start).padStart(2, '0')}s</small>
          </button>`).join('')}
        </nav>
      </aside>

      <div class="stage">
        <div class="stage-top"><span><i class="teal-dot"></i> REEL PREVIEW</span><span>9:16</span></div>
        <section id="reel" class="reel" aria-label="2027 Compiling the Future Reel">
          <div class="visual" id="visual">
            <div class="screen-trim" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <div class="output-head">
              <div><p>FUTURE COMPILER</p><span>LIVE OUTPUT</span></div>
              <span class="engine-badge"><i class="teal-dot"></i> GPU</span>
            </div>
            <div class="axis axis-left" aria-hidden="true">+</div><div class="axis axis-right" aria-hidden="true">+</div>
            <div id="countdown" class="countdown" aria-hidden="true"></div>
            <div id="greeting" class="greeting">
              <div id="message" class="message"></div>
              <div id="signature" class="signature"><p>${tagline}</p><strong>${brand.handle}</strong></div>
            </div>
            <div class="output-foot">
              <div class="phase"><span id="phase-index">01</span><strong id="phase-name"></strong><small id="progress-value"></small></div>
              <div class="progress-track"><div id="progress"></div></div>
            </div>
          </div>
          <div class="code-deck">
            <div class="editor-tabs"><span class="file-tab"><b>TS</b> future.ts</span><span class="pane-label">SOURCE</span></div>
            <div id="source" class="source"></div>
            <div class="terminal">
              <div class="terminal-label"><b aria-hidden="true">&gt;_</b> TERMINAL <i></i></div>
              <div class="terminal-row" id="previous"></div>
              <div class="terminal-row current" id="terminal"></div>
            </div>
            <div class="editor-foot"><span><i class="teal-dot"></i> main</span><span>TypeScript <b>·</b> UTF-8</span></div>
          </div>
          <div class="fatal" id="error" role="alert" hidden></div>
        </section>
        <div class="stage-bottom"><span>VERTICAL COMPOSITION</span><span>${frame.width} × ${frame.height}</span></div>
      </div>

      <aside class="controls" aria-label="Playback controls">
        <div class="transport">
          <h2>Playback</h2>
          <div class="clock"><span id="time" role="timer">00:00</span><span> / ${timecode(duration)}</span></div>
          <input id="seek" aria-label="Playback time" type="range" min="0" max="${duration}" step=".01" value="0">
          <div class="transport-buttons">
            <button type="button" id="play" class="play"><span class="play-icon" aria-hidden="true"></span><span id="play-text">Play</span></button>
            <button type="button" id="restart" class="icon" aria-label="Restart" title="Restart (R)">↻</button>
            <button type="button" id="fullscreen" class="icon" aria-label="Fullscreen" title="Fullscreen (F)">⛶</button>
          </div>
        </div>
        <div class="settings">
          <div class="setting"><label for="quality">Render quality</label><select id="quality">
            <option value="auto">Auto</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
          </select></div>
          <div class="setting"><span>Audio</span><button type="button" id="audio" aria-pressed="false">Muted</button></div>
          <div class="metrics"><span id="particle-count"></span><span id="fps">— FPS</span></div>
        </div>
        <div class="shortcuts">
          <h2>Shortcuts</h2>
          <div><span>Play / pause</span><kbd>Space</kbd></div>
          <div><span>Restart</span><kbd>R</kbd></div>
          <div><span>Fullscreen</span><kbd>F</kbd></div>
          <div><span>Hide controls</span><kbd>H</kbd></div>
          <div><span>Toggle audio</span><kbd>M</kbd></div>
        </div>
        <p id="notice" class="notice" role="status"></p>
      </aside>
    </main>`
}

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export class View {
  readonly visual = get('visual')
  readonly reel = get('reel')
  readonly source = get('source')
  readonly seek = get<HTMLInputElement>('seek')
  readonly quality = get<HTMLSelectElement>('quality')
  readonly playButton = get<HTMLButtonElement>('play')
  readonly mode = get<HTMLButtonElement>('mode')
  readonly audioButton = get<HTMLButtonElement>('audio')
  readonly notice = get('notice')
  private readonly time = get('time')
  private readonly phaseIndex = get('phase-index')
  private readonly phaseName = get('phase-name')
  private readonly progressValue = get('progress-value')
  private readonly progress = get('progress')
  private readonly countdown = get('countdown')
  private readonly greeting = get('greeting')
  private readonly message = get('message')
  private readonly signature = get('signature')
  private readonly previous = get('previous')
  private readonly terminal = get('terminal')
  private readonly chapterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.chapter'))
  private readonly fps = get('fps')
  private readonly particles = get('particle-count')
  private chapter = -1
  private previousText = ''
  private terminalText = ''

  onChapter(action: (t: number) => void) {
    for (const button of this.chapterButtons) button.onclick = () => action(Number(button.dataset.time))
  }

  update(t: number, chapter: number, count: number, message: string, previousYear: number) {
    if (chapter !== this.chapter) {
      this.phaseIndex.textContent = ordinal(chapter)
      this.phaseName.textContent = chapters[chapter].label
      this.chapterButtons[this.chapter]?.removeAttribute('aria-current')
      this.chapterButtons[chapter].setAttribute('aria-current', 'step')
      this.chapter = chapter
      this.reel.dataset.chapter = String(chapter)
    }
    const progress = t / duration
    this.time.textContent = timecode(t)
    this.seek.value = String(t)
    this.seek.style.setProperty('--seek', `${progress * 100}%`)
    this.progress.style.transform = `scaleX(${progress})`
    this.progressValue.textContent = `${String(Math.floor(progress * 100)).padStart(2, '0')}%`
    const counting = chapter === 1
    this.countdown.hidden = !counting
    if (counting) {
      const elapsed = t - chapters[1].start
      this.countdown.textContent = String(Math.max(1, count - Math.floor(elapsed)))
      const pulse = Math.exp(-(elapsed % 1) * 7)
      this.countdown.style.opacity = String(.58 + pulse * .42)
      this.countdown.style.scale = String(1 + pulse * .07)
    }
    this.greeting.hidden = t < 12.35
    this.signature.hidden = t < 16
    if (!this.greeting.hidden) {
      this.message.textContent = message
      const mask = Math.min(1, (t - 12.35) / 1.15)
      this.message.style.clipPath = `inset(0 ${100 * (1 - mask)}% 0 0)`
      this.message.style.opacity = String(.24 + .76 * mask)
      this.signature.style.opacity = String(Math.min(1, (t - 16) / .64))
    }
    const log = chapter === 0 && t >= 1.27 ? archiveLog.replace('2026', String(previousYear)) : chapters[chapter].log
    const previous = chapter === 0 ? (t >= 1.27 ? chapters[0].log : 'node future.ts')
      : chapter === 1 ? archiveLog : chapters[chapter - 1].log
    if (log !== this.terminalText) {
      this.terminal.textContent = log
      this.terminalText = log
    }
    if (previous !== this.previousText) {
      this.previous.textContent = previous
      this.previousText = previous
    }
  }

  setPlaying(playing: boolean) {
    this.playButton.dataset.playing = String(playing)
    get('play-text').textContent = playing ? 'Pause' : 'Play'
  }

  setPreset(preset: Quality, automatic: boolean) {
    this.quality.value = automatic ? 'auto' : preset
    this.particles.textContent = `${quality[preset].particles.toLocaleString('en-US')} PARTICLES`
  }

  setFps(fps: number) {
    this.fps.textContent = `${fps} FPS`
  }

  setAudio(enabled: boolean) {
    this.audioButton.textContent = enabled ? 'On' : 'Muted'
    this.audioButton.setAttribute('aria-pressed', String(enabled))
  }

  showError(error: unknown) {
    const element = get('error')
    element.hidden = false
    element.textContent = error instanceof Error ? error.message : String(error)
  }
}
