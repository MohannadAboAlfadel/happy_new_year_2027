import { duration, frame, seed, seededRandom } from '../config'
import { bursts } from '../effects/particles'

interface Cue { time: number; play: (late: number) => void }

export const exportSampleRate = 48000

export const isTypingAt = (time: number) => time < 2.85
  || [3, 6, 10, 12, 16].some(mark => time >= mark && time < mark + .52)

export class AudioDesign {
  private context?: BaseAudioContext
  private realtime?: AudioContext
  private cueTime?: number
  private output?: GainNode
  private noise?: AudioBuffer
  private readonly live = new Set<AudioScheduledSourceNode>()
  private readonly cues: Cue[] = []
  enabled = false

  constructor() {
    const cue = (time: number, play: Cue['play']) => this.cues.push({ time, play })
    cue(.08, () => this.tone(116, 348, .28, .10, 'sine'))
    cue(.53, () => this.tone(64, 117, .43, .14, 'triangle'))
    for (const t of [3, 4, 5]) cue(t, () => this.tone(520 + (t - 3) * 144, 280, .22, .095, 'sine'))
    cue(6.10, late => this.tone(46 + late * 43, 215, 3.9 - late, .09, 'sine', true))
    cue(7.10, late => this.rumble(2.9 - late, .12, 340, 3100, true))
    cue(10, () => {
      this.tone(144, 31, 1.02, .26, 'sine')
      this.rumble(1.02, .38, 4300, 130)
    })
    for (const [t] of bursts) cue(t, () => this.rumble(.63, .22, 2100, 310))
    cue(16, late => {
      this.rumble(4 - late, .055, 820, 196)
      this.tone(61, 58, 4 - late, .043, 'sine')
    })
  }

  async toggle() {
    if (this.enabled) {
      this.enabled = false
      this.stop()
      return
    }
    if (!this.realtime) {
      this.realtime = new AudioContext()
      this.configure(this.realtime)
    }
    await this.realtime.resume()
    this.enabled = this.realtime.state === 'running'
  }

  private configure(context: BaseAudioContext) {
    this.context = context
    this.output = context.createGain()
    this.output.gain.value = .67
    this.output.connect(context.destination)
    this.noise = context.createBuffer(1, context.sampleRate * 5, context.sampleRate)
    const random = seededRandom(seed + 506)
    const channel = this.noise.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = random() * 2 - 1
  }

  static async renderOffline() {
    const context = new OfflineAudioContext(1, duration * exportSampleRate, exportSampleRate)
    const audio = new AudioDesign()
    audio.configure(context)
    audio.enabled = true
    for (const cue of audio.cues) {
      audio.cueTime = cue.time
      cue.play(0)
    }
    let last = 0
    for (let index = 0; index < duration * frame.fps; index++) {
      const time = index / frame.fps
      if (isTypingAt(time) && time - last > .067) {
        audio.cueTime = time
        audio.type(time)
        last = time
      }
    }
    return context.startRendering()
  }

  process(last: number, time: number) {
    if (!this.enabled || time <= last) return
    for (const cue of this.cues) {
      if (cue.time > last && cue.time <= time && time - cue.time < .2) cue.play(time - cue.time)
    }
  }

  resumeAt(time: number) {
    if (!this.enabled) return
    for (const [start, end] of [[6.1, 10], [7.1, 10], [16, 20]]) {
      if (time > start && time < end - .08) this.cues.find(cue => cue.time === start)?.play(time - start)
    }
  }

  type(time: number) {
    if (this.enabled) this.tone(960 + Math.sin(time * 27) * 260, 183, .037, .033, 'triangle')
  }

  private envelope(source: AudioScheduledSourceNode, seconds: number, gain: number, rise: boolean, input: AudioNode = source) {
    if (!this.context || !this.output || seconds < .035) return
    const context = this.context
    const now = this.cueTime ?? context.currentTime
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(.0001, now)
    envelope.gain.exponentialRampToValueAtTime(gain, now + seconds * (rise ? .84 : .08))
    envelope.gain.exponentialRampToValueAtTime(.0001, now + seconds)
    input.connect(envelope)
    envelope.connect(this.output)
    this.live.add(source)
    source.onended = () => {
      this.live.delete(source)
      source.disconnect()
      if (input !== source) input.disconnect()
      envelope.disconnect()
    }
    source.start(now)
    source.stop(now + seconds)
  }

  private tone(from: number, to: number, seconds: number, gain: number, type: OscillatorType, rise = false) {
    if (!this.context || seconds < .035) return
    const source = this.context.createOscillator()
    source.type = type
    const start = this.cueTime ?? this.context.currentTime
    source.frequency.setValueAtTime(from, start)
    source.frequency.exponentialRampToValueAtTime(to, start + seconds)
    this.envelope(source, seconds, gain, rise)
  }

  private rumble(seconds: number, gain: number, from: number, to: number, rise = false) {
    if (!this.context || !this.noise || seconds < .035) return
    const source = this.context.createBufferSource()
    source.buffer = this.noise
    const filter = this.context.createBiquadFilter()
    filter.type = rise ? 'bandpass' : 'lowpass'
    filter.frequency.setValueAtTime(from, this.context.currentTime)
    filter.frequency.exponentialRampToValueAtTime(to, this.context.currentTime + seconds)
    source.connect(filter)
    this.envelope(source, seconds, gain, rise, filter)
  }

  stop() {
    for (const source of this.live) source.stop()
    this.live.clear()
  }

  dispose() {
    this.stop()
    void this.realtime?.close()
  }
}
