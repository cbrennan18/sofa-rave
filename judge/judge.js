// Shows each unjudged preset in turn until it is kept or binned.
import * as audio from '../src/audio.js';
import presets from './all-presets.js';

const $ = (id) => document.getElementById(id);
// The CSP has no inline styles, so they are set from here.
Object.assign(document.body.style, { margin: 0, background: '#000', color: '#fff', font: '16px system-ui' });
Object.assign($('view').style, { display: 'block', width: '100vw', height: '100vh' });
Object.assign($('panel').style, {
  position: 'fixed', left: '1em', bottom: '1em', padding: '0 1em', background: 'rgb(0 0 0 / 75%)',
});

const names = Object.keys(presets).sort((a, b) => a.localeCompare(b));
let judged = await window.judge.load();

const canvas = $('view');
canvas.width = Math.min(1920, innerWidth * devicePixelRatio);
canvas.height = Math.round(canvas.width * (innerHeight / innerWidth));
const library = window.butterchurn.default ?? window.butterchurn;
const visualizer = library.createVisualizer(null, canvas, {
  width: canvas.width, height: canvas.height, pixelRatio: 1, textureRatio: 1,
});

const unjudged = () => {
  const done = new Set(judged.map((entry) => entry.name));
  return names.filter((name) => !done.has(name));
};

let current; // undefined when all are judged
let song = ''; // name of the file playing
let broken = false;

function failed(error) {
  console.error(error);
  broken = true;
  $('name').textContent = `${current}\nDOESN'T RUN: ${error.message}`;
}

function show() {
  const left = unjudged();
  [current] = left;
  $('name').textContent = current ?? 'All judged. Run: npm run presets';
  $('left').textContent = `${left.length} left of ${names.length}`;
  if (!current) return;
  try {
    visualizer.loadPreset(presets[current], 0);
    // A second load clears a failed preset out of Butterchurn.
    if (broken) visualizer.loadPreset(presets[current], 0);
    broken = false;
  } catch (error) {
    failed(error);
  }
}

addEventListener('keydown', async (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if ((key === 'k' || key === 'x') && current) judged.push({ name: current, keep: key === 'k' });
  else if (key === 'u' && judged.length) judged.pop();
  else return;
  show();
  await window.judge.save(judged);
});

async function open(file) {
  if (!file) return;
  $('open').blur();
  try {
    await audio.startFile(file);
    song = file.name;
  } catch (error) {
    song = '';
    $('sound').textContent = `Couldn't play ${file.name}: ${error.message}`;
  }
}
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (event) => open(event.target.files[0]));
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  open(event.dataTransfer.files[0]);
});

let last = performance.now();
function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0.001, (time - last) / 1000));
  last = time;
  const samples = audio.samples();
  if (song) {
    // What Butterchurn is being given, so it is plain whether the song is getting through.
    const peak = samples.timeByteArray.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0);
    $('sound').textContent = `${song}  ${'#'.repeat(Math.ceil((peak / 128) * 30))}`;
  }
  if (!current || broken) return;
  try {
    visualizer.render({ audioLevels: samples, elapsedTime: dt });
  } catch (error) {
    failed(error);
  }
}
$('name').style.whiteSpace = 'pre-line';
show();
requestAnimationFrame(frame);
