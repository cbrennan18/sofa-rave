// The one audio module for both modes. Audio is analysed and discarded.
import { createAnalysis } from './analysis.js';

const FFT_SIZE = 2048; // about 43 ms of audio; longer looks laggy

let current = null; // { mode, context, analyser, ... }

function createGraph() {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.smoothingTimeConstant = 0; // analysis.js does the smoothing
  return {
    context,
    analyser,
    spectrum: new Float32Array(analyser.frequencyBinCount),
    waveform: new Float32Array(analyser.fftSize),
    update: createAnalysis({ sampleRate: context.sampleRate, fftSize: FFT_SIZE }),
  };
}

export function stop() {
  if (!current) return;
  current.stream?.getTracks().forEach((track) => track.stop());
  current.element?.pause();
  if (current.url) URL.revokeObjectURL(current.url);
  current.context.close();
  current = null;
}

export async function startFile(file) {
  stop();
  const url = URL.createObjectURL(file);
  const element = new Audio(url);
  element.loop = true;
  const graph = createGraph();
  const source = graph.context.createMediaElementSource(element);
  source.connect(graph.analyser);
  source.connect(graph.context.destination); // files are heard
  current = { ...graph, mode: 'file', element, url };
  try {
    await element.play();
  } catch (error) {
    stop();
    throw error;
  }
}

export async function startLoopback(onEnded) {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  // The video is never used. Disabled, not stopped: stopping it may end the audio.
  stream.getVideoTracks().forEach((track) => (track.enabled = false));
  const [track] = stream.getAudioTracks();
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Windows gave no system audio');
  }
  stop(); // only once the new capture works
  const graph = createGraph();
  // Analyser only. Connecting this to the speakers would feed back.
  graph.context.createMediaStreamSource(new MediaStream([track])).connect(graph.analyser);
  track.addEventListener('ended', onEnded);
  current = { ...graph, mode: 'loopback', stream };
}

export function mode() {
  return current?.mode ?? null;
}

// How much audio each analysis looks at.
export function windowMs() {
  return current ? (current.analyser.fftSize / current.context.sampleRate) * 1000 : null;
}

export function read(dt) {
  if (!current) return null;
  current.analyser.getFloatFrequencyData(current.spectrum);
  current.analyser.getFloatTimeDomainData(current.waveform);
  return current.update(current.spectrum, current.waveform, dt);
}

export function describeTracks() {
  return current?.stream?.getTracks()
    .map((t) => `${t.kind}: ${t.readyState}${t.enabled ? '' : ' (disabled)'}`)
    .join(', ') ?? '';
}
