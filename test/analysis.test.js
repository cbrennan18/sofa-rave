import test from 'node:test';
import assert from 'node:assert/strict';
import { bandRanges, createAnalysis, rollingPeak, smooth } from '../src/analysis.js';
import { play } from './analyser-sim.js';

const sampleRate = 48000;
const fftSize = 2048;
const dt = 1 / 60;

function run(analysis, { hz, amplitude }, frames = 30) {
  const spectrum = new Float32Array(fftSize / 2).fill(-200);
  if (amplitude) spectrum[Math.round(hz / (sampleRate / fftSize))] = 20 * Math.log10(amplitude);
  const waveform = Float32Array.from({ length: fftSize }, (_, i) =>
    amplitude * Math.sin((2 * Math.PI * hz * i) / sampleRate));
  let out;
  for (let i = 0; i < frames; i++) out = analysis(spectrum, waveform, dt);
  return out;
}

test('bands are contiguous, non-empty and get wider going up', () => {
  const ranges = bandRanges(48, sampleRate, fftSize);
  assert.equal(ranges.length, 48);
  ranges.forEach((r, i) => {
    assert.ok(r.end > r.start);
    if (i) assert.equal(r.start, ranges[i - 1].end);
  });
  assert.ok(ranges.at(-1).end - ranges.at(-1).start > ranges[0].end - ranges[0].start);
});

test('a tone lands in the matching part of the spectrum', () => {
  for (const [hz, loudest] of [[60, 'bass'], [1000, 'mid'], [9000, 'treble']]) {
    const out = run(createAnalysis({ sampleRate, fftSize }), { hz, amplitude: 0.5 });
    for (const other of ['bass', 'mid', 'treble']) {
      if (other !== loudest) assert.ok(out[loudest] > out[other], `${hz} Hz`);
    }
  }
});

test('smoothing rises fast, falls slowly and ignores frame rate', () => {
  assert.ok(smooth(0, 1, dt) > 1 - smooth(1, 0, dt));
  const halfSteps = smooth(smooth(1, 0, dt / 2), 0, dt / 2);
  assert.ok(Math.abs(halfSteps - smooth(1, 0, dt)) < 1e-9);
});

test('the rolling peak jumps up, decays, and stops at a floor', () => {
  assert.equal(rollingPeak(0.1, 0.8, dt, 0.01), 0.8);
  assert.ok(rollingPeak(0.8, 0, 8, 0.01) < 0.41);
  assert.equal(rollingPeak(0.8, 0, 1000, 0.01), 0.01);
});

test('a quiet track still moves', () => {
  const out = run(createAnalysis({ sampleRate, fftSize }), { hz: 1000, amplitude: 0.05 });
  assert.ok(out.level > 0.9);
  assert.ok(Math.max(...out.bands) > 0.9);
});

test('silence and faint noise settle to nothing', () => {
  const analysis = createAnalysis({ sampleRate, fftSize });
  run(analysis, { hz: 1000, amplitude: 0.5 });
  const out = run(analysis, { hz: 1000, amplitude: 0.0005 }, 600);
  assert.equal(out.silent, true);
  assert.ok(out.level < 0.001);
  assert.ok(Math.max(...out.bands) < 0.001);
});

test('a bass hit gives one beat pulse that fades', () => {
  const analysis = createAnalysis({ sampleRate, fftSize });
  run(analysis, { hz: 60, amplitude: 0 });
  assert.equal(run(analysis, { hz: 60, amplitude: 0.8 }, 1).beat, 1);
  assert.ok(run(analysis, { hz: 60, amplitude: 0.8 }, 30).beat < 0.1);
});

// The tests below use a real windowed FFT, as the app does.

const sine = (hz, t) => Math.sin(2 * Math.PI * hz * t);

// A kick drum every half second from 1s.
const kick = (t) => (t >= 1 ? 0.3 * sine(60, t) * Math.exp(-((t - 1) % 0.5) * 12) : 0);

function beatTimes(signal, rate) {
  const times = [];
  play(createAnalysis({ sampleRate: rate, fftSize }), signal, { sampleRate: rate, fftSize, seconds: 5 },
    (out, time) => out.beat === 1 && times.push(time));
  return times;
}

for (const rate of [44100, 48000]) {
  test(`${rate} Hz: every kick is a beat, within two frames, under loud mids and treble`, () => {
    const busy = (t) => kick(t) + 0.3 * sine(800, t) + 0.05 * sine(7000, t);
    for (const signal of [kick, busy]) {
      const times = beatTimes(signal, rate).filter((t) => t >= 0.9);
      assert.equal(times.length, 8);
      times.forEach((t, i) => assert.ok(t - (1 + i * 0.5) <= 2 / 60 + 1e-9, `beat ${i} at ${t}`));
    }
  });

  test(`${rate} Hz: a held bass note beats once at most`, () => {
    for (const hz of [50, 60, 100]) {
      assert.ok(beatTimes((t) => 0.5 * sine(hz, t), rate).length <= 1, `${hz} Hz`);
    }
  });

  test(`${rate} Hz: bass reads in the bass, and treble in the treble`, () => {
    for (const [hz, loudest] of [[60, 'bass'], [9000, 'treble']]) {
      let last;
      play(createAnalysis({ sampleRate: rate, fftSize }), (t) => 0.5 * sine(hz, t),
        { sampleRate: rate, fftSize, seconds: 1 }, (out) => (last = out));
      assert.ok(last[loudest] > 0.9);
      assert.ok(last[loudest === 'bass' ? 'treble' : 'bass'] < 0.1);
    }
  });
}
