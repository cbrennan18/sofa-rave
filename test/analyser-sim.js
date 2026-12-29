// Feeds a synthetic signal through the same window and FFT an AnalyserNode uses.

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let size = 2; size <= n; size *= 2) {
    const step = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const [cos, sin] = [Math.cos(step * k), Math.sin(step * k)];
        const a = start + k;
        const b = a + size / 2;
        const tr = re[b] * cos - im[b] * sin;
        const ti = re[b] * sin + im[b] * cos;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

// signal(t) is the sample at t seconds. Calls each(output, time) once per displayed frame.
export function play(analysis, signal, { sampleRate, fftSize, seconds, fps = 60 }, each) {
  for (let frame = 1; frame <= seconds * fps; frame++) {
    const time = frame / fps;
    const first = Math.round(time * sampleRate) - fftSize;
    const waveform = Float32Array.from({ length: fftSize }, (_, i) =>
      first + i < 0 ? 0 : signal((first + i) / sampleRate));
    const re = Float64Array.from(waveform, (v, i) => {
      const a = (2 * Math.PI * i) / fftSize;
      return v * (0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a)); // Blackman
    });
    const im = new Float64Array(fftSize);
    fft(re, im);
    const spectrum = Float32Array.from({ length: fftSize / 2 }, (_, i) =>
      20 * Math.log10(Math.hypot(re[i], im[i]) / fftSize + 1e-12));
    each(analysis(spectrum, waveform, 1 / fps), time);
  }
}
