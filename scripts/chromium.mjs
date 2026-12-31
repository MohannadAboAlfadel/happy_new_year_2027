import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export async function waitFor(read, description, timeout = 30000) {
  const end = Date.now() + timeout
  do {
    const result = await read()
    if (result) return result
    await delay(120)
  } while (Date.now() < end)
  throw new Error(`Timed out waiting for ${description}.`)
}

function browserExecutable() {
  if (process.env.REEL_BROWSER) return process.env.REEL_BROWSER
  const windowsPaths = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
    .filter(Boolean)
    .flatMap(location => ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']
      .map(browser => join(location, browser)))
  const candidates = [
    ...windowsPaths,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/microsoft-edge', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ]
  const executable = candidates.find(existsSync)
  if (!executable) throw new Error('Install Edge or Chrome, or set REEL_BROWSER to a Chromium executable.')
  return executable
}

async function connect(url) {
  const socket = new WebSocket(url)
  const pending = new Map()
  let sequence = 0
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    const request = pending.get(message.id)
    if (!request) return
    pending.delete(message.id)
    clearTimeout(request.timer)
    if (message.error) request.reject(new Error(message.error.message))
    else request.resolve(message.result)
  })
  socket.addEventListener('close', () => {
    for (const request of pending.values()) {
      clearTimeout(request.timer)
      request.reject(new Error('The Chrome/Edge debugging connection closed.'))
    }
    pending.clear()
  })
  try {
    await Promise.race([
      once(socket, 'open', { signal: AbortSignal.timeout(10000) }),
      once(socket, 'error', { signal: AbortSignal.timeout(10000) }).then(() => {
        throw new Error('Could not connect to the export browser.')
      }),
    ])
  } catch (error) {
    socket.close()
    throw error
  }
  return {
    close: () => socket.close(),
    send(method, params = {}, sessionId) {
      if (socket.readyState !== WebSocket.OPEN) throw new Error('The export browser is disconnected.')
      return new Promise((resolve, reject) => {
        const id = ++sequence
        const timer = setTimeout(() => {
          pending.delete(id)
          reject(new Error(`The browser did not complete ${method}.`))
        }, 30000)
        pending.set(id, { resolve, reject, timer })
        socket.send(JSON.stringify({ id, method, params, sessionId }))
      })
    },
  }
}

export async function startChromium(profile) {
  let connection
  let child
  let launchError
  const close = async () => {
    if (!child?.pid) return
    if (connection) {
      try { await connection.send('Browser.close') } catch { /* The browser may close before replying. */ }
      connection.close()
    }
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit').catch(() => {})
      await Promise.race([exited, delay(2500, undefined, { ref: false })])
      if (child.exitCode === null && child.signalCode === null) {
        child.kill()
        await exited
      }
    }
  }

  try {
    child = spawn(browserExecutable(), [
      '--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--disable-extensions', '--disable-renderer-backgrounding', '--hide-scrollbars',
      '--force-color-profile=srgb', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
      `--user-data-dir=${profile}`, 'about:blank',
    ], { windowsHide: true, stdio: 'ignore' })
    child.on('error', error => { launchError = error })

    const endpoint = await waitFor(async () => {
      if (launchError) throw launchError
      if (child.exitCode !== null) throw new Error(`Edge or Chrome exited during setup (code ${child.exitCode}).`)
      try {
        const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/)
        return port && path && `ws://127.0.0.1:${port}${path}`
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    }, 'the headless browser')
    connection = await connect(endpoint)
    const { targetInfos } = await connection.send('Target.getTargets')
    const page = targetInfos.find(target => target.type === 'page' && target.url === 'about:blank')
    if (!page) throw new Error('The browser did not open the isolated export tab.')
    const { sessionId } = await connection.send('Target.attachToTarget', { targetId: page.targetId, flatten: true })
    const send = (method, params) => connection.send(method, params, sessionId)
    return {
      close,
      send,
      async evaluate(expression) {
        const reply = await send('Runtime.evaluate', {
          expression, returnByValue: true, awaitPromise: true, allowUnsafeEvalBlockedByCSP: false,
        })
        if (reply.exceptionDetails) {
          throw new Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text)
        }
        return reply.result.value
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}
