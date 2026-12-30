import assert from 'node:assert/strict';
import test from 'node:test';
import { keptPresets } from '../scripts/convert-presets.js';
import * as audio from '../src/audio.js';
import { CSP } from '../src/request-filter.js';
import presets from '../src/vendor/presets.js';
import { createPlaylist } from '../src/visuals/playlist.js';

const isFunctionOrEmpty = (value) => typeof value === 'function' || value === '';

test('every converted preset has real functions', () => {
  assert.ok(Object.keys(presets).length > 0);
  for (const [name, preset] of Object.entries(presets)) {
    assert.equal(typeof preset.init_eqs, 'function', name);
    assert.equal(typeof preset.frame_eqs, 'function', name);
    assert.ok(isFunctionOrEmpty(preset.pixel_eqs), name);
    for (const part of [...preset.shapes, ...preset.waves]) {
      if (!part.baseVals.enabled) continue;
      assert.equal(typeof part.init_eqs, 'function', name);
      assert.equal(typeof part.frame_eqs, 'function', name);
    }
    for (const wave of preset.waves) {
      if (wave.baseVals.enabled) assert.ok(isFunctionOrEmpty(wave.point_eqs), name);
    }
  }
});

test('the CSP does not allow eval', () => {
  assert.match(CSP, /script-src 'self';/);
  assert.doesNotMatch(CSP, /unsafe|\*/);
});

test('silence is sent as 1024 bytes of 128', () => {
  for (const buffer of Object.values(audio.samples())) {
    assert.deepEqual(buffer, new Uint8Array(1024).fill(128));
  }
});

test('the playlist plays everything once, goes back, and drops failures', () => {
  const names = ['a', 'b', 'c', 'd'];
  const playlist = createPlaylist(names);
  const seen = [];
  for (let i = 0; i < 4; i++) {
    seen.push(playlist.current());
    playlist.step(1);
  }
  assert.deepEqual([...seen].sort(), names);
  assert.equal(playlist.current(), seen[0]);
  playlist.step(-1);
  assert.equal(playlist.current(), seen[3]);

  const failed = playlist.current();
  playlist.remove();
  for (let i = 0; i < 9; i++) {
    assert.notEqual(playlist.current(), failed);
    playlist.step(i % 2 ? -1 : 1);
  }
  for (let i = 0; i < 3; i++) playlist.remove();
  assert.equal(playlist.current(), undefined);
});

test('only kept presets reach the app', () => {
  const judged = [{ name: 'a', keep: true }, { name: 'b', keep: false }, { name: 'gone', keep: true }];
  assert.deepEqual(keptPresets({ a: 1, b: 2, c: 3 }, judged), { a: 1 });
});
