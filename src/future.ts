import { YearEngine } from './core/YearEngine'
import { quality, type Quality } from './config'

export function compileFuture(
  surface: HTMLElement,
  preset: Quality,
) {
  const future = new YearEngine({
    year: 2027,
    particles: quality[preset].particles,
    theme: "midnight-amber",
    surface,
    preset,
  })

  future.archive(2026)
  future.disintegrate()
  future.countdown(3)
  future.materialize()
  future.releaseEnergy()
  future.igniteFireworks()
  future.displayMessage("HAPPY NEW YEAR")

  return future
}
