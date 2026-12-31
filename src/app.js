import * as audio from './audio.js';
import { createIdle, createSlowest } from './idle.js';
import { moods } from './palette.js';
import { createRibbons } from './visuals/ribbons.js';

const $ = (id) => document.getElementById(id);
const isWindows = navigator.userAgent.includes('Windows');
const { tv } = window.sofa;

function showPlaying() {
  $('start').hidden = true;
  $('restart').hidden = true;
  $('message').textContent = '';
  document.activeElement?.blur(); // so Space and Enter don't press a hidden button
}

function showError(text) {
  $('message').textContent = text;
}

async function openFile(file) {
  if (!file) return;
  try {
    await audio.startFile(file);
    showPlaying();
  } catch {
    $('start').hidden = false;
    showError("Couldn't play that file.");
  }
}

const requestRestart = (reason) => window.sofa.requestRestart(reason);

async function listen() {
  try {
    await audio.startLoopback(requestRestart);
    showPlaying();
  } catch (error) {
    showError(`Couldn't listen to this PC: ${error.message}`);
  }
}

// Called by the main process, which supplies the user gesture capture needs. Also how TV
// mode starts listening. Returns false if capture was wanted and didn't start.
window.restartCapture = async () => {
  if (audio.mode() === 'file') return true;
  // In normal mode, only restart something that was already listening.
  if (!tv && audio.mode() !== 'loopback' && $('restart').hidden) return true;
  try {
    await audio.startLoopback(requestRestart);
    showPlaying();
    return true;
  } catch (error) {
    console.warn(`Capture failed: ${error.message}`);
    if (!tv) {
      $('restart').hidden = false;
      $('restart-button').focus();
    }
    return false;
  }
};

navigator.mediaDevices.addEventListener('devicechange', () => {
  if (tv || audio.mode() === 'loopback') requestRestart('device change');
});

if (!isWindows) {
  $('listen').disabled = true;
  $('listen').textContent = 'Listen to this PC (Windows only)';
}
$('listen').addEventListener('click', listen);
$('restart-button').addEventListener('click', () => window.restartCapture());
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (event) => {
  openFile(event.target.files[0]);
  event.target.value = '';
});
(isWindows ? $('listen') : $('open')).focus();
if (tv) $('start').hidden = true; // no clicks in TV mode

addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  openFile(event.dataTransfer.files[0]);
});

// The window goes fullscreen, not the page. Esc is handled by the main process.
addEventListener('dblclick', window.sofa.toggleFullscreen);
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 'f') window.sofa.toggleFullscreen();
  else if (key === 'd') $('overlay').hidden = !$('overlay').hidden;
  else if (!$('start').hidden) moveFocus(key, event);
  else if (!$('restart').hidden) return;
  else if (key === 'm') current.m?.(visual);
  else if (key === 'n') current.n?.(visual);
  else if (key === 'arrowleft') step(-1);
  else if (key === 'arrowright') step(1);
  else if (key === 'arrowdown' && current !== BUTTERCHURN) go(BUTTERCHURN);
  else if (key === 'arrowup' && current === BUTTERCHURN) go(OURS[ours]);
});

// For a TV remote: Up and Down move between the start screen's buttons.
function moveFocus(key, event) {
  const direction = { arrowup: -1, arrowdown: 1 }[key];
  if (!direction) return;
  event.preventDefault();
  const buttons = [$('listen'), $('open')].filter((button) => !button.disabled);
  const at = buttons.indexOf(document.activeElement);
  const to = at < 0 ? 0 : Math.min(buttons.length - 1, Math.max(0, at + direction));
  buttons[to].focus();
}

let cursorTimer;
function wakeCursor() {
  document.body.classList.remove('idle');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => document.body.classList.add('idle'), 3000);
}
addEventListener('mousemove', wakeCursor);
wakeCursor();

// The visuals. load gives the function that creates one on a canvas, and is called the first
// time it is shown. m and n are what those keys do.
const OURS = [
  { name: 'Ribbons', load: () => createRibbons, m: () => moods.next() },
  {
    name: 'The Marina',
    load: async () => (await import('./visuals/marina/marina.js')).createMarina,
    m: (marina) => marina.season(),
    n: (marina) => marina.next(),
  },
];
const BUTTERCHURN = {
  name: 'Butterchurn',
  load: async () => (await import('./visuals/butterchurn.js')).createButterchurn,
};

function newCanvas() {
  const canvas = document.createElement('canvas');
  canvas.hidden = true;
  $('start').before(canvas);
  return canvas;
}

const made = new Map(); // entry -> { canvas, visual }, for those shown so far
let current; // the entry on screen
let visual; // and its visual
let ours = 0; // where we are on our own row
let loading = false;
let visualError = '';

function show(entry) {
  current = entry;
  visual = made.get(entry).visual;
  if (OURS.includes(entry)) ours = OURS.indexOf(entry);
  for (const [other, { canvas }] of made) canvas.hidden = other !== entry;
}

// Ribbons is there from the start, and is what any other visual falls back to.
const ribbonsCanvas = newCanvas();
made.set(OURS[0], { canvas: ribbonsCanvas, visual: createRibbons(ribbonsCanvas) });
show(OURS[0]);

async function go(entry) {
  if (loading) return;
  loading = true;
  try {
    if (!made.has(entry)) {
      const create = await entry.load();
      const canvas = newCanvas();
      try {
        const created = await create(canvas);
        created.resize(renderWidth, renderHeight);
        made.set(entry, { canvas, visual: created });
      } catch (error) {
        canvas.remove();
        throw error;
      }
    }
    visualError = '';
    show(entry);
  } catch (error) {
    fail(entry, error);
  } finally {
    loading = false;
  }
}

// Back to Ribbons, saying why in the debug overlay.
function fail(entry, error) {
  console.error(error);
  visualError = `${entry.name}: ${error.message}`;
  made.get(entry)?.canvas.remove();
  made.delete(entry);
  show(OURS[0]);
}

// Left and right: the preset on Butterchurn, the visual on our row.
function step(direction) {
  if (current !== BUTTERCHURN) return go(OURS[(ours + direction + OURS.length) % OURS.length]);
  try {
    visual[direction > 0 ? 'next' : 'previous']();
  } catch (error) {
    fail(current, error);
  }
}
const SILENCE = { bass: 0, mid: 0, treble: 0, level: 0, beat: 0, silent: true };

// Render at no more than 1080p and let the screen scale it up.
let renderWidth = 0;
let renderHeight = 0;
function resize() {
  const width = innerWidth * devicePixelRatio;
  const height = innerHeight * devicePixelRatio;
  if (!width || !height) return; // minimised
  const scale = Math.min(1, 1920 / width, 1080 / height);
  renderWidth = Math.round(width * scale);
  renderHeight = Math.round(height * scale);
  for (const { visual } of made.values()) visual.resize(renderWidth, renderHeight);
}
addEventListener('resize', resize);
resize();

const slowest = createSlowest();
const now = () => performance.now() / 1000;
let status = { screen: '-', restarts: '-' };
let last = null; // time of the previous frame, null after a break
let fps = 60;
let drawing = true;

function frame(time) {
  if (!drawing) return;
  requestAnimationFrame(frame);
  const elapsed = last === null ? 1000 / 60 : time - last;
  last = time;
  const dt = Math.min(0.1, Math.max(0.001, elapsed / 1000));
  fps += (1 / dt - fps) * 0.05;
  slowest.add(elapsed, now());

  const sound = audio.read(dt);
  try {
    visual.draw(sound ?? SILENCE, dt, audio.samples());
  } catch (error) {
    if (current === OURS[0]) throw error;
    fail(current, error);
  }

  if (!$('overlay').hidden) {
    const bar = (v) => '#'.repeat(Math.round(Math.min(1, v) * 20));
    $('overlay').textContent = [
      `fps     ${fps.toFixed(0)}`,
      `screen  ${status.screen}`,
      `slowest ${slowest.read(now()).toFixed(0)} ms in 10 s`,
      `running ${(now() / 60).toFixed(0)} min`,
      `mode    ${audio.mode() ?? 'none'}`,
      `visual  ${visual.name}`,
      `showing ${visual.label?.() ?? '-'}`,
      `render  ${renderWidth} x ${renderHeight}`,
      `window  ${audio.windowMs()?.toFixed(0) ?? '-'} ms`,
      `tracks  ${audio.describeTracks()}`,
      `restart ${status.restarts}`,
      ...['level', 'bass', 'mid', 'treble', 'beat'].map(
        (name) => `${name.padEnd(7)} ${bar(sound?.[name] ?? 0)}`,
      ),
      ...(visualError ? [visualError] : []),
      ...(made.get(BUTTERCHURN)?.visual.problems() ?? []).map((problem) => `skipped ${problem}`),
    ].join('\n');
  }
}
requestAnimationFrame(frame);
// The time a window spends minimised is not a slow frame.
document.addEventListener('visibilitychange', () => (last = null));

// Listens for long silence a few times a second, whether or not anything is being drawn.
const idle = createIdle(window.sofa.silenceSeconds);
setInterval(async () => {
  // A playing file never fades, and neither does the start screen.
  const listening = audio.mode() === 'loopback' || (tv && audio.mode() === null);
  const { fade, stopped } = idle(listening && audio.isSilent(), now());
  $('black').style.opacity = fade;
  if (drawing === stopped) {
    drawing = !stopped;
    last = null;
    if (drawing) requestAnimationFrame(frame);
  }
  if (!$('overlay').hidden) status = await window.sofa.status();
}, 250);
