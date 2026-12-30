// Dev tool for choosing which presets ship (npm run judge). Not part of the app or the .exe.
import { app, BrowserWindow, ipcMain, protocol, session } from 'electron';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CSP, isAllowedUrl } from '../src/request-filter.js';

const root = new URL('../', import.meta.url);
const verdicts = fileURLToPath(new URL('presets-judged.json', root));
const FILES = {
  '/judge/index.html': 'text/html',
  '/judge/judge.js': 'text/javascript',
  '/judge/all-presets.js': 'text/javascript',
  '/src/audio.js': 'text/javascript',
  '/src/analysis.js': 'text/javascript',
  '/src/vendor/butterchurn.min.js': 'text/javascript',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true } },
]);

ipcMain.handle('load', () => {
  try {
    return JSON.parse(readFileSync(verdicts, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error; // never start afresh over a file that can't be read
  }
});

ipcMain.handle('save', (_event, judged) => {
  // Written aside then renamed, so stopping mid-write can't lose the list.
  writeFileSync(`${verdicts}.tmp`, `${JSON.stringify(judged, null, 1)}\n`);
  renameSync(`${verdicts}.tmp`, verdicts);
});

app.whenReady().then(() => {
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url);
    if (!Object.hasOwn(FILES, pathname)) return new Response(null, { status: 404 });
    return new Response(await readFile(new URL(`.${pathname}`, root)), {
      headers: { 'Content-Type': FILES[pathname], 'Content-Security-Policy': CSP },
    });
  });
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !isAllowedUrl(details.url, { packaged: false }) });
  });
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  const window = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#000000',
    title: 'Judge presets',
    webPreferences: { preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)) },
  });
  window.loadURL('app://judge/judge/index.html');
});

app.on('window-all-closed', () => app.quit());
