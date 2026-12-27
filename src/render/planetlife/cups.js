// The cups of the alien ground: open and softly lit from within, in clumps on the gentler swells. As your ship comes low they shut and go dark before it, one
// after another, and open again some seconds after it has gone.
import * as THREE from 'three';
import { createNoise3D } from '../../core/noise.js';
import { createRng, hashSeed } from '../../core/rng.js';
import { drawnGround } from './land.js';
import { living } from './living.js';
import { createStrewn } from './strewn.js';
import { cup } from './worldbodies.js';

/** At most how many a square of land, how high they are, on ground how level (the up of its normal), how far from a target's ground, how far they are drawn, and how much of the land has any. */
export const CUPS = Object.freeze({ of: 6, high: [5.5, 10], up: 0.86, off: 40, reach: 500, share: 0.27 });
/** They shut from `far` to `near` of your ship's way of the last seconds, by ground; and none while you are more than `over` above them. */
export const SHY = Object.freeze({ near: 26, far: 76, over: [55, 120], lasts: 2 });
const CELL = 60, APART = 4;
const PLACE = /* glsl */ `float far = length(aAt.xz - uShip.xz), size = aAt.w * (1.0 - smoothstep(${(CUPS.reach * 0.75).toFixed(1)}, ${CUPS.reach.toFixed(1)}, far));
  vec2 back = uWent.xz - uShip.xz, to = aAt.xz - uShip.xz; float along = clamp(dot(to, back) / max(dot(back, back), 1.0), 0.0, 1.0), near = length(to - back * along);
  float shut = (1.0 - smoothstep(${SHY.near.toFixed(1)}, ${SHY.far.toFixed(1)}, near + 24.0 * (aHow.x - 0.5))) * (1.0 - smoothstep(${SHY.over[0].toFixed(1)}, ${SHY.over[1].toFixed(1)}, uShip.y - aAt.y));
  shut = smoothstep(0.15, 0.7, shut); vec3 local = position; local.xz *= 1.0 - 0.84 * shut * limb.y; local.y += 0.09 * shut * limb.y - 0.1 * shut * step(0.71, position.y);
  vec2 lean = uAir * (0.04 + 0.05 * sin(uLifeTime * 0.9 - dot(aAt.xz, uAir) * 0.02 + aHow.x * 9.0));
  mat3 turn = standing(); vec3 objectNormal = normalize(turn * normal + vec3(0.0, 0.3, 0.0)), transformed = turn * local; transformed.xz += lean * limb.x; transformed = aAt.xyz + transformed * size;
  vLit = limb.z * (1.0 - shut) * (0.85 + 0.15 * sin(uLifeTime * 1.2 + aHow.x * 20.0));`;

export function createCups({ terrain, seed, shared, fill, fought, barsNear }) {
  const { wind } = terrain.plan, noise = createNoise3D(createRng(seed).fork('cups')), up = new THREE.Vector3(), uShip = { value: new THREE.Vector3() }, uWent = { value: new THREE.Vector3(0, 1e5, 0) };
  const material = living(shared, { name: 'cup', fill, uniforms: { uShip, uWent, uAir: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) } }, both: 'varying float vLit;', pars: 'uniform vec3 uShip, uWent; uniform vec2 uAir;', place: PLACE, glow: 'totalEmissiveRadiance += diffuseColor.rgb * vLit * 0.52;' });
  material.side = THREE.FrontSide; // (a petal is lit within and dark without)
  function grow(i, j) {
    const r = createRng(hashSeed(seed, 'cups', i, j)), cups = [], ground = drawnGround(terrain);
    let bars = null;
    for (let t = 0; t < CUPS.of; t++) {
      const x = (i + r.next()) * CELL, z = (j + r.next()) * CELL, luck = r.next(), big = r.next();
      if (0.5 + 0.5 * noise(x / 190, 5.1, z / 190) < 1 - CUPS.share * (0.8 + 0.4 * luck) || fought(x, z, CUPS.off)) continue;
      if (terrain.normalAt(x, z, up).y < CUPS.up) continue;
      const y = ground.at(x, z);
      bars ??= barsNear((i + 0.5) * CELL, (j + 0.5) * CELL, CELL, CUPS.high[1]);
      if (bars.some((b) => !(b.from > y) && Math.hypot(b.x - x, b.z - z) < b.r + 2) || cups.some((p) => Math.hypot(p.x - x, p.z - z) < APART)) continue;
      cups.push({ x, y, z, size: CUPS.high[0] + (CUPS.high[1] - CUPS.high[0]) * big ** 1.5, turn: luck * 44, how: [luck, 0, 0, 0] });
    }
    return cups;
  }
  const strewn = createStrewn({ name: 'cups', geometry: cup(), material, uShip, cell: CELL, reach: CUPS.reach, most: 360, squares: 6, grow });
  return { ...strewn, update(dt, ship) {
    const w = uWent.value, k = w.y > 9e4 || Math.hypot(w.x - ship.x, w.z - ship.z) > 900 ? 1 : 1 - Math.exp(-dt / SHY.lasts); // (where it was some seconds ago, more or less)
    w.set(w.x + (ship.x - w.x) * k, ship.y, w.z + (ship.z - w.z) * k);
    strewn.update(dt, ship);
  } };
}
