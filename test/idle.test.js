import assert from 'node:assert/strict';
import test from 'node:test';
import { createIdle, createSlowest, SILENCE_SECONDS } from '../src/idle.js';

// Calls idle 4 times a second from `from` to `to`, returning the last answer.
function run(idle, silent, from, to) {
  let out;
  for (let time = from; time <= to; time += 0.25) out = idle(silent, time);
  return out;
}

test('fades to black and stops drawing after 10 minutes of silence', () => {
  assert.equal(SILENCE_SECONDS, 600);
  const idle = createIdle();
  assert.deepEqual(run(idle, true, 0, 599.75), { fade: 0, stopped: false });
  const fading = run(idle, true, 600, 601.5);
  assert.ok(fading.fade > 0 && fading.fade < 1 && !fading.stopped);
  assert.deepEqual(run(idle, true, 601.75, 610), { fade: 1, stopped: true });
});

test('sound resets the wait, and brings the picture back within a second', () => {
  const idle = createIdle(20);
  run(idle, true, 0, 19);
  run(idle, false, 19.25, 19.25);
  assert.equal(run(idle, true, 19.5, 39).fade, 0);
  run(idle, true, 39.25, 60);
  assert.equal(idle(false, 60.25).stopped, false);
  assert.equal(run(idle, false, 60.5, 61.25).fade, 0);
});

test('the slowest frame is forgotten after 10 seconds', () => {
  const slowest = createSlowest();
  slowest.add(17, 0.5);
  slowest.add(90, 1.2);
  slowest.add(20, 5);
  assert.equal(slowest.read(10), 90);
  assert.equal(slowest.read(11.5), 20);
  assert.equal(slowest.read(30), 0);
});
