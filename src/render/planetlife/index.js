// A planet's life: everything that moves on it that is no part of the fight. Drawing only: nothing here is met, hit, warned of or on the
// radar, and the sim never reads it. Nearly all of it is placed by the shaders from the time and the seed; what answers to your ship (herds,
// flocks, the wake) keeps a few numbers a group. One call from surface.js to make it, one a frame.
import * as THREE from 'three';
import { homes, slots } from './living.js';
import { groundLife } from './groundlife.js';
import { createPuffs } from './puffs.js';
import { createHerds } from './herds.js';
import { createFlocks } from './flocks.js';
import { createBreach } from './breach.js';
import { createFalls, createPlants, createStreams } from './still.js';
import { createFolk } from './folk.js';
import { createAurora, createTrails, createWake } from './sky.js';

/** What goes off now and then out of the ground: steam, fire, a dust devil that walks. */
const VENTS = {
  ice: { n: 3, cell: 480, every: 9, lasts: 5, off: 150, sources: [{ spread: 5, go: [3, 74, 2], fall: 24, fan: 5, life: 4.4, solid: 0.9, size: [9, 58], colour: 0xf4faff }, { spread: 3, go: [2, 100, 1], fall: 27, fan: 2, life: 3.6, solid: 0.9, size: [6, 30], colour: 0xffffff }] },
  lava: { n: 3, cell: 460, every: 8, lasts: 5, off: 150, wet: true, sources: [{ spread: 5, go: [0, 50, 0], fall: 32, fan: 5, life: 2.8, solid: 0.95, size: [24, 34], tall: 1.5, glow: 1.0, colour: 0xff5a14 }, { spread: 4, go: [0, 74, 0], fall: 34, fan: 20, life: 3.6, solid: 1, size: [15, 6], tall: 1.3, glow: 1.7, colour: 0xff8c2c }, { spread: 8, go: [5, 34, 0], fall: 0, fan: 5, life: 5, solid: 0.5, size: [18, 74], colour: 0x6a4038 }] },
  desert: { n: 4, cell: 560, every: 0, off: 140, walks: true, sources: [{ spread: 13, go: [0, 34, 0], fall: 0, life: 5.5, solid: 0.55, swirl: 3.2, size: [12, 34], tall: 1.5, colour: 0xe0b47c }] },
};
function createVents({ terrain, seed, puffs }) {
  const kind = VENTS[terrain.plan.biome];
  if (!kind) return null;
  const { liquid } = terrain.plan, places = homes(terrain, seed, 'vents', { cell: kind.cell, off: kind.off, tries: 12, round: 40, fits: (x, z, y, rough) => (kind.wet ? y < liquid.level - 2 : rough < 30) }), held = slots(kind.n), sources = held.held.map(() => kind.sources.map(() => puffs.slot()));
  return { held, update(time, dt, ship) {
    held.turn(places.near(ship.x, ship.z, kind.n, 1150), () => {});
    held.held.forEach((h, i) => {
      if (!h) { sources[i].forEach((s) => s.off()); return; }
      const x = kind.walks ? h.x + 110 * Math.sin(time * 0.11 + h.luck * 9) : h.x, z = kind.walks ? h.z + 110 * Math.cos(time * 0.083 + h.luck * 5) : h.z, y = Math.max(terrain.heightAt(x, z), liquid?.level ?? -1e9);
      if (kind.walks) { sources[i][0].set({ ...kind.sources[0], at: [x, y, z], spread: 9 + 9 * h.luck, go: [6, 26 + 16 * h.luck, 0] }); return; }
      const round = Math.floor(time / kind.every + h.luck * 3), born = (round - h.luck * 3) * kind.every;
      sources[i].forEach((s, k) => s.set({ ...kind.sources[k], at: [x, y, z], born: born + (time - born > 2.2 ? 2.2 : 0) + k * 0.2 })); // (two bursts a time)
    });
  } };
}

/** Which parts to leave out, for pricing them one by one: a comma list in the build's page (see README). */
const without = (name) => (globalThis.__lifeOff ?? '').split(',').some((o) => o === name || o === 'all');

/** `materials`: the ground's and the buildings'; `fill`: the light thrown into the shade; `tones`: the clouds' lit and shaded colours. */
export function createPlanetLife(sim, root, { materials, sunDir, fill, tones }) {
  const { terrain, seed } = sim, { biome, wind } = terrain.plan;
  const shared = { uTime: { value: 0 }, uShip: { value: new THREE.Vector4(0, 1e4, 0, 0) }, uFill: { value: fill }, uLit: { value: tones.lit }, uDim: { value: tones.shade } };
  if (!without('ground')) for (const m of materials) groundLife(m, shared, { biome, wind });
  const puffs = createPuffs(shared), all = { puffs }, given = { terrain, seed, shared, puffs, sunDir, wind, places: [] };
  const makes = { folk: createFolk, herds: createHerds, flocks: createFlocks, breach: createBreach, falls: createFalls, plants: createPlants, streams: createStreams, trails: createTrails, aurora: createAurora, wake: createWake, vents: createVents };
  for (const [name, make] of Object.entries(makes)) { const made = without(name) ? null : make(given); if (made) all[name] = made; if (name === 'folk') given.places = made?.places ?? []; }
  const drawn = Object.values(all).map((a) => a.group ?? a.mesh).filter(Boolean), ship = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  if (!without('all')) root.add(...drawn);
  let last = null;
  const life = {
    ...all,
    update(time, { position: p, velocity: v }, quality) {
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last)); last = time;
      for (const d of drawn) d.visible = quality !== 'low';
      shared.uTime.value = time; shared.uShip.value.set(p.x, p.y, p.z, 0);
      if (quality === 'low') return;
      Object.assign(ship, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z });
      for (const a of Object.values(all)) a.update?.(time, dt, ship);
    },
    dispose() { for (const a of Object.values(all)) a.dispose?.(); root.remove(...drawn); },
  };
  root.userData.life = life; // (for the film's scenes and the tools)
  return life;
}
