import { app, BrowserWindow, desktopCapturer, ipcMain, Menu, protocol, session } from 'electron';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CSP, isAllowedPermission, isAllowedUrl } from './request-filter.js';

const ORIGIN = 'app://sofa';

// Everything the window may load. Anything else in the package is not served.
const FILES = {
  '/index.html': 'text/html',
  '/style.css': 'text/css',
  '/app.js': 'text/javascript',
  '/audio.js': 'text/javascript',
  '/analysis.js': 'text/javascript',
  '/palette.js': 'text/javascript',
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

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#000000',
    title: 'Sofa Rave',
    webPreferences: {
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  window.loadURL(`${ORIGIN}/index.html`);
}

// Capture needs a user gesture, so a restart after a device change comes from here.
ipcMain.on('restart-capture', (event) => {
  event.sender.executeJavaScript('window.restartCapture()', true).catch(console.error);
});

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  protocol.handle('app', serve);
  lockDown(session.defaultSession);
  createWindow();
});

app.on('window-all-closed', () => app.quit());
