// Keeps time with the music: works out the tempo from the gaps between beats, then follows it
// smoothly, so things can sway in time without jumping on every beat.
import { smooth } from './helpers.js';

const SLOWEST = 0.82; // seconds. Gaps are doubled or halved until they fit between these
const FASTEST = 0.41;
const KEEP = 9; // how many gaps to remember

export function createTempo() {
  const gaps = [];
  let last = -9; // time of the previous beat
  let pull = 0; // how far the count still has to be nudged to land on the beat

  return {
    count: 0, // beats so far, moving smoothly: whole numbers land on beats
    gap: 0.5, // seconds a beat
    hold: 0, // 0 to 1, how surely there is a beat to follow

    beat(time) {
      let gap = time - last;
      last = time;
      if (gap > 0.1 && gap < 2.2) {
        while (gap > SLOWEST) gap /= 2;
        while (gap < FASTEST) gap *= 2;
        gaps.push(gap);
        if (gaps.length > KEEP) gaps.shift();
        const quarter = gaps.length >> 2;
        const middle = [...gaps].sort((a, b) => a - b).slice(quarter, gaps.length - quarter);
        this.gap = middle.reduce((a, b) => a + b, 0) / middle.length;
      }
      pull = Math.round(this.count) - this.count;
    },

    advance(dt, time, level) {
      const nudge = pull * (1 - Math.exp(-dt * 5));
      pull -= nudge;
      this.count += dt / this.gap + nudge;
      const steady = level > 0 && time - last < 2.5 && gaps.length > 2;
      this.hold += ((steady ? smooth(0.05, 0.45, level) : 0) - this.hold) * (1 - Math.exp(-dt / 1.6));
    },
  };
}
