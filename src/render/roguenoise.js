// Noise kept in one small volume, for what would otherwise work it out again for each of its pixels: the rogues' wrecks'
// rust and wear (rogueview.js), and their sky as it is painted (roguesky.js). In red plain noise; in green four octaves of
// it, eight cells to the side; it tiles. Made once a page.
import * as THREE from 'three';

const SIDE = 64, STEP = 32768;
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const volume = { value: null };

/** The volume as a uniform, filled by `makeNoise`. */
export const uNoise = volume;

/** Makes the volume in steps, if it is not made. */
export function* makeNoise() {
  if (volume.value) return;
  const n = SIDE, raw = new Float32Array(n ** 3), data = new Uint16Array(n ** 3 * 2), half = THREE.DataUtils.toHalfFloat;
  let s = 12345;
  for (let i = 0; i < raw.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; raw[i] = s / 4294967296; }
  // `raw` read between its points, tiling every `m` of them, from `off` in.
  const at = (x, y, z, m, off) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k);
    const x0 = (i % m) + off, x1 = ((i + 1) % m) + off, y0 = n * ((j % m) + off), y1 = n * (((j + 1) % m) + off), z0 = n * n * ((k % m) + off), z1 = n * n * (((k + 1) % m) + off);
    return mix(mix(mix(raw[x0 + y0 + z0], raw[x1 + y0 + z0], u), mix(raw[x0 + y1 + z0], raw[x1 + y1 + z0], u), v), mix(mix(raw[x0 + y0 + z1], raw[x1 + y0 + z1], u), mix(raw[x0 + y1 + z1], raw[x1 + y1 + z1], u), v), w);
  };
  for (let i = 0; i < raw.length; i++) {
    if (i && i % STEP === 0) yield;
    const x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / (n * n));
    data[i * 2] = half(raw[i]);
    data[i * 2 + 1] = half(0.5 * at(x / 8, y / 8, z / 8, 8, 0) + 0.25 * at(x / 4, y / 4, z / 4, 16, 9) + 0.125 * at(x / 2, y / 2, z / 2, 32, 27) + 0.094 * raw[(i + 137813) % raw.length]);
  }
  const map = new THREE.Data3DTexture(data, n, n, n);
  Object.assign(map, { format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, generateMipmaps: true, needsUpdate: true });
  volume.value = map;
}

/** `n3` the plain noise and `fbm` its octaves at a place, both 0 to 1; `fbmAt` at a level of detail given, for inside a branch. */
export const VOLUME_GLSL = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${SIDE.toFixed(1)}, 0.0).r; }
float fbm(vec3 p) { return texture(uNoise, p * 0.125 + 0.0078).g; }
float fbmAt(vec3 p, float lod) { return textureLod(uNoise, p * 0.125 + 0.0078, lod).g; }`;

/** What is bright here stays under what glows (highframe.js BLOOM_THRESHOLD): a wall in the sun and a cloud top are lit, not lamps. */
export const HELD_GLSL = /* glsl */ `
vec3 held(vec3 c) { float m = max(c.r, max(c.g, c.b)); return m < 0.4 ? c : c * (0.4 + 0.3 * (1.0 - exp((0.4 - m) / 0.3))) / m; }`;
