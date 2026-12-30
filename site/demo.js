// The demo tune, made in code: 122bpm, 20 bars, with a breakdown.
const STEP = 60 / 122 / 4, ROOTS = [45, 41, 48, 43], hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function createDemo(ctx, out) {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  let step = 0, next = ctx.currentTime + 0.06;

  function envelope(t, volume, length, attack = 0) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(attack ? 0 : volume, t);
    if (attack) g.gain.linearRampToValueAtTime(volume, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    g.connect(out);
    return g;
  }
  function tone(type, note, t, length, volume, cutoff) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = hz(note); f.frequency.value = cutoff;
    o.connect(f).connect(envelope(t, volume, length, 0.008));
    o.start(t); o.stop(t + length + 0.02);
  }
  function kick(t) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
    o.connect(envelope(t, 0.95, 0.32)); o.start(t); o.stop(t + 0.34);
  }
  function hat(t, volume, length) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7500;
    s.connect(f).connect(envelope(t, volume, length)); s.start(t); s.stop(t + length);
  }
  function tick() {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // the tab was asleep
    for (; next < ctx.currentTime + 0.25; next += STEP, step++) {
      const bar = (step >> 4) % 20, s = step % 16, root = ROOTS[bar % 4], third = root === 45 ? 15 : 16;
      const quiet = bar >= 12 && bar < 16, full = bar >= 4 && !quiet, t = next;
      if (!quiet) {
        if (s % 4 === 0) kick(t); else tone('sawtooth', root - 12, t, STEP * 1.5, 0.3, 420);
        if (s % 4 === 2) hat(t, 0.2, 0.12);
      }
      if (full && s % 2) hat(t, 0.06, 0.04);
      if (full && s % 8 === 4) hat(t, 0.3, 0.18);
      if (s === 0) for (const k of [12, third, 19, 24]) tone('sawtooth', root + k, t, STEP * (quiet ? 16 : 9), quiet ? 0.075 : 0.05, quiet ? 1700 : 1000);
      if (bar >= 2) tone('triangle', root + 24 + [0, 7, 12, third, 19, 12, 7, 24][(s * 3 + bar) % 8], t, STEP * 2.4, s % 3 ? 0.08 : 0.15, 3200);
    }
  }
  tick();
  const timer = setInterval(tick, 50);
  return () => clearInterval(timer);
}
