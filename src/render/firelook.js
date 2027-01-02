// What the fires share: the noise they are torn by, and their colours from the rim to the heart. Used by burners.js, bargewave.js and gatefire.js.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

const SIZE = 256; // the noise's width in pixels

/** A noise that repeats, 0 to 1, in two grains: red the slow one, green the fine. */
export function fireGrain() {
  const data = new Uint8Array(SIZE * SIZE * 2), rng = createRng(41);
  for (const [c, first] of [[0, 4], [1, 6]]) {
    const layers = [0, 1, 2, 3].map((o) => { const n = first << o; return { n, amp: 0.5 ** (o + 1), at: Float32Array.from({ length: n * n }, () => rng.range(0, 1)) }; });
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (const { n, amp, at } of layers) {
        const u = (x / SIZE) * n, v = (y / SIZE) * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % n, j1 = (j + 1) % n;
        sum += amp * ((at[j * n + i] * (1 - s) + at[j * n + i1] * s) * (1 - t) + (at[j1 * n + i] * (1 - s) + at[j1 * n + i1] * s) * t);
      }
      data[2 * (y * SIZE + x) + c] = Math.round(255 * Math.min(1, sum));
    }
  }
  const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGFormat);
  Object.assign(map, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, anisotropy: 4 });
  return map;
}

export const FIRE_LOOK = /* glsl */ `
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Dark red at the rim, orange in the \`flame\`, yellow at its \`heart\` (both 0 to 1). */
vec3 fireTone(float flame, float heart) { return mix(mix(vec3(0.3, 0.04, 0.006), vec3(0.95, 0.3, 0.04), flame), vec3(1.25, 0.72, 0.24), heart); }`;
