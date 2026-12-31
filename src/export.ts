import { AudioDesign, exportSampleRate } from './audio/Audio'
import { duration, frame } from './config'

async function exportAudio() {
  const audio = await AudioDesign.renderOffline()
  const samples = audio.getChannelData(0)
  const pcm = new ArrayBuffer(samples.length * 2)
  const data = new DataView(pcm)
  for (let i = 0; i < samples.length; i++) {
    data.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true)
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(new Blob([pcm]))
  })
}

export function exposeExport(reel: HTMLElement, drawFrame: (seconds: number, playing: boolean) => void) {
  const exportPage = window as Window & { reelExport?: object }
  exportPage.reelExport = {
    metadata: { ...frame, duration, count: duration * frame.fps, audioSampleRate: exportSampleRate },
    async render(index: number) {
      if (!Number.isInteger(index) || index < 0 || index >= duration * frame.fps) {
        throw new RangeError('Frame index is out of range.')
      }
      const bounds = reel.getBoundingClientRect()
      if (bounds.x !== 0 || bounds.y !== 0 || bounds.width !== frame.width || bounds.height !== frame.height) {
        throw new Error('Export viewport does not match the Reel dimensions.')
      }
      const canvas = reel.querySelector('canvas')
      if (!canvas || canvas.width !== frame.width || canvas.height !== frame.visualHeight) {
        throw new Error('The WebGL canvas is not at its native recording resolution.')
      }
      const time = index === duration * frame.fps - 1 ? duration : index / frame.fps
      drawFrame(time, false)
      // Let Monaco and the browser compositor paint the requested frame before capture.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    },
    audio: exportAudio,
  }
}
