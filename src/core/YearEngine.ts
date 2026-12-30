import { chapters, type Quality, type quality } from '../config'
import { Renderer } from './Renderer'
import { Timeline } from './Timeline'

type Inputs = {
  year: number
  particles: (typeof quality)[Quality]['particles']
  theme: 'midnight-amber'
  surface: HTMLElement
  preset: Quality
}

export class YearEngine {
  readonly renderer: Renderer
  readonly timeline = new Timeline()
  readonly cues: number[] = []
  previousYear = 2026
  countdownFrom = 3
  message = ''

  constructor(private readonly inputs: Inputs) {
    this.renderer = new Renderer(inputs.surface, inputs.preset, inputs.particles, inputs.theme)
  }

  archive(year: number) {
    this.previousYear = year
    this.renderer.setTargets(this.previousYear, this.inputs.year)
    this.timeline.cue('reveal', chapters[0].start + .05, 1.15, 'power3.out')
    this.cues.push(chapters[0].start)
  }

  disintegrate() {
    this.timeline.cue('scatter', chapters[1].start, 2.85, 'power2.inOut')
    this.cues.push(chapters[1].start)
  }

  countdown(seconds: number) {
    this.countdownFrom = seconds
  }

  materialize() {
    this.timeline.cue('assemble', chapters[2].start + .25, 3.75, 'power2.inOut')
    this.cues.push(chapters[2].start)
  }

  releaseEnergy() {
    this.timeline.cue('shock', chapters[3].start, 2, 'none')
    this.cues.push(chapters[3].start)
  }

  igniteFireworks() {
    this.timeline.cue('celebration', chapters[4].start, 2, 'none')
    this.cues.push(chapters[4].start)
  }

  displayMessage(message: string) {
    this.message = message
    this.timeline.cue('settle', chapters[5].start, 4, 'power2.out')
    this.cues.push(chapters[5].start)
  }

  render(time: number) {
    this.renderer.render(time, this.timeline.seek(time))
  }

  dispose() {
    this.timeline.dispose()
    this.renderer.dispose()
  }
}
