// Butterchurn (MilkDrop presets in WebGL), with the same interface as the other visuals:
// { name, resize(width, height), draw(sound, dt, samples) }, plus next, previous and label.
// Butterchurn is given the audio samples each frame and never gets an AudioContext, so it
// cannot connect anything to the speakers and doesn't care when capture restarts.
import { createPlaylist } from './playlist.js';

const BLEND = 2.7; // seconds of cross-fade
const CHANGE_EVERY = 30; // seconds on screen

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error(`Couldn't load ${src}`));
    };
    document.head.append(script);
  });
}

export async function createButterchurn(canvas) {
  if (!window.butterchurn) await loadScript('vendor/butterchurn.min.js');
  const { default: presets } = await import('../vendor/presets.js');
  const library = window.butterchurn.default ?? window.butterchurn;

  const playlist = createPlaylist(Object.keys(presets));
  const skipped = [];
  let visualizer = null;
  let shown = 0; // seconds the current preset has been on screen
  let damaged = false; // a failed preset is still loaded inside Butterchurn
  let lost = false;

  function skip(error, direction) {
    console.error(error);
    skipped.push(`${playlist.current()}: ${error.message}`);
    playlist.remove(direction);
    damaged = true;
  }

  // Loads the playlist's current preset, moving on past any that throw.
  function load(blend, direction = 1) {
    while (playlist.current() !== undefined) {
      try {
        const preset = presets[playlist.current()];
        visualizer.loadPreset(preset, damaged ? 0 : blend);
        // Loading twice pushes the failed one out of the cross-fade's "from" side too.
        if (damaged) visualizer.loadPreset(preset, 0);
        damaged = false;
        shown = 0;
        return;
      } catch (error) {
        skip(error, direction);
      }
    }
    throw new Error('No preset would run');
  }

  function change(direction) {
    if (!visualizer || lost) return;
    playlist.step(direction);
    load(BLEND, direction);
  }

  function create() {
    visualizer = library.createVisualizer(null, canvas, {
      width: canvas.width,
      height: canvas.height,
      pixelRatio: 1,
      textureRatio: 1,
    });
    load(0);
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    visualizer = null; // everything on the GPU is gone, so start again on the next draw
  });

  return {
    name: 'Butterchurn',
    resize(width, height) {
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      if (!lost) visualizer?.setRendererSize(width, height, { pixelRatio: 1 });
    },
    draw(sound, dt, samples) {
      if (lost) return;
      if (!visualizer) create();
      shown += dt;
      if (shown >= CHANGE_EVERY) change(1);
      try {
        visualizer.render({ audioLevels: samples, elapsedTime: dt });
      } catch (error) {
        skip(error, 1);
        load(0);
      }
    },
    next: () => change(1),
    previous: () => change(-1),
    label: () => playlist.current(),
    problems: () => skipped,
  };
}
