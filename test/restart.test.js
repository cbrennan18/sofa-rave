import assert from 'node:assert/strict';
import test from 'node:test';
import { createRestarter } from '../src/restart.js';

// Lets pending promises finish, then moves the fake clock on.
async function pass(t, ms) {
  for (let i = 0; i < ms; i += 100) {
    for (let j = 0; j < 10; j++) await null;
    t.mock.timers.tick(100);
  }
  for (let j = 0; j < 10; j++) await null;
}

function setup(t, results, options = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let calls = 0;
  const restarter = createRestarter({
    attempt: () => results(++calls),
    retryOnFailure: true,
    ...options,
  });
  return { restarter, calls: () => calls };
}

test('events that arrive together cause one restart', async (t) => {
  const { restarter, calls } = setup(t, async () => true);
  restarter.request('device change');
  await pass(t, 500);
  restarter.request('display change');
  restarter.request('wake');
  await pass(t, 600);
  assert.equal(calls(), 1);
  assert.equal(restarter.status.reason, 'wake');
  await pass(t, 20000);
  assert.equal(calls(), 1, 'a success is not repeated');
});

test('events during an attempt cause exactly one more', async (t) => {
  let finish;
  const { restarter, calls } = setup(t, () => new Promise((resolve) => (finish = resolve)));
  restarter.request('start');
  await pass(t, 1000);
  for (let i = 0; i < 5; i++) restarter.request('device change');
  await pass(t, 2000);
  assert.equal(calls(), 1, 'never two at once');
  finish(true);
  await pass(t, 1100);
  assert.equal(calls(), 2);
  finish(true);
  await pass(t, 20000);
  assert.equal(calls(), 2);
});

test('failures, errors and hangs are retried every 3 seconds', async (t) => {
  const outcomes = [
    async () => false,
    async () => { throw new Error('no'); },
    () => new Promise(() => {}), // never answers
    async () => true,
  ];
  const { restarter, calls } = setup(t, (n) => outcomes[n - 1]());
  restarter.request('start');
  await pass(t, 1000);
  assert.equal(calls(), 1);
  await pass(t, 3000);
  assert.equal(calls(), 2);
  await pass(t, 3000);
  assert.equal(calls(), 3);
  await pass(t, 13000); // 10 s limit, then 3 s
  assert.equal(calls(), 4);
  await pass(t, 20000);
  assert.equal(calls(), 4);
});

test('retries for ever, unless not wanted or stopped', async (t) => {
  const { restarter, calls } = setup(t, async () => false);
  restarter.request('start');
  await pass(t, 31000);
  assert.equal(calls(), 11);
  restarter.stop();
  restarter.request('wake');
  await pass(t, 10000);
  assert.equal(calls(), 11);
});

test('outside TV mode a failure is not retried', async (t) => {
  const { restarter, calls } = setup(t, async () => false, { retryOnFailure: false });
  restarter.request('device change');
  await pass(t, 20000);
  assert.equal(calls(), 1);
});
