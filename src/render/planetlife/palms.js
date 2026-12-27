// Palms by the shore, round you: on dry, gentle ground close over the sea and nowhere else. They lean in the wind and away from your ship as it
// passes low.
import * as THREE from 'three';
import { createNoise3D } from '../../core/noise.js';
import { createRng, hashSeed } from '../../core/rng.js';
import { drawnGround } from './land.js';
import { living } from './living.js';
import { palm } from './seabodies.js';
import { createStrewn } from './strewn.js';

/** At most how many a square of land, how high they are, how far over the sea they stand, on ground how level (the up of its normal), how far they are drawn, and how much of the shore they take. */
export const PALMS = Object.freeze({ of: 4, high: [8, 13], over: [2.5, 26], up: 0.84, reach: 520, share: 0.5 });
const CELL = 60;
const PLACE = /* glsl */ `vec2 off = aAt.xz - uShip.xz; float far = length(off), size = aAt.w * (1.0 - smoothstep(${(PALMS.reach * 0.8).toFixed(1)}, ${PALMS.reach.toFixed(1)}, far));
  float near = (1.0 - smoothstep(15.0, 90.0, far)) * (1.0 - smoothstep(35.0, 100.0, uShip.y - aAt.y)), gust = sin(uLifeTime * 1.1 - dot(aAt.xz, uAir) * 0.018 + aHow.x * 2.0);
  vec2 lean = uAir * (0.1 + 0.09 * (0.5 + 0.5 * gust) + 0.03 * sin(uLifeTime * 4.0 + aHow.x * 30.0)) + off / max(far, 1.0) * near * 0.45;
  mat3 turn = standing(); vec3 objectNormal = normalize(turn * normal + vec3(0.0, 0.35, 0.0)), transformed = turn * position;
  transformed.xz += lean * limb.x; transformed.y -= dot(lean, lean) * limb.x * 0.5; transformed = aAt.xyz + transformed * size;`;

export function createPalms({ terrain, seed, shared, fill, barsNear }) {
  const { wind, liquid } = terrain.plan, noise = createNoise3D(createRng(seed).fork('palms')), up = new THREE.Vector3(), uShip = { value: new THREE.Vector3() };
  const material = living(shared, { name: 'palm', fill, uniforms: { uShip, uAir: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) } }, pars: 'uniform vec3 uShip; uniform vec2 uAir;', place: PLACE });
  function grow(i, j) {
    const r = createRng(hashSeed(seed, 'palms', i, j)), palms = [], ground = drawnGround(terrain);
    let bars = null;
    for (let t = 0; t < PALMS.of; t++) {
      const x = (i + r.next()) * CELL, z = (j + r.next()) * CELL, luck = r.next(), big = r.next(), y = ground.at(x, z), over = y - liquid.level;
      if (over < PALMS.over[0] || over > PALMS.over[1] || 0.5 + 0.5 * noise(x / 170, 3.3, z / 170) < 1 - PALMS.share * (0.7 + 0.6 * luck) || terrain.normalAt(x, z, up).y < PALMS.up) continue;
      bars ??= barsNear((i + 0.5) * CELL, (j + 0.5) * CELL, CELL, PALMS.high[1]);
      if (bars.some((b) => !(b.from > y) && Math.hypot(b.x - x, b.z - z) < b.r + 1) || palms.some((p) => Math.hypot(p.x - x, p.z - z) < 5)) continue;
      palms.push({ x, y, z, size: PALMS.high[0] + (PALMS.high[1] - PALMS.high[0]) * big ** 1.6, turn: luck * 44, how: [luck, 0, 0, 0] });
    }
    return palms;
  }
  return createStrewn({ name: 'palms', geometry: palm(), material, uShip, cell: CELL, reach: PALMS.reach, most: 600, squares: 6, grow });
}
