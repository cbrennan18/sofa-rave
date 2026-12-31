// Everything flat, painted once with a 2D canvas when the visual starts.
import { K1, K2 } from './colours.js';
import { R, SIZE, clamp, rnd, setSeed, tone8 } from './helpers.js';

// Trees, bushes, clouds and the castle are painted as shades (red) and materials (green),
// so one painting can take on any time of day.
function sheet(paint) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  paint(g);
  return c;
}
// The same, softened once at the end. Softening every stroke takes seconds.
const soften = (blur, paint) => {
  const sharp = sheet(paint);
  return sheet((g) => {
    g.filter = `blur(${blur}px)`;
    g.drawImage(sharp, 0, 0);
  });
};
const grey = (v, m = 0, a = 1) => `rgba(${(clamp(v) * 255) | 0},${(m * 255) | 0},0,${a})`;
const disc = (g, x, y, r, r2 = r, a = 0) => {
  g.beginPath();
  g.ellipse(x, y, r, r2, a, 0, 7);
  g.fill();
};

function puff(g, lobes, top, bottom, k) {
  // one big soft shape with two tones of light
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const t = c.getContext('2d');
  const G = t.createLinearGradient(0, top, 0, bottom);
  G.addColorStop(0, grey(0.5));
  G.addColorStop(0.55, grey(0.26));
  G.addColorStop(1, grey(0.02));
  t.fillStyle = G;
  for (const l of lobes) disc(t, ...l);
  for (let j = 0; j < 46; j++) {
    const l = lobes[Math.floor(rnd() * lobes.length)],
      a = R(0, 6.28),
      r = l[2] * R(0.98, 1.1);
    disc(t, l[0] + Math.cos(a) * r, l[1] + Math.sin(a) * r, R(0.05, 0.1) * k, R(0.035, 0.055) * k, R(0, 3));
  }
  t.globalCompositeOperation = 'source-atop';
  const mid = (top + bottom) / 2,
    half = (bottom - top) / 2;
  for (const l of [...lobes].sort((a, b) => a[1] - b[1])) {
    const lit = clamp(0.5 - (0.36 * (l[1] - mid)) / half - (0.3 * (l[0] - SIZE / 2)) / (SIZE / 2));
    const x = l[0] - l[2] * 0.26,
      y = l[1] - l[2] * 0.34,
      q = t.createRadialGradient(x, y, 0, x, y, l[2] * 1.05);
    q.addColorStop(0, grey(0.42 + lit * 0.58, 0, 0.75 * lit + 0.08));
    q.addColorStop(0.55, grey(0.4 + lit * 0.5, 0, 0.4 * lit));
    q.addColorStop(1, grey(0.4 + lit * 0.4, 0, 0));
    t.fillStyle = q;
    disc(t, x, y, l[2] * 1.05);
    for (let j = 0; j < 13; j++) {
      const a = R(0, 6.28),
        r = l[2] * Math.sqrt(rnd()) * 0.85;
      t.fillStyle = grey(rnd() < lit ? 0.85 : 0.12, 0, 0.16);
      disc(t, l[0] + Math.cos(a) * r, l[1] + Math.sin(a) * r, R(0.07, 0.15) * k, R(0.04, 0.08) * k, R(-0.6, 0.6));
    }
  }
  g.filter = 'blur(1.4px)';
  g.drawImage(c, 0, 0);
  g.filter = 'none';
}

export const TREE = 12.4; // metres across the texture
const tree = (n) =>
  sheet((g) => {
    setSeed(40 + n * 17);
    const k = SIZE / TREE,
      x = SIZE / 2,
      y = SIZE - 0.25 * k;
    const G = g.createLinearGradient(x - 0.4 * k, 0, x + 0.4 * k, 0);
    G.addColorStop(0, grey(0.42, 1));
    G.addColorStop(0.55, grey(0.04, 1));
    G.addColorStop(1, grey(0, 1));
    g.filter = 'blur(1px)';
    g.fillStyle = g.strokeStyle = G;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - 0.44 * k, y);
    g.quadraticCurveTo(x - 0.2 * k, y - 0.9 * k, x - 0.2 * k, y - 3.4 * k);
    g.lineTo(x + 0.2 * k, y - 3.4 * k);
    g.quadraticCurveTo(x + 0.2 * k, y - 0.9 * k, x + 0.44 * k, y);
    g.fill();
    const lean = R(-0.3, 0.3);
    g.strokeStyle = grey(0.06, 1);
    for (const [a, h, w] of [
      [-2, 3, 0.2],
      [1.9, 3.1, 0.2],
      [-0.5, 3.8, 0.22],
      [0.8, 3.6, 0.15],
    ]) {
      g.lineWidth = w * k;
      g.beginPath();
      g.moveTo(x, y - 3 * k);
      g.quadraticCurveTo(x + (a * 0.25 + lean) * k, y - 4.4 * k, x + (a + lean) * k, y - (3 + h) * k);
      g.stroke();
    }
    g.filter = 'none';
    const cy = y - 7.75 * k,
      L = [];
    for (let j = 0; j < 15; j++) {
      const a = (j / 15) * 6.283 + R(-0.2, 0.2),
        e = R(0.62, 0.8);
      L.push([x + Math.cos(a) * 4.1 * e * k, cy + Math.sin(a) * 2.8 * e * k, R(1.15, 1.7) * k]);
    }
    L.push([x, cy, 2.8 * k], [x - 1.6 * k, cy, 2.2 * k], [x + 1.6 * k, cy, 2.2 * k]);
    puff(g, L, cy - 4 * k, cy + 3.8 * k, k);
  });

// The same tree in winter: trunk and branches only.
const bareTree = (n) =>
  soften(0.8, (g) => {
    setSeed(140 + n * 31);
    const k = SIZE / TREE,
      x = SIZE / 2,
      y = SIZE - 0.25 * k;
    g.lineCap = 'round';
    const G = g.createLinearGradient(x - 0.4 * k, 0, x + 0.4 * k, 0);
    G.addColorStop(0, grey(0.42, 1));
    G.addColorStop(0.55, grey(0.04, 1));
    G.addColorStop(1, grey(0, 1));
    g.fillStyle = G;
    g.beginPath();
    g.moveTo(x - 0.44 * k, y);
    g.quadraticCurveTo(x - 0.2 * k, y - 0.9 * k, x - 0.2 * k, y - 3.4 * k);
    g.lineTo(x + 0.2 * k, y - 3.4 * k);
    g.quadraticCurveTo(x + 0.2 * k, y - 0.9 * k, x + 0.44 * k, y);
    g.fill();
    const limb = (px, py, a, l, w, d) => {
      const b = a + R(-0.16, 0.16),
        qx = px + Math.cos(b) * l,
        qy = py + Math.sin(b) * l;
      g.strokeStyle = grey(0.1 + d * 0.05, 1, d > 3 ? 0.75 : 1);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.5 - l * 0.05, qx, qy);
      g.stroke();
      if (d > 5) return;
      for (const t of d < 2 ? [-0.5, 0.05, 0.5] : [-0.42, 0.4])
        limb(
          qx,
          qy,
          b + t + R(-0.14, 0.14) + (Math.abs(b + 1.57) > 1.25 ? -Math.sign(b + 1.57) * 0.2 : 0),
          l * R(0.7, 0.86),
          Math.max(1.1, w * 0.62),
          d + 1,
        );
    };
    for (const [a, l, w] of [
      [-2.25, 1.9, 0.2],
      [-0.92, 1.95, 0.2],
      [-1.75, 2.1, 0.22],
      [-1.36, 2.1, 0.18],
    ])
      limb(x, y - 3.1 * k, a, l * k, w * k, 1);
  });

const bushes = () =>
  sheet((g) => {
    // 13 metres across, 6.5 tall, sitting on the bottom edge
    setSeed(5);
    const k = SIZE / 13,
      y = SIZE;
    const L = [];
    for (let i = 0; i < 11; i++) {
      const u = (i / 10) * 2 - 1;
      L.push([SIZE / 2 + u * 4.7 * k, y - R(1.1, 3.6 - u * u * 1.4) * k, R(1.2, 1.7) * k]);
    }
    for (let i = 0; i < 7; i++) L.push([SIZE / 2 + (i - 3) * 1.55 * k, y - 0.7 * k, 1.5 * k]);
    puff(g, L, y - 5.6 * k, y, k);
    const G = g.createLinearGradient(0, y - 0.75 * k, 0, y - 0.1 * k);
    G.addColorStop(0, 'rgba(0,0,0,0)');
    G.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = G;
    g.fillRect(0, y - 0.75 * k, SIZE, k);
  });

const clouds = () =>
  sheet((g) => {
    // two long flat-bottomed banks, one above the other
    setSeed(12);
    for (const y of [SIZE * 0.42, SIZE * 0.94]) {
      const c = document.createElement('canvas');
      c.width = c.height = SIZE;
      const t = c.getContext('2d'),
        w = SIZE * 0.86;
      for (let i = 0; i < 13; i++) {
        const u = (i / 12) * 2 - 1,
          r = w * 0.17 * (1 - u * u * 0.8) * R(0.7, 1.25);
        disc(t, SIZE / 2 + u * w * 0.44, y - r * 0.35, r);
      }
      t.clearRect(0, y + 14, SIZE, SIZE);
      t.globalCompositeOperation = 'source-in';
      const G = t.createLinearGradient(0, y - 230, 0, y + 14);
      G.addColorStop(0, grey(1));
      G.addColorStop(1, grey(0, 0, 0.75));
      t.fillStyle = G;
      t.fillRect(0, 0, SIZE, SIZE);
      g.filter = 'blur(6px)';
      g.drawImage(c, 0, 0);
    }
    g.filter = 'none';
  });

const castle = () =>
  soften(1.5, (g) => {
    // shade in red, lit windows in green
    const k = 14,
      x = 300,
      y = SIZE - 60,
      box = (u, v, w, h, a, b) => {
        const G = g.createLinearGradient(x + u * k, 0, x + (u + w) * k, 0);
        G.addColorStop(0, grey(a));
        G.addColorStop(1, grey(b));
        g.fillStyle = G;
        g.fillRect(x + u * k, y - (v + h) * k, w * k, h * k);
      };
    const crown = (u, v, w, n, a, b) => {
      const s = w / (2 * n - 1);
      for (let i = 0; i < n; i++) {
        const t = a + ((b - a) * i) / (n - 1);
        box(u + 2 * i * s, v, s, 1.3, t, t);
      }
    };
    box(22, 0, 17, 5, 0.6, 0.45);
    crown(22, 5, 17, 9, 0.6, 0.45);
    box(35, 0, 3.4, 8.5, 0.72, 0.4);
    box(10, 0, 14, 8, 0.7, 0.45);
    crown(10, 8, 14, 5, 0.72, 0.5);
    box(7.6, 0, 3.9, 23, 0.78, 0.36);
    crown(7.6, 23, 3.9, 2, 0.75, 0.4);
    box(0, 0, 9, 15, 0.95, 0.22);
    box(-0.6, 14, 10.2, 3, 1, 0.3);
    box(-0.4, 13.6, 9.8, 0.5, 0.4, 0.1);
    crown(-0.6, 17, 10.2, 5, 1, 0.35);
    g.fillStyle = grey(0.1, 1);
    for (const [u, v] of [
      [3, 6],
      [5.6, 10.5],
      [8.9, 17.5],
      [14.5, 3],
      [19, 3.2],
    ])
      g.fillRect(x + u * k, y - (v + 2) * k, 1.1 * k, 2 * k);
    setSeed(9);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = grey(R(0.05, 0.4));
      disc(g, R(x - 80, x + 600), y + R(-4, 14) - (i % 3 ? 0 : Math.max(0, R(-1, 1) * 24)), R(14, 40), R(8, 20));
    }
  });

// Small things share one sheet, 4 by 4. These keep their own colours.
const CELL = SIZE / 4;
export const cell = (i) => [(i % 4) / 4 + 0.004, (i >> 2) / 4 + 0.004, 0.242, 0.242];
const small = () =>
  sheet((g) => {
    const at = (i, f) => {
      g.save();
      g.beginPath();
      g.rect((i % 4) * CELL + 2, (i >> 2) * CELL + 2, CELL - 4, CELL - 4);
      g.clip();
      g.translate((i % 4) * CELL + CELL / 2, (i >> 2) * CELL + CELL - 8);
      f();
      g.restore();
    };
    const e = (x, y, a, b, c, r = 0) => {
        g.fillStyle = c;
        disc(g, x, y, a, b, r);
      },
      line = (p, w, c) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
        g.stroke();
      };
    // cyclist coming towards us, four positions of the pedals, 120 pixels to the metre
    for (let f = 0; f < 4; f++)
      at(f, () => {
        const a = (f * Math.PI) / 2,
          up = (s) => -34 - 17 * Math.cos(a + (s > 0 ? Math.PI : 0));
        const skin = '#e8b594',
          dark = '#4c4660';
        line(
          [
            [0, -3],
            [0, -78],
          ],
          8,
          dark,
        );
        for (const s of [-1, 1]) {
          const h = up(s),
            kn = -66 + (h + 34) * 0.7;
          line(
            [
              [s * 13, -112],
              [s * 21, kn],
            ],
            17,
            '#56608a',
          );
          line(
            [
              [s * 21, kn],
              [s * 15, h],
            ],
            11,
            skin,
          );
          e(s * 15, h + 4, 9, 6, '#fff7ec');
        }
        line(
          [
            [0, -72],
            [0, -122],
          ],
          7,
          K2,
        );
        line(
          [
            [-34, -124],
            [34, -124],
          ],
          6,
          dark,
        );
        g.fillStyle = K1;
        g.beginPath();
        g.moveTo(-25, -180);
        g.quadraticCurveTo(0, -190, 25, -180);
        g.lineTo(20, -108);
        g.lineTo(-20, -108);
        g.fill();
        g.fillStyle = 'rgba(255,240,220,.22)';
        g.fillRect(-22, -176, 14, 62);
        for (const s of [-1, 1]) {
          line(
            [
              [s * 24, -172],
              [s * 38, -146],
            ],
            13,
            K1,
          );
          line(
            [
              [s * 38, -146],
              [s * 31, -127],
            ],
            9,
            skin,
          );
        }
        line(
          [
            [0, -186],
            [0, -196],
          ],
          12,
          '#d59f80',
        );
        e(0, -206, 13, 15, skin);
        g.fillStyle = '#f4ead9';
        g.beginPath();
        g.ellipse(0, -211, 16, 14, 0, Math.PI, 0);
        g.fill();
      });
    // rower from behind, with a slice of the boat, 150 pixels to the metre
    at(4, () => {
      e(0, -26, 46, 20, '#f6eee0');
      e(0, -20, 40, 14, '#d9d2d6');
      g.fillStyle = '#cf6a62';
      g.beginPath();
      g.moveTo(-34, -146);
      g.quadraticCurveTo(0, -160, 34, -146);
      g.lineTo(26, -34);
      g.lineTo(-26, -34);
      g.fill();
      for (const s of [-1, 1])
        line(
          [
            [s * 33, -138],
            [s * 44, -88],
          ],
          14,
          '#e0ab8c',
        );
      line(
        [
          [0, -150],
          [0, -166],
        ],
        16,
        '#d59f80',
      );
      e(0, -182, 18, 21, '#5d4650');
    });
    // oar: a thin line with a blade at the right-hand end
    at(5, () => {
      line(
        [
          [-120, -120],
          [96, -120],
        ],
        5,
        '#f1e6d2',
      );
      e(104, -120, 18, 8, '#cf6a62');
    });
    // bench, end on to us, looking left over the river, 150 pixels to the metre
    at(6, () => {
      const q = '#c9736a',
        d = '#9a4f57';
      for (const x of [-42, 40])
        line(
          [
            [x, 0],
            [x, -66],
          ],
          10,
          d,
        );
      line(
        [
          [40, -60],
          [52, -156],
        ],
        11,
        d,
      );
      line(
        [
          [-50, -68],
          [42, -66],
        ],
        15,
        q,
      );
      for (let i = 0; i < 3; i++)
        line(
          [
            [46 + i * 4, -92 - i * 26],
            [48 + i * 4, -104 - i * 26],
          ],
          17,
          q,
        );
    });
    // lamp post, 48 pixels to the metre
    at(7, () => {
      g.fillStyle = '#fff';
      g.fillRect(33, -221, 6, 221);
      g.beginPath();
      g.moveTo(39, -224);
      g.lineTo(-16, -222);
      g.lineTo(-16, -218);
      g.lineTo(39, -215);
      g.fill();
    });
    // the light under it: a soft cone, nothing above
    at(11, () => {
      g.filter = 'blur(5px)';
      const G = g.createLinearGradient(0, -240, 0, -6);
      G.addColorStop(0, 'rgba(255,255,255,.95)');
      G.addColorStop(0.25, 'rgba(255,255,255,.42)');
      G.addColorStop(1, 'rgba(255,255,255,.05)');
      g.fillStyle = G;
      g.beginPath();
      g.moveTo(-12, -238);
      g.lineTo(12, -238);
      g.lineTo(104, -8);
      g.lineTo(-104, -8);
      g.fill();
      g.filter = 'none';
    });
    at(8, () => {
      const G = g.createRadialGradient(0, -120, 0, 0, -120, 118);
      G.addColorStop(0, 'rgba(255,255,255,1)');
      G.addColorStop(0.12, 'rgba(255,255,255,.62)');
      G.addColorStop(0.4, 'rgba(255,255,255,.2)');
      G.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = G;
      g.fillRect(-128, -250, 256, 256);
    });
    at(9, () => {
      e(0, -120, 100, 100, '#fff');
    });
    // umbrella, 110 pixels to the metre
    at(12, () => {
      line(
        [
          [0, -150],
          [0, -20],
        ],
        5,
        '#6a6384',
      );
      g.fillStyle = K1;
      g.beginPath();
      g.moveTo(-70, -122);
      g.quadraticCurveTo(-58, -186, 0, -190);
      g.quadraticCurveTo(58, -186, 70, -122);
      g.quadraticCurveTo(52, -134, 35, -122);
      g.quadraticCurveTo(18, -134, 0, -122);
      g.quadraticCurveTo(-18, -134, -35, -122);
      g.quadraticCurveTo(-52, -134, -70, -122);
      g.fill();
      g.fillStyle = 'rgba(255,245,230,.22)';
      g.beginPath();
      g.moveTo(-70, -122);
      g.quadraticCurveTo(-58, -186, 0, -190);
      g.quadraticCurveTo(-34, -170, -35, -122);
      g.quadraticCurveTo(-52, -134, -70, -122);
      g.fill();
    });
    at(10, () => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(-104, -120);
      g.quadraticCurveTo(0, -210, 104, -120);
      g.quadraticCurveTo(0, -30, -104, -120);
      g.fill();
    });
  });

const mural = () =>
  sheet((g) => {
    // our own: a heron, a low sun and the river
    const S = SIZE,
      blob = (p, c) => {
        g.fillStyle = c;
        g.beginPath();
        p.forEach((a, i) => {
          const b = p[(i + 1) % p.length],
            m = [((a[0] + b[0]) / 2) * S, ((a[1] + b[1]) / 2) * S];
          i ? g.quadraticCurveTo(a[0] * S, a[1] * S, ...m) : g.moveTo(...m);
        });
        const a = p[0],
          b = p[1];
        g.quadraticCurveTo(a[0] * S, a[1] * S, ((a[0] + b[0]) / 2) * S, ((a[1] + b[1]) / 2) * S);
        g.fill();
      };
    g.fillStyle = '#7db6cf';
    g.fillRect(0, 0, S, S);
    blob(
      [
        [-0.1, 0.5],
        [0.2, -0.1],
        [0.5, 0.1],
        [0.38, 0.45],
        [0.1, 0.65],
      ],
      '#97cdb4',
    );
    blob(
      [
        [0.55, 0.4],
        [0.7, -0.15],
        [1.15, -0.1],
        [1.1, 0.5],
        [0.8, 0.55],
      ],
      '#f3b98e',
    );
    blob(
      [
        [-0.1, 1.1],
        [-0.05, 0.6],
        [0.25, 0.55],
        [0.42, 0.9],
        [0.3, 1.1],
      ],
      '#a493cf',
    );
    blob(
      [
        [0.6, 1.1],
        [0.62, 0.65],
        [0.9, 0.5],
        [1.1, 0.7],
        [1.1, 1.1],
      ],
      '#ea94ab',
    );
    for (const [r, c] of [
      [0.17, '#fbdc8c'],
      [0.125, '#fff4cf'],
      [0.085, '#f0977c'],
    ]) {
      g.fillStyle = c;
      disc(g, 0.76 * S, 0.3 * S, r * S, r * S * 1.05);
    }
    for (const [v, c] of [
      [0.66, '#fffaf0'],
      [0.76, '#bfe6ea'],
      [0.86, '#5f74a8'],
    ]) {
      g.strokeStyle = c;
      g.lineWidth = S * 0.04;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        i
          ? g.lineTo(u * S, (v + 0.035 * Math.sin(u * 19 + v * 9)) * S)
          : g.moveTo(0, (v + 0.035 * Math.sin(v * 9)) * S);
      }
      g.stroke();
    }
    g.lineCap = 'round';
    g.strokeStyle = '#5f74a8';
    g.lineWidth = S * 0.016;
    for (const u of [0.31, 0.35]) {
      g.beginPath();
      g.moveTo(u * S, 0.6 * S);
      g.lineTo(u * S, 0.86 * S);
      g.stroke();
    }
    blob(
      [
        [0.2, 0.58],
        [0.22, 0.42],
        [0.38, 0.4],
        [0.42, 0.52],
        [0.34, 0.62],
      ],
      '#fbfcff',
    );
    blob(
      [
        [0.15, 0.62],
        [0.2, 0.46],
        [0.34, 0.45],
        [0.32, 0.56],
      ],
      '#b4c0e2',
    );
    g.strokeStyle = '#fbfcff';
    g.lineWidth = S * 0.036;
    g.beginPath();
    g.moveTo(0.38 * S, 0.47 * S);
    g.bezierCurveTo(0.5 * S, 0.38 * S, 0.3 * S, 0.28 * S, 0.41 * S, 0.17 * S);
    g.stroke();
    g.fillStyle = '#fbfcff';
    disc(g, 0.42 * S, 0.16 * S, 0.036 * S, 0.03 * S);
    g.fillStyle = '#f5b765';
    g.beginPath();
    g.moveTo(0.44 * S, 0.14 * S);
    g.lineTo(0.55 * S, 0.185 * S);
    g.lineTo(0.44 * S, 0.185 * S);
    g.fill();
  });

const people = (which) =>
  sheet((g) => {
    // four steps each, 118 pixels to the metre
    const line = (p, w, c) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
        g.stroke();
      },
      e = (x, y, a, b, c, r = 0) => {
        g.fillStyle = c;
        disc(g, x, y, a, b, r);
      };
    const person = (x, f, o) => {
      const skin = o.skin || '#e8b594',
        a = (f * Math.PI) / 2,
        run = o.run ? 1 : 0,
        lift = (s) => Math.max(0, Math.sin(a + (s > 0 ? 0 : Math.PI))) * (run ? 30 : 9),
        bob = Math.abs(Math.cos(a)) * (run ? 6 : 2),
        h = o.h || 1;
      g.save();
      g.translate(x + (o.shift || 0), 0);
      g.scale(h, h);
      for (const s of [-1, 1]) {
        const foot = -8 - lift(s),
          knee = -50 - lift(s) * 0.25;
        if (o.short) {
          line(
            [
              [s * 9, -90 - bob],
              [s * 11, knee],
              [s * 10, foot],
            ],
            12,
            skin,
          );
          line(
            [
              [s * 9, -94 - bob],
              [s * 11, -76 - bob - lift(s) * 0.1],
            ],
            21,
            o.legs,
          );
        } else
          line(
            [
              [s * 9, -96 - bob],
              [s * 11, knee],
              [s * 10, foot],
            ],
            18,
            o.legs,
          );
        e(s * 11, foot + 3, 9, o.back && lift(s) > 8 ? 9 : 6, o.shoes || '#fff7ec');
      }
      if (o.hair2 && !o.back) e(0, -178 - bob, 19, 24, o.hair);
      g.fillStyle = o.top;
      g.beginPath();
      g.moveTo(-24, -166 - bob);
      g.quadraticCurveTo(0, -178 - bob, 24, -166 - bob);
      g.lineTo(23, -88 - bob);
      g.quadraticCurveTo(0, -82 - bob, -23, -88 - bob);
      g.fill();
      g.fillStyle = 'rgba(255,240,220,.2)';
      g.fillRect(-21, -162 - bob, 13, 70);
      if (o.band) {
        g.fillStyle = o.band;
        g.fillRect(-23, -138 - bob, 46, 14);
      }
      for (const s of [-1, 1]) {
        const w = Math.sin(a + (s > 0 ? Math.PI : 0)) * 6,
          arm = o.arms || 'swing';
        if (Array.isArray(arm)) {
          const [q, p] = arm[s < 0 ? 0 : 1];
          line([[s * 23, -160 - bob], q], 12, o.top);
          line([q, p], 9, skin);
          e(...p, 6, 6, skin);
        } else if (arm === 'run') {
          line(
            [
              [s * 23, -159 - bob],
              [s * 36, -128 - bob],
            ],
            12,
            o.top,
          );
          line(
            [
              [s * 36, -128 - bob],
              [s * 24, -128 - bob - w * 2.4],
            ],
            9,
            skin,
          );
          e(s * 23, -129 - bob - w * 2.4, 6, 6, skin);
        } else if (arm === 'push') {
          line(
            [
              [s * 23, -158],
              [s * 27, -124],
              [s * 20, -104],
            ],
            12,
            o.top,
          );
          e(s * 20, -102, 6, 6, skin);
        } else if (arm === 'lead' && s > 0) {
          line(
            [
              [23, -158],
              [33, -128],
              [42, -112],
            ],
            12,
            o.top,
          );
          e(43, -110, 6, 6, skin);
        } else {
          line(
            [
              [s * 23, -158 - bob],
              [s * 31, -122],
              [s * 30, -96 + w],
            ],
            12,
            o.top,
          );
          e(s * 30, -92 + w, 6, 6, skin);
        }
      }
      line(
        [
          [0, -170 - bob],
          [0, -180 - bob],
        ],
        11,
        '#d59f80',
      );
      e(0, -193 - bob, 14, 16, o.hair);
      if (o.back) {
        if (o.hair2)
          line(
            [
              [0, -196 - bob],
              [Math.sin(a) * 8, -166 - bob],
            ],
            9,
            o.hair,
          );
      } else {
        e(0, -190 - bob, 12, 14, skin);
        g.fillStyle = o.hair;
        g.beginPath();
        g.ellipse(0, -197 - bob, 14, 11, 0, Math.PI, 0);
        g.fill();
        if (!o.shut) for (const s of [-1, 1]) e(s * 4.5, -190 - bob, 1.5, 2, '#4c4660');
        else
          for (const s of [-1, 1])
            line(
              [
                [s * 4.5 - 2, -190 - bob],
                [s * 4.5 + 2, -190 - bob],
              ],
              1.6,
              '#4c4660',
            );
      }
      if (o.hood) {
        const y = -193 - bob,
          c = o.top;
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(-21, -164 - bob);
        g.quadraticCurveTo(-24, y - 6, 0, y - 24);
        g.quadraticCurveTo(24, y - 6, 21, -164 - bob);
        g.quadraticCurveTo(0, -156 - bob, -21, -164 - bob);
        g.fill();
        e(0, y + 2, 13.5, 16, 'rgba(60,46,84,.45)');
        e(0, y + 3.5, 11, 13, skin);
        g.fillStyle = o.hair;
        g.beginPath();
        g.ellipse(0, y - 3, 11, 7.5, 0, Math.PI, 0);
        g.fill();
        for (const s of [-1, 1]) e(s * 4.2, y + 3, 1.5, 2, '#4c4660');
      }
      if (o.phones) {
        g.strokeStyle = o.phones;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(0, -193 - bob, 17, Math.PI * 1.05, -0.05 * Math.PI);
        g.stroke();
        for (const s of [-1, 1]) e(s * 16, -190 - bob, 5, 8, o.phones);
      }
      g.restore();
    };
    const HOLD = [
      [-37, -122],
      [-27, -140],
    ]; // elbow and hand, holding an umbrella
    const dogWalk = (f, o) => {
      const a = (f * Math.PI) / 2,
        c = '#d9a878',
        d = '#b98458',
        x = 62,
        wag = Math.sin(a) * 7;
      line(
        [
          [-3, -110],
          [x, -62],
        ],
        2.5,
        '#6a6484',
      );
      line(
        [
          [x + 15, -48],
          [x + 24 + wag, -74],
        ],
        6,
        c,
      );
      for (const [u, p, q] of [
        [-9, 0, c],
        [9, Math.PI, c],
        [-3, Math.PI, d],
        [14, 0, d],
      ])
        line(
          [
            [x + u, -34],
            [x + u, -4 - Math.max(0, Math.sin(a + p)) * 7],
          ],
          7,
          q,
        );
      e(x + 2, -40, 20, 17, c);
      e(x - 1, -34, 11, 12, '#f1d9b8');
      e(x - 2, -63, 13, 12, c);
      e(x - 2, -58, 7, 6, '#f1d9b8');
      e(x - 2, -60, 3, 2.3, '#4c4660');
      for (const s of [-1, 1]) {
        e(x - 2 + s * 12, -64, 5, 10, d, s * 0.4);
        e(x - 2 + s * 5, -66, 1.6, 2, '#4c4660');
      }
      person(-46, f, { top: K1, legs: '#5d6a95', hair: '#6b4a44', hair2: 1, arms: 'lead', ...o });
    };
    const buggyWalk = (f, his, hers, cover) => {
      person(58, (f + 1) % 4, { top: K2, legs: '#56608a', hair: '#54454f', h: 1.06, ...his });
      person(-30, f, { top: K1, legs: '#6a6590', hair: '#a8734e', hair2: 1, arms: 'push', h: 0.98, ...hers });
      const x = -30,
        n = '#5f6d94';
      for (const s of [-1, 1]) {
        line(
          [
            [x + s * 17, -104],
            [x + s * 22, -30],
          ],
          5,
          '#6a6484',
        );
        e(x + s * 24, -13, 6, 13, '#4c4660');
        e(x + s * 24, -13, 2.5, 6, '#c9c3d6');
      }
      g.fillStyle = n;
      g.beginPath();
      g.moveTo(x - 25, -66);
      g.lineTo(x + 25, -66);
      g.lineTo(x + 19, -24);
      g.quadraticCurveTo(x, -16, x - 19, -24);
      g.fill();
      e(x, -66, 25, 27, tone8(n, 0.12));
      e(x, -60, 19, 20, '#3f4669');
      e(x, -62, 9, 10, '#f0c3a4');
      g.fillStyle = '#fbe7b2';
      g.beginPath();
      g.ellipse(x, -66, 10, 8, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = '#f6e3c8';
      g.beginPath();
      g.moveTo(x - 22, -50);
      g.quadraticCurveTo(x, -58, x + 22, -50);
      g.lineTo(x + 18, -28);
      g.quadraticCurveTo(x, -20, x - 18, -28);
      g.fill();
      if (cover) {
        e(x, -62, 27, 30, 'rgba(255,255,255,.3)');
      }
    };
    const coffee = (f, o, sip) => {
      const up = sip && f > 1;
      person(0, f, {
        top: K1,
        ...o,
        arms: [
          o.brolly
            ? HOLD
            : [
                [-31, -124],
                [-30, -97 + 5 * Math.sin(f * 1.57)],
              ],
          up
            ? [
                [34, -140],
                [17, -172],
              ]
            : [
                [33, -130],
                [17, -128],
              ],
        ],
      });
      const x = up ? 13 : 16,
        y = up ? -181 : -138;
      e(x, y, 6, 9, '#fffaf0');
      e(x, y - 9, 7, 2.6, '#8a6a5a');
      e(x, y + 1, 6.4, 3.6, '#d9a878');
    };
    const at = (i, f) => {
      g.save();
      g.beginPath();
      g.rect((i % 4) * CELL + 2, (i >> 2) * CELL + 2, CELL - 4, CELL - 4);
      g.clip();
      g.translate((i % 4) * CELL + CELL / 2, (i >> 2) * CELL + CELL - 8);
      f();
      g.restore();
    };
    if (which === 3)
      for (let f = 0; f < 4; f++) {
        // the same people dressed for rain
        at(f, () => coffee(f, { legs: K2, hair: '#7a5240', hair2: 1, brolly: 1 }, 0));
        at(4 + f, () =>
          coffee((f + 1) % 4, { legs: '#56608a', hair: '#3f3540', skin: '#b98262', h: 1.06, hood: 1 }, 1),
        );
        at(8 + f, () => coffee((f + 2) % 4, { legs: K2, hair: '#c98f5e', h: 0.98, brolly: 1 }, 1));
        at(12 + f, () => dogWalk(f, { hood: 1, hair2: 0 }));
      }
    if (which === 4)
      for (let f = 0; f < 4; f++)
        at(f, () =>
          buggyWalk(
            f,
            {
              arms: [
                HOLD,
                [
                  [31, -122],
                  [30, -96],
                ],
              ],
            },
            { hood: 1, hair2: 0 },
            1,
          ),
        );
    if (which === 1)
      for (let f = 0; f < 4; f++) {
        // coffee, first of three
        at(f, () => coffee(f, { legs: K2, hair: '#7a5240', hair2: 1 }, 0));
        // out for the night, headphones on, one move to a beat
        at(4 + f, () =>
          person(0, [1, 0, 3, 2][f], {
            top: K1,
            legs: '#4c4a72',
            shoes: '#ffd98f',
            hair: '#5a3f4e',
            hair2: 1,
            phones: '#ffc67e',
            shut: 1,
            shift: [-6, 4, 6, -4][f],
            arms: [
              [
                [
                  [-46, -176],
                  [-34, -214],
                ],
                [
                  [42, -140],
                  [30, -116],
                ],
              ],
              [
                [
                  [-40, -136],
                  [-20, -130],
                ],
                [
                  [40, -136],
                  [20, -130],
                ],
              ],
              [
                [
                  [-42, -140],
                  [-30, -116],
                ],
                [
                  [46, -176],
                  [34, -214],
                ],
              ],
              [
                [
                  [-44, -182],
                  [-24, -222],
                ],
                [
                  [44, -182],
                  [24, -222],
                ],
              ],
            ][f],
          }),
        );
        // the run club, in matching tops
        at(8 + f, () =>
          person(0, f, {
            run: 1,
            short: 1,
            arms: 'run',
            top: K1,
            band: K2,
            legs: '#4f5a80',
            hair: '#7a5240',
            hair2: 1,
            shoes: '#f3a38c',
          }),
        );
        at(12 + f, () =>
          person(0, f, {
            run: 1,
            short: 1,
            arms: 'run',
            top: K1,
            band: K2,
            legs: '#5f5878',
            hair: '#3f3540',
            skin: '#b98262',
            h: 1.06,
            shoes: '#fbe08f',
          }),
        );
      }
    if (which === 2) {
      for (let f = 0; f < 4; f++)
        at(f, () =>
          person(0, f, { run: 1, short: 1, arms: 'run', top: K1, band: K2, legs: '#3f4a70', hair: '#c79a62', h: 0.98 }),
        );
      for (let f = 0; f < 4; f++) {
        at(8 + f, () => coffee((f + 1) % 4, { legs: '#56608a', hair: '#3f3540', skin: '#b98262', h: 1.06 }, 1));
        at(12 + f, () => coffee((f + 2) % 4, { legs: K2, hair: '#c98f5e', h: 0.98 }, 1));
      }
      // a heron, 175 pixels to the metre: neck up, then hunched
      for (const p of [0, 1])
        at(5 + p, () => {
          const b = '#6f7f9e',
            d = '#454f6e',
            w = '#8492b0';
          line(
            [
              [2, -70],
              [0, -36],
              [3, 0],
            ],
            3.5,
            '#8f7458',
          );
          line(
            [
              [14, -70],
              [17, -36],
              [13, 0],
            ],
            3.5,
            '#7d654e',
          );
          g.fillStyle = b;
          g.beginPath();
          g.moveTo(-24, -98);
          g.quadraticCurveTo(0, -124, 34, -92);
          g.quadraticCurveTo(50, -74, 58, -60);
          g.quadraticCurveTo(24, -56, 0, -66);
          g.quadraticCurveTo(-24, -76, -24, -98);
          g.fill();
          g.fillStyle = d;
          g.beginPath();
          g.moveTo(6, -88);
          g.quadraticCurveTo(34, -88, 58, -60);
          g.quadraticCurveTo(26, -60, 6, -88);
          g.fill();
          if (p) {
            line(
              [
                [-16, -96],
                [-30, -110],
                [-20, -124],
              ],
              13,
              w,
            );
            e(-26, -130, 13, 8, w);
            g.fillStyle = '#e8a040';
            g.beginPath();
            g.moveTo(-36, -134);
            g.lineTo(-72, -122);
            g.lineTo(-36, -126);
            g.fill();
            line(
              [
                [-30, -134],
                [-6, -138],
              ],
              3.5,
              d,
            );
          } else {
            g.strokeStyle = w;
            g.lineWidth = 10;
            g.beginPath();
            g.moveTo(-18, -96);
            g.bezierCurveTo(-44, -118, -4, -140, -20, -170);
            g.stroke();
            e(-26, -174, 13, 7, w);
            g.fillStyle = '#e8a040';
            g.beginPath();
            g.moveTo(-36, -178);
            g.lineTo(-74, -168);
            g.lineTo(-36, -170);
            g.fill();
            line(
              [
                [-30, -178],
                [-4, -176],
              ],
              3.5,
              d,
            );
          }
          e(-30, p ? -132 : -176, 1.8, 1.8, '#4c4660');
        });
      // two on a bench, end on, looking out at the river. 118 pixels to the metre
      at(4, () => {
        const q = '#c9736a',
          d = '#9a4f57';
        for (const x of [-33, 31])
          line(
            [
              [x, 0],
              [x, -52],
            ],
            8,
            d,
          );
        const sit = (x, top, legs, hair, long) => {
          line(
            [
              [x + 14, -62],
              [x - 24, -64],
              [x - 28, -10],
            ],
            17,
            legs,
          );
          e(x - 34, -5, 11, 6, '#fff7ec');
          g.fillStyle = top;
          g.beginPath();
          g.moveTo(x + 24, -126);
          g.quadraticCurveTo(x + 6, -138, x - 4, -122);
          g.lineTo(x - 2, -58);
          g.lineTo(x + 26, -58);
          g.fill();
          line(
            [
              [x + 8, -118],
              [x - 2, -88],
              [x - 20, -74],
            ],
            11,
            top,
          );
          line(
            [
              [x + 8, -130],
              [x + 8, -138],
            ],
            10,
            '#d59f80',
          );
          e(x + 5, -150, 13, 15, '#e8b594');
          e(x + 10, -154, 14, 14, hair);
          if (long) e(x + 17, -140, 9, 20, hair);
        };
        sit(-6, K2, '#56608a', '#54454f', 0);
        line(
          [
            [-39, -54],
            [33, -52],
          ],
          12,
          q,
        );
        sit(6, K1, '#6a6590', '#a8734e', 1);
        line(
          [
            [31, -48],
            [41, -122],
          ],
          9,
          d,
        );
        for (let i = 0; i < 3; i++)
          line(
            [
              [36 + i * 3, -72 - i * 20],
              [38 + i * 3, -82 - i * 20],
            ],
            13,
            q,
          );
      });
    }
    if (which === 0)
      for (let f = 0; f < 4; f++) {
        // seen from behind: a jogger, and a racing cyclist with their head down
        at(8 + f, () =>
          person(0, f, {
            back: 1,
            run: 1,
            short: 1,
            arms: 'run',
            top: K1,
            legs: K2,
            hair: '#8a5a40',
            hair2: 1,
            shoes: '#fbe08f',
          }),
        );
        at(12 + f, () => {
          const a = (f * Math.PI) / 2,
            k = '#4c4660',
            skin = '#e0ab8c',
            up = (s) => -34 - 17 * Math.cos(a + (s > 0 ? Math.PI : 0));
          line(
            [
              [0, -4],
              [0, -78],
            ],
            7,
            k,
          );
          for (const s of [-1, 1]) {
            const h = up(s);
            line(
              [
                [s * 13, -106],
                [s * 17, -66 + (h + 34) * 0.6],
              ],
              18,
              '#4a5274',
            );
            line(
              [
                [s * 17, -66 + (h + 34) * 0.6],
                [s * 13, h],
              ],
              11,
              skin,
            );
            e(s * 13, h + 4, 8, 7, '#fff7ec');
          }
          line(
            [
              [-30, -112],
              [30, -112],
            ],
            5,
            k,
          );
          for (const s of [-1, 1])
            line(
              [
                [s * 22, -148],
                [s * 33, -114],
              ],
              12,
              K1,
            );
          g.fillStyle = K1;
          g.beginPath();
          g.moveTo(-26, -146);
          g.quadraticCurveTo(0, -176, 26, -146);
          g.lineTo(19, -98);
          g.quadraticCurveTo(0, -90, -19, -98);
          g.fill();
          g.fillStyle = '#fbf2e6';
          g.fillRect(-21, -128, 42, 9);
          e(0, -101, 20, 11, '#4a5274');
          e(0, -166, 14, 13, K2);
          for (const x of [-5, 0, 5])
            line(
              [
                [x, -174],
                [x, -162],
              ],
              2.4,
              'rgba(60,50,90,.35)',
            );
          e(0, -84, 4, 3, '#e8665c');
        });
      }
    if (which === 0)
      for (let f = 0; f < 4; f++) {
        at(f, () => dogWalk(f, {}));
        at(4 + f, () => buggyWalk(f, {}, {}));
      }
  });

// People stopped by the river, side on, looking out over it. 2 by 2, 122 pixels to the metre.
const riverside = (hood) =>
  sheet((g) => {
    const H = SIZE / 2,
      line = (p, w, c) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
        g.stroke();
      },
      e = (x, y, a, b, c, r = 0) => {
        g.fillStyle = c;
        disc(g, x, y, a, b, r);
      },
      skin = '#e8b594';
    const at = (i, f) => {
      g.save();
      g.beginPath();
      g.rect((i % 2) * H + 3, (i >> 1) * H + 3, H - 6, H - 6);
      g.clip();
      g.translate((i % 2) * H + H * 0.62, (i >> 1) * H + H - 156);
      f();
      g.restore();
    }; // feet 156 up, so a fishing line can reach the water
    const body = (x, top, legs, hair, o) => {
      const [sx, sy] = o.shoulder,
        [hx, hy] = o.head;
      e(x + 2, 1, 40, 5, 'rgba(60,54,100,.22)');
      line(
        [
          [x + 10, -92],
          [x + 15, -48],
          [x + 12, -5],
        ],
        18,
        legs,
      );
      line(
        [
          [x + 6, -92],
          [x + (o.step ?? -4), -48],
          [x + (o.step ?? -4) - 2, -5],
        ],
        18,
        legs,
      );
      for (const q of [8, (o.step ?? -4) - 6]) e(x + q, -4, 13, 6, '#fff7ec');
      line(
        [
          [x + 8, -98],
          [x + sx, sy + 10],
        ],
        40,
        top,
      );
      line(
        [
          [x + sx, sy],
          [x + hx, hy + 14],
        ],
        11,
        '#d59f80',
      );
      e(x + hx + 5, hy - 2, 15, 16, hair);
      e(x + hx - 2, hy + 1, 12, 14, skin);
      if (hood) {
        g.fillStyle = top;
        g.beginPath();
        g.moveTo(x + hx - 6, hy - 19);
        g.quadraticCurveTo(x + hx + 26, hy - 22, x + hx + 24, hy + 8);
        g.lineTo(x + sx + 16, sy + 4);
        g.lineTo(x + sx - 12, sy + 2);
        g.quadraticCurveTo(x + hx + 6, hy + 10, x + hx + 1, hy - 4);
        g.fill();
      } else if (o.long)
        line(
          [
            [x + hx + 12, hy],
            [x + hx + 15, hy + 26],
          ],
          13,
          hair,
        );
      for (const a of o.arms) {
        line(
          [
            [x + sx, sy + 4],
            [x + a[0][0], a[0][1]],
          ],
          14,
          top,
        );
        line(
          [
            [x + a[0][0], a[0][1]],
            [x + a[1][0], a[1][1]],
          ],
          10,
          skin,
        );
        e(x + a[1][0], a[1][1], 6, 6, skin);
      }
    };
    const lean = {
      shoulder: [-14, -142],
      head: [-26, -172],
      step: 24,
      arms: [
        [
          [-24, -118],
          [-46, -126],
        ],
      ],
    };
    at(0, () => {
      g.strokeStyle = 'rgba(250,246,236,.8)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-292, -262);
      g.quadraticCurveTo(-288, -100, -293, 36);
      g.stroke();
      line(
        [
          [-14, -98],
          [-160, -196],
        ],
        5,
        '#7a6a72',
      );
      line(
        [
          [-160, -196],
          [-292, -262],
        ],
        2.6,
        '#8f8088',
      );
      body(12, K1, '#5d6a95', '#6b4a44', {
        shoulder: [2, -150],
        head: [-4, -184],
        step: -10,
        arms: [
          [
            [-18, -122],
            [-44, -118],
          ],
          [
            [-10, -116],
            [-28, -106],
          ],
        ],
      });
      if (!hood) {
        g.fillStyle = K2;
        g.beginPath();
        g.ellipse(12, -190, 17, 14, 0, Math.PI, 0);
        g.fill();
      }
      line(
        [
          [4, -190],
          [-18, -189],
        ],
        6,
        K2,
      );
      g.fillStyle = '#e8b36a';
      g.fillRect(48, -34, 34, 34);
      e(65, -34, 17, 5, '#f6d59c');
      line(
        [
          [49, -34],
          [65, -62],
          [81, -34],
        ],
        2.5,
        '#8f8088',
      );
    });
    at(1, () => {
      body(6, K1, K2, '#8a5a40', {
        shoulder: [2, -148],
        head: [2, -182],
        step: -12,
        long: 1,
        arms: [
          [
            [-26, -152],
            [-42, -176],
          ],
          [
            [-20, -146],
            [-40, -172],
          ],
        ],
      });
      g.fillStyle = '#4c4660';
      g.fillRect(-48, -194, 7, 26);
      g.fillStyle = '#dfe9f2';
      g.fillRect(-41, -191, 2.5, 20);
      line(
        [
          [22, -146],
          [-4, -100],
        ],
        4,
        '#8a6a5a',
      );
      e(24, -92, 13, 15, '#c98f6a');
    });
    at(2, () => {
      body(8, K1, '#56608a', '#54454f', lean);
      e(-42, -138, 6, 9, '#fffaf0');
      e(-42, -147, 7, 2.6, '#8a6a5a');
    });
    at(3, () => {
      body(-34, K2, '#5f5878', '#3f3540', { ...lean, head: [-22, -176], shoulder: [-12, -146] });
      body(26, K1, '#6a6590', '#c98f5e', { ...lean, long: 1, head: [-30, -166], shoulder: [-14, -136] });
    });
  });

// In the order the visual refers to them.
// 0-3 trees, 4 bushes, 5 clouds, 6 castle, 7 small things, 8 people, 9 mural, 10-11 more people,
// 12 by the river, 13-14 bare trees, 15-17 people dressed for rain
export const paintAll = () => [
  tree(0),
  tree(1),
  tree(2),
  tree(3),
  bushes(),
  clouds(),
  castle(),
  small(),
  people(0),
  mural(),
  people(1),
  people(2),
  riverside(),
  bareTree(0),
  bareTree(1),
  people(3),
  people(4),
  riverside(1),
];
