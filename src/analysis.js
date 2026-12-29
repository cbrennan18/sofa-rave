// Turns raw analyser data into the values the visuals draw. No browser APIs, so it is testable.

export const SILENCE_RMS = 0.001; // about -60 dBFS
const PEAK_HALF_LIFE = 8; // seconds
const LEVEL_FLOOR = 0.01; // never normalise against less than this, so noise stays small
const BAND_FLOOR = 0.003; // the same for FFT magnitudes, which run lower than samples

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

export function rms(waveform) {
  return Math.sqrt(waveform.reduce((sum, v) => sum + v * v, 0) / waveform.length);
}

export function rollingPeak(peak, value, dt, floor) {
  return Math.max(value, peak * 0.5 ** (dt / PEAK_HALF_LIFE), floor);
}

export function createAnalysis({ bandCount = 48, sampleRate, fftSize }) {
  const ranges = bandRanges(bandCount, sampleRate, fftSize);
  const groups = { bass: [], mid: [], treble: [] };
  ranges.forEach(({ centreHz }, i) => {
    groups[centreHz < 250 ? 'bass' : centreHz < 4000 ? 'mid' : 'treble'].push(i);
  });

  const amplitude = new Float32Array(bandCount);
  const raw = new Float32Array(bandCount);
  const bands = new Float32Array(bandCount);
  // Bass, mid and treble are each measured against their own recent peak,
  // so a loud voice or synth can't hide the kick drum.
  const peaks = { bass: BAND_FLOOR, mid: BAND_FLOOR, treble: BAND_FLOOR };
  const strength = { bass: 0, mid: 0, treble: 0 };
  let bandPeak = BAND_FLOOR;
  let levelPeak = LEVEL_FLOOR;
  let level = 0;
  let bassAverage = 0;
  let bassBefore = 0;
  let sinceBeat = 1;
  let beat = 0;

  // spectrumDb: dB per FFT bin. waveform: samples from -1 to 1. dt: seconds.
  return function update(spectrumDb, waveform, dt) {
    const loudness = rms(waveform);
    const silent = loudness < SILENCE_RMS;

    ranges.forEach(({ start, end, centreHz }, i) => {
      let max = 0;
      for (let bin = start; bin < end; bin++) max = Math.max(max, 10 ** (spectrumDb[bin] / 20));
      amplitude[i] = silent ? 0 : max;
      // Music has less energy higher up; tilt so treble bands are still visible.
      raw[i] = amplitude[i] * Math.sqrt(centreHz / 1000);
    });

    bandPeak = rollingPeak(bandPeak, Math.max(...raw), dt, BAND_FLOOR);
    levelPeak = rollingPeak(levelPeak, loudness, dt, LEVEL_FLOOR);
    for (let i = 0; i < bandCount; i++) bands[i] = smooth(bands[i], raw[i] / bandPeak, dt);
    level = smooth(level, silent ? 0 : loudness / levelPeak, dt);

    const now = {};
    for (const [name, members] of Object.entries(groups)) {
      const loudest = Math.max(0, ...members.map((i) => amplitude[i]));
      peaks[name] = rollingPeak(peaks[name], loudest, dt, BAND_FLOOR);
      now[name] = loudest / peaks[name];
      strength[name] = smooth(strength[name], now[name], dt);
    }

    // A beat is bass rising sharply, well above its recent average. It jumps to 1 on the
    // frame it is detected and only the fall is smoothed.
    sinceBeat += dt;
    beat *= Math.exp(-dt / 0.15);
    const rising = now.bass > bassBefore * 1.15;
    bassBefore = now.bass;
    if (rising && now.bass > 0.3 && now.bass > bassAverage * 1.4 && sinceBeat > 0.25) {
      beat = 1;
      sinceBeat = 0;
    }
    bassAverage = smooth(bassAverage, now.bass, dt, 0.4, 0.4);

    return { waveform, bands, ...strength, level, beat, silent };
  };
}
