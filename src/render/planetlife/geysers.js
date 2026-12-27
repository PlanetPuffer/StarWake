// Geysers on the ice: a low terraced mouth on level ground that now and then throws up a column of water, with steam that drifts off it. By the time alone,
// so each keeps its own hours. Never by a target, on a steep or in a village.
import * as THREE from 'three';
import { vent } from './landbodies.js';
import { createHomes, createSlots, drawnGround } from './land.js';
import { crowd, living } from './living.js';
import { createPlumes } from './plume.js';
import { createPuffs } from './puffs.js';

/** One in a square of `apart` at most, `near` you; how high the water goes; seconds from one time to the next, and how long it lasts; how far from a target's ground; how wide its mouth is, and how much the ground may differ under it. */
export const GEYSERS = Object.freeze({ apart: 950, near: 2, high: [30, 42], every: [15, 23], lasts: 5.5, off: 150, wide: 6, fall: 1.8 });
const SEEN = { reach: 1000, fade: 180 }, STEAM = [{ at: 0.7, up: 25 }, { at: 2.6, up: 21 }], WATER = 0xeaf6fc;
const PLACE = 'mat3 turn = standing(); vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * position * aAt.w;';
const ease = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

/** Where in its round the geyser of `home` is at `time`: seconds since its water last came, and how high that stands now, 0 to 1. */
export function spouting({ every, luck }, time) {
  const t = (((time + luck * every) % every) + every) % every, pulse = 0.86 + 0.14 * Math.sin(t * 5);
  return { t, high: t > GEYSERS.lasts ? 0 : ease(t / 0.9) * ease((GEYSERS.lasts - t) / 2.2) * pulse };
}

export function createGeysers({ terrain, seed, shared, fill, cut, fought, barsNear, thingsNear, takenNear, takes }) {
  const { near } = GEYSERS, group = new THREE.Group(), geometry = vent(), material = living(shared, { name: 'vent', fill, place: PLACE }), mouths = new THREE.Mesh(geometry, material), told = crowd(geometry, near);
  const plumes = createPlumes(shared, near, { colour: WATER, flare: 0.9, rise: 46, spin: 0.04, tear: 0.85 }), puffs = createPuffs(shared, near * STEAM.length, { colour: WATER }), { wind } = terrain.plan;
  mouths.frustumCulled = false;
  group.name = 'geysers';
  group.add(mouths, plumes.mesh, puffs.mesh);
  const homes = createHomes(terrain, seed, 'geysers', {
    cell: GEYSERS.apart, round: 25, tries: 12, fought: (x, z) => fought(x, z, GEYSERS.off), likely: (x, z, y, rough) => (rough < 9 ? rough : null),
    *settle({ x, z, rng }) {
      const ground = drawnGround(terrain), { wide } = GEYSERS, all = Array.from({ length: 9 }, (_, k) => [x + (k < 8 ? Math.cos(k * 0.785) * wide : 0), z + (k < 8 ? Math.sin(k * 0.785) * wide : 0)]), ys = all.map((p) => ground.at(...p)), low = Math.min(...ys), high = Math.max(...ys);
      yield ground.reads;
      if (high - low > GEYSERS.fall || low < (terrain.plan.liquid?.level ?? -Infinity) + 1 || (cut && all.some(([a, b], k) => cut(a, b, ys[k]) < ys[k] - 0.02))) return null;
      if ([...barsNear(x, z, 30, 45), ...yield* takenNear(x, z, 30), ...yield* thingsNear(x, z, 30, true)].some((b) => !(b.from > high) && Math.hypot(b.x - x, b.z - z) < b.r + wide + 4)) return null;
      return { x, y: (low + high) / 2, z, high: rng.range(...GEYSERS.high), every: rng.range(...GEYSERS.every), luck: rng.next(), bars: [{ x, z, r: wide + 4, to: high + 4 }] };
    },
  });
  takes(homes);
  const shown = new Array(near).fill(null), thrown = shown.map(() => STEAM.map(() => 0));
  group.userData.shown = shown; // (for the films)
  const clear = (i) => { told.hide(i); plumes.set(i, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); STEAM.forEach((_, k) => puffs.off(i * STEAM.length + k)); told.send(); plumes.send(); };
  const slots = createSlots(homes, near, SEEN, (i, home) => { shown[i] = home; thrown[i].fill(0); }, (i) => { shown[i] = null; clear(i); });
  return {
    object: group, shown,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      mouths.visible = plumes.mesh.visible = shown.some(Boolean);
      if (!mouths.visible) return void puffs.show();
      const time = shared.uLifeTime.value;
      shown.forEach((g, i) => {
        if (!g) return;
        const big = slots.size[i], { t, high } = spouting(g, time);
        told.set(i, g.x, g.y, g.z, big, Math.cos(g.luck * 6), 0, Math.sin(g.luck * 6), 0, 0, 0, 0, 0);
        plumes.set(i, g.x, g.y + 1.2 * big, g.z, g.high * high * big, 1.3, 1.6 + 3 * high, Math.cos(wind) * 4 * high, Math.sin(wind) * 4 * high, 0.9 * Math.min(1, high * 3), g.luck);
        STEAM.forEach(({ at, up }, k) => {
          const n = i * STEAM.length + k;
          if (t > at && t < at + 0.5 && time - thrown[i][k] > 2) { thrown[i][k] = time; puffs.burst(n, g.x, g.y + 2, g.z, { spread: 0.9, fan: 2.2, up: up * Math.sqrt(g.high / 36), fall: 9.5, life: 4.2, size: [2.2, 14], solid: 0.7 * big }); }
          else if (time - thrown[i][k] > 6) puffs.off(n);
        });
      });
      told.send();
      plumes.send();
      puffs.show();
    },
    dispose() { geometry.dispose(); material.dispose(); plumes.dispose(); puffs.dispose(); },
  };
}
