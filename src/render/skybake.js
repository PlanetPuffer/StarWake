// What a planet's sky is made of, drawn once on the GPU as its surface loads and only looked up after: a sheet of clouds
// of one kind, with smoke puffs beside them, and the thin high cloud over the whole sky. Worked out per pixel per frame
// the high cloud alone cost a millisecond.
import * as THREE from 'three';
import { NOISE_GLSL } from './glsl.js';

export const SHEET = 2048;   // the sheet's side, in pixels
const HIGH = 1536;           // the high cloud's map's

/** The kinds of cloud there are, by the number the sheet's shader knows them by. */
export const KINDS = Object.freeze({ heap: 0, bank: 1, streak: 2, veil: 3 });

const VERTEX = 'varying vec2 vUv;\nvoid main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/**
 * Where the sheet's tiles lie (the runtime's shaders cut them by it): in its top half two rows of two clouds from the
 * side, twice as wide as high; under them a row of four clouds from straight above or below; and at its foot four puffs.
 */
export const TILE_GLSL = /* glsl */ `
vec2 sideTile(vec2 uv, float n) { return (vec2(mod(n, 2.0), floor(n * 0.5)) + uv) * vec2(0.5, 0.25) + vec2(0.0, 0.5); }
vec2 flatTile(vec2 uv, float n) { return (vec2(n, 1.0) + uv) * 0.25; }
vec2 puffTile(vec2 uv, float n) { return (vec2(n, 0.0) + uv) * 0.25; }`;

// How thick the cloud is, over the sheet.
const THICKNESS = /* glsl */ `
varying vec2 vUv;
uniform int uKind;
${NOISE_GLSL}
float at(vec2 p, float n, int count) { return fbm(vec3(p, n * 7.31 + 3.7), count); }
// Round lumps with creases between them, about 0 to 1: a cumulus's own grain.
float lumps(vec2 p, float n) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { sum += amp * abs(snoise(vec3(p, n * 5.17 + float(i) * 3.1))); p = p * 2.1 + 5.3; amp *= 0.5; }
  return sum;
}
float hash(float x) { return fract(sin(x * 127.1 + 31.7) * 43758.5453); }
float bowl(vec2 p, vec2 c, float r) { vec2 d = p - c; return max(0.0, 1.0 - dot(d, d) / (r * r)) * r * 3.4; }

// From the side: p is -2 to 2 across and -1 to 1 up.
float heap(vec2 p, float n) {
  vec2 w = p + vec2(at(p * 1.5, n, 3), at(p * 1.5 + 9.0, n, 3)) * 0.16 + vec2(at(p * 7.0, n, 3), at(p * 7.0 + 4.0, n, 3)) * 0.05;
  float q = 0.0, towers = 2.0 + floor(hash(n + 1.0) * 2.99);
  for (float t = 0.0; t < 4.0; t++) {
    if (t >= towers) break;
    float s = n * 13.0 + t * 37.0, x = (t + 0.5) / towers * 2.1 - 1.05 + (hash(s) - 0.5) * 0.5, tall = (0.5 + 0.5 * hash(s + 1.0)) * (1.0 - abs(x) * 0.42);
    for (float i = 0.0; i < 16.0; i++) {
      float h = hash(s + i * 3.0 + 2.0);
      q += bowl(w, vec2(x + (hash(s + i * 3.0 + 3.0) - 0.5) * 0.9 * (1.0 - h * 0.55), -0.6 + h * 1.25 * tall), (0.15 + 0.16 * hash(s + i * 3.0 + 4.0)) * (1.05 - h * 0.35));
    }
  }
  for (float i = 0.0; i < 16.0; i++) q += bowl(w, vec2((i + hash(n + i * 5.0)) / 16.0 * 2.9 - 1.45, -0.56 + 0.1 * hash(n + i * 5.0 + 1.0)), 0.12 + 0.12 * hash(n + i * 5.0 + 2.0));
  q *= clamp((p.y + 0.74 + at(vec2(p.x * 2.0, 3.0), n, 4) * 0.09) * 6.0, 0.0, 1.0); // its flat foot
  return max(0.0, q - 0.12 - (0.5 - lumps(p * 2.6, n)) * 0.75);
}
float bank(vec2 p, float n) {
  float f = at(p * vec2(0.62, 2.3), n, 6) * 0.5 + 0.5, x = p.x / 1.92, y = (p.y + 0.1) / (p.y > -0.1 ? 0.66 : 0.4);
  float edge = max(0.0, 1.0 - x * x) * max(0.0, 1.0 - y * y);
  return max(0.0, f - 0.7 + edge * 0.5) * 3.0 * min(1.0, edge * 3.0);
}
float streak(vec2 p, float n) {
  p.y += 0.12 * at(vec2(p.x * 0.5, 1.0), n, 2);
  float f = at(p * vec2(0.45, 4.6), n, 6) * 0.5 + 0.5, x = p.x / 1.94, y = p.y / 0.42;
  float edge = max(0.0, 1.0 - x * x) * max(0.0, 1.0 - y * y);
  return max(0.0, f - 0.66 + edge * 0.34) * 2.1 * min(1.0, edge * 2.6);
}
// A ribbon hanging in folds, its threads trailing off below.
float veil(vec2 p, float n) {
  float line = 0.42 + 0.3 * at(vec2(p.x * 0.55, 0.0), n, 3), down = line - p.y, x = p.x / 1.92;
  float folds = 0.45 + 0.55 * smoothstep(-0.5, 0.6, at(vec2(p.x * 2.6 + down * 0.35, down * 0.3), n, 3)), threads = 0.6 + 0.4 * at(vec2(p.x * 11.0 + down * 0.8, down * 0.5), n + 2.0, 4);
  float longest = 0.75 + 0.55 * at(vec2(p.x * 1.3, 4.0), n, 3);
  return smoothstep(0.0, 0.07, down) * exp(-max(0.0, down) / longest * 2.6) * (1.0 - smoothstep(0.5, 1.0, -p.y)) * folds * threads * max(0.0, 1.0 - x * x) * 1.25;
}
// From straight above or below: p is -1 to 1 each way.
float patchOf(vec2 p, float n) {
  float r2 = dot(p, p) * (1.0 + 0.5 * at(p * 1.1, n + 5.0, 2)), edge = max(0.0, 1.0 - r2 * 1.12);
  if (uKind == 0) return max(0.0, edge * 1.9 - 0.25 - (0.5 - lumps(p * 2.3, n + 8.0)) * 1.5 + at(p * 1.6, n, 3) * 0.7) * min(1.0, edge * 4.0);
  if (uKind == 1) return max(0.0, at(p * vec2(1.0, 2.1), n + 8.0, 6) * 0.5 - 0.2 + edge * 0.56) * 2.8 * min(1.0, edge * 3.0);
  if (uKind == 2) return max(0.0, at(p * vec2(0.7, 5.0) + vec2(0.0, 0.5 * p.x * p.x), n + 8.0, 6) * 0.5 - 0.16 + edge * 0.34) * 2.0 * min(1.0, edge * 2.6);
  float bend = p.y + 0.35 * at(p * 0.9, n, 3), ribbon = exp(-bend * bend * 10.24) + 0.6 * exp(-(bend - 0.45) * (bend - 0.45) * 25.0);
  return ribbon * (0.55 + 0.45 * at(vec2(p.x * 2.2, bend * 9.0), n, 4)) * min(1.0, edge * 2.0) * 0.9;
}
float puff(vec2 p, float n) {
  vec2 w = p + vec2(at(p * 1.8, n, 3), at(p * 1.8 + 6.0, n, 3)) * 0.2;
  float q = 0.0;
  for (float i = 0.0; i < 14.0; i++) { float a = hash(n * 9.0 + i) * 6.283, d = 0.5 * sqrt(hash(n * 9.0 + i + 40.0)); q += bowl(w, vec2(cos(a), sin(a)) * d, 0.2 + 0.2 * hash(n * 9.0 + i + 80.0)); }
  return max(0.0, q * 0.8 - 0.1 - (0.5 - lumps(p * 2.0, n + 3.0)) * 0.9) * (1.0 - smoothstep(0.7, 0.98, length(p)));
}
void main() {
  vec2 cell = vUv * 4.0;
  float q;
  if (cell.y >= 2.0) { // from the side
    vec2 c = vec2(vUv.x * 2.0, cell.y - 2.0), p = fract(c) * vec2(4.0, 2.0) - vec2(2.0, 1.0);
    float n = floor(c.x) + 2.0 * floor(c.y);
    q = uKind == 0 ? heap(p, n) : uKind == 1 ? bank(p, n) : uKind == 2 ? streak(p, n) : veil(p, n);
    q *= (1.0 - smoothstep(0.93, 1.0, abs(p.x) * 0.5)) * (1.0 - smoothstep(0.93, 1.0, abs(p.y)));
  } else {
    vec2 p = fract(cell) * 2.0 - 1.0;
    q = cell.y >= 1.0 ? patchOf(p, floor(cell.x)) : puff(p, floor(cell.x));
    q *= 1.0 - smoothstep(0.93, 1.0, max(abs(p.x), abs(p.y)));
  }
  gl_FragColor = vec4(q, 0.0, 0.0, 1.0);
}`;

// The light let down through it: red from the upper left, green from the upper right, blue from straight below (from the
// side) or through its thickness (from above or below); alpha how much it covers.
const LIGHT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uThick;
uniform float uDense, uCover;
vec2 low, high; // the tile's own bounds: no light nor shade from its neighbours
float thick(vec2 uv) { return any(lessThan(uv, low)) || any(greaterThan(uv, high)) ? 0.0 : texture2D(uThick, uv).r; }
float through(vec2 way, float far) {
  float sum = 0.0;
  for (float i = 1.0; i < 15.0; i++) { float t = i / 14.0; sum += thick(vUv + way * far * t * t) * t; } // closer steps first, for the grain
  return sum * far * 2.0 / 14.0;
}
void main() {
  bool side = vUv.y >= 0.5;
  vec2 size = side ? vec2(0.5, 0.25) : vec2(0.25);
  low = floor(vUv / size) * size;
  high = low + size;
  float q = thick(vUv), scale = uDense * 105.0;
  vec2 up = side ? vec2(0.55, 0.83) : vec2(0.8, 0.6);
  float left = exp(-scale * through(vec2(-up.x, up.y), 0.085)), right = exp(-scale * through(up, 0.085));
  float under = side ? exp(-scale * 1.4 * through(vec2(0.0, -1.0), 0.07)) : exp(-q * 1.1);
  gl_FragColor = vec4(left, right, under, 1.0 - exp(-q * uCover));
}`;

// The high cloud, on a flat map of the sky's upper half (the way v at v.xz / (1 + v.y)): long combed streaks, bent.
const HIGH_CLOUD = /* glsl */ `
varying vec2 vUv;
${NOISE_GLSL}
float n(vec2 p, float o) { return snoise(vec3(p, o)) * 0.5 + 0.5; }
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float r = min(dot(q, q), 1.0), y = (1.0 - r) / (1.0 + r);
  vec2 p = 2.0 * q / (1.0 + r) / (y + 0.12);
  p = mat2(0.8, 0.6, -0.6, 0.8) * p;
  p += 0.3 * vec2(n(p * 0.62, 1.0), n(p * 0.62, 8.0));
  vec2 s = p * vec2(0.42, 1.7);
  float f = 0.46 * n(s, 2.0) + 0.25 * n(s * 2.1, 3.0) + 0.15 * n(s * 4.3, 4.0) + 0.09 * n(s * 9.0, 5.0) + 0.05 * n(s * 19.0, 6.0);
  float patches = smoothstep(0.3, 0.75, n(p * 0.33, 11.0));
  gl_FragColor = vec4(smoothstep(0.47, 0.88, f) * (0.35 + 0.65 * patches) * smoothstep(0.02, 0.24, y), 0.0, 0.0, 1.0);
}`;

const programs = new Map(); // by its shader, the first material drawn with it, never let go: the next surface waits for no compile
const plane = new THREE.PlaneGeometry(2, 2), eye = new THREE.Camera();

/** Draw `fragmentShader` with `uniforms` over all of `target` (its `layer`, of a block), once. */
export function drawOnce(renderer, target, fragmentShader, uniforms, layer = 0) {
  if (!programs.has(fragmentShader)) {
    const own = Object.fromEntries(Object.keys(uniforms).map((k) => [k, { value: null }]));
    programs.set(fragmentShader, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: own, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
  }
  const kept = programs.get(fragmentShader);
  for (const [k, value] of Object.entries(uniforms)) kept.uniforms[k].value = value;
  kept.uniformsNeedUpdate = true;
  const quad = new THREE.Mesh(plane, kept), was = renderer.getRenderTarget();
  quad.frustumCulled = false;
  renderer.setRenderTarget(target, layer);
  renderer.render(quad, eye);
  renderer.setRenderTarget(was);
}

const texture = (side, options) => new THREE.WebGLRenderTarget(side, side, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, ...options });

// How dark each kind's own shade is, and how soon it covers what is behind it.
const BODY = { heap: { dense: 0.95, cover: 2.7 }, bank: { dense: 0.75, cover: 2.2 }, streak: { dense: 0.6, cover: 2.4 }, veil: { dense: 0.35, cover: 1.5 } };

/** The sheet of clouds of `kind` (one of KINDS): `texture`, `bake(renderer)` before the first frame, and `dispose()`. */
export function createCloudSheet(kind) {
  const sheet = texture(SHEET, { anisotropy: 4 }), { dense, cover } = BODY[kind];
  return {
    texture: sheet.texture,
    bake(renderer) {
      const thick = new THREE.WebGLRenderTarget(SHEET, SHEET, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false });
      drawOnce(renderer, thick, THICKNESS, { uKind: KINDS[kind] });
      drawOnce(renderer, sheet, LIGHT, { uThick: thick.texture, uDense: dense, uCover: cover });
      thick.dispose();
    },
    dispose() { sheet.dispose(); },
  };
}

/** The high cloud's map, as createCloudSheet: its red is how much cloud, by the way v at v.xz / (1 + v.y) * 0.5 + 0.5. */
export function createHighCloud() {
  const map = texture(HIGH, { format: THREE.RedFormat });
  return {
    texture: map.texture,
    bake(renderer) { drawOnce(renderer, map, HIGH_CLOUD, {}); },
    dispose() { map.dispose(); },
  };
}
