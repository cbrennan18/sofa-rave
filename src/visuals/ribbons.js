// Ribbons: soft bands of light with trails, drawn with WebGL 2.
//
// A visual is: create(canvas) -> { name, resize(width, height), draw(sound, dt) }
// draw is only called while the visual is showing.
import { PALETTE, paletteRgb } from '../palette.js';

// ---- Tuning ---------------------------------------------------------------------------
// Distances are in half screen heights: 1.0 is from the middle of the screen to the top.
export const TUNING = {
  ribbons: 6, // how many
  spread: 0.55, // how far above and below the middle their resting places reach
  wander: 0.22, // how far those resting places slowly roam (also guards against burn-in)

  width: 0.04, // thickness in silence
  bassWidth: 0.06, // extra thickness at full bass
  wave: 0.16, // height of the waves
  bassSwell: 1.1, // how much bass makes the waves taller (1 = twice as tall)

  drift: 0.35, // flow speed with no music
  midDrift: 1.1, // extra flow speed at full mids

  shimmer: 0.014, // size of the fine ripple at full treble

  beatPush: 0.28, // how far a beat shoves ribbons outwards (0.28 = 28% further from centre)
  beatWidth: 0.025, // extra thickness on a beat
  beatSpeed: 1.6, // extra flow speed on a beat
  beatFall: 0.18, // seconds for the shove to die away

  trail: 0.45, // seconds for a trail to fade to about a third
  zoom: 0.12, // how fast trails drift outwards, per second
  bleed: 0.55, // how much trail colours run into each other, 0 to 1
  blackCut: 0.0015, // taken off every step, so trails end in true black

  hueSeconds: 70, // time for the colours to go once round the palette
  saturation: 0.85, // how much white is taken out of overlaps, 0 to 1
  quietBrightness: 0.45, // brightness when nothing is playing
};
// ---------------------------------------------------------------------------------------

// The animation advances in fixed steps, so it looks the same at any frame rate.
export const STEP = 1 / 60;

export function fixedSteps(carry, dt) {
  const steps = Math.min(6, Math.floor((carry + dt) / STEP + 0.5));
  return [steps, carry + dt - steps * STEP];
}

const POINTS = 180;
const GLOW = 3; // the drawn strip is this many widths across

const FULL_SCREEN = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

// Last frame, zoomed a touch, blurred and dimmed.
const FADE = `#version 300 es
precision highp float;
uniform sampler2D previous;
uniform vec2 texel;
uniform float zoom, fade, cut, bleed;
in vec2 uv;
out vec4 colour;
void main() {
  vec2 p = (uv - 0.5) / zoom + 0.5;
  vec2 d = texel * 1.5;
  vec3 around = (texture(previous, p + d).rgb + texture(previous, p - d).rgb
    + texture(previous, p + vec2(d.x, -d.y)).rgb + texture(previous, p + vec2(-d.x, d.y)).rgb) * 0.25;
  vec3 c = mix(texture(previous, p).rgb, around, bleed);
  colour = vec4(max(c * fade - cut, 0.0), 1.0);
}`;

const RIBBON_VERTEX = `#version 300 es
layout(location = 0) in vec4 vertex; // x, y, side (-1 to 1), along (0 to 1)
out float side, along;
void main() {
  side = vertex.z;
  along = vertex.w;
  gl_Position = vec4(vertex.xy, 0.0, 1.0);
}`;

const RIBBON_FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 stops[${PALETTE.length}];
uniform float hue, phase, brightness;
in float side, along;
out vec4 colour;
vec3 palette(float t) {
  float x = fract(t) * ${PALETTE.length}.0;
  int i = int(x);
  return mix(stops[i], stops[(i + 1) % ${PALETTE.length}], fract(x));
}
void main() {
  float d = abs(side);
  float core = exp(-d * d * 10.0);
  float halo = exp(-d * 3.5) * (1.0 - smoothstep(0.7, 1.0, d));
  float alpha = min(1.0, core * 0.9 + halo * 0.25);
  // Colour changes along the ribbon and, a little, across it, like wet paint.
  float t = hue + along * 0.9 + side * 0.11 + 0.035 * sin(side * 13.0 + along * 23.0 + phase);
  float a = alpha * brightness;
  colour = vec4(palette(t) * a, a);
}`;

// To the screen. Takes the white out of overlaps so colours stay saturated.
const SHOW = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform float saturation;
in vec2 uv;
out vec4 colour;
void main() {
  vec3 c = texture(image, uv).rgb;
  float high = max(c.r, max(c.g, c.b));
  float low = min(c.r, min(c.g, c.b)) * saturation;
  vec3 rich = (c - low) * (high / max(high - low, 1e-5));
  colour = vec4(rich / max(1.0, high), 1.0);
}`;

function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`Ribbons shader: ${gl.getProgramInfoLog(p)}`);
  }
  const uniforms = {};
  return { use: () => gl.useProgram(p), at: (name) => (uniforms[name] ??= gl.getUniformLocation(p, name)) };
}

export function createRibbons(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('WebGL 2 is not available');

  let fade, ribbon, show, buffer, ribbonArray, emptyArray;
  let targets = []; // two, swapped each step: last frame and this one
  let carry = 0;
  let phase = 0;
  let time = 0;
  let push = 0;
  let presence = TUNING.quietBrightness;
  const vertices = new Float32Array(POINTS * 2 * 4);

  function init() {
    gl.getExtension('EXT_color_buffer_float'); // fine gradients need more than 8 bits
    fade = program(gl, FULL_SCREEN, FADE);
    ribbon = program(gl, RIBBON_VERTEX, RIBBON_FRAGMENT);
    show = program(gl, FULL_SCREEN, SHOW);
    emptyArray = gl.createVertexArray();
    ribbonArray = gl.createVertexArray();
    gl.bindVertexArray(ribbonArray);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    ribbon.use();
    gl.uniform3fv(ribbon.at('stops'), paletteRgb());
  }

  function createTarget() {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, canvas.width, canvas.height);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, frame };
  }

  function createTargets() {
    targets.forEach(({ texture, frame }) => {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
    });
    targets = [createTarget(), createTarget()];
  }

  // Fills the vertex buffer with ribbon i as a strip along its wavy centre line.
  function shape(i, sound) {
    const aspect = canvas.width / canvas.height;
    const T = TUNING;
    const seed = i * 2.39996; // spreads the ribbons' timings apart
    const lane = (T.ribbons > 1 ? (i / (T.ribbons - 1)) * 2 - 1 : 0) * T.spread
      + T.wander * Math.sin(phase * 0.21 + seed);
    const height = T.wave * (1 + T.bassSwell * sound.bass);
    const thickness = T.width + T.bassWidth * sound.bass + T.beatWidth * push;
    const wave = (x) => lane * (1 + T.beatPush * push)
      + height * (0.65 * Math.sin(x * (1.3 + 0.17 * i) + phase * 0.9 + seed)
        + 0.35 * Math.sin(x * (2.9 - 0.21 * i) - phase * 1.3 + seed * 2));
    const ripple = (x) => T.shimmer * sound.treble * Math.sin(x * 34 + time * 11 + seed);

    const left = -aspect * 1.15;
    const step = (-2 * left) / (POINTS - 1);
    for (let p = 0; p < POINTS; p++) {
      const x = left + p * step;
      const y = wave(x) + ripple(x);
      const slope = (wave(x + 0.01) - wave(x)) / 0.01;
      // Offset straight up and down, so the strip can never fold over itself. Scaling by
      // the slope keeps the thickness even where the ribbon is steep.
      const half = thickness * GLOW * Math.hypot(1, slope)
        * (0.65 + 0.35 * Math.sin(x * 2.1 + phase * 0.7 + seed * 3));
      const along = p / (POINTS - 1);
      vertices.set([x / aspect, y + half, 1, along, x / aspect, y - half, -1, along], p * 8);
    }
  }

  function step(sound, beat) {
    const T = TUNING;
    // A beat takes effect at once; only its fall is gradual.
    push = Math.max(beat, push * Math.exp(-STEP / T.beatFall));
    phase += STEP * (T.drift + T.midDrift * sound.mid + T.beatSpeed * push);
    time += STEP;
    const target = sound.silent ? T.quietBrightness : 1;
    presence += (target - presence) * (1 - Math.exp(-STEP / 1.5));

    const [from, to] = targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.disable(gl.BLEND);
    fade.use();
    gl.bindVertexArray(emptyArray);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform2f(fade.at('texel'), 1 / canvas.width, 1 / canvas.height);
    gl.uniform1f(fade.at('zoom'), 1 + T.zoom * STEP);
    gl.uniform1f(fade.at('fade'), Math.exp(-STEP / T.trail));
    gl.uniform1f(fade.at('cut'), T.blackCut);
    gl.uniform1f(fade.at('bleed'), T.bleed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    ribbon.use();
    gl.bindVertexArray(ribbonArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.uniform1f(ribbon.at('phase'), phase);
    gl.uniform1f(ribbon.at('brightness'), presence);
    for (let i = 0; i < T.ribbons; i++) {
      shape(i, sound);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
      gl.uniform1f(ribbon.at('hue'), time / T.hueSeconds + i / T.ribbons);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, POINTS * 2);
    }
    targets = [to, from];
  }

  init();
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    targets = [];
    init();
    createTargets();
  });

  return {
    name: 'Ribbons',
    resize(width, height) {
      if (canvas.width === width && canvas.height === height && targets.length) return;
      canvas.width = width;
      canvas.height = height;
      createTargets();
    },
    draw(sound, dt) {
      if (gl.isContextLost() || !targets.length) return;
      let steps;
      [steps, carry] = fixedSteps(carry, dt);
      // The beat is applied once, on the first step, however many steps this frame takes.
      for (let i = 0; i < steps; i++) step(sound, i ? 0 : sound.beat);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      show.use();
      gl.bindVertexArray(emptyArray);
      gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
      gl.uniform1f(show.at('saturation'), TUNING.saturation);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
