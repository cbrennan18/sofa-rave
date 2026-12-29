import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeAction } from '../src/tv.js';

test('Esc leaves fullscreen, then quits only in TV mode', () => {
  assert.equal(escapeAction({ fullscreen: true, tv: true }), 'leave');
  assert.equal(escapeAction({ fullscreen: false, tv: true }), 'quit');
  assert.equal(escapeAction({ fullscreen: true, tv: false }), 'leave');
  assert.equal(escapeAction({ fullscreen: false, tv: false }), null);
});
