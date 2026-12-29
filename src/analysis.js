// Turns raw analyser data into the values the visuals draw. No browser APIs, so it is testable.

const SILENCE_RMS = 0.001; // about -60 dBFS
const PEAK_HALF_LIFE = 8; // seconds
const PEAK_FLOOR = 0.01; // never normalise against less than this, so noise stays small

export function bandRanges(count, sampleRate, fftSize, minHz = 30, maxHz = 16000) {
  const hzPerBin = sampleRate / fftSize;
  const lastBin = fftSize / 2 - 1;
  const ranges = [];
  let start = Math.max(1, Math.round(minHz / hzPerBin));
  for (let i = 1; i <= count; i++) {
    const hz = minHz * (maxHz / minHz) ** (i / count);
    // At the low end bands are narrower than a bin, so each takes at least one.
    const end = Math.min(lastBin + 1, Math.max(start + 1, Math.round(hz / hzPerBin)));
    ranges.push({ start, end, centreHz: ((start + end) / 2) * hzPerBin });
    start = end;
  }
  return ranges;
}

// Fast attack, slow decay, independent of frame rate.
export function smooth(previous, target, dt, attack = 0.02, decay = 0.25) {
  const tau = target > previous ? attack : decay;
  return previous + (target - previous) * (1 - Math.exp(-dt / tau));
}

export function rollingPeak(peak, value, dt) {
  return Math.max(value, peak * 0.5 ** (dt / PEAK_HALF_LIFE), PEAK_FLOOR);
}

function mean(values) {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
}

export function createAnalysis({ bandCount = 48, sampleRate, fftSize }) {
  const ranges = bandRanges(bandCount, sampleRate, fftSize);
  const groups = { bass: [], mid: [], treble: [] };
  ranges.forEach(({ centreHz }, i) => {
    groups[centreHz < 250 ? 'bass' : centreHz < 4000 ? 'mid' : 'treble'].push(i);
  });

  const raw = new Float32Array(bandCount);
  const bands = new Float32Array(bandCount);
  let bandPeak = PEAK_FLOOR;
  let levelPeak = PEAK_FLOOR;
  let level = 0;
  let bassAverage = 0;
  let bassBefore = 0;
  let sinceBeat = 1;
  let beat = 0;

  // spectrumDb: dB per FFT bin. waveform: samples from -1 to 1. dt: seconds.
  return function update(spectrumDb, waveform, dt) {
    const rms = Math.sqrt(waveform.reduce((sum, v) => sum + v * v, 0) / waveform.length);
    const silent = rms < SILENCE_RMS;

    ranges.forEach(({ start, end, centreHz }, i) => {
      let max = 0;
      for (let bin = start; bin < end; bin++) max = Math.max(max, 10 ** (spectrumDb[bin] / 20));
      // Music has less energy higher up; tilt so treble is still visible.
      raw[i] = silent ? 0 : max * Math.sqrt(centreHz / 1000);
    });

    bandPeak = rollingPeak(bandPeak, Math.max(...raw), dt);
    levelPeak = rollingPeak(levelPeak, rms, dt);
    for (let i = 0; i < bandCount; i++) bands[i] = smooth(bands[i], raw[i] / bandPeak, dt);
    level = smooth(level, silent ? 0 : rms / levelPeak, dt);

    // A beat is bass rising sharply, well above its recent average.
    const bassNow = Math.max(0, ...groups.bass.map((i) => raw[i] / bandPeak));
    sinceBeat += dt;
    beat *= Math.exp(-dt / 0.15);
    const rising = bassNow > bassBefore * 1.15;
    bassBefore = bassNow;
    if (rising && bassNow > 0.3 && bassNow > bassAverage * 1.4 && sinceBeat > 0.25) {
      beat = 1;
      sinceBeat = 0;
    }
    bassAverage = smooth(bassAverage, bassNow, dt, 0.4, 0.4);

    return {
      waveform,
      bands,
      bass: mean(groups.bass.map((i) => bands[i])),
      mid: mean(groups.mid.map((i) => bands[i])),
      treble: mean(groups.treble.map((i) => bands[i])),
      level,
      beat,
      silent,
    };
  };
}
