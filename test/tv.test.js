import assert from 'node:assert/strict';
import test from 'node:test';
import { createReloadLimit, escapeAction, pickDisplay } from '../src/tv.js';

const laptop = { id: 1, internal: true };
const tv = { id: 2, internal: false };
const monitor = { id: 3, internal: false };

test('picks the external display, even when the laptop screen is primary', () => {
  assert.equal(pickDisplay([laptop, tv], 1), tv);
  assert.equal(pickDisplay([laptop, tv, monitor], 3), monitor);
  assert.equal(pickDisplay([laptop, tv, monitor], 1), tv);
  assert.equal(pickDisplay([laptop], 1), laptop);
});

test('Esc leaves fullscreen, then quits only in TV mode', () => {
  assert.equal(escapeAction({ fullscreen: true, tv: true }), 'leave');
  assert.equal(escapeAction({ fullscreen: false, tv: true }), 'quit');
  assert.equal(escapeAction({ fullscreen: true, tv: false }), 'leave');
  assert.equal(escapeAction({ fullscreen: false, tv: false }), null);
});

test('allows 3 reloads in 5 minutes', () => {
  const may = createReloadLimit();
  assert.deepEqual([0, 1000, 2000, 3000].map(may), [true, true, true, false]);
  assert.equal(may(5 * 60 * 1000 + 500), true);
});
