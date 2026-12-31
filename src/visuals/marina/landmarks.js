// The landmarks: solid things with flat painted sides, built once as lists of triangles.
// x is metres to the left, y is up, z is metres along the path. The house fronts are made up.
import { clamp, rgb, rnd, setSeed, tone } from './helpers.js';

function solid() {
  const v = [];
  const quad = (p, c, o = {}) => {
    const col = typeof c === 'string' ? rgb(c) : c,
      uv = o.uv || [
        [-1, 0],
        [-1, 0],
        [-1, 0],
        [-1, 0],
      ];
    for (const i of p.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      const lift = o.flat ? 1 : 0.94 + 0.1 * clamp(p[i][1] / 6);
      v.push(...p[i], ...col.map((q) => q * lift), o.a ? o.a[i] : 1, o.glow || 0, ...uv[i]);
    }
  };
  const box = (x0, x1, y0, y1, z0, z1, c, o) => {
    // sides that can be seen: near end, left, right, top
    quad(
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      tone(c, 0.2),
      o,
    );
    quad(
      [
        [x1, y0, z0],
        [x1, y0, z1],
        [x1, y1, z1],
        [x1, y1, z0],
      ],
      tone(c, 0.02),
      o,
    );
    quad(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      tone(c, 0.3),
      o,
    );
    quad(
      [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      tone(c, 0.12, '#fff3dc'),
      o,
    );
  };
  const beam = (a, b, t, c) => {
    const d = b.map((q, i) => q - a[i]),
      m = Math.hypot(...d) || 1,
      n = d.map((q) => q / m),
      s = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let p = [n[1] * s[2] - n[2] * s[1], n[2] * s[0] - n[0] * s[2], n[0] * s[1] - n[1] * s[0]];
    const l = Math.hypot(...p);
    p = p.map((q) => ((q / l) * t) / 2);
    const r = [n[1] * p[2] - n[2] * p[1], n[2] * p[0] - n[0] * p[2], n[0] * p[1] - n[1] * p[0]];
    const k = [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ].map(([i, j]) => p.map((q, e) => q * i + r[e] * j));
    const add = (q, w) => q.map((e, i) => e + w[i]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad([add(a, k[i]), add(a, k[j]), add(b, k[j]), add(b, k[i])], tone(c, [0.05, 0.25, 0.3, 0.12][i]));
    }
  };
  const patch = (x, z, rx, rz, c, y = 0.02) => {
    for (let i = 0; i < 28; i++) {
      const p = (q, r) => {
        const a = (q / 28) * 6.2832,
          w = r * (1 + 0.06 * Math.sin(a * 3) + 0.05 * Math.sin(a * 5 + 1));
        return [x + Math.cos(a) * rx * w, y, z + Math.sin(a) * rz * w];
      };
      quad([[x, y, z], p(i, 0.9), p(i + 1, 0.9)], c, { flat: 1 });
      quad([p(i, 0.9), p(i, 1), p(i + 1, 1), p(i + 1, 0.9)], c, { flat: 1, a: [1, 0, 0, 1] });
    }
  };
  return { v, quad, box, beam, patch };
}

export function hut() {
  // on the river bank, open on the path side
  const s = solid(),
    x0 = 4.5,
    x1 = 7.3,
    z1 = 2.8,
    h = 2.2,
    wall = '#6fa9c4',
    roof = '#5a5878';
  s.quad(
    [
      [x0, 0, 0],
      [x0, 0, z1],
      [x0, h, z1],
      [x0, h, 0],
    ],
    tone(wall, 0.3),
  );
  s.quad(
    [
      [x0 - 0.02, 0.02, 0.5],
      [x0 - 0.02, 0.02, z1 - 0.4],
      [x0 - 0.02, h - 0.2, z1 - 0.4],
      [x0 - 0.02, h - 0.2, 0.5],
    ],
    '#4a4568',
    { glow: 0.35 },
  );
  s.quad(
    [
      [x0 - 0.04, 0.42, 0.55],
      [x0 - 0.04, 0.42, z1 - 0.45],
      [x0 - 0.04, 0.55, z1 - 0.45],
      [x0 - 0.04, 0.55, 0.55],
    ],
    '#c99a70',
  );
  s.quad(
    [
      [x1, 0, 0],
      [x0, 0, 0],
      [x0, h, 0],
      [x1, h, 0],
    ],
    '#ffffff',
    {
      flat: 1,
      uv: [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    },
  );
  const N = 9,
    o = 0.45,
    m = z1 / 2,
    y = (t) => h - 0.05 + 1.2 * Math.pow(t, 1.7),
    L = (t) => [x1 + o - t * (o + 0.7), x0 - o + t * (o + 0.7), -o + t * (o + m), z1 + o - t * (o + m)];
  for (let i = 0; i < N; i++) {
    const t = i / N,
      u = (i + 1) / N,
      [a, b, c, d] = L(t),
      [e, f, g, k] = L(u);
    s.quad(
      [
        [a, y(t), c],
        [b, y(t), c],
        [f, y(u), g],
        [e, y(u), g],
      ],
      tone(roof, 0.1 - 0.012 * i, '#8f8cab'),
    );
    s.quad(
      [
        [b, y(t), c],
        [b, y(t), d],
        [f, y(u), k],
        [f, y(u), g],
      ],
      tone(roof, 0.2, '#3e3a5c'),
    );
  }
  s.box(x0 - o, x1 + o, h - 0.13, h - 0.04, -o, z1 + o, '#4a4766');
  return s.v;
}

export function playground() {
  // set back on the right: timber, rope, a lookout and swings
  const s = solid(),
    T = '#dcb078',
    D = '#c1905f',
    rope = '#f3e8d2',
    red = '#d9776c';
  s.patch(-17, 21, 9.6, 7.6, '#c39a80');
  s.patch(-8.2, 15.4, 6, 1.1, '#ecd9bf', 0.03);
  const top = [],
    foot = [];
  for (let i = 0; i < 7; i++) {
    const x = -12 - i * 1.4,
      z = 26 - Math.sin((i / 6) * 3.1) * 1.6;
    foot.push([x, 0, z]);
    top.push([x + [0.3, -0.25, -0.5, 0.35, -0.4, -0.7, 0.2][i], [3, 2.4, 3.2, 2.6, 3.4, 2.5, 2.9][i], z]);
    s.beam(foot[i], top[i], 0.2, T);
    if (i)
      for (const y of [0.7, 1.2, 1.7])
        s.beam([foot[i - 1][0], y, foot[i - 1][2]], [foot[i][0], y, foot[i][2]], 0.05, rope);
  }
  const c = [-12.6, 3.5, 18.5],
    legs = [
      [-1.5, 0.9],
      [1.4, 1],
      [-0.5, 1.5],
      [1.5, -0.8],
      [-1.4, -0.9],
      [0.2, -1.4],
    ];
  for (const [a, b] of legs)
    s.beam([c[0] + a, 0, c[2] + b], [c[0] - a * 0.18, 3.5, c[2] - b * 0.15], 0.17, b > 0 ? D : T);
  for (let r = 1; r < 5; r++) {
    const t = r / 5.4,
      q = [
        [-1.5, 0.9],
        [-1.4, -0.9],
        [0.2, -1.4],
        [1.5, -0.8],
      ].map(([a, b]) => [c[0] + a * (1 - t), 3.5 * t, c[2] + b * (1 - t)]);
    for (let i = 0; i < 3; i++) s.beam(q[i], q[i + 1], 0.06, red);
  }
  s.beam([-16, 0, 14.6], [-16, 2.6, 14.6], 0.2, T);
  s.beam([-19.6, 0, 14.6], [-19.6, 2.6, 14.6], 0.2, T);
  s.beam([-15.8, 2.6, 14.6], [-19.8, 2.6, 14.6], 0.2, T);
  for (const x of [-17, -18.6]) {
    for (const d of [-0.25, 0.25]) s.beam([x + d, 2.55, 14.6], [x + d, 0.55, 14.6], 0.04, '#7a7490');
    s.box(x - 0.33, x + 0.33, 0.5, 0.58, 14.45, 14.75, red);
  }
  const X = -22,
    Z = 23;
  for (const [a, b] of [
    [-1.2, 1.2],
    [1.2, 1.2],
    [-1.2, -1],
    [1.2, -1],
  ])
    s.beam([X + a * 1.15, 0, Z + b], [X + a, 2.3, Z + b * 0.9], 0.2, b > 0 ? D : T);
  s.box(X - 1.5, X + 1.5, 2.2, 2.45, Z - 1.2, Z + 1.3, D);
  s.box(X - 1.25, X + 1.25, 2.45, 4.1, Z - 1, Z + 1.1, '#d2a56c');
  s.quad(
    [
      [X - 0.4, 3, Z - 1.03],
      [X + 0.4, 3, Z - 1.03],
      [X + 0.4, 3.65, Z - 1.03],
      [X - 0.4, 3.65, Z - 1.03],
    ],
    '#5a4a62',
  );
  const e = [
      [X - 1.7, 4, Z - 1.4],
      [X + 1.7, 4, Z - 1.4],
      [X + 1.7, 4, Z + 1.5],
      [X - 1.7, 4, Z + 1.5],
    ],
    p = [X, 5.5, Z];
  s.quad([e[0], e[1], p], '#dcb676');
  s.quad([e[1], e[2], p], '#efcd8e');
  s.quad([e[3], e[0], p], '#b98f62');
  for (const d of [0, 0.7]) s.beam([X + 3.3 + d, 0, Z - 1.2], [X + 1.4 + d * 0.4, 2.4, Z - 1.2], 0.11, D);
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    s.beam([X + 3.3 - 1.9 * t, 2.4 * t, Z - 1.25], [X + 4 - 2.32 * t, 2.4 * t, Z - 1.25], 0.08, T);
  }
  return s.v;
}

export function terminal() {
  // across the river: two cranes with their booms up, a ship, stacked boxes
  const s = solid(),
    W = -1.3,
    Q = 1.1,
    box = ['#d58a80', '#7fa6cf', '#e8bd80', '#8dbda4', '#e9e3d8', '#ab8bb4'];
  s.box(113, 240, W, Q, -40, 160, '#a59da8');
  s.box(112.6, 113, W, Q + 0.2, -40, 160, '#7c7690');
  setSeed(44);
  for (let z = -30; z < 145; z += 13)
    for (let c = 0; c < 2; c++)
      for (let l = 0; l < 3; l++)
        if (rnd() < 0.86 - l * 0.26)
          s.box(146 + c * 9, 154 + c * 9, Q + l * 2.6, Q + l * 2.6 + 2.5, z, z + 12, box[Math.floor(rnd() * 6)]);
  const crane = (z, q, k) => {
    const d = tone(q, 0.1)
        .map((e) =>
          Math.round(e * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join(''),
      D = '#' + d,
      h = 27 * k,
      f = 116,
      b = 134;
    for (const w of [0, 16]) {
      s.beam([f, Q, z + w], [f, h + 1, z + w], 1.8, q);
      s.beam([b, Q, z + w], [b, h, z + w], 1.8, D);
      s.beam([f, 11, z + w], [b, 11, z + w], 1.5, q);
      s.beam([f, 11, z + w], [b, h, z + w], 0.9, D);
    }
    for (const w of [2.5, 13.5]) {
      s.beam([f - 1, h, z + w], [b + 18, h, z + w], 1.5, q);
      s.beam([f - 2, h, z + w], [f - 12, h + 32 * k, z + w], 1.3, q);
      s.beam([f + 1, h, z + w], [f + 2, h + 18 * k, z + w], 1.3, D);
      s.beam([f + 2, h + 18 * k, z + w], [b + 14, h, z + w], 0.7, D);
      s.beam([f + 2, h + 18 * k, z + w], [f - 8, h + 20 * k, z + w], 0.6, D);
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 9,
        u = (i + 1) / 9;
      s.beam(
        [f - 2 - 10 * t, h + 32 * k * t, z + (i % 2 ? 2.5 : 13.5)],
        [f - 2 - 10 * u, h + 32 * k * u, z + (i % 2 ? 13.5 : 2.5)],
        0.5,
        q,
      );
    }
    for (const x of [f, b]) {
      s.beam([x, h, z], [x, h, z + 16], 1.5, q);
      s.beam([x, 11, z], [x, 11, z + 16], 1.2, D);
    }
    s.beam([f + 2, h + 18 * k, z + 2.5], [f + 2, h + 18 * k, z + 13.5], 1, q);
    s.box(b + 2, b + 13, h + 1, h + 5.5, z + 3, z + 13, '#f2ece2');
    s.box(f + 6, f + 9, h - 6, h - 2.5, z + 6, z + 10, '#f0cf86', { glow: 0.8 });
  };
  crane(30, '#6f9fd8', 1);
  crane(138, '#dcb98a', 0.92);
  for (let q = 0; q < 7; q++)
    s.beam([140 - (q % 3) * 8, Q, -20 + q * 27], [140 - (q % 3) * 8, 15 + (q % 2) * 8, -20 + q * 27], 0.45, '#8f8aa6');
  // the ship, stern towards us. No names on it.
  const a = 97,
    b = 110,
    z0 = 52,
    z1 = 128,
    zb = 141,
    m = (a + b) / 2,
    hull = (y0, y1, c) => {
      s.quad(
        [
          [a, y0, z0],
          [b, y0, z0],
          [b, y1, z0],
          [a, y1, z0],
        ],
        tone(c, 0.16),
      );
      s.quad(
        [
          [a, y0, z0],
          [a, y0, z1],
          [a, y1, z1],
          [a, y1, z0],
        ],
        tone(c, 0.04),
      );
      s.quad(
        [
          [a, y0, z1],
          [m, y0, zb - 3],
          [m, y1, zb],
          [a, y1, z1],
        ],
        tone(c, 0.1),
      );
    };
  hull(W, 0.6, '#d07f7c');
  hull(0.6, 6, '#6d8fd2');
  hull(6, 6.5, '#f6f0e6');
  s.quad(
    [
      [a, 6, z0],
      [b, 6, z0],
      [b, 6, z1],
      [a, 6, z1],
    ],
    '#8a88a0',
  );
  s.box(a + 0.8, b - 0.8, 6, 17, z0 + 3, z0 + 13, '#f7f1e8');
  s.box(a, b, 17, 19.4, z0 + 3, z0 + 11, '#fffaf0');
  s.box(a + 3, b - 3, 19.4, 23.5, z0 + 6, z0 + 10, '#6d8fd2');
  s.quad(
    [
      [a + 0.4, 17.7, z0 + 2.95],
      [b - 0.4, 17.7, z0 + 2.95],
      [b - 0.4, 18.8, z0 + 2.95],
      [a + 0.4, 18.8, z0 + 2.95],
    ],
    '#62708f',
    { glow: 1 },
  );
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 4; i++)
      s.quad(
        [
          [a + 2 + i * 2.6, 8.4 + j * 3, z0 + 2.95],
          [a + 3.2 + i * 2.6, 8.4 + j * 3, z0 + 2.95],
          [a + 3.2 + i * 2.6, 9.6 + j * 3, z0 + 2.95],
          [a + 2 + i * 2.6, 9.6 + j * 3, z0 + 2.95],
        ],
        '#7d8db0',
        { glow: (i + j) % 3 ? 1 : 0 },
      );
    for (let i = 0; i < 3; i++)
      s.quad(
        [
          [a + 0.75, 8.4 + j * 3, z0 + 5 + i * 2.6],
          [a + 0.75, 8.4 + j * 3, z0 + 6.2 + i * 2.6],
          [a + 0.75, 9.6 + j * 3, z0 + 6.2 + i * 2.6],
          [a + 0.75, 9.6 + j * 3, z0 + 5 + i * 2.6],
        ],
        '#7d8db0',
        { glow: (i + j) % 2 },
      );
  }
  for (let i = 0; i < 5; i++)
    for (let l = 0; l < 2; l++)
      if (l === 0 || i % 3 !== 2)
        s.box(
          a + 0.6,
          b - 0.6,
          6.2 + l * 2.7,
          8.8 + l * 2.7,
          z0 + 16 + i * 12,
          z0 + 27 + i * 12,
          box[(i * 5 + l * 2) % 6],
        );
  return s.v;
}

export function houses() {
  // four different ones, set back on the right
  const s = solid();
  let X = -15.5;
  const frame = '#fdf7ec',
    glass = '#8fb0c6';
  const f = (a, b, y0, y1, c, off = 0, o) =>
      s.quad(
        [
          [X + off, y0, a],
          [X + off, y0, b],
          [X + off, y1, b],
          [X + off, y1, a],
        ],
        c,
        o,
      ),
    e = (z, a, b, y0, y1, c, o) =>
      s.quad(
        [
          [X + a, y0, z],
          [X + b, y0, z],
          [X + b, y1, z],
          [X + a, y1, z],
        ],
        c,
        o,
      ),
    poly = (p, c) =>
      s.quad(
        p.map(([x, y, z]) => [X + x, y, z]),
        c,
      );
  const win = (a, b, y0, y1, n = 2, off = 0.04, fr = frame, lit = 1) => {
      f(a, b, y0, y1, fr, off);
      const w = (b - a - 0.14) / n;
      for (let i = 0; i < n; i++)
        f(a + 0.12 + i * w, a + 0.02 + (i + 1) * w, y0 + 0.12, y1 - 0.12, glass, off + 0.03, { glow: lit });
    },
    end = (z, a, b, y0, y1, lit = 1) => {
      e(z - 0.04, a, b, y0, y1, tone(frame, 0.2));
      e(z - 0.08, a - 0.12, b + 0.12, y0 + 0.12, y1 - 0.12, tone(glass, 0.3), { glow: lit });
    };
  const chimney = (x, z, y0, y1, c) => {
    s.box(X + x - 0.5, X + x + 0.5, y0, y1, z - 0.5, z + 0.5, c);
    s.box(X + x - 0.62, X + x + 0.62, y1, y1 + 0.3, z - 0.62, z + 0.62, '#dccab4');
    for (const d of [-0.25, 0.25]) s.beam([X + x + d, y1 + 0.3, z], [X + x + d, y1 + 0.9, z], 0.25, '#d99a7c');
  };
  const rake = (z, u, y0, y1, off, c, w = 0.28) => {
    for (const d of [-1, 1]) s.beam([X + off, y0, z + d * u], [X + off, y1, z], w, c);
  };
  {
    const a = 11.5,
      b = 24,
      m = 17.2;
    e(a, 0, -8, 0, 5.4, tone('#f3e9d0', 0.22));
    end(a, -2, -3.8, 3.3, 4.7);
    f(a, m, 0, 5.4, '#f6ecd4');
    f(m, b, 0, 5.5, '#b98a6c');
    f(18, 21.4, 0.1, 5.2, '#6d8580', 0.05);
    win(18.1, 21.3, 2.6, 5.05, 2, 0.08, '#6d8580');
    win(18.1, 21.3, 0.2, 2.4, 2, 0.08, '#6d8580', 0);
    win(12.8, 14.7, 3.5, 4.9, 1, 0.04, '#75877f');
    win(15.4, 16.4, 3.5, 4.9, 1, 0.04, '#75877f', 0);
    win(22.1, 23.4, 3.6, 4.8, 1, 0.04, '#6d8580');
    win(12.8, 14.7, 0.9, 2.3, 1, 0.04, '#75877f');
    poly(
      [
        [0.9, 5.4, a - 0.5],
        [0.9, 5.4, b + 0.5],
        [-8.4, 7.9, b + 0.5],
        [-8.4, 7.9, a - 0.5],
      ],
      '#dfe4e2',
    );
    poly(
      [
        [-8.4, 5.3, a - 0.45],
        [0.9, 5.35, a - 0.45],
        [-8.4, 7.9, a - 0.45],
      ],
      tone('#e8dcc4', 0.25),
    );
    f(a - 0.5, b + 0.5, 5.12, 5.42, '#7a8a86', 0.92);
  } // modern, timber and cream
  {
    const a = 28.5,
      b = 38.5,
      m = 33.5,
      h = 6.1,
      t = 11,
      br = '#d08e78',
      wh = '#fbf5ea';
    e(a, 0, -12, 0, 2.9, tone(br, 0.24));
    e(a, 0, -12, 2.9, h, tone(wh, 0.18));
    for (const u of [-2, -5, -8.5]) {
      end(a, u, u - 1, 3.8, 5.4, u < -4 ? 0 : 1);
      end(a, u, u - 1, 0.9, 2.3);
    }
    f(a, b, 0, 2.9, br);
    f(a, b, 2.9, h, wh);
    poly(
      [
        [0, h, a],
        [0, h, b],
        [0, t, m],
      ],
      '#f8f1e4',
    );
    poly(
      [
        [0.5, h - 0.3, a - 0.55],
        [-12, h - 0.3, a - 0.55],
        [-12, t, m],
        [0.5, t + 0.1, m],
      ],
      tone('#b3aec0', 0.15),
    );
    chimney(-5, m - 2, 8.6, 12.6, '#efe6da');
    win(29.5, 30.7, 3.7, 5.3, 1);
    win(32.5, 34.7, 3.7, 5.3, 3);
    win(36.3, 37.5, 3.7, 5.3, 1, 0.04, frame, 0);
    win(29.5, 30.7, 0.7, 2.4, 1, 0.04, frame, 0);
    win(32.4, 34.8, 0.6, 2.4, 3);
    win(36.3, 37.5, 0.7, 2.4, 1);
    win(32.3, 34.7, 7, 8.6, 3);
    rake(m, 5.5, h - 0.35, t + 0.1, 0.5, '#fffaf0');
  } // white over red brick
  X = -13.8;
  {
    const a = 43,
      b = 57,
      h = 6.2,
      br = '#cf8d78',
      oc = '#e0b57e',
      tb = '#8796ad';
    e(a, 0, -9, 0, 2.8, tone(br, 0.24));
    e(a, 0, -9, 2.8, h, tone(oc, 0.24));
    end(a, -3, -4.4, 3.6, 5.2);
    f(a, b, 0, 2.8, br);
    f(a, b, 2.8, h, oc);
    poly(
      [
        [0.4, h - 0.2, a - 0.4],
        [0.4, h - 0.2, b + 0.4],
        [-4.5, 9.6, b + 0.4],
        [-4.5, 9.6, a - 0.4],
      ],
      '#aaa0b4',
    );
    poly(
      [
        [-9.4, h - 0.2, a - 0.4],
        [0.4, h - 0.2, a - 0.4],
        [-4.5, 9.6, a - 0.4],
      ],
      tone(oc, 0.32),
    );
    chimney(-3, 50, 8, 12.4, br);
    for (const m of [47.4, 52.6]) {
      const w = 2.5,
        B = 1.2,
        u = 3.2,
        t = 11.2;
      e(m - w, B, 0, 0, 2.8, tone(br, 0.26));
      e(m - w, B, 0, 2.8, h, tone(oc, 0.26));
      f(m - w, m + w, 0, 2.8, br, B);
      f(m - w, m + w, 2.8, 3.5, '#cfc6bd', B);
      f(m - w, m + w, 3.5, h, '#e7bf88', B);
      win(m - 1.3, m + 1.3, 3.8, 5.6, 3, B + 0.04);
      win(m - 1.3, m + 1.3, 0.6, 2.4, 3, B + 0.04, frame, m > 50 ? 1 : 0);
      poly(
        [
          [B + 0.6, h - 0.1, m - u],
          [-4, h - 0.1, m - u],
          [-4, t, m],
          [B + 0.6, t, m],
        ],
        tone('#aaa0b4', 0.16),
      );
      poly(
        [
          [B + 0.3, h, m - u],
          [B + 0.3, h, m + u],
          [B + 0.3, t - 0.2, m],
        ],
        '#fbf4e8',
      );
      for (const [p, y0, q, y1] of [
        [-u, h, u, h],
        [-2.2, 7.5, 2.2, 7.5],
        [-1.2, 9.1, 1.2, 9.1],
        [-1.9, h, -1.9, 8],
        [-0.9, h, -0.9, 9.1],
        [0.9, h, 0.9, 9.1],
        [1.9, h, 1.9, 8],
      ])
        s.beam([X + B + 0.35, y0, m + p], [X + B + 0.35, y1, m + q], 0.18, tb);
      win(m - 0.7, m + 0.7, 7.65, 8.95, 2, B + 0.4);
      rake(m, u + 0.15, h - 0.35, t + 0.05, B + 0.6, tb, 0.34);
    }
  } // brick and ochre, twin gables
  X = -13;
  {
    const a = 61,
      b = 75,
      h = 5.8,
      q = '#d6bda2',
      t = 9.2;
    e(a, 0, -10, 0, h, tone(q, 0.24));
    for (const u of [-2.5, -6]) for (const y of [1, 3.6]) end(a, u, u - 1.3, y, y + 1.4, y > 2 ? 1 : 0);
    f(a, b, 0, h, q);
    poly(
      [
        [0.5, h - 0.1, a - 0.5],
        [-10.5, h - 0.1, a - 0.5],
        [-6.4, t, a + 3.6],
        [-4, t, a + 3.6],
      ],
      tone('#aca2ac', 0.24),
    );
    poly(
      [
        [0.5, h - 0.1, a - 0.5],
        [0.5, h - 0.1, b + 0.5],
        [-4, t, b - 3.6],
        [-4, t, a + 3.6],
      ],
      '#b3a8ae',
    );
    chimney(-3.4, a + 4, 7.2, 11.8, '#bda793');
    chimney(-5, b - 2, 7, 11.6, '#bda793');
    f(66.5, 69.5, 3, 5.3, '#8d7c8c', 0.03, { glow: 0.5 });
    f(66.5, 69.5, 3, 3.8, frame, 0.06);
    f(67, 69, 0, 2.4, '#8d7c8c', 0.03, { glow: 0.5 });
    for (const c of [64, 72]) {
      const B = 1,
        w = 1.9;
      e(c - w, B, 0, 0, h, tone(q, 0.26));
      f(c - w, c + w, 0, h, '#e2ccb2', B);
      win(c - 1.5, c + 1.5, 0.9, 2.5, 4, B + 0.04);
      win(c - 1.5, c + 1.5, 3.5, 5.1, 4, B + 0.04, frame, c > 70 ? 1 : 0);
      poly(
        [
          [B + 0.3, h - 0.2, c - 2.3],
          [-2, h, c - 2.3],
          [-2, 8, c],
          [B + 0.3, 8, c],
        ],
        tone('#aca2ac', 0.2),
      );
      poly(
        [
          [B + 0.05, h, c - w],
          [B + 0.05, h, c + w],
          [B + 0.05, 7.9, c],
        ],
        '#f8f0e2',
      );
      for (const d of [-0.9, 0, 0.9])
        s.beam([X + B + 0.1, h, c + d], [X + B + 0.1, h + 2 * (1 - Math.abs(d) / 1.9), c + d], 0.14, '#8b7a88');
      rake(c, 2.25, h - 0.25, 8, B + 0.32, '#8b7a88', 0.24);
    }
  } // brown, hipped roof
  // garden walls, gate pillars and a path in to each house
  const g = [15, 33, 49, 67],
    wall = [
      ['#bdb1aa', 1.2],
      ['#f3ece0', 0.75],
      ['#eadfce', 0.5],
      ['#cabfae', 0.6],
    ],
    ends = [4, 26, 41, 59, 79];
  g.forEach((z, i) => {
    const [c, h] = wall[i];
    for (const [p, q] of [
      [ends[i], z - 2.2],
      [z + 2.2, ends[i + 1] - 0.2],
    ])
      for (let w = p; w < q; w += 4) s.box(-8, -7.6, 0, h, w, Math.min(w + 4, q), c);
    for (const d of [-2.3, 2.3]) {
      s.box(-8.15, -7.45, 0, 1.75, z + d - 0.35, z + d + 0.35, ['#c6b9ac', '#d08e78', '#e6ddd0', '#c0b4a6'][i]);
      s.box(-8.25, -7.35, 1.75, 1.93, z + d - 0.45, z + d + 0.45, '#efe6d6');
    }
    s.quad(
      [
        [-3, 0.02, z - 1.8],
        [-14, 0.02, z - 1.8],
        [-14, 0.02, z + 1.8],
        [-3, 0.02, z + 1.8],
      ],
      '#ecdcc6',
      { flat: 1 },
    );
  });
  return s.v;
}
