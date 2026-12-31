// The colours, used by every visual of our own: four moods, one at a time. Each list loops,
// so its last colour blends back into the first.
export const MOODS = [
  { name: 'Dusk', colours: ['#37308a', '#6f3f9e', '#b04f8c', '#e07a72', '#f4b183', '#e07a72', '#b04f8c', '#6f3f9e'] },
  { name: 'Harbour', colours: ['#123a78', '#14628f', '#1c8f9e', '#4fbfae', '#a5e0c8', '#4fbfae', '#1c8f9e', '#14628f'] },
  { name: 'Ember', colours: ['#5c1638', '#96243f', '#cc4538', '#ec7f3f', '#f7bd6c', '#ec7f3f', '#cc4538', '#96243f'] },
  { name: 'Aurora', colours: ['#1c4f8c', '#1b8a8f', '#35b98a', '#93dfa4', '#35b98a', '#1b8a8f', '#3f5fc0', '#6b4fc0'] },
];
export const STOPS = MOODS[0].colours.length;

export const MOOD_SECONDS = 300; // each mood's turn, including the melt into the next
export const MELT_SECONDS = 60;
export const JUMP_SECONDS = 3; // the fade when a mood is asked for

const RGB = MOODS.map(({ colours }) =>
  new Float32Array(colours.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))));

function mix(from, to, amount, out) {
  const t = amount * amount * (3 - 2 * amount); // eases in and out
  for (let i = 0; i < out.length; i++) out[i] = from[i] + (to[i] - from[i]) * t;
}

export function createMoods() {
  let index = 0; // starts on Dusk
  let time = 0; // seconds into this mood's turn
  let jump = null; // { from, time } while a quick fade is running
  const colours = Float32Array.from(RGB[0]); // STOPS colours as r, g, b from 0 to 1

  function update() {
    if (jump) mix(jump.from, RGB[index], Math.min(1, jump.time / JUMP_SECONDS), colours);
    else {
      const melt = Math.max(0, time - (MOOD_SECONDS - MELT_SECONDS)) / MELT_SECONDS;
      mix(RGB[index], RGB[(index + 1) % RGB.length], melt, colours);
    }
  }

  return {
    colours, // updated in place
    advance(dt) {
      time += dt;
      if (jump) {
        jump.time += dt;
        if (jump.time >= JUMP_SECONDS) jump = null;
      }
      while (time >= MOOD_SECONDS) {
        time -= MOOD_SECONDS;
        index = (index + 1) % RGB.length;
      }
      update();
    },
    next() {
      jump = { from: Float32Array.from(colours), time: 0 };
      index = (index + 1) % RGB.length;
      time = 0;
    },
  };
}

// The one the app and the site share, so every visual is in the same mood.
export const moods = createMoods();
