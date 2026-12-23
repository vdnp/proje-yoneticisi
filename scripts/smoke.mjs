// Starts the packaged app and checks that what depends on the OS really works:
// running a script, launching, the terminal, the window controls and (Windows)
// start at login. CI runs it on the installed Windows app; on a Mac:
//
//   node scripts/smoke.mjs "release/mac-arm64/Proje Yöneticisi.app/Contents/MacOS/Proje Yöneticisi"
//
// It uses a throwaway data folder, never the real one. It talks to the app
// over the DevTools protocol, so it needs nothing beyond Node 22. The terminal
// windows it opens stay open, as they do for a user.
import { spawn, execFileSync } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { delimiter, join, resolve } from 'path'

const [exe, outArg] = process.argv.slice(2)
if (!exe || !existsSync(exe)) {
  console.error('usage: node scripts/smoke.mjs <app executable> [screenshot folder]')
  process.exit(2)
}
const isWin = process.platform === 'win32'
const out = resolve(outArg || 'release/smoke')
mkdirSync(out, { recursive: true })

const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'pm-smoke-')))
const userData = join(root, 'data')
const bin = join(root, 'bin')
const project = join(root, 'test proje', "bob's app")
for (const dir of [userData, bin, project]) mkdirSync(dir, { recursive: true })

// Each script records the folder it ran in.
const record = (file) => `node -e "require('fs').writeFileSync('${file}', process.cwd())"`
writeFileSync(
  join(project, 'package.json'),
  JSON.stringify({ name: 'smoke', scripts: { dev: record('ran-dev.txt'), start: record('ran-start.txt') } })
)
// A stand-in editor that records the folder it was given.
const editorLog = join(root, 'editor.txt')
if (isWin) writeFileSync(join(bin, 'fake-editor.cmd'), `@echo %~1>"${editorLog}"\r\n`)
else writeFileSync(join(bin, 'fake-editor'), `#!/bin/sh\nprintf %s "$1" > '${editorLog}'\n`, { mode: 0o755 })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function waitFor(what, fn, timeout = 20000) {
  const end = Date.now() + timeout
  for (;;) {
    const value = await fn()
    if (value) return value
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await sleep(100)
  }
}
// Encoded, so quotes in the script reach PowerShell as they are.
const powershell = (script) =>
  execFileSync('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')])
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trim() : '')
function equal(actual, expected) {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)]
  if (a !== b) throw new Error(`expected ${b}, got ${a}`)
}

// PATH may be spelled "Path" on Windows; replace whichever is there.
const env = { ...process.env }
const pathKey = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH'
env[pathKey] = bin + delimiter + env[pathKey]

const app = spawn(exe, [`--user-data-dir=${userData}`, '--remote-debugging-port=0'], { env, stdio: 'ignore' })
let exited = false
app.on('exit', () => (exited = true))

let failed = 0
async function check(name, fn) {
  try {
    await fn()
    console.log(`ok    ${name}`)
  } catch (err) {
    failed++
    console.log(`FAIL  ${name}: ${err.message}`)
  }
}

async function connect() {
  const port = await waitFor('the app to start', () => {
    if (exited) throw new Error('the app exited while starting')
    return read(join(userData, 'DevToolsActivePort')).split('\n')[0]
  }, 40000)
  const page = await waitFor('the main window', async () => {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
    return pages.find((p) => p.type === 'page' && /index\.html/.test(p.url) && !p.url.includes('#mini'))
  })
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.onopen = res
    ws.onerror = () => rej(new Error('could not connect to the window'))
  })
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    pending.get(msg.id)?.(msg)
    pending.delete(msg.id)
  }
  return (method, params = {}) =>
    new Promise((res, rej) => {
      const n = ++id
      const timer = setTimeout(() => rej(new Error(`${method} got no answer`)), 20000)
      pending.set(n, (msg) => {
        clearTimeout(timer)
        if (msg.error) rej(new Error(msg.error.message))
        else res(msg.result)
      })
      ws.send(JSON.stringify({ id: n, method, params }))
    })
}

try {
  const cdp = await connect()
  const js = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result.value
  }
  const call = (name, ...args) => js(`window.api.${name}(${args.map((a) => JSON.stringify(a)).join(', ')})`)
  const screenshot = async (name) => {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, name), Buffer.from(data, 'base64'))
  }

  await waitFor('the UI', () => js(`!!window.api && document.querySelectorAll('button').length > 3`))
  // Everything below changes settings, so stop unless this is the throwaway data.
  const dataPath = await call('getDataPath')
  if (!String(dataPath).startsWith(userData)) throw new Error(`refusing to touch ${dataPath}`)

  await check('runs a package.json script in the project folder', async () => {
    equal(await call('runScript', project, 'dev'), { ok: true })
    equal(await waitFor('the script', () => read(join(project, 'ran-dev.txt'))), project)
  })
  await check('refuses a script package.json does not have', async () => {
    equal(await call('runScript', project, 'nope'), { ok: false, error: 'unknown_script' })
  })
  await check('launch opens the editor and starts the script', async () => {
    const step = { id: 'a', name: 'Smoke', path: project, command: 'fake-editor', script: 'start' }
    equal(await call('launch', [step]), [{ id: 'a', name: 'Smoke', ok: true, error: '' }])
    equal(await waitFor('the editor', () => read(editorLog)), project)
    equal(await waitFor('the script', () => read(join(project, 'ran-start.txt'))), project)
  })
  await check('reports an editor that is not installed', async () => {
    equal(await call('openInEditor', 'no-such-editor', project), { ok: false, error: 'command_not_found' })
  })
  await check('opens a terminal', async () => {
    equal(await call('openInTerminal', project), { ok: true })
  })
  await screenshot('home.png')

  if (isWin) {
    await check('the window buttons are there, and maximize works', async () => {
      equal(await call('windowIsMaximized'), false)
      const at = await js(`(() => {
        const paths = [...document.querySelectorAll('button svg path')]
        const max = paths.find((p) => p.getAttribute('d') === 'M2.5 5V2.5H5M7 9.5h2.5V7')
        if (!max) return null
        const r = max.closest('button').getBoundingClientRect()
        const scale = window.devicePixelRatio
        return [(screenX + r.x + r.width / 2) * scale, (screenY + r.y + r.height / 2) * scale].map(Math.round)
      })()`)
      if (!at) throw new Error('no maximize button')
      // A real mouse click: a drag region covering the button swallows those,
      // but not clicks sent over the DevTools protocol.
      await call('setAlwaysOnTop', true)
      powershell(`Add-Type -Namespace Smoke -Name Mouse -MemberDefinition '
          [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
          [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);'
        [Smoke.Mouse]::SetCursorPos(${at[0]}, ${at[1]})
        Start-Sleep -Milliseconds 200
        [Smoke.Mouse]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero)
        [Smoke.Mouse]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)`)
      await waitFor('the window to maximize', () => call('windowIsMaximized'), 5000)
      await call('setAlwaysOnTop', false)
    })
    await check('start with Windows is written to and removed from the registry', async () => {
      const entries = () =>
        execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run']).toString()
      const listed = () => entries().toLowerCase().includes(exe.toLowerCase())
      equal(await call('setAutoLaunch', true), { ok: true })
      equal(listed(), true)
      equal(await call('setAutoLaunch', false), { ok: true })
      equal(listed(), false)
    })
    // The whole desktop: the app, its terminal windows and the taskbar.
    powershell(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing
       $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
       $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
       [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
       $i.Save('${join(out, 'desktop.png').replace(/'/g, "''")}')`)
  }

  await check('the settings page opens', async () => {
    await js(`[...document.querySelectorAll('button')].find((b) => /^(Settings|Ayarlar)/.test(b.textContent.trim())).click()`)
    await sleep(500)
    await screenshot('settings.png')
  })
  await check('the app is still running', async () => equal(exited, false))
} catch (err) {
  failed++
  console.log(`FAIL  ${err.message}`)
} finally {
  app.kill()
  await waitFor('the app to quit', () => exited, 10000).catch(() => {})
  // Windows can't delete the folder while the terminals opened above are in it.
  try {
    rmSync(root, { recursive: true, force: true })
  } catch {
    console.log(`left behind: ${root}`)
  }
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
