export const brand = {
  midnight: '#0E1A24',
  slate: '#16293A',
  amber: '#FFB547',
  teal: '#5EEAD4',
  white: '#F4F1EA',
  mist: '#9FB3C2',
  sans: 'IBM Plex Sans',
  mono: 'IBM Plex Mono',
  handle: '@mohannad1.dev',
}

export const frame = { width: 1080, height: 1920, visualHeight: 1152, fps: 60 }
export const duration = 20
export const seed = 2027
export const quality = {
  low: { particles: 8000, previewWidth: 430, bloom: 0.29, sparks: 100 },
  medium: { particles: 15000, previewWidth: 640, bloom: 0.42, sparks: 170 },
  high: { particles: 25000, previewWidth: 900, bloom: 0.52, sparks: 240 },
}
export type Quality = keyof typeof quality
export const chapters = [
  { start: 0, name: 'Initialize', label: 'SYSTEM INITIALIZATION', log: 'Initializing system...' },
  { start: 3, name: 'Disintegrate', label: 'PARTICLE DISINTEGRATION', log: 'Disintegrating 2026...' },
  { start: 6, name: 'Compile', label: 'COMPILING THE FUTURE', log: 'Compiling the future...' },
  { start: 10, name: 'Release energy', label: 'ENERGY RELEASE', log: 'Build successful.' },
  { start: 12, name: 'Ignite', label: 'PROCEDURAL FIREWORKS', log: 'Igniting fireworks...' },
  { start: 16, name: 'Finale', label: 'COMPILATION COMPLETE', log: 'Happy New Year!' },
] as const
export const archiveLog = 'Archiving 2026...'
export const tagline = 'New Year. New Code. Endless Possibilities.'
export const timecode = (seconds: number) => {
  const centiseconds = Math.floor(seconds * 100 + 1e-6)
  return `${String(Math.floor(centiseconds / 100)).padStart(2, '0')}:${String(centiseconds % 100).padStart(2, '0')}`
}
export const ordinal = (index: number) => String(index + 1).padStart(2, '0')
export const chapterAt = (time: number) => chapters.findLastIndex(({ start }) => time >= start)

export function seededRandom(initial: number) {
  let state = initial
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let bits = Math.imul(state ^ (state >>> 15), 1 | state)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), 61 | bits)
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296
  }
}
