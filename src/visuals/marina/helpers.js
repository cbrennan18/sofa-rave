// Small shared things for The Marina.

// The camera, in 1080ths of the screen height. x is metres to the left (the river side).
export const F = 960;
export const HORIZON = 610;
export const EYE = 1.7;
export const SIZE = 1024; // texture size

// Repeatable random numbers, so every painting comes out the same each time.
let seed = 1;
export const setSeed = (n) => {
  seed = n;
};
export const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const R = (a, b) => a + (b - a) * rnd();
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const mod = (a, b) => ((a % b) + b) % b;
export const hash = (n) => mod(Math.sin(n * 127.1) * 43758.5453, 1);
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// A colour pushed some of the way towards another.
export const tone = (h, t = 0, to = '#5b5284') => {
  const a = rgb(h),
    b = rgb(to);
  return a.map((v, i) => v + (b[i] - v) * t);
};
export const tone8 = (h, t) => `rgb(${tone(h, t, '#ffffff').map((v) => (v * 255) | 0)})`;
