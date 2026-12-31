// The Marina: a steady spin east under the trees.
//
// A visual is: create(canvas) -> { name, resize(width, height), draw(sound, dt) }, plus next, season
// and label.
// sound is { bass, mid, treble, level, beat, silent }, each 0 to 1.
// Everything is painted once into textures at the start, then moved and coloured on the
// graphics card. The ride runs on its own; the music moves things gently where they stand,
// in time with the song.

import { TIMES, WARDROBE, SEASONS, flat, outfit, seasons } from './colours.js';
import { TREE, cell, paintAll } from './art.js';
import { EYE, F, HORIZON, SIZE, clamp, hash, mod, rgb, smooth } from './helpers.js';
import { houses, hut, playground, terminal } from './landmarks.js';
import { createLoop } from './loop.js';
import { BACK_F, BACK_V, RAIL_F, SOLID_F, SOLID_V, STAND_F, STAND_V } from './shaders.js';
import { createTempo } from './tempo.js';

// ---- Tuning ---------------------------------------------------------------------------
// Distances are in metres, times in seconds.
export const TUNING = {
  speed: 4.2, // riding pace, metres a second
  hold: 100, // how long each time of day stays put
  change: 80, // how long it takes to melt into the next
  wind: 1, // how much the trees sway
  passerEvery: 30, // rough gap between people
  crewEvery: 48, // rough gap between rowing crews, in seconds

  // music, 0 = ignores it
  sway: 1, // trees lean one way and back over four beats
  shake: 1, // leaves shiver and the crown dips on each beat
  glow: 0.4, // bass swells the sun, moon and lamps
  breathe: 0.3, // lamps and windows lift a little on each beat
  gust: 0.8, // mids pick up the wind
  flurry: 1, // leaves shaken loose on each beat, in season
  glint: 1, // highs sparkle on the river and stars
};
// ---------------------------------------------------------------------------------------

const FAR = 150;

// ---- The trip -------------------------------------------------------------------------
// One lap of the path, in metres. The trees stop at each landmark and close in after it,
// so things come into view and go again without anything fading in front of you.
const LAP = 1008;
const STOPS = { hut: 150, playground: 350, terminal: 700, houses: 800, castle: 1040 };
const NO_TREES = {
  left: [
    [108, 163],
    [556, 690],
    [792, 906],
  ],
  right: [
    [334, 392],
    [798, 890],
  ],
};
const inside = (gaps, w) => gaps.some(([a, b]) => w > a && w < b);
// a small glance towards what is coming up: -1 right, 1 left
const glance = (w) => {
  const b = (c, d) => smooth(c, c + 34, w) * smooth(d, d - 34, w);
  return 0.5 * b(92, 160) - b(300, 385) + b(530, 706) - 0.75 * b(770, 868) + 0.4 * b(850, 940);
};

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const n = gl.getActiveUniform(p, i).name;
    u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
  }
  return { p, u };
}

// Who is out. when: above 0 if they suit the morning, golden hour, dusk or night.
// group: [metres across, metres back, first picture, pace]. Speeds are along the path, minus is towards us.
const PEOPLE = {
  cyclist: {
    wheels: 1,
    speed: -4.4,
    steps: 5.2,
    layer: 7,
    x: -1.5,
    shadow: 0.9,
    when: [1, 1, 0.8, 0.7],
    group: [[0, 0, 0, 1]],
  },
  dog: {
    rain: [[15, 12]],
    speed: -1.25,
    steps: 7,
    layer: 8,
    x: -1.5,
    shadow: 1.8,
    when: [1.1, 1, 0.9, 0.5],
    group: [[0, 0, 0, 1]],
  },
  buggy: {
    rain: [[16, 0]],
    umbrella: { 0: -0.25 },
    speed: -1.2,
    steps: 6.4,
    layer: 8,
    x: -1.55,
    shadow: 1.8,
    when: [1, 1, 0.4, 0],
    group: [[0, 0, 4, 1]],
  },
  coffee: {
    rain: [
      [15, 0],
      [15, 4],
      [15, 8],
    ],
    umbrella: { 0: 0.23, 2: 0.23 },
    speed: -1.1,
    steps: 6,
    layer: 10,
    x: -1.45,
    shadow: 0.9,
    when: [1.4, 1, 0.5, 0],
    group: [
      [0.72, 0.1, 0, 1],
      [0, 0.5, 24, 0.96],
      [-0.72, 0, 28, 1.03],
    ],
  },
  club: {
    speed: -2.9,
    steps: 10.5,
    layer: 10,
    x: -1.5,
    shadow: 0.8,
    when: [1.2, 0.8, 1, 0.3],
    group: [
      [0.45, 0, 8, 1],
      [-0.5, 0.7, 12, 1.03],
      [0.35, 2.3, 16, 0.98],
      [-0.45, 2.9, 8, 1.04],
      [0.55, 4.4, 12, 0.97],
      [-0.35, 5.2, 16, 1.02],
      [0.2, 6.9, 8, 1],
      [-0.6, 8.6, 12, 0.95],
      [0.3, 11.5, 16, 0.93],
    ],
  },
  dancer: { speed: -0.5, steps: 2, layer: 10, x: -1.6, shadow: 0.9, when: [0, 0, 0.3, 2.2], group: [[0, 0, 4, 1]] },
  jogger: { speed: 2.7, steps: 10, layer: 8, x: 1.35, shadow: 0.8, when: [1.3, 0.9, 0.9, 0.5], group: [[0, 0, 8, 1]] },
  racer: {
    wheels: 1,
    speed: 9.4,
    steps: 6.5,
    layer: 8,
    x: -0.95,
    shadow: 0.8,
    when: [1, 1, 0.8, 0.3],
    group: [
      [0.25, 2.3, 12, 1],
      [-0.35, 0, 12, 0.94],
    ],
  },
};
// Stopped by the river, or living in it. art: layer, cell, size in metres.
const RIVERSIDE = {
  fishing: { when: [0.7, 0.8, 1.2, 0.3], pic: 0 },
  photo: { when: [0.7, 1.3, 1.2, 0.3], pic: 1 },
  leaning: { when: [0.8, 1, 1, 0.5], pic: 2 },
  pair: { when: [0.6, 1, 1.2, 0.3], pic: 3 },
  heron: { when: [1.6, 1.1, 0.9, 0.4] },
};
const SPOT = 42; // metres between places someone might stop

// ---- The visual -----------------------------------------------------------------------
export function createMarina(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl) throw new Error('WebGL 2 is not available');
  let back, stand, firm, rail, buffer, vao, empty, things;
  const MAX = 1500,
    data = new Float32Array(MAX * 16);

  function init() {
    back = program(gl, BACK_V, BACK_F);
    stand = program(gl, STAND_V, STAND_F);
    firm = program(gl, SOLID_V, SOLID_F);
    rail = program(gl, BACK_V, RAIL_F);
    const art = paintAll();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, SIZE, SIZE, art.length); // stop short of 1px so cells do not bleed
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    art.forEach((c, i) =>
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, c),
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 6);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    buffer = gl.createBuffer();
    vao = gl.createVertexArray();
    empty = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }

    const build = (v) => {
      const a = gl.createVertexArray();
      gl.bindVertexArray(a);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      [
        [3, 0],
        [4, 12],
        [3, 28],
      ].forEach(([n, o], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o);
      });
      return { a, n: v.length / 10 };
    };
    things = {
      hut: build(hut()),
      playground: build(playground()),
      terminal: build(terminal()),
      houses: build(houses()),
    };

    gl.useProgram(stand.p);
    gl.uniform3fv(stand.u.W, WARDROBE.flatMap(rgb));
  }
  init();
  // A PC waking from sleep can lose the graphics card for a moment.
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', init);

  let width = 1,
    height = 1,
    time = 0,
    travel = 40,
    phase = 0,
    jump = null,
    count = 0;
  const nextPerson = createLoop(Object.keys(PEOPLE)),
    nextStop = createLoop(Object.keys(RIVERSIDE));
  let passers = [],
    nextPasser = 6,
    taken = new Map(),
    spots = new Map(),
    step = 0,
    pulse = 0,
    wasBeat = 0;
  const music = { bass: 0, mid: 0, treble: 0, level: 0 };
  const tempo = createTempo();
  let hit = 0,
    drift = 0;
  let year = Math.floor(((new Date().getMonth() + 10) % 12) / 3), // starts in the real season
    seasonTo = null,
    rain = 0,
    rainTo = 0,
    cloud = 0,
    nextWeather = 70;
  let blow = 0.12,
    blowTo = 0.12,
    nextWind = 40,
    windRun = 0,
    rainRun = 0,
    cloudRun = 0;
  const loose = []; // leaves on their way down
  let crew = null,
    nextCrew = 9;
  const colours = new Float32Array(28 * 3),
    FULL = [0, 0, 1, 1];
  const list = [];
  const put = (z, x, y, w, h, layer, kind, o = {}) =>
    list.push({
      z,
      x,
      y,
      w,
      h,
      layer,
      kind,
      uv: o.uv || FULL,
      fog: o.fog || 0,
      a: o.a ?? 1,
      sway: o.sway || 0,
      turn: o.turn || 0,
      tint: o.tint || 0,
      seed: o.seed || 0,
    });

  function send(kind) {
    // their side is our right; the racer comes past from behind
    const w = PEOPLE[kind];
    passers.push({
      kind,
      age: 0,
      wet: rain > 0.2 || rainTo > 0,
      wear: w.group.map(outfit),
      z: kind === 'racer' ? -1 : 94,
      x: w.x + (kind === 'club' ? 0 : (Math.random() - 0.5) * 0.3),
    });
  }

  function draw(sound, dt) {
    if (gl.isContextLost()) return;
    dt = Math.min(Math.max(dt, 0.001), 0.1);
    time += dt;
    // music: ease towards it, so the light breathes and never flashes
    const live = sound && !sound.silent;
    for (const [k, up, down] of [
      ['bass', 0.06, 0.3],
      ['mid', 0.5, 1.2],
      ['treble', 0.08, 0.35],
      ['level', 0.8, 2],
    ]) {
      const to = live ? sound[k] : 0;
      music[k] += (to - music[k]) * (1 - Math.exp(-dt / (to > music[k] ? up : down)));
    }
    const beat = live ? sound.beat : 0;
    if (beat > 0.9 && wasBeat < 0.9) {
      step++;
      tempo.beat(time);
    }
    wasBeat = beat;
    tempo.advance(dt, time, live ? music.level : 0);
    hit += (beat - hit) * (1 - Math.exp(-dt / (beat > hit ? 0.045 : 0.26)));
    const lean = Math.cos((tempo.count * Math.PI) / 2) * tempo.hold,
      lift = 1 - TUNING.breathe * 0.5 * smooth(0, 0.4, music.level) + TUNING.breathe * hit; // leans over and back across four beats
    drift += dt * (0.5 + 1.6 * hit * TUNING.shake) * (1 - 0.35 * tempo.hold);
    // wind: calm, or a windy spell. With music each gust swells over four beats and peaks on the first; without, it wanders.
    if ((nextWind -= dt) < 0) {
      const S = SEASONS[Math.floor(mod(year + 0.18, 4))];
      blowTo = Math.random() < S.windy ? 0.6 + Math.random() * 0.4 : 0.12;
      nextWind = 70 + Math.random() * 90;
    }
    blow += (blowTo - blow) * (1 - Math.exp(-dt / 3.5));
    const wander = 0.5 + 0.32 * Math.sin(time * 0.61) + 0.18 * Math.sin(time * 1.37 + 2),
      bar = (0.5 + 0.5 * Math.cos((tempo.count * Math.PI) / 2)) ** 1.4,
      gust = blow * (0.3 + 0.7 * (wander + (bar - wander) * tempo.hold)) * (1 + 0.35 * music.level);
    windRun += dt * (0.25 + 4.2 * gust);
    cloudRun += dt * (1 + 3 * blow);
    rainRun += dt * (1 - 0.3 * tempo.hold + 1.15 * hit * tempo.hold); // the rain comes down harder on the beat
    const swell = 1 + TUNING.glow * music.bass,
      wind = TUNING.wind * (1 + TUNING.gust * music.mid + 1.3 * gust),
      push = 0.048 * gust * TUNING.wind;
    travel += dt * TUNING.speed;
    // time of day: hold, then melt into the next
    const lap = TUNING.hold + TUNING.change;
    if (jump !== null) {
      const left = mod(jump - phase, 4),
        step = dt * Math.max(0.35, left * 0.8);
      if (left <= step || left > 3.99) {
        phase = jump;
        jump = null;
      } else phase = mod(phase + step, 4);
    } else phase = mod(phase + dt / lap, 4);
    const i = Math.floor(phase),
      j = (i + 1) % 4,
      m = smooth(TUNING.hold / lap, 1, phase - i);
    for (let k = 0; k < colours.length; k++) colours[k] = flat[i][k] + (flat[j][k] - flat[i][k]) * m;
    const A = TIMES[i].n,
      B = TIMES[j].n,
      n = {};
    for (const k in A) n[k] = A[k] + (B[k] - A[k]) * m;
    // season: one a day, turning overnight. Rain comes and goes on its own.
    if (seasonTo !== null) {
      const left = mod(seasonTo - year, 4),
        q = dt * Math.max(0.3, left * 0.9);
      if (left <= q || left > 3.99) {
        year = seasonTo;
        seasonTo = null;
      } else year = mod(year + q, 4);
    } else year = mod(year + dt / (lap * 4), 4);
    const S0 = seasons[Math.floor(year)],
      S1 = seasons[(Math.floor(year) + 1) % 4],
      sm = smooth(seasonTo === null ? 0.68 : 0, 1, year % 1),
      se = (k) => S0[k] + (S1[k] - S0[k]) * sm,
      sc = (a, b, k) => a[k] + (b[k] - a[k]) * sm;
    if ((nextWeather -= dt) < 0) {
      rainTo = Math.random() < (sm > 0.5 ? S1 : S0).wet ? 0.6 + Math.random() * 0.4 : 0;
      nextWeather = 90 + Math.random() * 110;
    }
    // cloud closes in first, then it rains; when the rain stops the cloud takes a while to break
    cloud += ((rainTo > 0 ? 1 : rain > 0.12 ? 1 : 0) - cloud) * (1 - Math.exp(-dt / (rainTo > 0 ? 3.5 : 7)));
    {
      const to = cloud > 0.75 ? rainTo : 0;
      rain += (to - rain) * (1 - Math.exp(-dt / (to > rain ? 5 : 3.5)));
    }
    for (let k = 0; k < 9; k++) {
      const day = (S) => S.leaf[i][k] + (S.leaf[j][k] - S.leaf[i][k]) * m;
      colours[60 + k] = day(S0) + (day(S1) - day(S0)) * sm;
      colours[69 + k] = sc(S0.dot, S1.dot, k) * (0.35 + 0.65 * colours[78 + (k % 3)]);
    }
    for (let k = 0; k < 6; k++) colours[39 + k] *= sc(S0.grass, S1.grass, k);
    {
      const dull = Math.min(0.75, se('grey') + cloud * 0.34);
      for (let c = 0; c < 27; c++) {
        const o = c * 3,
          y = colours[o] * 0.3 + colours[o + 1] * 0.59 + colours[o + 2] * 0.11,
          by = c < 3 || c === 9 ? dull : c === 3 || c > 22 ? dull * 0.3 : dull * 0.6;
        for (let q = 0; q < 3; q++) {
          const v = colours[o + q] + (y * [0.97, 1, 1.05][q] - colours[o + q]) * by;
          colours[o + q] = v * (1 - cloud * (c === 3 || c > 25 ? 0 : 0.06));
        }
      }
    }
    n.fall = se('fall');
    n.fog *= 1 - 0.22 * cloud - 0.12 * rain;
    n.glow *= 1 - 0.94 * cloud;
    const clear = 1 - cloud;
    const bare = se('bare'),
      bloom = se('flowers');
    const here = mod(travel, LAP),
      wide = (1080 * width) / height;
    const vx = wide * 0.557 + Math.sin(time * 0.13) * 10 + glance(here) * Math.min(150, wide * 0.09),
      camX = Math.sin(time * 0.21) * 0.16;
    const X = (x, z) => vx - (F * (x - camX)) / z,
      Y = (y, z) => HORIZON + (F * (EYE - y)) / z,
      fog = (z) => (1 - Math.exp(-z / n.fog)) * 0.94;
    const night = n.stars,
      sun = [n.sunX - 1070 + vx, n.sunY],
      moonX = vx - 745;

    list.length = 0;
    // clouds and the castle, far enough off to hardly move
    [
      [0.1, 400, 620, 0, 0.85],
      [0.42, 250, 430, 1, 0.6],
      [0.8, 330, 600, 0, 0.6],
      [1.12, 210, 380, 1, 0.5],
    ].forEach(([u, y, w, v, a], k) =>
      put(
        9e3 - k,
        mod(u * wide + cloudRun * (1.6 + k * 0.5) + 400, wide * 1.25 + 600) - 400,
        y + 40,
        w,
        w * 0.45,
        5,
        1,
        { uv: [0, v * 0.5 + 0.02, 1, 0.45], a: a * (1 - 0.8 * cloud), fog: 0.05 },
      ),
    );
    // the castle on its headland, on our side of the river. A speck from the terminal, clear at the houses.
    const ahead = (w) => mod(w - here + 60, LAP) - 60;
    let cx = -999;
    {
      const z = ahead(STOPS.castle),
        seen = z > 6 ? smooth(505, 480, z) : 0;
      if (seen > 0) {
        const k = F / z,
          f = 0.08 + 0.6 * smooth(110, 480, z),
          size = 140 * k;
        cx = X(100, z);
        put(z + 6000, cx, Y(-1.3, z) + size * 0.055, size, size, 6, 2, { a: seen, fog: f });
        for (const [x, w, h, d] of [
          [72, 80, 42, 2],
          [48, 62, 40, 4],
          [27, 28, 20, 6],
        ])
          put(z + d + 6000, X(x, z), Y(-3.4, z), w * k, h * k, 4, 0, { a: seen, fog: f + 0.06, sway: 0.001 });
      }
    }
    // landmarks
    for (const [name, near, far, haze, fogD] of [
      ['hut', -4, 135, 0, n.fog * 1.3],
      ['playground', -30, 125, 0, n.fog * 1.4],
      ['houses', -80, 150, 0, n.fog * 1.5],
      ['terminal', -95, 460, 0.1, 620],
    ]) {
      const z = ahead(STOPS[name]),
        d = z > LAP / 2 ? z - LAP : z;
      if (d < near || d > far) continue;
      list.push({
        z: name === 'terminal' ? 5900 : Math.max(0.6, d + (name === 'playground' ? 28 : name === 'houses' ? 78 : 2.6)),
        thing: things[name],
        ahead: d,
        haze,
        fogD,
        mirror: name === 'terminal',
        a: smooth(far, far * 0.86, d),
      });
      if (name === 'terminal' && n.lamps > 0.02)
        for (let q = 0; q < 7; q++) {
          const lz = d - 20 + q * 27;
          if (lz < 30) continue;
          const k = F / lz,
            on = 0.8 * lift * n.lamps * smooth(420, 330, d);
          put(5890, X(140 - (q % 3) * 8, lz), Y(15 + (q % 2) * 8, lz) + 5 * k, 11 * k, 11 * k, 7, 6, {
            uv: cell(8),
            a: on,
          });
          put(5890, X(108, lz), Y(-3, lz) + 9 * k, 3 * k, 18 * k, 7, 6, { uv: cell(8), a: on * 0.6 });
        }
    }
    // hedges in front of the houses, trees behind them and behind the playground
    for (let q = 0; q < 25; q++) {
      const w = STOPS.houses + 4 + q * 3,
        z = ahead(w);
      if (z < 1.5 || z > 140 || [15, 33, 49, 67].some((g) => Math.abs(4 + q * 3 - g) < 3.4)) continue;
      const k = F / z,
        h = hash(q * 3.1);
      put(z, X(-8.7 - h * 0.5, z), Y(-0.2, z), (3.9 + h) * k, (3.9 + h * 1.2) * k, 4, 0, {
        fog: fog(z),
        a: smooth(1.5, 4, z) * smooth(140, 118, z),
        sway: 0.002,
        seed: q,
      });
    }
    for (let q = 0; q < 14; q++) {
      const far = q > 5,
        w = far ? STOPS.houses - 2 + (q - 6) * 12 : STOPS.playground + 4 + q * 7.5,
        z = ahead(w);
      if (z < 4 || z > 150) continue;
      const k = F / z,
        h = hash(q * 7.7),
        T = TREE * (far ? 1.25 : 1.05);
      put(z + 110, X((far ? -33 : -29) - h * 5, z), Y(-0.3, z), T * k, T * k, q % 4, 0, {
        fog: clamp(fog(z) + 0.08),
        a: smooth(4, 8, z) * smooth(150, 125, z),
        sway: 0.004,
        seed: q,
      });
    }

    const lit = (z) => {
      const q = mod(z + travel - 9 + 8.4, 16.8) - 8.4;
      return n.lamps * (0.14 + 0.6 * Math.exp(-((q / 3.6) ** 2)) * lift);
    }; // how much lamp light falls on someone
    // trees, bushes, lamps and benches repeat for ever down the path
    const GAP = 8.4,
      first = Math.floor(travel / GAP);
    for (let r = first; r < first + 18; r++)
      for (const s of [1, -1]) {
        if (inside(s > 0 ? NO_TREES.left : NO_TREES.right, mod(r * GAP + 4, LAP))) continue;
        const h = hash(r * 2 + (s > 0 ? 0 : 7.7)),
          z = r * GAP + (s > 0 ? 2.4 : 6.2) + (h - 0.5) * 1.2 - travel;
        if (z < 1.1) continue;
        const k = F / z,
          size = TREE * (0.94 + 0.12 * hash(r + s * 3.3)),
          v = Math.floor(hash(r * 5.1 + s) * 4),
          flip = hash(r * 3 + s * 9) > 0.5 && z < 0;
        put(z, X(s * (5.45 + h * 0.3), z), Y(-0.25, z), size * k, size * k, v, 0, {
          uv: flip ? [1, 0, -1, 1] : FULL,
          fog: fog(z),
          a: smooth(1.1, 2.6, z) * smooth(FAR, FAR - 24, z),
          sway: 0.0045 * wind,
          seed: r * 1.3 + s,
        });
        if (bare > 0.35)
          put(z + 0.01, X(s * (5.45 + h * 0.3), z), Y(-0.25, z), size * k, size * k, 13 + (v % 2), 0, {
            fog: fog(z),
            a: smooth(1.1, 2.6, z) * smooth(FAR, FAR - 24, z) * smooth(0.35, 0.6, bare),
            sway: 0.003 * wind,
            seed: r * 1.3 + s,
          });
      }
    for (let r = Math.floor(travel / 6); r < Math.floor(travel / 6) + 22; r++) {
      const z = r * 6 + 3 - travel;
      if (z < 5) continue;
      const w0 = mod(r * 6, LAP),
        back = inside(NO_TREES.right, w0) ? 18 : 0;
      const h = hash(r * 1.9),
        w = 13 * (0.9 + h * 0.35),
        k = F / z;
      put(z + 0.5 + (back ? 105 : 0), X(-18.5 - back - h * 2.5, z), Y(-0.55, z), w * k, w * k, 4, 0, {
        fog: clamp(fog(z) + 0.14),
        a: smooth(5, 9, z) * smooth(130, 105, z),
        sway: 0.002,
        seed: r,
      });
    }
    for (let r = Math.floor(travel / 16.8); r < Math.floor(travel / 16.8) + 8; r++) {
      const z = r * 16.8 + 9 - travel;
      if (z > 1 && z < 125) {
        const k = F / z,
          x = 2.8,
          H = 5.33,
          c7 = cell(7);
        put(z, X(x - 0.75, z), Y(-0.17, z), H * k, H * k, 7, 5, {
          uv: [c7[0] + c7[2], c7[1], -c7[2], c7[3]],
          fog: fog(z) * 0.8,
          a: smooth(1, 2, z),
        });
        const on =
          smooth(0.1 + 0.32 * hash(r * 7), 0.2 + 0.32 * hash(r * 7), n.lamps) *
          (0.72 + 0.28 * n.lamps) *
          smooth(3, 10, z) *
          smooth(125, 100, z) *
          lift;
        if (on > 0.01 && rain > 0.05)
          put(z + 3, X(1.96, z), Y(0, z) + 2.6 * k * 0.5, 1.5 * k, 3.4 * k * Math.min(1, 5 / z + 0.2), 7, 6, {
            uv: cell(8),
            a: on * rain * 0.5,
          }); // on the wet path
        if (on > 0.01) {
          const lx = X(x - 0.84, z),
            p = Math.min(1, 6 / z + 0.35);
          put(z - 0.02, lx, Y(0, z), 5.6 * k, 4.75 * k, 7, 6, { uv: cell(11), a: on * 0.5 });
          put(z - 0.03, lx, Y(4.4, z), 0.62 * k, 0.085 * k, 7, 7, { uv: cell(9), a: on });
          put(z + 4, X(x - 0.95, z), Y(0, z) + 0.9 * k * 0.5 * p, 8.5 * k, 1.8 * k * p, 7, 6, {
            uv: cell(8),
            a: on * 0.6,
          });
        }
      }
      const bz = r * 16.8 + (hash(mod(r, 60)) > 0.5 ? 14 : -200) - travel;
      if (bz > 1.6 && bz < 110 && !inside([[STOPS.hut - 6, STOPS.hut + 8]], mod(bz + travel, LAP))) {
        if (!taken.has(r)) {
          taken.set(r, bz > 60 && night < 0.5 && rain < 0.3 && Math.random() < 0.4 ? outfit() + 1 : 0);
          if (taken.size > 40) taken.delete(taken.keys().next().value);
        }
        const two = taken.get(r),
          S = ((two ? 2.17 : 1.7) * F) / bz;
        put(bz, X(4.7, bz), Y(-0.05, bz), S, S, two ? 11 : 7, two ? 12 : 3, {
          uv: cell(two ? 4 : 6),
          seed: two ? two - 1 : 0,
          fog: fog(bz),
          a: smooth(1.6, 3, bz),
          tint: lit(bz) * 0.5,
        });
      }
    }
    // flowers and fallen leaves
    for (let r = 0; r < 420; r++) {
      const z = mod(hash(r) * 46 - travel, 46) + 1.6,
        lane = Math.floor((travel + z) / 46),
        h = hash(r * 3.7 + lane * 0),
        fallen = r % 2 === 0;
      if (fallen && n.fall < hash(r * 9.1)) continue;
      if (!fallen && hash(r * 6.3) > bloom) continue;
      const x = fallen && r % 4 ? -2.8 + h * 5.6 : h < 0.45 ? 3.1 + h * 11.5 : -3.1 - (h - 0.45) * 19,
        k = F / z,
        d = 0.07 + 0.05 * hash(r * 1.7);
      if (x > 4 && x < 7.8 && Math.abs(mod(z + travel, LAP) - STOPS.hut - 1.4) < 2.4) continue;
      put(z + 0.6, X(x, z), Y(0, z), d * 1.3 * k, d * k * (fallen ? 0.5 : 0.8), 7, 4, {
        uv: cell(fallen ? 10 : 9),
        fog: fog(z),
        a: 0.9 * smooth(47, 38, z) * smooth(1.6, 2.6, z),
        tint: fallen ? r % 3 : r % 3 ? 0 : 2,
        turn: fallen ? h * 0.6 - 0.3 : 0,
      });
    }
    // leaves and petals drifting down through the air
    for (let r = 0; r < 60; r++) {
      if (hash(r * 2.2) > n.fall * (0.75 + 0.35 * music.level) + 0.03) continue;
      const z = mod(hash(r) * 20 - travel * 1.05, 20) + 1.8,
        y = mod(hash(r * 5) * 8 - drift * (0.7 + 0.5 * hash(r * 8)), 8),
        raw = mod(hash(r * 4) * 17 - windRun * (0.7 + 0.6 * hash(r * 3.3)), 17),
        x = raw - 8 + Math.sin(time * 0.7 + r) * 0.55 - lean * 0.35,
        k = Math.min(F / z, 300),
        d = 0.12 + 0.07 * hash(r * 6);
      put(z, X(x, z), Y(y, z), d * k, d * k * (0.35 + 0.5 * Math.abs(Math.sin(time * 1.3 + r))), 7, 4, {
        uv: cell(10),
        a:
          0.85 *
          smooth(1.8, 3, z) *
          smooth(22, 17, z) *
          smooth(0, 0.6, y) *
          smooth(0, 1.5, raw) *
          smooth(17, 15.5, raw),
        tint: r % 3,
        turn: time * (0.4 + hash(r)) + r,
      });
    }

    // and a flurry shaken out of the crowns on every beat, or by a gust when nothing is playing
    const due = beat > 0.9 && pulse !== step ? 1 : !live && Math.random() < dt * (0.5 + 5 * gust) ? 0.3 : 0;
    if (due) pulse = step;
    if (due && n.fall > 0.06)
      for (
        let q = Math.round(due * n.fall * TUNING.flurry * (6 + 8 * gust + 5 * music.bass));
        q > 0 && loose.length < 130;
        q--
      ) {
        const side = Math.random() < 0.5 ? 1 : -1;
        loose.push({
          x: side * (3.2 + Math.random() * 4.6),
          y: 4.2 + Math.random() * 2.4,
          w: travel + 5 + Math.random() ** 1.4 * 26,
          s: Math.random() * 100,
          age: 0,
        });
      }
    for (let q = loose.length - 1; q >= 0; q--) {
      const l = loose[q],
        z = l.w - travel;
      l.age += dt;
      l.y -= dt * (0.55 + 0.5 * hash(l.s) + 1.5 * hit * tempo.hold);
      l.x -= dt * (3.4 * gust + 0.12);
      if (l.y < 0.02 || z < 1.7 || l.age > 9) {
        loose.splice(q, 1);
        continue;
      }
      const k = Math.min(F / z, 320),
        d = 0.13 + 0.07 * hash(l.s * 3),
        x = l.x + Math.sin(l.age * 2.1 + l.s) * 0.3 - lean * 0.18;
      put(z, X(x, z), Y(l.y, z), d * k, d * k * (0.35 + 0.55 * Math.abs(Math.sin(l.age * 2.6 + l.s))), 7, 4, {
        uv: cell(10),
        a: 0.95 * smooth(0, 0.25, l.age) * smooth(1.7, 3, z) * smooth(0, 0.35, l.y),
        fog: fog(z) * 0.7,
        tint: Math.floor(l.s) % 3,
        turn: 0.01 + l.age * (1 + hash(l.s)) + l.s,
      });
    }
    // long soft streaks of air, one set to a bar
    if (blow > 0.3) {
      const t = tempo.hold > 0.4 ? tempo.count / 4 : time / 2.6,
        b0 = Math.floor(t),
        f = t - b0;
      for (let q = 0; q < 6; q++) {
        const h = hash(b0 * 3.1 + q * 7.7),
          z = 5 + 11 * hash(b0 + q * 2.3),
          fq = clamp(f * 1.25 - 0.25 * hash(q * 5.1)),
          k = F / z,
          L = 2.4 + 2.6 * h;
        put(
          z,
          X(0.5 * z * (0.9 - 1.7 * fq) + (h - 0.5) * 3, z),
          Y(1.1 + 3.6 * hash(b0 * 1.7 + q) + 0.25 * Math.sin(fq * 6 + q), z),
          L * k,
          0.022 * k,
          7,
          7,
          {
            uv: cell(9),
            a: 0.2 * smooth(0.3, 0.8, blow) * Math.sin(fq * Math.PI) ** 2 * (1 - 0.35 * night),
            turn: 0.05 * Math.cos(fq * 6 + q) + 0.001,
          },
        );
      }
    }
    // rain: thin soft streaks, a little heavier when the song is
    if (rain > 0.03) {
      const slant = 0.06 + 0.42 * gust - lean * 0.03,
        angle = Math.atan(slant);
      for (let r = 0; r < 210; r++) {
        if (hash(r * 4.4) > rain * (0.5 + 0.5 * Math.max(music.level, live ? 0 : 0.5))) continue;
        const z = 2 + hash(r) * 13,
          fall = hash(r * 5.7) * 9 - rainRun * (7 + 2 * hash(r * 2.9)),
          y = mod(fall, 9) - 0.4,
          x = (hash(r * 8.3 + Math.floor(fall / 9) * 1.7) - 0.5) * 2.4 * z + (y - 2) * slant,
          k = F / z;
        put(z, X(x, z), Y(y, z), Math.max(1.5, 0.014 * k), (0.5 + 0.22 * hit) * k, 7, 7, {
          uv: cell(9),
          a: (0.12 + 0.17 * hit * tempo.hold) * smooth(2, 4, z) * (1 - 0.35 * night),
          turn: angle,
        });
      }
    }
    // people, one lot at a time, suited to the time of day
    if ((nextPasser -= dt) < 0) {
      const now = Math.floor(mod(phase + 0.3, 4)),
        wet = rain > 0.2 || rainTo > 0;
      const kind = nextPerson((k) => PEOPLE[k].when[now] > 0 && !(k === 'dancer' && wet));
      if (kind) send(kind);
      nextPasser = TUNING.passerEvery * (0.65 + Math.random() * 0.7);
    }
    passers = passers.filter((p) => p.z + Math.max(...PEOPLE[p.kind].group.map((q) => q[1])) > 1.2 && p.z < 97);
    for (const p of passers) {
      const w = PEOPLE[p.kind];
      p.z += dt * (w.speed - TUNING.speed);
      p.age += dt;
      if (rainTo > 0 && cloud > 0.4 && p.z > 34) p.wet = true;
      for (const [who, [dx, dz, look, cad]] of w.group.entries()) {
        const z = p.z + dz,
          x = p.x + dx;
        if (z < 1.2) continue;
        const k = F / z,
          a = smooth(1.2, 2.2, z) * smooth(95, 80, z) * smooth(0, 1.2, p.age),
          size = (w.layer === 7 ? 2.13 : 2.17) * k,
          dance = p.kind === 'dancer';
        const f = dance
            ? live
              ? step % 4
              : Math.floor(mod(time * 1.9, 4))
            : Math.floor(
                mod(
                  (tempo.hold > 0.4 && w.steps < 7.5 && !w.wheels
                    ? tempo.count * 2 + (who % 2) * 2
                    : time * w.steps * cad) +
                    dz * 3.1 * (w.steps > 7.5),
                  4,
                ),
              ),
          bounce = dance ? 1 + 0.05 * (live ? beat : Math.abs(Math.sin(time * 6))) : 1;
        put(z + 0.1, X(x, z), Y(0, z) + 0.09 * k, w.shadow * k, 0.2 * k, 7, 9.4, { uv: cell(9), a: a * 0.22 });
        put(
          z,
          X(x + (w.layer === 7 ? Math.sin(time * 2.2) * 0.03 : 0), z),
          Y(-0.06, z),
          size / Math.sqrt(bounce),
          size * bounce,
          p.wet && w.rain ? w.rain[who][0] : look >= 16 ? w.layer + 1 : w.layer,
          12,
          {
            uv: cell((p.wet && w.rain ? w.rain[who][1] : look % 16) + f),
            fog: fog(z),
            a,
            tint: lit(z),
            seed: p.wear[p.kind === 'club' ? 0 : who],
          },
        );
        if (p.wet && w.umbrella?.[who] !== undefined)
          put(z - 0.02, X(x + w.umbrella[who], z), Y(0.9, z), 2.1 * k, 2.1 * k, 7, 12, {
            uv: cell(12),
            fog: fog(z),
            a,
            tint: lit(z),
            seed: p.wear[who] >> 4,
            turn: 0.001 - 0.1 * gust,
          });
        if (p.kind === 'cyclist' && n.lamps > 0.3)
          put(z - 0.01, X(x, z), Y(1.0, z) + 0.45 * k, 1 * k, 1 * k, 7, 7, {
            uv: cell(8),
            a: 0.75 * Math.max(night, n.lamps * 0.5) * smooth(1.2, 3, z),
          });
        if (p.kind === 'racer' && n.lamps > 0.3)
          put(z - 0.01, X(x, z), Y(0.65, z) + 0.2 * k, 0.45 * k, 0.45 * k, 7, 11, {
            uv: cell(8),
            a: n.lamps * smooth(1.2, 3, z),
          });
      }
    }
    // someone at the railing now and then, or a heron below it. Decided while they are still far off.
    for (let q = Math.floor(travel / SPOT); q < Math.floor(travel / SPOT) + 4; q++) {
      const z = q * SPOT + 26 - travel,
        w = mod(z + travel, LAP);
      if (!spots.has(q)) {
        const now = Math.floor(mod(phase + 0.3, 4)),
          open = NO_TREES.left.some(([a, b]) => w > a - 10 && w < b - 20),
          hutBy = Math.abs(w - STOPS.hut) < 12;
        let kind = null;
        if (z > 70 && !hutBy && Math.random() < (open ? 0.75 : 0.45) * (1 - 0.7 * rain)) {
          kind = nextStop((k) => RIVERSIDE[k].when[now] > 0);
        }
        spots.set(q, kind && { kind, wear: outfit(), wet: rain > 0.2 || rainTo > 0 });
        if (spots.size > 30) spots.delete(spots.keys().next().value);
      }
      const it = spots.get(q);
      if (!it || z < 3 || z > 112) continue;
      const k = F / z,
        a = smooth(3, 5, z) * smooth(112, 98, z);
      if (it.kind === 'heron')
        put(4999.5, X(15.8, z), Y(-1.4, z), 3 * k, 3 * k, 11, 3, {
          uv: cell(5 + (Math.sin(time * 0.23 + q * 2) > 0.35 ? 1 : 0)),
          fog: fog(z),
          a,
          tint: lit(z) * 0.2,
        });
      else {
        const c = RIVERSIDE[it.kind].pic,
          S = 4.2 * k;
        put(z, X(7.95, z) - 0.12 * S, Y(0, z) + 0.305 * S, S, S, it.wet ? 17 : 12, 12, {
          uv: [(c % 2) / 2 + 0.003, (c >> 1) / 2 + 0.003, 0.494, 0.494],
          fog: fog(z),
          a,
          tint: lit(z) * 0.4,
          seed: it.wear,
        });
        if (it.kind === 'photo' && night > 0.1)
          put(z - 0.01, X(8.28, z), Y(1.42, z), 0.5 * k, 0.5 * k, 7, 7, { uv: cell(8), a: 0.5 * night * a });
      }
    }
    // a rowing eight coming up the river: backs to us, cox at the far end
    if (!crew && (nextCrew -= dt) < 0 && here > 45 && here < 820) crew = { z: 120 };
    if (crew) {
      crew.go = (crew.go ?? 0) + dt * (tempo.hold > 0.4 ? Math.PI / 2 / tempo.gap : 2.6);
      const stroke = crew.go,
        pull = Math.sin(stroke);
      crew.z -= dt * (TUNING.speed + 2.6 + 0.7 * pull);
      if (crew.z < -8) {
        crew = null;
        nextCrew = TUNING.crewEvery * (0.6 + Math.random() * 0.8);
      } else {
        for (let q = 0; q < 100; q++) {
          const z = crew.z - 2.6 + q * 0.16;
          if (z < 3) continue;
          const k = F / z,
            w = 0.74 * Math.min(1, 0.12 + q / 21);
          put(z + 5000.05, X(19, z), Y(-1.36, z), w * k, 0.34 * k, 7, 3, {
            uv: cell(9),
            fog: fog(z),
            a: smooth(3, 6, z) * smooth(125, 100, z),
          });
        }
        for (let r = 0; r < 9; r++) {
          const z = crew.z + r * 1.35;
          if (z < 3) continue;
          const k = F / z,
            x = 19,
            a = smooth(3, 6, z) * smooth(125, 100, z),
            y = -1.32;
          put(z + 5000, X(x, z), Y(y, z), 1.7 * k, 1.7 * k * (1 + 0.05 * pull), 7, 3, { uv: cell(4), fog: fog(z), a });
          if (r < 8) {
            const s = r % 2 ? 1 : -1,
              L = 3.3 * (0.86 + 0.14 * Math.cos(stroke));
            put(
              z + 5000.01,
              X(x, z) + s * L * 0.5 * k,
              Y(y - 1.15 + (Math.cos(stroke) > 0 ? 0.14 : 0), z),
              L * k * s,
              3.3 * k,
              7,
              3,
              { uv: cell(5), fog: fog(z), a, turn: 0 },
            );
          }
        }
      }
    }

    list.push({ z: 4999, thing: 'rail' });
    list.sort((a, b) => b.z - a.z);
    // sunlight spilling over everything
    put(0, sun[0], sun[1] + 1000, 2100, 2100, 7, 10, { uv: cell(8), a: 0.2 * swell * n.glow * (1 - night) });
    const runs = [];
    count = 0; // flat paintings go in batches, broken where a solid thing comes between
    for (const e of list) {
      if (e.thing) {
        runs.push(e, { from: count, n: 0 });
        continue;
      }
      if (count >= MAX) break;
      if (!runs.length) runs.push({ from: 0, n: 0 });
      data.set(
        [e.x, e.y, e.w, e.h, ...e.uv, e.layer, e.kind, e.fog, e.a, e.sway, e.turn, e.tint, e.seed],
        count++ * 16,
      );
      runs[runs.length - 1].n++;
    }

    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(back.p);
    gl.bindVertexArray(empty);
    let u = back.u;
    gl.uniform3fv(u.C, colours);
    gl.uniform1f(u.time, time % 36000);
    gl.uniform2f(u.res, width, height);
    gl.uniform1f(u.vx, vx);
    gl.uniform1f(u.travel, travel % 104000);
    gl.uniform1f(u.camX, camX);
    gl.uniform4f(u.sun, sun[0], sun[1], smooth(700, 640, sun[1]), n.glow * swell * smooth(760, 600, sun[1]));
    gl.uniform4f(u.moon, moonX, 215, night * clear, night * clear * swell);
    gl.uniform1f(u.treble, Math.min(1, TUNING.glint * music.treble + 0.45 * gust));
    gl.uniform1f(u.wet, rain);
    gl.uniform1f(u.over, cloud);
    gl.uniform1f(u.ring, tempo.hold > 0.3 ? tempo.count / 2 : time * 0.9);
    gl.uniform1f(u.lean, lean * 0.017 * TUNING.sway - push);
    gl.uniform1f(u.sync, tempo.hold > 0.3 ? 1 : 0);
    gl.uniform1f(u.stars, night * clear * clear);
    gl.uniform1f(u.fog, n.fog);
    gl.uniform1f(u.castleX, cx);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(stand.p);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 16);
    u = stand.u;
    gl.uniform3fv(u.C, colours);
    gl.uniform1f(u.time, time % 36000);
    gl.uniform2f(u.res, width, height);
    gl.uniform1f(u.lamps, n.lamps);
    gl.uniform2f(u.groove, lean * 0.017 * TUNING.sway + push, hit * tempo.hold * TUNING.shake);
    gl.uniform1f(u.hit, hit * TUNING.shake * smooth(0, 0.3, music.level) + 0.7 * gust);
    gl.uniform1f(u.bare, bare);
    gl.useProgram(firm.p);
    u = firm.u;
    gl.uniform3fv(u.C, colours);
    gl.uniform1f(u.time, time % 36000);
    gl.uniform2f(u.res, width, height);
    gl.uniform1f(u.vx, vx);
    gl.uniform1f(u.camX, camX);
    gl.uniform1f(u.lamps, n.lamps * lift);
    for (const e of runs) {
      if (e.thing === 'rail') {
        const w = rail.u;
        gl.useProgram(rail.p);
        gl.bindVertexArray(empty);
        gl.uniform3fv(w.C, colours);
        gl.uniform2f(w.res, width, height);
        gl.uniform1f(w.vx, vx);
        gl.uniform1f(w.travel, travel % 104000);
        gl.uniform1f(w.camX, camX);
        gl.uniform1f(w.fog, n.fog);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3);
        continue;
      }
      if (e.thing) {
        gl.useProgram(firm.p);
        gl.bindVertexArray(e.thing.a);
        gl.uniform1f(u.ahead, e.ahead);
        gl.uniform1f(u.haze, e.haze);
        gl.uniform1f(u.fogD, e.fogD);
        gl.uniform1f(u.opacity, e.a);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        for (const m of e.mirror ? [1, 0] : [0]) {
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.uniform1f(u.mirror, m);
          gl.drawArrays(gl.TRIANGLES, 0, e.thing.n);
        }
        gl.disable(gl.DEPTH_TEST);
        continue;
      }
      if (!e.n) continue;
      gl.useProgram(stand.p);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let q = 0; q < 4; q++) gl.vertexAttribPointer(q, 4, gl.FLOAT, false, 64, e.from * 64 + q * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, e.n);
    }
  }
  // Which one is showing, counting a change as made once it is well under way.
  const nearest = (value) => Math.floor(mod(value + 0.2, 4));
  return {
    name: 'The Marina',
    resize(w, h) {
      if (width !== w || height !== h) [canvas.width, canvas.height] = [width, height] = [w, h];
    },
    draw,
    next() {
      jump = (nearest(jump ?? phase) + 1) % 4;
    }, // the next time of day
    season() {
      seasonTo = (nearest(seasonTo ?? year) + 1) % 4;
    }, // the next season
    label: () =>
      [
        SEASONS[nearest(year)].name,
        TIMES[nearest(phase)].name,
        ...(rain > 0.1 ? ['rain'] : []),
        ...(blow > 0.3 ? ['wind'] : []),
      ].join(', '),
  };
}
