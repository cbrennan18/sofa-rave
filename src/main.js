import {
  app, BrowserWindow, desktopCapturer, ipcMain, Menu, powerMonitor, powerSaveBlocker, protocol,
  screen, session,
} from 'electron';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CSP, isAllowedPermission, isAllowedUrl } from './request-filter.js';
import { createRestarter } from './restart.js';
import { escapeAction } from './tv.js';

const ORIGIN = 'app://sofa';
const tv = process.argv.includes('--tv');
// Shortens the 10 minutes of silence before the fade, for testing. Ignored in the built app.
const silenceSeconds = app.isPackaged ? '' : (process.env.SOFA_SILENCE_SECONDS ?? '');

// Everything the window may load. Anything else in the package is not served.
const FILES = {
  '/index.html': 'text/html',
  '/style.css': 'text/css',
  '/app.js': 'text/javascript',
  '/audio.js': 'text/javascript',
  '/analysis.js': 'text/javascript',
  '/palette.js': 'text/javascript',
  '/idle.js': 'text/javascript',
  '/visuals/marina/art.js': 'text/javascript',
  '/visuals/marina/colours.js': 'text/javascript',
  '/visuals/marina/helpers.js': 'text/javascript',
  '/visuals/marina/landmarks.js': 'text/javascript',
  '/visuals/marina/loop.js': 'text/javascript',
  '/visuals/marina/marina.js': 'text/javascript',
  '/visuals/marina/shaders.js': 'text/javascript',
  '/visuals/marina/tempo.js': 'text/javascript',
  '/visuals/ribbons.js': 'text/javascript',
  '/visuals/butterchurn.js': 'text/javascript',
  '/visuals/playlist.js': 'text/javascript',
  '/vendor/butterchurn.min.js': 'text/javascript',
  '/vendor/presets.js': 'text/javascript',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true } },
]);

// Otherwise playing a file makes Chromium take the media keys from Spotify.
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
if (app.isPackaged) app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event) => event.preventDefault());
});

async function serve(request) {
  const { pathname } = new URL(request.url);
  if (!Object.hasOwn(FILES, pathname)) return new Response(null, { status: 404 });
  return new Response(await readFile(new URL(`.${pathname}`, import.meta.url)), {
    headers: { 'Content-Type': FILES[pathname], 'Content-Security-Policy': CSP },
  });
}

function lockDown(ses) {
  ses.setSpellCheckerEnabled(false);
  ses.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedUrl(details.url, { packaged: app.isPackaged }) });
  });
  ses.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(isAllowedPermission(permission));
  });
  ses.setPermissionCheckHandler((_contents, permission) => isAllowedPermission(permission));

  // Loopback audio is Windows only. The API insists on a video source too.
  ses.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      if (process.platform !== 'win32') throw new Error('Loopback needs Windows');
      const [screen] = await desktopCapturer.getSources({ types: ['screen'] });
      callback({ video: screen, audio: 'loopback' });
    } catch (error) {
      console.error(error);
      // An empty answer refuses the request. Electron also throws here when video was asked for.
      try {
        callback({});
      } catch {}
    }
  });
}

let window = null;
let restarter = null;

// Awake for as long as the window is showing, faded or not.
let blocker = null;
function keepAwake() {
  const wanted = !window.isDestroyed() && window.isVisible() && !window.isMinimized();
  if (wanted && blocker === null) blocker = powerSaveBlocker.start('prevent-display-sleep');
  else if (!wanted && blocker !== null) {
    powerSaveBlocker.stop(blocker);
    blocker = null;
  }
}

function createWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 720,
    ...(tv && { fullscreen: true }),
    backgroundColor: '#000000',
    icon: fileURLToPath(new URL('../build/icon.png', import.meta.url)),
    title: 'Sofa Rave',
    webPreferences: {
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      additionalArguments: [`--sofa-tv=${tv ? 1 : 0}`, `--sofa-silence=${silenceSeconds}`],
    },
  });

  // Capture needs a user gesture, which executeJavaScript supplies.
  restarter = createRestarter({
    attempt: () => window.webContents.executeJavaScript('window.restartCapture()', true),
    retryOnFailure: tv,
  });

  // In the main process, so it still works if the page has stopped responding.
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.key !== 'Escape' || input.isAutoRepeat) return;
    const action = escapeAction({ fullscreen: window.isFullScreen(), tv });
    if (action === 'leave') window.setFullScreen(false);
    else if (action === 'quit') app.quit();
    if (action) event.preventDefault();
  });

  // Windows: the maximise button means true fullscreen. Unmaximise first, so that
  // leaving fullscreen goes back to the size the window was.
  if (process.platform === 'win32') {
    window.on('maximize', () => {
      window.unmaximize();
      window.setFullScreen(true);
    });
  }

  for (const event of ['show', 'hide', 'minimize', 'restore']) window.on(event, keepAwake);
  window.once('closed', () => {
    restarter.stop();
    if (blocker !== null) powerSaveBlocker.stop(blocker);
  });

  if (tv) window.webContents.on('did-finish-load', () => restarter.request('start'));

  window.loadURL(`${ORIGIN}/index.html`);
  keepAwake();
}

ipcMain.on('restart-capture', (_event, reason) => restarter.request(String(reason)));
ipcMain.on('toggle-fullscreen', () => window.setFullScreen(!window.isFullScreen()));
ipcMain.handle('status', () => {
  const display = screen.getDisplayMatching(window.getBounds());
  return {
    screen: `${display.displayFrequency.toFixed(0)} Hz`,
    restarts: `${restarter.status.attempts} ${restarter.status.reason}`,
  };
});

// One copy only: a second launch brings the first to the front.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (!window || window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    // macOS ignores the window's icon, so running from source would show Electron's.
    if (!app.isPackaged) app.dock?.setIcon(fileURLToPath(new URL('../build/icon.png', import.meta.url)));
    protocol.handle('app', serve);
    lockDown(session.defaultSession);
    createWindow();
    powerMonitor.on('resume', () => restarter.request('wake'));
  });
}

app.on('window-all-closed', () => app.quit());
