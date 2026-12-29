// The one palette, used by every visual of our own. It loops, so the last colour blends
// back into the first. Pink, magenta and blue lead, as in the colour reference.
export const PALETTE = [
  '#ff1078', // hot pink
  '#ff1a2e', // red
  '#ff7a00', // orange
  '#ffd000', // yellow
  '#22e860', // green
  '#00dcf0', // cyan
  '#0a50ff', // blue
  '#7a14ff', // violet
  '#f010d0', // magenta
];

export const paletteRgb = () =>
  new Float32Array(PALETTE.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)));
