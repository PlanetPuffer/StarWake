// What the gas giant's sea of cloud is made of, drawn once on the GPU as its sky loads: a map of the sea from above (how
// high it stands, how high the shade of it reaches, its tone, how open it lies) and a small block of noise it is broken
// by. Both repeat without a seam, the map only well out in the haze. See cloudsea.js, which marches through them each frame.
import * as THREE from 'three';
import { drawOnce } from '../skybake.js';

export const TILE = 8192;  // the map's side, in units
const MAP = 1024;          // …and in pixels
const BLOCK = 64;          // the noise's side, in cells
/** The most the sea stands over or under its level, of the map alone. */
export const RISE = Object.freeze({ high: 520, low: -190 });

// Noise that repeats every `per` cells, 2D and 3D, of gradients and of the distance to the nearest of scattered points.
const REPEATING = /* glsl */ `
varying vec2 vUv;
vec3 hash33(vec3 p) { uvec3 q = uvec3(ivec3(p) + 32768) * uvec3(1597334673u, 3812015801u, 2798796415u); q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u); return vec3(q) / 4294967295.0; }
float grad3(vec3 p, vec3 per) {
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float s[8];
  for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2); s[k] = dot(hash33(mod(i + c, per)) * 2.0 - 1.0, f - c); }
  return mix(mix(mix(s[0], s[1], u.x), mix(s[2], s[3], u.x), u.y), mix(mix(s[4], s[5], u.x), mix(s[6], s[7], u.x), u.y), u.z);
}
// 1 at a scattered point, falling to 0 between them: round heads with creases where they meet.
float heads(vec3 p, float per) {
  vec3 i = floor(p), f = fract(p);
  float d = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = vec3(x, y, z), q = c + hash33(mod(i + c, per)) - f;
    d = min(d, dot(q, q));
  }
  return 1.0 - sqrt(d);
}`;

const NOISE = /* glsl */ `
uniform float uSlice;
${REPEATING}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float soft = grad3(p * 4.0, vec3(4.0)) * 0.6 + grad3(p * 8.0 + 0.5, vec3(8.0)) * 0.3 + grad3(p * 16.0, vec3(16.0)) * 0.15;
  float big = heads(p * 4.0, 4.0) * 0.6 + heads(p * 8.0, 8.0) * 0.27 + heads(p * 15.0, 15.0) * 0.13;
  float fine = heads(p * 7.0 + 0.3, 7.0) * 0.55 + heads(p * 14.0, 14.0) * 0.3 + heads(p * 22.0, 22.0) * 0.15;
  gl_FragColor = vec4(clamp(big * 0.8 + soft * 0.55 + 0.12, 0.0, 1.0), clamp(fine, 0.0, 1.0), clamp(soft + 0.5, 0.0, 1.0), 1.0);
}`;

// The sea: r how high it stands, g its tone (0 umber to 1 cream).
const LAND = /* glsl */ `
uniform vec3 uSeed;
${REPEATING}
float head2(vec2 p, float per, float n) { // round heads on the flat, a cell's own share of them missing
  vec2 i = floor(p), f = fract(p);
  float h = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(x, y); vec3 r = hash33(vec3(mod(i + c, per), n + uSeed.x));
    vec2 q = c + 0.15 + 0.7 * r.xy - f;
    float e = max(0.0, 1.0 - dot(q, q) / (0.55 + 0.6 * r.z));
    h = max(h, e * (0.6 + 0.4 * r.z));
  }
  return h;
}
// per: the cells across the tile each way, as many as p runs over, or the map has a seam.
float soft2(vec2 p, vec2 per, float n) { return grad3(vec3(p, n + 0.37 + uSeed.y), vec3(per, per.y)); }
float soft2(vec2 p, float per, float n) { return soft2(p, vec2(per), n); }
void main() {
  vec2 u = vUv;
  vec2 w = vec2(soft2(u * 6.0, 6.0, 1.0), soft2(u * 6.0, 6.0, 5.0)) * 0.05 + vec2(soft2(u * 19.0, 19.0, 9.0), soft2(u * 19.0, 19.0, 13.0)) * 0.012;
  vec2 q = u + w;
  // Belts run along x: long banks of cream with umber troughs between them, drawn out by the wind.
  float belt = 0.5 + 0.5 * sin(6.2831853 * (q.y * 7.0 + 0.9 * soft2(q * vec2(2.0, 4.0), vec2(2.0, 4.0), 17.0)));
  float trough = smoothstep(0.42, 0.04, belt);
  float broad = head2(q * 11.0, 11.0, 2.0), mid = head2(q * 27.0, 27.0, 3.0), small = head2(q * 61.0, 61.0, 4.0);
  float swell = soft2(q * 5.0, 5.0, 21.0);
  float h = -78.0 + 105.0 * broad + 62.0 * mid * (0.45 + 0.55 * broad) + 26.0 * small + 70.0 * swell - 95.0 * trough * (1.0 - 0.45 * broad);
  // Storm heads: a few great towers, heaped, each on a broad foot.
  vec2 t = u * 5.0, ti = floor(t);
  float tower = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(x, y); vec3 r = hash33(vec3(mod(ti + c, 5.0), 77.0 + uSeed.x));
    if (r.z < 0.45) continue;
    vec2 d = (c + 0.15 + 0.7 * r.xy - fract(t)) + w * 5.0;
    float e = max(0.0, 1.0 - length(d * vec2(0.8, 1.15)) / (0.26 + 0.13 * r.z));
    tower = max(tower, e * (0.55 + 0.45 * r.z));
  }
  // Nothing tall by the middle, where the works float.
  vec2 m = (u - 0.5) * ${TILE.toFixed(1)};
  tower *= smoothstep(1150.0, 1900.0, length(m));
  float foot = smoothstep(0.0, 0.3, tower);
  h += foot * (70.0 + 110.0 * mid + 46.0 * small) + 330.0 * tower * (0.55 + 0.75 * mid);
  h -= 60.0 * smoothstep(0.35, 0.0, abs(soft2(u * 9.0, 9.0, 31.0)) * 6.0) * (1.0 - smoothstep(0.0, 0.2, tower)); // clefts
  float tone = clamp(0.2 + 0.62 * smoothstep(0.05, 0.8, belt) + 0.55 * soft2(q * vec2(9.0, 31.0), vec2(9.0, 31.0), 41.0) + 0.14 * broad, 0.0, 1.0);
  gl_FragColor = vec4(clamp(h, ${RISE.low.toFixed(1)}, ${RISE.high.toFixed(1)}), tone, 0.0, 1.0);
}`;

// And its light: g how high the shade of what stands sunward of it reaches here, a how open it lies to the sky.
const SHADE = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uLand;
uniform vec3 uSunDir;
void main() {
  vec4 here = texture2D(uLand, vUv);
  vec2 way = normalize(uSunDir.xz) / ${TILE.toFixed(1)};
  float fall = uSunDir.y / length(uSunDir.xz), shade = -400.0;
  for (float i = 1.0; i <= 48.0; i++) { float s = 10.0 * i + 0.42 * i * i; shade = max(shade, texture2D(uLand, vUv + way * s).r - fall * s); }
  float round = 0.0;
  for (float i = 0.0; i < 16.0; i++) { float a = i * 2.39996, d = 24.0 + i * 15.0; round += max(0.0, texture2D(uLand, vUv + vec2(cos(a), sin(a)) * d / ${TILE.toFixed(1)}).r - here.r) / d; }
  gl_FragColor = vec4(here.r, shade, here.g, 1.0 / (1.0 + round / 16.0 * 2.6));
}`;

const target = (type) => new THREE.WebGLRenderTarget(MAP, MAP, { type, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });

/** The sea of a gas giant lit from `sunDir`: `map` (height, shade's height, tone, openness) and `noise`, `bake(renderer)` before the first frame, `dispose()`. */
export function createSeaBake(sunDir, [a, b]) {
  const map = target(THREE.HalfFloatType);
  const block = new THREE.WebGL3DRenderTarget(BLOCK, BLOCK, BLOCK, { depthBuffer: false });
  for (const k of ['wrapS', 'wrapT', 'wrapR']) block.texture[k] = THREE.RepeatWrapping;
  block.texture.minFilter = block.texture.magFilter = THREE.LinearFilter;
  return {
    map: map.texture,
    noise: block.texture,
    bake(renderer) {
      const land = target(THREE.HalfFloatType);
      drawOnce(renderer, land, LAND, { uSeed: new THREE.Vector3(a, b, 0) });
      drawOnce(renderer, map, SHADE, { uLand: land.texture, uSunDir: sunDir });
      land.dispose();
      for (let i = 0; i < BLOCK; i++) drawOnce(renderer, block, NOISE, { uSlice: (i + 0.5) / BLOCK }, i);
    },
    dispose() {
      map.dispose();
      block.dispose();
    },
  };
}
