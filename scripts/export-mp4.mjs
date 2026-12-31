import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { constants, existsSync } from 'node:fs'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { build, preview } from 'vite'
import { startChromium, waitFor } from './chromium.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const defaultOutput = 'output/2027-compiling-the-future.mp4'

const { values } = parseArgs({
  options: {
    help: { type: 'boolean', short: 'h' },
    mute: { type: 'boolean' },
    quality: { type: 'string', default: 'high' },
    output: { type: 'string', short: 'o', default: defaultOutput },
  },
})

if (values.help) {
  console.log(`Usage: npm run export:mp4 -- [--mute] [--quality high|medium|low] [-o output.mp4]

Render all 1,200 frames at 1080 × 1920 and 60 FPS using a headless browser.
Requires Node.js 22.12+, Edge or Chrome, and FFmpeg with libx264.
Set REEL_BROWSER or FFMPEG_PATH to override the executable locations.
Default output: ${defaultOutput}`)
} else {
  try {
    await exportMovie()
  } catch (error) {
    console.error(`MP4 export failed: ${error.message}`)
    process.exitCode = 1
  }
}

function ffmpegExecutable() {
  const local = join(root, 'output', 'export-tools', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
  return process.env.FFMPEG_PATH || (existsSync(local) ? local : 'ffmpeg')
}

function verifyEncoder(executable) {
  const check = spawnSync(executable, ['-hide_banner', '-encoders'], {
    encoding: 'utf8', windowsHide: true, timeout: 10000,
  })
  if (check.error?.code === 'ENOENT') {
    throw new Error('FFmpeg is missing. Install it or set FFMPEG_PATH to the executable.')
  }
  if (check.error) throw check.error
  if (check.status !== 0 || !/\blibx264\b/.test(check.stdout)) {
    throw new Error('The selected FFmpeg must support the libx264 encoder.')
  }
}

async function setupPage(browser, url, signal) {
  const navigation = await browser.send('Page.navigate', { url: String(url) })
  if (navigation.errorText) throw new Error(navigation.errorText)
  const metadata = await waitFor(async () => {
    signal.throwIfAborted()
    const result = await browser.evaluate(`(() => {
      const error = document.querySelector('#error:not([hidden])')
      return { metadata: window.reelExport?.metadata, error: error?.textContent }
    })()`).catch(error => {
      if (!/context.*destroyed|execution context/i.test(error.message)) throw error
      return {}
    })
    if (result.error) throw new Error(result.error)
    return result.metadata
  }, 'the Reel export page', 60000)

  await browser.send('Emulation.setDeviceMetricsOverride', {
    width: metadata.width, height: metadata.height, deviceScaleFactor: 1, mobile: false,
  })
  await browser.evaluate('document.fonts.ready.then(() => true)')
  return metadata
}

function encoderArgs(metadata, audioPath, destination) {
  const audioInput = audioPath ? [
    '-f', 's16le', '-ar', String(metadata.audioSampleRate), '-ac', '1', '-i', audioPath,
  ] : []
  const audioEncoding = audioPath ? ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '160k'] : ['-an']
  return [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-n',
    '-f', 'image2pipe', '-framerate', String(metadata.fps), '-c:v', 'png', '-i', 'pipe:0',
    ...audioInput, '-map', '0:v:0', '-c:v', 'libx264', '-preset', 'fast', '-crf', '15',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    ...audioEncoding, '-movflags', '+faststart', destination,
  ]
}

async function* renderFrames(browser, metadata, signal) {
  for (let index = 0; index < metadata.count; index++) {
    signal.throwIfAborted()
    await browser.evaluate(`window.reelExport.render(${index})`)
    const { data } = await browser.send('Page.captureScreenshot', {
      format: 'png', fromSurface: true, optimizeForSpeed: true,
    })
    const png = Buffer.from(data, 'base64')
    if (png.length < 24 || png.readUInt32BE(16) !== metadata.width || png.readUInt32BE(20) !== metadata.height) {
      throw new Error(`The browser returned incorrect dimensions for frame ${index + 1}.`)
    }
    yield png
    if ((index + 1) % metadata.fps === 0 || index === metadata.count - 1) {
      console.log(`Rendered ${index + 1}/${metadata.count} frames`)
    }
  }
}

async function exportMovie() {
  if (typeof WebSocket !== 'function') throw new Error('The MP4 exporter requires Node.js 22.12 or newer.')
  if (!['low', 'medium', 'high'].includes(values.quality)) throw new Error('Choose low, medium, or high for --quality.')
  const destination = resolve(root, values.output)
  if (extname(destination).toLowerCase() !== '.mp4') throw new Error('The output file name must end in .mp4.')
  if (existsSync(destination)) throw new Error('The output file already exists. Choose a different path with --output.')
  const ffmpeg = ffmpegExecutable()
  verifyEncoder(ffmpeg)

  const outputDirectory = dirname(destination)
  await mkdir(outputDirectory, { recursive: true })
  const temporaryRoot = resolve(tmpdir())
  const temporary = await mkdtemp(join(temporaryRoot, 'reel-export-'))
  const video = join(temporary, 'movie.mp4')
  const abort = new AbortController()
  const interrupt = () => abort.abort(new Error('Export cancelled.'))
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', interrupt)
  let server
  let browser
  let encoder
  let encoderExit

  try {
    const site = join(temporary, 'site')
    console.log('Building a local snapshot of the Reel…')
    await build({ root, logLevel: 'error', build: { outDir: site } })
    abort.signal.throwIfAborted()
    server = await preview({
      root, logLevel: 'error', build: { outDir: site },
      preview: { host: '127.0.0.1', port: 0, strictPort: true },
    })
    const address = server.httpServer.address()
    const url = new URL(`http://127.0.0.1:${address.port}/`)
    url.searchParams.set('export', '1')
    url.searchParams.set('quality', values.quality)
    browser = await startChromium(join(temporary, 'chromium'))
    const metadata = await setupPage(browser, url, abort.signal)
    console.log(`Exporting ${metadata.duration}s at ${metadata.width} × ${metadata.height}, ${metadata.fps} FPS.`)
    let audioPath
    if (!values.mute) {
      audioPath = join(temporary, 'reel.pcm')
      const audio = Buffer.from(await browser.evaluate('window.reelExport.audio()'), 'base64')
      if (audio.length !== metadata.duration * metadata.audioSampleRate * 2) {
        throw new Error('The synthesized audio track has the wrong duration.')
      }
      await writeFile(audioPath, audio)
    }

    encoder = spawn(ffmpeg, encoderArgs(metadata, audioPath, video), {
      windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'],
    })
    encoderExit = once(encoder, 'close')
    await Promise.all([
      pipeline(renderFrames(browser, metadata, abort.signal), encoder.stdin, { signal: abort.signal }),
      encoderExit.then(([code]) => {
        if (code !== 0) throw new Error(`FFmpeg exited with code ${code}.`)
      }),
    ])
    abort.signal.throwIfAborted()
    await copyFile(video, destination, constants.COPYFILE_EXCL)
    console.log(`Saved ${destination}`)
  } finally {
    if (encoder && encoder.exitCode === null && encoder.signalCode === null) {
      encoder.kill()
      await encoderExit.catch(() => {})
    }
    await Promise.allSettled([browser?.close(), server?.close()])
    if (dirname(temporary) === temporaryRoot) {
      await rm(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    }
    process.removeListener('SIGINT', interrupt)
    process.removeListener('SIGTERM', interrupt)
  }
}
