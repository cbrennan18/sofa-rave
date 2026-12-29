import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
const draw2d = canvas.getContext('2d');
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

function resize() {
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
}
addEventListener('resize', resize);
resize();

// Placeholder visual until 1b.
function drawBars({ bands, beat, silent }, time) {
  const slot = canvas.width / bands.length;
  bands.forEach((value, i) => {
    const idle = silent ? 0.01 * (1 + Math.sin(time / 900 + i / 4)) : 0;
    const height = Math.max(2, Math.min(1, value + idle) * canvas.height * 0.8);
    draw2d.fillStyle = `hsl(${(i / bands.length) * 320} 100% ${50 + beat * 10}%)`;
    draw2d.fillRect(i * slot, canvas.height - height, slot * 0.8, height);
  });
}

let last = performance.now();
let fps = 60;
function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0.001, (time - last) / 1000));
  last = time;
  fps += (1 / dt - fps) * 0.05;

  draw2d.clearRect(0, 0, canvas.width, canvas.height);
  const sound = audio.read(dt);
  if (sound) drawBars(sound, time);

  if (!$('overlay').hidden) {
    const bar = (v) => '#'.repeat(Math.round(Math.min(1, v) * 20));
    $('overlay').textContent = [
      `fps    ${fps.toFixed(0)}`,
      `mode   ${audio.mode() ?? 'none'}`,
      `tracks ${audio.describeTracks()}`,
      ...['level', 'bass', 'mid', 'treble', 'beat'].map(
        (name) => `${name.padEnd(6)} ${bar(sound?.[name] ?? 0)}`,
      ),
    ].join('\n');
  }
}
requestAnimationFrame(frame);
