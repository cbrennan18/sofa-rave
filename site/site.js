// The page. The picture and the sound analysis are the app's own files.
import { createAnalysis } from './analysis.js';
import { moods, STOPS } from './palette.js';
import { createRibbons } from './visuals/ribbons.js';
import { createDemo } from './demo.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), canvas = $('ribbons');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SILENCE = { bass: 0, mid: 0, treble: 0, level: 0, beat: 0, silent: true };

/* Sound */
let ctx, analyser, update, spectrum, waveform, demoOut, element, stopDemo, url;
let mode = null, playing = false;

function setUp() {
  if (ctx) return;
  ctx = new AudioContext();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0;
  analyser.connect(ctx.destination);
  spectrum = new Float32Array(analyser.frequencyBinCount);
  waveform = new Float32Array(analyser.fftSize);
  update = createAnalysis({ sampleRate: ctx.sampleRate, fftSize: analyser.fftSize });
  element = new Audio();
  element.loop = true;
  ctx.createMediaElementSource(element).connect(analyser);
}

function silenceAll() {
  stopDemo?.(); stopDemo = null;
  demoOut?.disconnect(); demoOut = null;
  element.pause();
}

async function playDemo() {
  setUp(); silenceAll();
  await ctx.resume();
  demoOut = ctx.createGain();
  demoOut.gain.value = 0.6;
  demoOut.connect(analyser);
  stopDemo = createDemo(ctx, demoOut);
  started('demo');
}

async function playFile(file) {
  if (!file) return;
  setUp(); silenceAll();
  if (url) URL.revokeObjectURL(url);
  url = element.src = URL.createObjectURL(file);
  try {
    await ctx.resume();
    await element.play();
    started('file');
    window.umami?.track('file_opened');
  } catch {
    mode = null; playing = false;
    stage.classList.remove('on', 'quiet');
    say("Couldn't play that file. Try an MP3.");
  }
}

function started(what) {
  mode = what; playing = true;
  $('pause').textContent = 'Pause';
  stage.classList.add('on');
  scrollTo(0, 0);
  wake();
}

async function toggle() {
  playing = !playing;
  $('pause').textContent = playing ? 'Pause' : 'Play';
  if (mode === 'file') playing ? element.play() : element.pause();
  else await (playing ? ctx.resume() : ctx.suspend());
}

/* Controls */
function say(text) {
  $('msg').textContent = text;
  setTimeout(() => { $('msg').textContent = ''; }, 5000);
}
let idle;
function wake() {
  stage.classList.remove('quiet');
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (playing && !$('ctl').querySelector(':focus-visible')) stage.classList.add('quiet');
  }, 3000);
}
for (const type of ['pointermove', 'pointerdown', 'keydown']) addEventListener(type, wake);
$('demo').onclick = playDemo;
$('pause').onclick = toggle;
document.querySelectorAll('.pick').forEach((b) => { b.onclick = () => $('file').click(); });
$('file').onchange = (e) => { playFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); playFile(e.dataTransfer.files[0]); });
if (stage.requestFullscreen) {
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen()).catch(() => say("Fullscreen isn't available here."));
} else $('full').hidden = true;

/* Picture */
let ribbons = null;
try {
  // iPhones need this one asked for; the app never does.
  canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })?.getExtension('EXT_color_buffer_half_float');
  ribbons = createRibbons(canvas);
} catch { say("This browser can't draw the visuals."); }

function resize() {
  const w = stage.clientWidth * devicePixelRatio, h = stage.clientHeight * devicePixelRatio;
  const scale = Math.min(1, Math.sqrt((matchMedia('(pointer: coarse)').matches ? 9e5 : 2073600) / (w * h)));
  ribbons?.resize(Math.round(w * scale), Math.round(h * scale));
}
new ResizeObserver(resize).observe(stage);
resize();

// The sofa's outline drifts through the mood's colours.
function glow(t) {
  const c = moods.colours, i = Math.floor(t) % STOPS, j = (i + 1) % STOPS, f = t % 1;
  return `rgb(${[0, 1, 2].map((k) => Math.round(255 * (c[i * 3 + k] * (1 - f) + c[j * 3 + k] * f)))})`;
}

let onScreen = true, last = performance.now(), drawn = 0, nod = 0;
new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(stage);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (!ribbons || !onScreen || (still && !playing && drawn > 1)) return;
  drawn += dt;
  let sound = SILENCE;
  if (playing) {
    analyser.getFloatFrequencyData(spectrum);
    analyser.getFloatTimeDomainData(waveform);
    sound = update(spectrum, waveform, dt);
  }
  ribbons.draw(sound, dt);
  $('sofa').style.setProperty('--glow', glow(now / 7000));
  nod = Math.max(sound.beat, nod * Math.exp(-dt / 0.15));
  if (!still) $('head').style.transform = `translateY(${nod * 7}px)`;
}
requestAnimationFrame(frame);
