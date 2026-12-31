import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedSteps, STEP } from '../src/visuals/ribbons.js';
import {
  createMoods, JUMP_SECONDS, MELT_SECONDS, MOOD_SECONDS, MOODS, STOPS,
} from '../src/palette.js';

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

const first = (mood) => Math.round(mood.colours[0] * 255);
const startOf = (i) => parseInt(MOODS[i].colours[0].slice(1, 3), 16);

test('moods hold, melt into the next and loop', () => {
  assert.ok(MOODS.every(({ colours }) => colours.length === STOPS));
  const mood = createMoods();
  mood.advance(MOOD_SECONDS - MELT_SECONDS);
  assert.equal(first(mood), startOf(0));
  mood.advance(MELT_SECONDS / 2);
  assert.equal(first(mood), Math.round((startOf(0) + startOf(1)) / 2));
  mood.advance(MELT_SECONDS / 2);
  assert.equal(first(mood), startOf(1));
  for (let i = 1; i < MOODS.length; i++) mood.advance(MOOD_SECONDS);
  assert.equal(first(mood), startOf(0));
});

test('asking for the next mood fades there from the colours on screen', () => {
  const mood = createMoods();
  mood.next();
  mood.advance(0);
  assert.equal(first(mood), startOf(0));
  mood.advance(JUMP_SECONDS);
  assert.equal(first(mood), startOf(1));
});
