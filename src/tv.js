// TV mode decisions, kept away from Electron so they can be tested.

// The TV is a display that isn't built in. Failing that, whatever is there.
export function pickDisplay(displays, primaryId) {
  const external = displays.filter((display) => !display.internal);
  const choices = external.length ? external : displays;
  return choices.find((display) => display.id === primaryId) ?? choices[0];
}

export function escapeAction({ fullscreen, tv }) {
  if (fullscreen) return 'leave';
  return tv ? 'quit' : null;
}

// Allows at most `most` reloads in any `period` milliseconds.
export function createReloadLimit(most = 3, period = 5 * 60 * 1000) {
  let times = [];
  return (now) => {
    times = times.filter((time) => now - time < period);
    if (times.length >= most) return false;
    times.push(now);
    return true;
  };
}
