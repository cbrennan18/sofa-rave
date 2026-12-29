import * as audio from './audio.js';
import { createRibbons } from './visuals/ribbons.js';

const $ = (id) => document.getElementById(id);
const isWindows = navigator.userAgent.includes('Windows');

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

const requestRestart = () => window.sofa.requestRestart();

async function listen() {
  try {
    await audio.startLoopback(requestRestart);
    showPlaying();
  } catch (error) {
    showError(`Couldn't listen to this PC: ${error.message}`);
  }
}

// Called by the main process, which supplies the user gesture capture needs.
window.restartCapture = async () => {
  try {
    await audio.startLoopback(requestRestart);
    showPlaying();
  } catch {
    $('restart').hidden = false;
    $('restart-button').focus();
  }
};

let deviceTimer;
navigator.mediaDevices.addEventListener('devicechange', () => {
  clearTimeout(deviceTimer);
  deviceTimer = setTimeout(() => {
    if (audio.mode() === 'loopback') requestRestart();
  }, 1000);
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

addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  openFile(event.dataTransfer.files[0]);
});

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen();
}

addEventListener('dblclick', toggleFullscreen);
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 'f') toggleFullscreen();
  else if (key === 'escape' && document.fullscreenElement) document.exitFullscreen();
  else if (key === 'd') $('overlay').hidden = !$('overlay').hidden;
});

let cursorTimer;
function wakeCursor() {
  document.body.classList.remove('idle');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => document.body.classList.add('idle'), 3000);
}
addEventListener('mousemove', wakeCursor);
wakeCursor();

const visual = createRibbons($('ribbons'));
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
  visual.resize(renderWidth, renderHeight);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
let fps = 60;
function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0.001, (time - last) / 1000));
  last = time;
  fps += (1 / dt - fps) * 0.05;

  const sound = audio.read(dt);
  visual.draw(sound ?? SILENCE, dt);

  if (!$('overlay').hidden) {
    const bar = (v) => '#'.repeat(Math.round(Math.min(1, v) * 20));
    $('overlay').textContent = [
      `fps    ${fps.toFixed(0)}`,
      `mode   ${audio.mode() ?? 'none'}`,
      `visual ${visual.name}`,
      `render ${renderWidth} x ${renderHeight}`,
      `window ${audio.windowMs()?.toFixed(0) ?? '-'} ms`,
      `tracks ${audio.describeTracks()}`,
      ...['level', 'bass', 'mid', 'treble', 'beat'].map(
        (name) => `${name.padEnd(6)} ${bar(sound?.[name] ?? 0)}`,
      ),
    ].join('\n');
  }
}
requestAnimationFrame(frame);
