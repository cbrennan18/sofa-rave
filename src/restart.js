// Decides when to (re)start capture: events that arrive together become one attempt, only
// one attempt runs at a time, and in TV mode a failure is retried for ever.

export function createRestarter({ attempt, retryOnFailure, group = 1000, retry = 3000, limit = 10000 }) {
  let timer = null;
  let grouping = false; // the pending timer is collecting events (not waiting to retry)
  let running = false;
  let again = false; // something happened during the attempt
  let stopped = false;
  const status = { attempts: 0, reason: '' };

  function schedule(delay, isGroup) {
    clearTimeout(timer);
    grouping = isGroup;
    timer = setTimeout(run, delay);
  }

  async function run() {
    timer = null;
    grouping = false;
    running = true;
    status.attempts++;
    let limitTimer;
    const ok = await Promise.race([
      Promise.resolve().then(attempt).catch(() => false),
      new Promise((resolve) => (limitTimer = setTimeout(resolve, limit, false))),
    ]);
    clearTimeout(limitTimer);
    running = false;
    if (stopped) return;
    if (again) {
      again = false;
      schedule(group, true);
    } else if (!ok && retryOnFailure) schedule(retry, false);
  }

  return {
    status,
    request(reason) {
      if (stopped) return;
      status.reason = reason;
      if (running) again = true;
      else if (!grouping) schedule(group, true); // also brings a waiting retry forward
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
