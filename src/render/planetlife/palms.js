// Palms by the shore, round you: on dry, gentle ground close over the sea and nowhere else. They lean in the wind and away from your ship as it
// passes low. Laid a few squares of land a frame, those that stand packed together, so that only they are drawn.
import * as THREE from 'three';
import { createNoise3D } from '../../core/noise.js';
import { createRng, hashSeed } from '../../core/rng.js';
import { crowd, living } from './living.js';
import { palm } from './seabodies.js';

/** At most how many a square of land, how high they are, how far over the sea they stand, on ground how level (the up of its normal), how far they are drawn, and how much of the shore they take. */
export const PALMS = Object.freeze({ of: 4, high: [8, 13], over: [2.5, 26], up: 0.84, reach: 520, share: 0.5 });
const CELL = 60, SIDE = 2 * Math.ceil(PALMS.reach / CELL) + 1, MOST = 600, CELLS = 6; // …squares laid a frame
const OFF = 6;                              // no nearer a target's ground or what is kept clear than this
const PLACE = /* glsl */ `vec2 off = aAt.xz - uShip.xz; float far = length(off), size = aAt.w * (1.0 - smoothstep(${(PALMS.reach * 0.8).toFixed(1)}, ${PALMS.reach.toFixed(1)}, far));
  float near = (1.0 - smoothstep(15.0, 90.0, far)) * (1.0 - smoothstep(35.0, 100.0, uShip.y - aAt.y)), gust = sin(uLifeTime * 1.1 - dot(aAt.xz, uAir) * 0.018 + aHow.x * 2.0);
  vec2 lean = uAir * (0.1 + 0.09 * (0.5 + 0.5 * gust) + 0.03 * sin(uLifeTime * 4.0 + aHow.x * 30.0)) + off / max(far, 1.0) * near * 0.45;
  mat3 turn = standing(); vec3 objectNormal = normalize(turn * normal + vec3(0.0, 0.35, 0.0)), transformed = turn * position;
  transformed.xz += lean * limb.x; transformed.y -= dot(lean, lean) * limb.x * 0.5; transformed = aAt.xyz + transformed * size;`;

export function createPalms({ terrain, seed, shared, fill, fought, barsNear }) {
  const { wind, liquid } = terrain.plan, geometry = palm(), told = crowd(geometry, MOST), noise = createNoise3D(createRng(seed).fork('palms')), up = new THREE.Vector3(), uShip = { value: new THREE.Vector3() };
  const material = living(shared, { name: 'palm', fill, uniforms: { uShip, uAir: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) } }, pars: 'uniform vec3 uShip; uniform vec2 uAir;', place: PLACE });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'palms';
  mesh.frustumCulled = false;
  const held = Array.from({ length: SIDE * SIDE }, () => ({ i: 1 << 30, j: 0, palms: [] }));
  const order = held.map((_, k) => ({ a: (k % SIDE) - (SIDE - 1) / 2, b: Math.floor(k / SIDE) - (SIDE - 1) / 2 })).sort((p, q) => Math.hypot(p.a, p.b) - Math.hypot(q.a, q.b)); // the nearest squares first
  function grow(i, j) {
    const r = createRng(hashSeed(seed, 'palms', i, j)), palms = [];
    let bars = null;
    for (let t = 0; t < PALMS.of; t++) {
      const x = (i + r.next()) * CELL, z = (j + r.next()) * CELL, luck = r.next(), big = r.next(), y = terrain.heightAt(x, z), over = y - liquid.level;
      if (over < PALMS.over[0] || over > PALMS.over[1] || 0.5 + 0.5 * noise(x / 170, 3.3, z / 170) < 1 - PALMS.share * (0.7 + 0.6 * luck) || terrain.normalAt(x, z, up).y < PALMS.up || fought(x, z, OFF)) continue;
      bars ??= barsNear((i + 0.5) * CELL, (j + 0.5) * CELL, CELL, PALMS.high[1]);
      if (bars.some((b) => !(b.from > y) && Math.hypot(b.x - x, b.z - z) < b.r + 1) || palms.some((p) => Math.hypot(p.x - x, p.z - z) < 5)) continue;
      palms.push({ x, y, z, high: PALMS.high[0] + (PALMS.high[1] - PALMS.high[0]) * big ** 1.6, luck });
    }
    return palms;
  }
  let whole = false, ci = 1 << 30, cj = 0;
  return {
    object: mesh,
    update(dt, ship) {
      uShip.value.set(ship.x, ship.y, ship.z);
      const i = Math.floor(ship.x / CELL), j = Math.floor(ship.z / CELL);
      if (whole && i === ci && j === cj) return;
      ci = i; cj = j;
      let laid = 0, changed = false;
      for (const { a, b } of order) {
        const x = i + a, y = j + b, cell = held[(((y % SIDE) + SIDE) % SIDE) * SIDE + (((x % SIDE) + SIDE) % SIDE)];
        if (cell.i === x && cell.j === y) continue;
        if (laid === CELLS) { laid++; break; }
        const { length } = cell.palms;
        Object.assign(cell, { i: x, j: y, palms: grow(x, y) });
        changed ||= length + cell.palms.length > 0;
        laid++;
      }
      whole = laid <= CELLS;
      if (!changed) return;
      let n = 0;
      for (const { palms } of held) for (const p of palms) if (n < MOST) told.set(n++, p.x, p.y, p.z, p.high, Math.cos(p.luck * 44), 0, Math.sin(p.luck * 44), 0, p.luck, 0, 0, 0);
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      told.send();
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
