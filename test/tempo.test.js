import assert from 'node:assert/strict';
import test from 'node:test';
import { createTempo } from '../src/visuals/marina/tempo.js';

const dt = 1 / 60;

// Steady beats for a while, then silence. Calls each() on every beat.
function play(tempo, bpm, seconds, quiet = 0, each = () => {}) {
  const gap = 60 / bpm;
  let next = gap;
  for (let time = dt; time < seconds + quiet; time += dt) {
    if (time >= next && time < seconds) {
      each(time);
      tempo.beat(time);
      next += gap;
    }
    tempo.advance(dt, time, time < seconds ? 0.8 : 0);
  }
}

test('finds the tempo, and keeps within a tenth of a beat', () => {
  for (const bpm of [80, 118, 140]) {
    const tempo = createTempo();
    play(tempo, bpm, 20, 0, (time) => {
      if (time > 10) assert.ok(Math.abs(tempo.count - Math.round(tempo.count)) < 0.1, `${bpm} bpm`);
    });
    assert.ok(Math.abs(60 / tempo.gap - bpm) < 2, `${bpm} bpm`);
    assert.ok(tempo.hold > 0.9);
  }
});

test('lets go when the music stops, and ignores two beats at once', () => {
  const tempo = createTempo();
  play(tempo, 120, 10, 10);
  assert.ok(tempo.hold < 0.05);
  tempo.beat(30);
  tempo.beat(30);
  assert.ok(tempo.gap > 0.4 && tempo.gap < 0.9);
});
