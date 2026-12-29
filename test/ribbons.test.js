import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedSteps, STEP } from '../src/visuals/ribbons.js';
import { PALETTE, paletteRgb } from '../src/palette.js';

function stepsInOneSecond(fps) {
  let carry = 0;
  let total = 0;
  let steps;
  for (let frame = 0; frame < fps; frame++) {
    [steps, carry] = fixedSteps(carry, 1 / fps);
    total += steps;
  }
  return total;
}

test('the animation advances equally at any frame rate', () => {
  for (const fps of [30, 60, 120, 144]) assert.equal(stepsInOneSecond(fps), 60, `${fps} fps`);
});

test('timing jitter around 60fps still gives one step a frame', () => {
  let carry = 0;
  let steps;
  for (let frame = 0; frame < 600; frame++) {
    [steps, carry] = fixedSteps(carry, STEP + (frame % 2 ? 0.001 : -0.001));
    assert.equal(steps, 1);
  }
});

test('the palette is saturated: no pale or grey colours', () => {
  const rgb = paletteRgb();
  assert.equal(rgb.length, PALETTE.length * 3);
  for (let i = 0; i < rgb.length; i += 3) {
    const c = rgb.slice(i, i + 3);
    assert.ok(Math.min(...c) < 0.15 && Math.max(...c) > 0.85, PALETTE[i / 3]);
  }
});
