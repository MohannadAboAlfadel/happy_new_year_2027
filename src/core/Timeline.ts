import { gsap } from 'gsap'
import { duration } from '../config'

export class Timeline {
  readonly state = { reveal: 0, scatter: 0, assemble: 0, shock: 0, celebration: 0, settle: 0 }
  private readonly timeline = gsap.timeline({ paused: true })
  private readonly clock = { value: 0 }

  constructor() {
    this.timeline.to(this.clock, { value: duration, duration, ease: 'none' }, 0)
  }

  cue(channel: keyof Timeline['state'], start: number, seconds: number, ease: string) {
    this.timeline.to(this.state, { [channel]: 1, duration: seconds, ease }, start)
  }

  seek(time: number) {
    this.timeline.time(time, true)
    return this.state
  }

  dispose() {
    this.timeline.kill()
  }
}
