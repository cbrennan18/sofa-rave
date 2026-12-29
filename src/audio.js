// The one audio module for both modes. Audio is analysed and discarded.
import { createAnalysis, rms, SILENCE_RMS } from './analysis.js';

const FFT_SIZE = 2048; // about 43 ms of audio; longer looks laggy
const SAMPLE_COUNT = 1024; // what Butterchurn takes, for each of mixed, left and right

// Unsigned bytes, 128 is silence. Reused every frame.
const sampleBuffers = {
  timeByteArray: new Uint8Array(SAMPLE_COUNT),
  timeByteArrayL: new Uint8Array(SAMPLE_COUNT),
  timeByteArrayR: new Uint8Array(SAMPLE_COUNT),
};

let current = null; // { mode, context, analyser, ... }

function sampleAnalyser(context) {
  const analyser = context.createAnalyser();
  analyser.fftSize = SAMPLE_COUNT;
  return analyser;
}

// Small analysers for the raw samples: the mix, and each side on its own. Returns the
// node to feed. None of this leads to the speakers.
function createSampleTap(context) {
  // Forced to two channels, so a mono source is heard on both sides.
  const input = new GainNode(context, {
    channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers',
  });
  const splitter = context.createChannelSplitter(2);
  const taps = [sampleAnalyser(context), sampleAnalyser(context), sampleAnalyser(context)];
  input.connect(taps[0]);
  input.connect(splitter);
  splitter.connect(taps[1], 0);
  splitter.connect(taps[2], 1);
  return { input, taps };
}

function createGraph() {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.smoothingTimeConstant = 0; // analysis.js does the smoothing
  return {
    context,
    analyser,
    tap: createSampleTap(context),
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
  source.connect(graph.tap.input);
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
  // The video is never used, so ask for as little of it as possible. If that is refused
  // it stays as it is.
  await Promise.all(stream.getVideoTracks().map((video) => video
    .applyConstraints({ frameRate: { max: 1 }, width: { max: 2 }, height: { max: 2 } })
    .catch(() => {})));
  // Disabled, not stopped: stopping it may end the audio.
  stream.getVideoTracks().forEach((track) => (track.enabled = false));
  const [track] = stream.getAudioTracks();
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error('Windows gave no system audio');
  }
  stop(); // only once the new capture works
  const graph = createGraph();
  // Analysers only. Connecting this to the speakers would feed back.
  const source = graph.context.createMediaStreamSource(new MediaStream([track]));
  source.connect(graph.analyser);
  source.connect(graph.tap.input);
  track.addEventListener('ended', () => onEnded('capture ended'));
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

// Nothing to hear right now. Separate from read(), so it works while nothing is drawn.
export function isSilent() {
  if (!current) return true;
  current.analyser.getFloatTimeDomainData(current.waveform);
  return rms(current.waveform) < SILENCE_RMS;
}

export function samples() {
  Object.values(sampleBuffers).forEach((buffer, i) => {
    if (current) current.tap.taps[i].getByteTimeDomainData(buffer);
    else buffer.fill(128);
  });
  return sampleBuffers;
}

export function describeTracks() {
  return current?.stream?.getTracks()
    .map((t) => {
      const { width, frameRate } = t.getSettings();
      const size = t.kind === 'video' ? ` ${width}px ${Math.round(frameRate)}fps` : '';
      return `${t.kind}: ${t.readyState}${t.enabled ? '' : ' (disabled)'}${size}`;
    })
    .join(', ') ?? '';
}
