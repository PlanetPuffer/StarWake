// A planet's life: what moves on it that is no part of the fight. Drawing only: nothing here is met, hit, warned of or on the radar, and the sim
// never reads it. On Low there is none of it, and none of it is made until High is asked for. One call from surface.js to make it, one a frame.
//
// A part is `{ object, update(dt, ship, steps), dispose() }`, made by a function of what `PARTS` is given: a new one goes on that list and touches no other.
import * as THREE from 'three';
import { RELIEF } from '../relief.js';
import { groundLife } from './groundlife.js';
import { createFlocks } from './flocks.js';
import { createHerds, HERDS } from './herds.js';
import { createPuffs } from './puffs.js';
import { createTrails } from './sky.js';

const STEPS = 130;      // heights of the land read a frame at most, for all of it: about 0.15 ms
const FILL = 0.25;      // the sky's share in the shade where the ground has none of its own (a city's)
const STONE = 2;        // a loose stone bigger than this is gone round…
const STONES_NEAR = 45; // …by a herd it lies this near
const PARTS = [createHerds, createFlocks, createTrails];

/**
 * The life of `sim`'s planet under `root`. `ground`: the materials its ground, what grows on it and its buildings wear, before their first use;
 * `sun`: { way, color }, the sunlight as it stands (read each frame: the hour may move it), `clouds`: { lit, shade }, the clouds' colours likewise; `stones`:
 * the loose stones drawn (litter.js), an InstancedMesh, or null; `cut`: the road's cutting (convoy.js), or null.
 */
export function createPlanetLife(sim, root, { ground, sun, clouds, stones, cut }) {
  const { terrain, seed } = sim, { biome } = terrain.plan, found = [];
  const shared = { uLifeTime: { value: 0 }, uLifeOn: { value: 0 }, uLit: { value: clouds.lit }, uDim: { value: clouds.shade } };
  for (const material of ground) groundLife(material, shared, terrain.plan);
  const at = new THREE.Vector3(), solidsNear = (x, z, far) => { found.length = 0; sim.obstacleGrid.query(at.set(x, terrain.heightAt(x, z), z), far, found); return found; };
  /** Whether (x, z) is within `off` of a target's ground, or half of that of anything kept clear: a lone target's spot, a vent, a great walker's beat. */
  const fought = (x, z, off) => terrain.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + off) || sim.clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + off / 2);
  /** Where nothing may stand within `far` of (x, z), for what stands `tall`: the targets' ground, what is kept clear for something, and all that is solid down there. */
  function barsNear(x, z, far, tall) {
    const bars = [...terrain.pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + 20 })), ...sim.clearings];
    for (const { pos, radius } of solidsNear(x, z, far)) bars.push({ x: pos.x, z: pos.z, r: radius * 1.15 + 2, from: pos.y - radius - tall }); // (drawn a little rougher than it is met)
    return bars.filter((b) => Math.hypot(b.x - x, b.z - z) < far + b.r);
  }
  /** The tops of all that is solid there, [x, z, y] each, over all it covers. */
  const topsNear = (x, z, far) => solidsNear(x, z, far + 60).flatMap(({ pos, radius }) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [pos.x + a * radius, pos.z + b * radius, pos.y + radius]));
  /** The loose stones worth going round among `beasts`. */
  function looseStones(beasts) {
    const out = [];
    if (!stones) return out;
    const m = stones.instanceMatrix.array, x = beasts.reduce((s, b) => s + b.x, 0) / beasts.length, z = beasts.reduce((s, b) => s + b.z, 0) / beasts.length, far = STONES_NEAR + beasts.reduce((s, b) => Math.max(s, Math.abs(b.x - x), Math.abs(b.z - z)), 0);
    for (let i = 0; i < stones.count * 16; i += 16) {
      if (Math.abs(m[i + 12] - x) > far || Math.abs(m[i + 14] - z) > far) continue;
      const r = Math.hypot(m[i], m[i + 1], m[i + 2]);
      if (r > STONE) out.push({ x: m[i + 12], z: m[i + 14], r });
    }
    return out;
  }
  /** Whether a foe flies within `far` of `p`. */
  const foesFly = (p, far) => sim.enemies.some((e) => e.alive && !e.grounded && Math.hypot(e.flight.position.x - p.x, e.flight.position.z - p.z) < far);
  let parts = null, puffs = null, last = null;
  function make() {
    const herds = HERDS[biome], dusty = herds?.dust !== undefined;
    puffs = dusty ? createPuffs(shared, herds.herds, { colour: herds.dust }) : null;
    const given = { terrain, seed, shared, puffs, sun, fill: RELIEF[biome]?.fill ?? FILL, cut, fought, barsNear, topsNear, looseStones, foesFly };
    parts = PARTS.map((part) => part(given)).filter(Boolean);
    root.add(...parts.map((p) => p.object), ...(puffs ? [puffs.mesh] : []));
  }
  const life = {
    get parts() { return parts; },
    update(time, { position: p, velocity: v }, quality) {
      const on = quality !== 'low', dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last)), first = on && !parts;
      last = time;
      shared.uLifeOn.value = on ? 1 : 0;
      if (first) make();
      if (parts) for (const { object } of parts) object.visible = on;
      if (puffs && !on) puffs.mesh.visible = false;
      if (!on) return;
      shared.uLifeTime.value = time;
      const ship = { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z };
      for (const part of parts) part.update(dt, ship, Math.ceil(STEPS / 2));
      puffs?.show();
      if (first) for (const { object } of [...parts, ...(puffs ? [{ object: puffs.mesh }] : [])]) object.visible = true; // the view's warm-up (warmup.js) draws only what shows
    },
    dispose() {
      if (!parts) return;
      for (const part of parts) part.dispose();
      puffs?.dispose();
      root.remove(...parts.map((p) => p.object), ...(puffs ? [puffs.mesh] : []));
    },
  };
  return life;
}
