import assert from 'node:assert/strict';
import test from 'node:test';
import { createLoop } from '../src/visuals/marina/loop.js';

const NAMES = ['a', 'b', 'c', 'd'];
const take = (next, count, suits) => Array.from({ length: count }, () => next(suits));

test('everyone comes out once before a repeat, and never twice in a row', () => {
  const next = createLoop(NAMES);
  const out = take(next, 400);
  for (let i = 0; i < out.length; i += NAMES.length) {
    assert.deepEqual(out.slice(i, i + NAMES.length).sort(), NAMES);
  }
  out.forEach((name, i) => assert.notEqual(name, out[i - 1]));
});

test('whoever is held comes out as soon as they suit', () => {
  const next = createLoop(NAMES);
  assert.ok(!take(next, 20, (name) => name !== 'a').includes('a'));
  assert.equal(next(), 'a');
  assert.equal(next(() => false), null);
});
