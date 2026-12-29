// The rock a wild mimic has grown round it: noise-displaced lumps, in a field's four kinds of stone.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { createNoise3D, fbm3 } from '../core/noise.js';

/** How each rock material is drawn: six tints spread over the rocks, and the surface. */
export const ROCK_LOOKS = {
  rock: { tints: [0x8d8378, 0x6f655c, 0x9a8a76, 0x7b6f69, 0x5f5a55, 0xa38f7a], roughness: 0.95, metalness: 0.05 },
  ice: { tints: [0xcfe3ee, 0xb6d2e2, 0xe4eef4, 0x9fbfd4, 0xd8e6ec, 0xaac8d8], roughness: 0.4, metalness: 0.05 },
  metal: { tints: [0x8a8f96, 0x6d7279, 0x9c9a92, 0x7a7f86, 0x5d6168, 0xa39f94], roughness: 0.5, metalness: 0.6 },
  carbon: { tints: [0x3b3632, 0x2e2a27, 0x45403a, 0x332e2b, 0x29251f, 0x4a433c], roughness: 0.9, metalness: 0.1 },
};

/**
 * A rock shape scaled so the sim's collision sphere (radius 1 before instance
 * scaling) sits on its outer surface: proportions stay close to round, and the
 * sphere passes through the 90th-percentile vertex, so only a few bumps poke
 * past it and no flank sits far inside it (which would be an invisible wall).
 */
export function rockGeometry(seed) {
  const rng = createRng(seed);
  const noise = createNoise3D(rng);
  const stretch = new THREE.Vector3(rng.range(0.9, 1.1), rng.range(0.85, 1.0), rng.range(0.92, 1.12));
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lengths = new Float32Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const big = fbm3(noise, v.x * 1.2, v.y * 1.2, v.z * 1.2, { octaves: 3 });
    const fine = fbm3(noise, v.x * 4 + 9, v.y * 4, v.z * 4, { octaves: 4 });
    const crater = Math.max(0, fbm3(noise, v.x * 2.5 + 3, v.y * 2.5, v.z * 2.5, { octaves: 2 }) - 0.35);
    const r = 1 + big * 0.2 + fine * 0.06 - crater * 0.35;
    v.multiplyScalar(r).multiply(stretch);
    pos.setXYZ(i, v.x, v.y, v.z);
    lengths[i] = v.length();
    const shade = 0.75 + fine * 0.35 - crater * 0.5;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = shade;
  }
  const outer = lengths.slice().sort()[Math.floor(pos.count * 0.9)];
  geo.scale(1 / outer, 1 / outer, 1 / outer);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
