// A planet's life: what moves on it that is no part of the fight. Drawing only: nothing here is met, hit, warned of or on the radar, and the sim
// never reads it. On Low there is none of it, and none of it is made until High is asked for (but where a wood grows: `settle`). One call from surface.js to make it, one a frame.
//
// A part is `{ object, update(dt, ship, budget), dispose() }`, made by a function of what `PARTS` is given: a new one goes on that list and touches no other. What
// takes up ground tells it by `takes(homes)`, keeps within its home's own square, and stands on the list before all that must keep off it (`takenNear`). `budget.left`: the heights of the land still to be read this frame.
import * as THREE from 'three';
import { PROP_CHUNK } from '../../gen/props.js';
import { RELIEF } from '../relief.js';
import { createCups } from './cups.js';
import { createDevils } from './devils.js';
import { createFalls } from './falls.js';
import { groundLife } from './groundlife.js';
import { createFlocks } from './flocks.js';
import { createGeysers } from './geysers.js';
import { createHerds, HERDS } from './herds.js';
import { REST } from './land.js';
import { createLandFolk } from './landfolk.js';
import { createFountains, createLavaBeast } from './lavalake.js';
import { createBanners } from './overcity.js';
import { createPalms } from './palms.js';
import { createPuffs } from './puffs.js';
import { createSandBeast } from './sandbeast.js';
import { createSeaFolk } from './seafolk.js';
import { createShore } from './shore.js';
import { createAurora, createTrails } from './sky.js';
import { createSpindrift } from './spindrift.js';
import { createTimber } from './timber.js';
import { createWhales } from './whales.js';

const STEPS = 130;      // heights of the land read a frame, for all of it: about 0.15 ms…
const SETTLED = 1200;    // homes a wood stands off are found this far round as it loads: past it what is cut later is small, and in the haze
const SHARE = { herds: 50, flocks: 45 }, LESS = 5; // …so many of them for each part at least, and what one leaves for whichever next has a use for it
export const FILL = 0.25; // the sky's share in the shade where the ground has none of its own (a city's)
const STONE = 1.2;       // a stone or a spike bigger than this is gone round…
const STONES_NEAR = 45; // …by a herd it lies this near
const LOW = 300, HIGH = 1200; // what stands on the land is looked for from this far under it to this far over
const PARTS = [createFlocks, createHerds, createTrails]; // (birds need the least looking for)
const OWN = { // what one planet alone has: before all the others' where it takes up ground, or after
  rocky: [[createFalls, createLandFolk], [createSpindrift]], ice: [[createLandFolk, createGeysers], [createAurora]], desert: [[createLandFolk], [createDevils, createSandBeast]],
  ocean: [[], [createShore, createSeaFolk, createPalms, createWhales]], // (a river on another planet is water too, and has none of it)
  forest: [[createTimber, createLandFolk], []],
  alien: [[], [createCups]], lava: [[], [createFountains, createLavaBeast]], city: [[], [createBanners]], // (no herd comes down to a lake: its fountains need not be known to them)
};

/**
 * The life of `sim`'s planet under `root`. `ground`: the materials its ground, what grows on it and its buildings wear, before their first use;
 * `sun`: its sunlight, read each frame as it stands (the hour may move it), `clouds`: { lit, shade }, the clouds' colours likewise; `stones`:
 * the loose stones drawn (litter.js), an InstancedMesh, or null; `props`: what is strewn on it (gen/props.js), or null; `cut`: the road's cutting (convoy.js), or null; `water`: its water (water.js), or null (an ocean always has it); `wood`: its trees (forest/wood.js), or null.
 */
export function createPlanetLife(sim, root, { ground, sun, clouds, stones, props, cut, water = null, wood = null }) {
  const { terrain, seed } = sim, { biome } = terrain.plan, found = [];
  const shared = { uLifeTime: { value: 0 }, uLifeOn: { value: 0 }, uLit: { value: clouds.lit }, uDim: { value: clouds.shade } };
  for (const material of ground) groundLife(material, shared, terrain.plan);
  const lo = new THREE.Vector3(), hi = new THREE.Vector3(), solidsNear = (x, z, far) => { found.length = 0; const y = terrain.mean; sim.obstacleGrid.queryBox(lo.set(x - far, y - LOW, z - far), hi.set(x + far, y + HIGH, z + far), found); return found; };
  /** What is kept clear. What lives in the lava itself (`among`) may live among what is `built` there: that stands still, and its own balls say where. */
  const kept = (among) => (among ? sim.clearings.filter((c) => !c.built) : sim.clearings);
  /** Whether (x, z) is within `off` of a target's ground, or half of that of anything kept clear: a lone target's spot, a vent, a great walker's beat. */
  const fought = (x, z, off, among = false) => terrain.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + off) || kept(among).some((c) => Math.hypot(c.x - x, c.z - z) < c.r + off / 2);
  /** Where nothing may stand within `far` of (x, z), for what stands `tall`: the targets' ground, what is kept clear for something, and all that is solid down there. */
  function barsNear(x, z, far, tall, among = false) {
    const bars = [...terrain.pads.map((p) => ({ x: p.x, z: p.z, r: p.radius + 20 })), ...kept(among)];
    for (const { pos, radius, whole } of solidsNear(x, z, far)) bars.push({ x: pos.x, z: pos.z, r: radius * 1.15 + 2, from: whole?.move ? -Infinity : pos.y - radius - tall, to: pos.y + radius }); // (drawn a little rougher than it is met; and a ladle that hangs there now comes down)
    return bars.filter((b) => Math.hypot(b.x - x, b.z - z) < far + b.r);
  }
  /** The tops of all that is solid there, [x, z, y] each, over all it covers. */
  const topsNear = (x, z, far) => solidsNear(x, z, far + 60).flatMap(({ pos, radius }) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [pos.x + a * radius, pos.z + b * radius, pos.y + radius]));
  /** The small hard things standing on the land `far` each way round (x, z), nothing the sim meets (gen/props.js): not what grows, or that too (`grown`). A generator, a chunk of the land a frame for all who ask: one may first have to be made. */
  let asked = false;
  function* thingsNear(x, z, far, grown = false) {
    const out = [], lowest = (v) => Math.floor((v - far) / PROP_CHUNK), last = (v) => Math.floor((v + far) / PROP_CHUNK);
    for (let i = lowest(x); i <= last(x); i++) for (let j = lowest(z); j <= last(z); j++) {
      while (asked) yield REST;
      asked = true;
      for (const p of props?.chunk(i, j) ?? []) if (!p.big && (grown || p.shape !== 'shrub') && p.size > STONE) out.push({ x: p.x, z: p.z, r: p.size });
      yield REST;
    }
    return out;
  }
  /** The stones worth going round among `beasts`: the loose ones lying there now, and those of `things`. */
  function looseStones(beasts, things) {
    const x = beasts.reduce((s, b) => s + b.x, 0) / beasts.length, z = beasts.reduce((s, b) => s + b.z, 0) / beasts.length, far = STONES_NEAR + beasts.reduce((s, b) => Math.max(s, Math.abs(b.x - x), Math.abs(b.z - z)), 0);
    const out = things.filter((t) => Math.abs(t.x - x) < far && Math.abs(t.z - z) < far);
    if (!stones) return out;
    const m = stones.instanceMatrix.array;
    for (let i = 0; i < stones.count * 16; i += 16) {
      if (Math.abs(m[i + 12] - x) > far || Math.abs(m[i + 14] - z) > far) continue;
      const r = Math.hypot(m[i], m[i + 1], m[i + 2]);
      if (r > STONE) out.push({ x: m[i + 12], z: m[i + 14], r });
    }
    return out;
  }
  /** Whether a waterspout stands within `far` of (x, z). */
  const spoutNear = (x, z, far) => (sim.hazards?.spouts ?? []).some((s) => Math.hypot(s.x - x, s.z - z) < far);
  /** Whether a foe flies within `far` of `p`. */
  const foesFly = (p, far) => sim.enemies.some((e) => e.alive && !e.grounded && !e.hidden && Math.hypot(e.flight.position.x - p.x, e.flight.position.z - p.z) < far);
  const taken = []; // the homes of all that takes up ground
  /** The places taken up within `far` of (x, z) by the first `kinds` of those: { x, z, r, to } each. A generator: it finds what is not yet known there. */
  function* takenNear(kinds, x, z, far) {
    const out = [];
    for (const homes of taken.slice(0, kinds)) for (const home of yield* homes.around(x, z, far)) for (const b of home.bars) if (Math.hypot(b.x - x, b.z - z) < far + b.r) out.push(b);
    return out;
  }
  let parts = null, puffs = null, last = null, begun = false;
  const settled = [], cleared = []; // (`cleared`: the homes that tell `settled` of themselves)
  const budget = { left: 0 }, share = (part) => (part.herds ? SHARE.herds : part.flocks ? SHARE.flocks : LESS);
  function make() {
    const herds = HERDS[biome], dusty = herds?.dust !== undefined;
    puffs = dusty ? createPuffs(shared, herds.herds, { colour: herds.dust }) : null;
    const given = { terrain, seed, shared, puffs, sun, fill: RELIEF[biome]?.fill ?? FILL, cut, fought, barsNear, topsNear, thingsNear, looseStones, foesFly, spoutNear, water, wood, domes: sim.domes ?? [], chunk: (i, j) => props?.chunk(i, j) ?? [], settled }; // (`settled`: where people live and sail and herds graze, { x, z, r } each, of the homes known so far)
    const [before, after] = OWN[biome] ?? [[], []];
    const made = (part) => { const kinds = taken.length; return part({ ...given, takes: (homes) => taken.push(homes), clears: (homes) => cleared.push(homes), takenNear: (x, z, far) => takenNear(kinds, x, z, far) }); }, first = before.map(made);
    parts = [...PARTS.map(made), ...first, ...after.map(made)].filter(Boolean); // (birds and herds have the first use of a frame's heights: they are nearest you, and find what lies in their way for themselves)
    root.add(...parts.map((p) => p.object), ...(puffs ? [puffs.mesh] : []));
  }
  const life = {
    get parts() { return parts; },
    /** Where people live and work and herds graze, of what is known so far ({ x, z, r, glade? }): a wood stands off it. */
    settled,
    /** Finds every home that a wood stands off, within SETTLED of (x, z), in steps (see core/steps.js): for a planet whose wood is planted as it loads. */
    *settle(x, z) {
      if (!parts) make();
      for (const homes of cleared) { const steps = homes.around(x, z, SETTLED); while (!steps.next().done) { asked = false; yield; } }
    },
    update(time, { position: p, velocity: v }, quality) {
      const on = quality !== 'low', dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last)), first = on && !begun;
      last = time;
      shared.uLifeOn.value = on ? 1 : 0;
      begun ||= on;
      if (on && !parts) make();
      if (parts) for (const { object } of parts) object.visible = on;
      if (puffs && !on) puffs.mesh.visible = false;
      if (!on) return;
      shared.uLifeTime.value = time;
      const ship = { x: p.x, y: p.y, z: p.z, vx: v.x, vz: v.z };
      asked = false;
      let spare = Math.max(0, STEPS - parts.reduce((sum, p) => sum + share(p), 0));
      for (const part of parts) {
        budget.left = share(part) + spare;
        part.update(dt, ship, budget);
        spare = Math.max(0, budget.left);
      }
      puffs?.show();
      if (first) for (const { object } of [...parts, ...(puffs ? [{ object: puffs.mesh }] : [])]) object.traverse((o) => { o.visible = true; }); // the view's warm-up (warmup.js) draws only what shows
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
