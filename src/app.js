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
  else if (key === 'm') moods.next();
  else if (['v', 'arrowup', 'arrowdown'].includes(key)) switchVisual();
  else if (key === 'n' || key === 'arrowright') changePreset('next');
  else if (key === 'arrowleft') changePreset('previous');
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

const ribbons = createRibbons($('ribbons'));
let butterchurn = null; // loaded the first time it is shown
let loading = false;
let visual = ribbons;
let visualError = '';

function show(next) {
  visual = next;
  $('ribbons').hidden = visual !== ribbons;
  $('milkdrop').hidden = visual === ribbons;
}

// Back to Ribbons, saying why in the debug overlay.
function fail(error) {
  console.error(error);
  visualError = `Butterchurn: ${error.message}`;
  butterchurn = null;
  show(ribbons);
}

async function switchVisual() {
  if (visual !== ribbons) return show(ribbons);
  if (loading) return;
  loading = true;
  try {
    if (!butterchurn) {
      const { createButterchurn } = await import('./visuals/butterchurn.js');
      butterchurn = await createButterchurn($('milkdrop'));
      butterchurn.resize(renderWidth, renderHeight);
    }
    visualError = '';
    show(butterchurn);
  } catch (error) {
    fail(error);
  } finally {
    loading = false;
  }
}

function changePreset(direction) {
  try {
    visual[direction]?.();
  } catch (error) {
    fail(error);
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
  ribbons.resize(renderWidth, renderHeight);
  butterchurn?.resize(renderWidth, renderHeight);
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
    if (visual === ribbons) throw error;
    fail(error);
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
      `preset  ${visual.label?.() ?? '-'}`,
      `render  ${renderWidth} x ${renderHeight}`,
      `window  ${audio.windowMs()?.toFixed(0) ?? '-'} ms`,
      `tracks  ${audio.describeTracks()}`,
      `restart ${status.restarts}`,
      ...['level', 'bass', 'mid', 'treble', 'beat'].map(
        (name) => `${name.padEnd(7)} ${bar(sound?.[name] ?? 0)}`,
      ),
      ...(visualError ? [visualError] : []),
      ...(butterchurn?.problems() ?? []).map((problem) => `skipped ${problem}`),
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
