// Long silence fades the picture to black, and the slowest recent frame. No browser APIs.

export const SILENCE_SECONDS = 600;
const FADE_OUT = 3; // seconds
const FADE_IN = 1;

export function createIdle(after = SILENCE_SECONDS) {
  let quietSince = null;
  let last = null;
  let fade = 0; // 0 is the full picture, 1 is black

  // silent: nothing to hear right now. now: seconds. stopped means don't draw.
  return function update(silent, now) {
    const dt = last === null ? 0 : now - last;
    last = now;
    if (!silent) quietSince = null;
    else quietSince ??= now;
    const asleep = quietSince !== null && now - quietSince >= after;
    fade = asleep ? Math.min(1, fade + dt / FADE_OUT) : Math.max(0, fade - dt / FADE_IN);
    return { fade, stopped: asleep && fade === 1 };
  };
}

// The longest frame in the last `seconds`, in milliseconds.
export function createSlowest(seconds = 10) {
  const worst = new Map(); // whole second -> longest frame in it
  return {
    add(ms, now) {
      const second = Math.floor(now);
      worst.set(second, Math.max(ms, worst.get(second) ?? 0));
    },
    read(now) {
      for (const second of worst.keys()) {
        if (second <= now - seconds) worst.delete(second);
      }
      return Math.max(0, ...worst.values());
    },
  };
}
