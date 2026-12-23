import { app, shell, BrowserWindow, ipcMain, dialog, globalShortcut, Tray, Menu, nativeImage, net } from 'electron'
import { dirname, join } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { randomUUID } from 'crypto'
import { spawn, execFile } from 'child_process'
import { loadData, saveData, getDataFilePath, listSnapshots, readSnapshot } from './store.js'
import { hydrate } from './schema.js'
import { launchPlan } from '../shared/links.js'
import { parseVersion, isNewer } from './version.js'
import {
  inspectFolder,
  getScripts,
  scanRoot,
  getReadme,
  checkPaths,
  redetect
} from './inspect.js'
import { getLastCommit, getGitStatus } from './git.js'
import { setLanguage, t } from './i18n.js'
import { trayIcon32 } from './trayIcon.js'
import { trayTemplate16, trayTemplate32 } from './trayTemplateIcon.js'
import {
  editorSpec,
  editorFallbackSpec,
  commandExistsSpec,
  terminalSpecs,
  scriptSpec,
  loginShellPathSpec,
  parseLoginShellPath,
  mergePath
} from './launchers.js'

const PLATFORM = process.platform
const IS_WIN = PLATFORM === 'win32'
const IS_MAC = PLATFORM === 'darwin'

// Windows: frameless, the renderer draws its own minimize/maximize/close.
// macOS: the title bar is hidden but the native traffic lights stay, placed
// to sit centered in the app's 40px title bar.
const MAIN_WINDOW_CHROME = IS_MAC
  ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 14, y: 13 } }
  : { frame: false }

let mainWindow = null
let miniWindow = null
let splashWindow = null
let tray = null
let currentShortcut = ''
let minimizeToTray = true // kept in sync with settings; controls close behavior

const ICON_PATH = join(__dirname, '../../build/icon.ico')

// Running from the Microsoft Store (MSIX) package. There the registry-based
// login item has no effect (the package's registry is virtualized); starting
// with Windows goes through the package's startup task, which the user turns
// on in Windows Settings.
const IS_STORE = !!process.windowsStore

// Only ever hand http(s) links to the OS. A project's gitUrl or a link inside
// a README could be any scheme (file:, ms-settings:, a custom protocol...).
function isSafeExternal(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}

// ---- Splash screen --------------------------------------------------------

function splashHtml() {
  return `<!doctype html><html><head><meta charset="utf-8" />
<style>
  html,body{margin:0;height:100%;background:transparent;overflow:hidden;
    font-family:'Segoe UI',system-ui,sans-serif;-webkit-user-select:none;cursor:default}
  .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;
    justify-content:center;gap:20px;background:#12141c;border:1px solid #262b37;border-radius:20px}
  .logo{width:92px;height:92px;animation:pop .5s cubic-bezier(.2,.9,.3,1.2)}
  .title{color:#e8ebf0;font-size:20px;font-weight:600;letter-spacing:.2px}
  .sub{color:#6c7484;font-size:12px}
  .bar{width:190px;height:4px;border-radius:4px;background:#262b37;overflow:hidden}
  .bar>i{display:block;height:100%;width:45%;border-radius:4px;
    background:linear-gradient(90deg,#818cf8,#4f46e5);animation:slide 1.1s ease-in-out infinite}
  @keyframes slide{0%{transform:translateX(-130%)}100%{transform:translateX(320%)}}
  @keyframes pop{0%{transform:scale(.7);opacity:0}100%{transform:scale(1);opacity:1}}
</style></head><body>
  <div class="card">
    <svg class="logo" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
      <rect width="256" height="256" rx="56" fill="#f4f5f8"/>
      <g stroke="#151a23" stroke-width="8" stroke-linecap="round">
        <line x1="52" y1="34" x2="104" y2="34"/><line x1="152" y1="34" x2="204" y2="34"/>
        <line x1="52" y1="222" x2="104" y2="222"/><line x1="152" y1="222" x2="204" y2="222"/>
        <line x1="34" y1="52" x2="34" y2="104"/><line x1="34" y1="152" x2="34" y2="204"/>
        <line x1="222" y1="52" x2="222" y2="104"/><line x1="222" y1="152" x2="222" y2="204"/>
      </g>
      <g stroke="#151a23" stroke-width="7">
        <rect x="20" y="20" width="28" height="28" rx="7" fill="#e4e7ec"/>
        <rect x="208" y="20" width="28" height="28" rx="7" fill="#e4e7ec"/>
        <rect x="20" y="208" width="28" height="28" rx="7" fill="#e4e7ec"/>
        <rect x="208" y="208" width="28" height="28" rx="7" fill="#e4e7ec"/>
      </g>
      <g stroke="#151a23" stroke-width="6" stroke-linejoin="round">
        <rect x="70" y="70" width="46" height="34" rx="7" fill="#fb7185"/>
        <rect x="124" y="70" width="62" height="34" rx="7" fill="#93c5fd"/>
        <rect x="70" y="112" width="116" height="30" rx="7" fill="#fb923c"/>
        <rect x="70" y="150" width="34" height="36" rx="7" fill="#86efac"/>
        <rect x="111" y="150" width="34" height="36" rx="7" fill="#c4b5fd"/>
        <rect x="152" y="150" width="34" height="36" rx="7" fill="#fde047"/>
      </g>
      <g stroke="#151a23" stroke-width="5" stroke-linecap="round">
        <line x1="80" y1="82" x2="106" y2="82"/><line x1="80" y1="92" x2="100" y2="92"/>
        <line x1="84" y1="121" x2="172" y2="121"/><line x1="84" y1="132" x2="172" y2="132"/>
        <line x1="119" y1="162" x2="137" y2="162"/><line x1="119" y1="172" x2="137" y2="172"/>
      </g>
    </svg>
    <div style="text-align:center;display:flex;flex-direction:column;gap:6px">
      <div class="title">${t('appName')}</div>
      <div class="sub">${t('splashSub')}</div>
    </div>
    <div class="bar"><i></i></div>
  </div>
</body></html>`
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 440,
    height: 300,
    frame: false,
    transparent: true,
    resizable: false,
    center: true,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  })
  splashWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(splashHtml()))
  splashWindow.once('ready-to-show', () => splashWindow && splashWindow.show())
}

// ---- Main window ----------------------------------------------------------

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 900,
    minHeight: 600,
    show: false,
    ...MAIN_WINDOW_CHROME,
    backgroundColor: '#0b0d12',
    autoHideMenuBar: true,
    title: t('appName'),
    icon: existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // The renderer shows third-party content (README files from any repo),
      // so it runs sandboxed. The preload only needs `electron`, which
      // sandboxed preloads can still require.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (splashWindow) {
      splashWindow.close()
      splashWindow = null
    }
    mainWindow.show()
  })

  // Close button: hide to tray instead of quitting (when enabled).
  mainWindow.on('close', (e) => {
    if (minimizeToTray && !app.isQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })

  // Keep the custom title bar's maximize/restore icon in sync.
  mainWindow.on('maximize', () => mainWindow.webContents.send('window:maximized', true))
  mainWindow.on('unmaximize', () => mainWindow.webContents.send('window:maximized', false))
  // The macOS title bar makes room for the traffic lights only outside full screen.
  mainWindow.on('enter-full-screen', () => mainWindow.webContents.send('window:fullscreen', true))
  mainWindow.on('leave-full-screen', () => mainWindow.webContents.send('window:fullscreen', false))

  // New windows (target=_blank) go to the real browser, never a child window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternal(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  // The app window itself must never navigate away from the app (e.g. a stray
  // link click in a rendered README). Dev-server reloads are still allowed.
  mainWindow.webContents.on('will-navigate', (e, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    e.preventDefault()
    if (isSafeExternal(url)) shell.openExternal(url)
  })

  loadRenderer(mainWindow)
}

// Load the renderer into a window; `hash` picks the view (#mini).
function loadRenderer(win, hash = '') {
  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'] + (hash ? '#' + hash : ''))
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), hash ? { hash } : undefined)
  }
}

// ---- Mini window ----------------------------------------------------------
// A small always-on-top launcher (search + favorites / recents). It only
// reads data: the main window stays the single writer, so the mini window
// asks it to record opens (project:opened) instead of saving itself.

function openMiniWindow() {
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.show()
    miniWindow.focus()
    return
  }
  const b = mainWindow && !mainWindow.isDestroyed() ? mainWindow.getBounds() : null
  miniWindow = new BrowserWindow({
    width: 340,
    height: 500,
    minWidth: 300,
    minHeight: 320,
    x: b ? b.x + b.width - 360 : undefined,
    y: b ? b.y + 48 : undefined,
    show: false,
    frame: false,
    alwaysOnTop: true,
    backgroundColor: '#0b0d12',
    title: t('appName'),
    icon: existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  miniWindow.once('ready-to-show', () => miniWindow && miniWindow.show())
  miniWindow.on('closed', () => {
    miniWindow = null
    // Without the tray to come back from, don't leave the app running unseen.
    if (!minimizeToTray && mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) showMainWindow()
  })
  miniWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  miniWindow.webContents.on('will-navigate', (e, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    e.preventDefault()
  })
  loadRenderer(miniWindow, 'mini')
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide()
}

function showMainWindow() {
  // Destroyed: on macOS the app keeps running after its window is closed.
  if (!mainWindow || mainWindow.isDestroyed()) return createWindow()
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

// ---- System tray ----------------------------------------------------------

// Launch a project's editor straight from the tray (with its linked projects
// and dev scripts, when it has any), and let the renderer record the opens
// (lastOpenedAt / openCount) so stats stay accurate.
async function openProjectFromTray(project, data) {
  // Without links or a launch script the plan is just this project's editor.
  const plan = launchPlan(project, data.projects || [], data.settings?.defaultEditor)
  const results = await runLaunchPlan(plan)
  if (mainWindow && !mainWindow.isDestroyed()) {
    for (const r of results) if (r.ok) mainWindow.webContents.send('project:opened', r.id)
  }
}

function buildTrayMenu(data) {
  const projects = data.projects || []

  const toItem = (p) => ({
    label: p.name,
    click: () => openProjectFromTray(p, data)
  })

  const favorites = projects.filter((p) => p.favorite).slice(0, 8)
  const recents = projects
    .filter((p) => p.lastOpenedAt)
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
    .slice(0, 5)

  const template = [{ label: t('appName'), enabled: false }, { type: 'separator' }]

  if (favorites.length) {
    template.push({ label: t('trayFavorites'), submenu: favorites.map(toItem) })
  }
  if (recents.length) {
    template.push({ label: t('trayRecent'), submenu: recents.map(toItem) })
  }
  if (favorites.length || recents.length) {
    template.push({ type: 'separator' })
  }

  template.push(
    { label: t('trayOpen'), click: showMainWindow },
    {
      label: t('trayQuit'),
      click: () => {
        app.isQuitting = true
        app.quit()
      }
    }
  )

  return Menu.buildFromTemplate(template)
}

// Rebuilt whenever the renderer persists data, so the tray always reflects
// the current favorites / recents and language.
function refreshTray(data) {
  if (!tray) return
  tray.setToolTip(t('appName'))
  tray.setContextMenu(buildTrayMenu(data || loadData()))
}

// macOS menu bar: a one-color template image at 1x + 2x, tinted by macOS for
// light and dark menu bars. Windows keeps the color logo.
function trayImage() {
  if (!IS_MAC) return nativeImage.createFromDataURL(trayIcon32)
  const image = nativeImage.createFromDataURL(trayTemplate16)
  image.addRepresentation({ scaleFactor: 2, dataURL: trayTemplate32 })
  image.setTemplateImage(true)
  return image
}

function createTray() {
  tray = new Tray(trayImage())
  refreshTray()
  tray.on('click', showMainWindow)
  tray.on('double-click', showMainWindow)
}

// ---- Start at login ----------------------------------------------------------
// Windows: a registry entry, written as before. macOS: a login item, which
// only a packaged (signed) app can register: in development macOS refuses,
// and it would be the bare Electron binary anyway. macOS also doesn't throw
// on failure, so the result is read back.
function applyLoginItem(enabled) {
  if (IS_MAC && !app.isPackaged) return { ok: false, error: 'login_item_dev' }
  try {
    if (IS_MAC && app.getLoginItemSettings().openAtLogin === enabled) return { ok: true }
    app.setLoginItemSettings({ openAtLogin: enabled })
    if (IS_MAC && app.getLoginItemSettings().openAtLogin !== enabled) {
      return { ok: false, error: 'login_item_failed' }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ---- macOS menu bar --------------------------------------------------------
// macOS always shows an app menu, and it's where ⌘Q, ⌘H, ⌘W and the editing
// shortcuts (⌘C/⌘V in text fields) come from. Windows keeps Electron's
// default (hidden) menu, as before. The renderer sees key presses before the
// menu, so its own ⌘K / ⌘N / ⌘F / ⌘A handling is unaffected.

let appMenuLang = ''

function setAppMenu() {
  if (!IS_MAC) return
  // Rebuilt only when the language changes (data:save calls this often).
  if (appMenuLang === t('appName')) return
  appMenuLang = t('appName')

  const openSettings = () => {
    showMainWindow()
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('settings:open')
  }
  const template = [
    {
      label: t('appName'),
      submenu: [
        { role: 'about', label: t('menuAbout') },
        { type: 'separator' },
        { label: t('menuSettings'), accelerator: 'Command+,', click: openSettings },
        { type: 'separator' },
        { role: 'hide', label: t('menuHide') },
        { role: 'hideOthers', label: t('menuHideOthers') },
        { role: 'unhide', label: t('menuShowAll') },
        { type: 'separator' },
        { role: 'quit', label: t('menuQuit') }
      ]
    },
    {
      label: t('menuEdit'),
      submenu: [
        { role: 'undo', label: t('menuUndo') },
        { role: 'redo', label: t('menuRedo') },
        { type: 'separator' },
        { role: 'cut', label: t('menuCut') },
        { role: 'copy', label: t('menuCopy') },
        { role: 'paste', label: t('menuPaste') },
        { role: 'selectAll', label: t('menuSelectAll') }
      ]
    },
    {
      label: t('menuView'),
      submenu: [
        // Reload and dev tools only while developing.
        ...(app.isPackaged ? [] : [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }]),
        { role: 'togglefullscreen', label: t('menuFullScreen') }
      ]
    },
    {
      label: t('menuWindow'),
      submenu: [
        { role: 'minimize', label: t('menuMinimize') },
        { role: 'zoom', label: t('menuZoom') },
        // Same as the close button: hides to the menu bar when that's on.
        { role: 'close', label: t('menuClose') },
        { type: 'separator' },
        { role: 'front', label: t('menuFront') }
      ]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

// ---- Launchers ------------------------------------------------------------

// Spawn a detached process and report whether it started.
function startDetached(cmd, args, options) {
  return new Promise((resolve) => {
    try {
      const child = spawn(cmd, args, { detached: true, stdio: 'ignore', ...options })
      child.on('error', (err) => resolve({ ok: false, error: String(err) }))
      child.on('spawn', () => {
        child.unref()
        resolve({ ok: true })
      })
    } catch (err) {
      resolve({ ok: false, error: String(err) })
    }
  })
}

// Run a short-lived process to completion and report whether it succeeded.
// For launchers that only fail visibly through their exit code (`open -a`).
function runToCompletion(cmd, args, options) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 15000, ...options }, (err, _stdout, stderr) => {
      if (err) resolve({ ok: false, error: String(stderr || err.message || err).trim() })
      else resolve({ ok: true })
    })
  })
}

// Start a spec from launchers.js.
function startSpec(spec) {
  if (spec.file) {
    try {
      mkdirSync(dirname(spec.file.path), { mode: 0o700 })
      writeFileSync(spec.file.path, spec.file.content, { mode: 0o700 })
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  }
  return spec.wait
    ? runToCompletion(spec.cmd, spec.args, spec.options)
    : startDetached(spec.cmd, spec.args, spec.options)
}

// macOS / Linux: pick up the login shell's PATH once, in the background, so
// editors and package managers from Homebrew, nvm... are found even when the
// app was started from Finder or the Dock. Launchers wait for it.
function loadLoginShellPath() {
  return new Promise((resolve) => {
    const spec = loginShellPathSpec(process.env.SHELL)
    execFile(spec.cmd, spec.args, { timeout: 5000 }, (_err, stdout) => {
      process.env.PATH = mergePath(process.env.PATH, parseLoginShellPath(stdout))
      resolve()
    })
  })
}
const pathReady = IS_WIN ? Promise.resolve() : loadLoginShellPath()

// Open a folder with an editor command (see editorSpec for the quoting).
async function launchCommand(command, folderPath) {
  if (!command) return { ok: false, error: 'no_command' }
  if (!folderPath || !existsSync(folderPath)) return { ok: false, error: 'not_found' }
  await pathReady
  // Through the shell, a missing command still "starts" (the shell prints an
  // error and exits), so check a bare command name exists first. Commands
  // given as a full path or with arguments are left to the shell.
  if (/^[\w.-]+$/.test(command) && !(await commandExists(command))) {
    // On macOS the editor may be installed without its shell command.
    const fallback = editorFallbackSpec(command, folderPath, PLATFORM)
    if (fallback && (await startSpec(fallback)).ok) return { ok: true }
    return { ok: false, error: 'command_not_found' }
  }
  return startSpec(editorSpec(command, folderPath, PLATFORM))
}

function commandExists(command) {
  const spec = commandExistsSpec(command, PLATFORM)
  return new Promise((resolve) => {
    execFile(spec.cmd, spec.args, { timeout: 3000, ...spec.options }, (err) => resolve(!err))
  })
}

// The first terminal of the platform's list that starts (on Windows: Windows
// Terminal when it's installed, the classic console otherwise).
async function openTerminal(folderPath) {
  if (!folderPath || !existsSync(folderPath)) return { ok: false, error: 'not_found' }
  let result = { ok: false, error: 'unknown' }
  for (const spec of terminalSpecs(folderPath, PLATFORM)) {
    result = await startSpec(spec)
    if (result.ok) return result
  }
  return result
}

const SAFE_SCRIPT_NAME = /^[\w:.@/+-]+$/
const JS_PMS = new Set(['npm', 'yarn', 'pnpm', 'bun'])

// Run a package.json script in its own visible terminal window, so the user
// can watch output and Ctrl+C it. The script name ends up inside a shell
// command line, so it must be a script this package.json actually declares
// and contain no shell metacharacters; the package manager is detected here
// rather than trusted from the renderer.
async function runScript(folderPath, script) {
  if (!folderPath || !existsSync(folderPath)) return { ok: false, error: 'not_found' }
  const pkg = getScripts(folderPath)
  if (!pkg.ok || !Object.prototype.hasOwnProperty.call(pkg.scripts, script)) {
    return { ok: false, error: 'unknown_script' }
  }
  if (!SAFE_SCRIPT_NAME.test(script)) return { ok: false, error: 'unsafe_script' }

  const pm = JS_PMS.has(pkg.packageManager) ? pkg.packageManager : 'npm'
  // yarn takes the script name directly; npm/pnpm/bun need `run`.
  const cmd = pm === 'yarn' ? `yarn ${script}` : `${pm} run ${script}`
  await pathReady
  const scriptFile = IS_MAC
    ? join(app.getPath('temp'), `project-manager-${randomUUID()}`, 'run.command')
    : undefined
  return startSpec(scriptSpec(folderPath, cmd, PLATFORM, scriptFile))
}

// Launch: open every project of the plan (see shared/links.js) in its own
// editor and start its dev script, if it has one. Each step goes through the
// same checks as the single actions (editor command exists, script is
// declared in package.json and safe).
async function runLaunchPlan(plan) {
  const results = []
  for (const step of Array.isArray(plan) ? plan : []) {
    if (!step || typeof step.path !== 'string') continue
    const opened = await launchCommand(typeof step.command === 'string' ? step.command : '', step.path)
    const result = { id: step.id, name: step.name, ok: !!opened.ok, error: opened.error || '' }
    // The dev script still starts when only the editor failed (e.g. not
    // installed); a missing folder stops both.
    if (opened.error !== 'not_found' && typeof step.script === 'string' && step.script) {
      const ran = await runScript(step.path, step.script)
      if (!ran.ok) result.scriptError = ran.error || 'unknown'
    }
    results.push(result)
  }
  return results
}

// ---- Update check ----------------------------------------------------------

const REPO = 'vdnp/proje-yoneticisi'

// Asks GitHub's public API for the latest release. Only ever runs when the
// user clicks "Check now" or has turned on automatic checks (off by default;
// see the privacy policy in CODE_SIGNING.md). Nothing about the user's data is
// sent. The Store version is updated by the Store, so it never checks.
async function checkForUpdate() {
  if (IS_STORE) return { ok: false, error: 'store' }
  const current = app.getVersion()
  try {
    const res = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `proje-yoneticisi/${current}`
      },
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) return { ok: false, error: 'network' }
    const latest = String((await res.json()).tag_name || '').replace(/^v/, '')
    if (!parseVersion(latest)) return { ok: false, error: 'network' }
    return {
      ok: true,
      current,
      latest,
      newer: isNewer(latest, current),
      // Built from the validated version rather than taken from the response.
      url: `https://github.com/${REPO}/releases/tag/v${latest}`
    }
  } catch {
    return { ok: false, error: 'network' }
  }
}

// ---- IPC registration -----------------------------------------------------

function registerIpc() {
  ipcMain.handle('data:load', () => loadData())
  ipcMain.handle('data:save', (_e, data) => {
    const res = saveData(data)
    // Keep the mini window's read-only copy current.
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.webContents.send('data:changed', data)
    setLanguage(data?.settings?.language)
    refreshTray(data)
    setAppMenu()
    return res
  })
  ipcMain.handle('data:path', () => getDataFilePath())
  ipcMain.handle('app:version', () => app.getVersion())
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), store: IS_STORE }))
  ipcMain.handle('app:checkUpdate', () => checkForUpdate())
  // A fixed ms-settings URI, so it bypasses the http(s)-only rule on purpose.
  ipcMain.handle('open:startupSettings', async () => {
    await shell.openExternal('ms-settings:startupapps')
    return { ok: true }
  })

  ipcMain.handle('data:export', async (_e, data) => {
    const date = new Date().toISOString().slice(0, 10)
    const result = await dialog.showSaveDialog(mainWindow, {
      title: t('exportTitle'),
      defaultPath: `project-manager-backup-${date}.json`,
      filters: [{ name: t('jsonFiles'), extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }
    try {
      writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf-8')
      return { ok: true, path: result.filePath }
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('data:import', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: t('importTitle'),
      properties: ['openFile'],
      filters: [{ name: t('jsonFiles'), extensions: ['json'] }]
    })
    if (result.canceled || !result.filePaths.length) return { ok: false, canceled: true }
    try {
      const parsed = JSON.parse(readFileSync(result.filePaths[0], 'utf-8'))
      if (!parsed || !Array.isArray(parsed.projects)) return { ok: false, error: 'invalid_backup' }
      // Same normalisation as loading data.json, so a backup from an older
      // version (or a hand-edited one) comes back in the current shape.
      return { ok: true, data: hydrate(parsed) }
    } catch {
      return { ok: false, error: 'invalid_backup' }
    }
  })

  // Daily snapshots kept next to data.json. Restoring reads one and hands it
  // to the same merge / replace choice as an import.
  ipcMain.handle('backups:list', () => listSnapshots())
  ipcMain.handle('backups:read', (_e, name) => readSnapshot(name))

  ipcMain.handle('dialog:selectFolder', async (_e, defaultPath) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: t('pickFolder'),
      // Without a path Electron 43+ opens Downloads, which is rarely where
      // projects live; the home folder is a better start.
      defaultPath: defaultPath || app.getPath('home'),
      properties: ['openDirectory']
    })
    if (result.canceled || !result.filePaths.length) return { ok: false }
    return { ok: true, path: result.filePaths[0] }
  })

  ipcMain.handle('project:inspect', (_e, folderPath) => inspectFolder(folderPath))
  ipcMain.handle('project:redetect', (_e, { folderPath, tags }) => redetect(folderPath, tags))
  ipcMain.handle('project:scanRoot', (_e, rootPath) => scanRoot(rootPath))
  ipcMain.handle('project:scripts', (_e, folderPath) => getScripts(folderPath))
  ipcMain.handle('project:runScript', (_e, { folderPath, script }) => runScript(folderPath, script))
  ipcMain.handle('project:launch', (_e, plan) => runLaunchPlan(plan))
  ipcMain.handle('project:readme', (_e, folderPath) => getReadme(folderPath))
  ipcMain.handle('fs:checkPaths', (_e, paths) => checkPaths(paths))

  ipcMain.handle('git:lastCommit', (_e, folderPath) => getLastCommit(folderPath))
  ipcMain.handle('git:status', (_e, folderPath) => getGitStatus(folderPath))

  ipcMain.handle('open:editor', (_e, { command, folderPath }) => launchCommand(command, folderPath))
  ipcMain.handle('open:terminal', (_e, folderPath) => openTerminal(folderPath))

  ipcMain.handle('open:explorer', (_e, folderPath) => {
    if (!folderPath || !existsSync(folderPath)) return { ok: false, error: 'not_found' }
    shell.showItemInFolder(folderPath)
    return { ok: true }
  })

  ipcMain.handle('open:external', async (_e, url) => {
    if (!isSafeExternal(url)) return { ok: false }
    await shell.openExternal(url)
    return { ok: true }
  })

  ipcMain.handle('settings:autoLaunch', (_e, enabled) => {
    if (IS_STORE) return { ok: false, error: 'store_startup' }
    return applyLoginItem(!!enabled)
  })

  ipcMain.handle('settings:minimizeToTray', (_e, enabled) => {
    minimizeToTray = !!enabled
    return { ok: true }
  })

  ipcMain.handle('settings:shortcut', (_e, accelerator) => registerGlobalShortcut(accelerator))

  // Custom window controls
  ipcMain.on('window:minimize', () => mainWindow && mainWindow.minimize())
  ipcMain.on('window:maximizeToggle', () => {
    if (!mainWindow) return
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  })
  ipcMain.on('window:close', () => mainWindow && mainWindow.close())
  ipcMain.handle('window:isMaximized', () => !!(mainWindow && mainWindow.isMaximized()))
  ipcMain.handle('window:isFullScreen', () => !!(mainWindow && mainWindow.isFullScreen()))

  // "Always on top" for whichever window asks (title bar pin / mini window).
  ipcMain.handle('window:setAlwaysOnTop', (e, on) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return false
    win.setAlwaysOnTop(!!on)
    return win.isAlwaysOnTop()
  })
  ipcMain.handle('window:isAlwaysOnTop', (e) => !!BrowserWindow.fromWebContents(e.sender)?.isAlwaysOnTop())

  ipcMain.on('mini:open', () => openMiniWindow())
  ipcMain.on('mini:expand', () => {
    showMainWindow()
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.close()
  })
  ipcMain.on('mini:close', () => {
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.close()
  })
  // Opens done from the mini window are recorded by the main window.
  ipcMain.on('mini:opened', (_e, ids) => {
    if (!mainWindow || mainWindow.isDestroyed() || !Array.isArray(ids)) return
    for (const id of ids) if (typeof id === 'string') mainWindow.webContents.send('project:opened', id)
  })
}

function registerGlobalShortcut(accelerator) {
  try {
    if (currentShortcut) {
      globalShortcut.unregister(currentShortcut)
      currentShortcut = ''
    }
    if (!accelerator) return { ok: true }
    // The global shortcut surfaces the window AND opens the command palette,
    // so it works as a launcher even while the app is hidden in the tray.
    const ok = globalShortcut.register(accelerator, () => {
      showMainWindow()
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('palette:open')
      }
    })
    if (ok) currentShortcut = accelerator
    return { ok }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

// ---- App lifecycle --------------------------------------------------------

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', showMainWindow)

  app.whenReady().then(() => {
    let settings = {}
    try {
      settings = loadData().settings || {}
    } catch {
      /* fall back to defaults */
    }
    // Language first: the splash, tray and window title read it.
    setLanguage(settings.language)

    registerIpc()
    setAppMenu()
    createSplash()
    createWindow()
    createTray()

    // Restore persisted OS-affecting settings.
    try {
      minimizeToTray = settings.minimizeToTray !== false
      if (settings.globalShortcut) registerGlobalShortcut(settings.globalShortcut)
      if (!IS_STORE) applyLoginItem(!!settings.autoLaunch)
    } catch {
      /* ignore */
    }

    // macOS only: clicking the Dock icon. The window is usually just hidden
    // (minimize to tray), so bring it back rather than only creating one
    // when none exists.
    // It also fires on first launch; leave the window to the splash until
    // it's ready to show.
    app.on('activate', () => {
      if (!splashWindow) showMainWindow()
    })
  })

  // With tray + minimize-to-tray, the app stays alive after the window closes.
  app.on('window-all-closed', () => {
    if (!minimizeToTray && process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    app.isQuitting = true
  })

  app.on('will-quit', () => globalShortcut.unregisterAll())
}
