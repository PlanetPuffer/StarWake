// A surface's hazard: one per planet type, none in the city. A desert's sandstorms drift across the map and hide
// whoever is inside one; lava's vents tell with a glow, then throw up a column of fire; ice's wind tells with a
// rising wind, then gusts, shoving the ship sideways. Planned from the seed and stepped here; what they do to ships
// is the sim's (world.js), and every one is told before it acts.
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';

export const HAZARD_OF = Object.freeze({ desert: 'storm', lava: 'geyser', ice: 'gust' });

const ARENA = 1700;            // storms keep their centres this far in each way…
const STORMS = 3;
const STORM_RADIUS = [180, 260];
const STORM_SPEED = [10, 18];  // …drifting this fast
export const STORM_TOP = 600;  // a storm stands this high over the ground

const VENTS = 6;
const VENT_FIELD = 1500;       // vents stand inside this each way…
const VENT_START = 300;        // …this far from the start, clear of what already stands…
const VENT_GAP = 120;          // …and this far from each other
export const VENT_CLEAR = 40;  // what is placed after them (the props) keeps this far from a vent
const VENT_IDLE = [6, 12];     // seconds a vent rests between burns
export const GEYSER_TELL = 2;  // its crack glows this long…
export const GEYSER_BURN = 1.5; // …before its fire burns this long
export const GEYSER = Object.freeze({ radius: 14, height: 180, dps: 45 });

const GUST_IDLE = [8, 14];     // seconds between gusts
export const GUST_TELL = 1.5;  // the wind rises this long…
export const GUST_TIME = 1.2;  // …before it blows this long…
export const GUST_PUSH = 90;   // …pushing the ship this hard (u/s²)
const TRIES = 400;

/**
 * The hazard of a surface `terrain` of `biome` for `seed`, its vents kept VENT_START from `start` ({ x, z }) and their
 * columns out of each circle of `clear` ([{ x, z, r }]: the sites, the landmark), or null for a world without one: `{ kind, storms: [{ x, z, radius, vx, vz }], vents: [{ x, z, y, timer, phase }], gust }`, the
 * gust `{ timer, phase, dir: [x, z] }` or null.
 */
export function planHazards(terrain, seed, biome, { start, clear = [] }) {
  const kind = HAZARD_OF[biome];
  if (!kind) return null;
  const r = createRng(seed).fork('hazards');
  const h = { kind, storms: [], vents: [], gust: null };
  if (kind === 'storm') {
    for (let k = 0; k < STORMS; k++) {
      const radius = r.range(...STORM_RADIUS), reach = ARENA - radius, a = r.range(0, Math.PI * 2), speed = r.range(...STORM_SPEED);
      h.storms.push({ x: r.range(-reach, reach), z: r.range(-reach, reach), radius, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed });
    }
  } else if (kind === 'geyser') {
    for (let t = 0; h.vents.length < VENTS && t < TRIES; t++) {
      const x = r.range(-VENT_FIELD, VENT_FIELD), z = r.range(-VENT_FIELD, VENT_FIELD);
      if (Math.hypot(x - start.x, z - start.z) < VENT_START || terrain.liquidAt(x, z) !== null) continue;
      if (h.vents.some((v) => Math.hypot(x - v.x, z - v.z) < VENT_GAP) || clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + GEYSER.radius)) continue;
      h.vents.push({ x, z, y: terrain.surfaceAt(x, z), timer: r.range(...VENT_IDLE), phase: 'idle' });
    }
  } else h.gust = { timer: r.range(...GUST_IDLE), phase: 'idle', dir: [1, 0] };
  return h;
}

/** How hard the wind of `h` blows, 0 to 1: rising over its tell, full while it gusts. */
export const gustStrength = (h) => {
  const g = h?.gust;
  return !g ? 0 : g.phase === 'blow' ? 1 : g.phase === 'tell' ? 1 - g.timer / GUST_TELL : 0;
};

/** Whether (x, z) at height `y` is inside a storm of `h` (null: no hazard). */
export const inStorm = (h, terrain, x, y, z) =>
  h !== null && h.storms.some((s) => Math.hypot(x - s.x, z - s.z) < s.radius && y < terrain.surfaceAt(x, z) + STORM_TOP);

/** Whether a burning vent's column of `h` holds (x, y, z), to `pad` past its radius. */
export const inFire = (h, x, y, z, pad = 0) =>
  h !== null && h.vents.some((v) => v.phase === 'burn' && Math.hypot(x - v.x, z - v.z) < GEYSER.radius + pad && y >= v.y - pad && y <= v.y + GEYSER.height + pad);

/**
 * Step the hazard `h` by `dt`, `rng` drawing the next rests and winds: storms drift (turning back at the arena's edge),
 * vents and the wind run through rest, tell and act. The events the step made: `geyserTell` and `geyser` ({ pos }),
 * `gustTell` and `gust` ({ dir }).
 */
export function stepHazards(h, terrain, rng, dt) {
  const events = [];
  for (const s of h.storms) {
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    const reach = ARENA - s.radius;
    if (Math.abs(s.x) > reach) { s.x = Math.sign(s.x) * reach; s.vx = -s.vx; }
    if (Math.abs(s.z) > reach) { s.z = Math.sign(s.z) * reach; s.vz = -s.vz; }
  }
  for (const v of h.vents) {
    v.timer -= dt;
    while (v.timer <= 0) {
      const pos = new Vector3(v.x, v.y, v.z);
      if (v.phase === 'idle') { v.phase = 'tell'; v.timer += GEYSER_TELL; events.push({ type: 'geyserTell', pos }); }
      else if (v.phase === 'tell') { v.phase = 'burn'; v.timer += GEYSER_BURN; events.push({ type: 'geyser', pos }); }
      else { v.phase = 'idle'; v.timer += rng.range(...VENT_IDLE); }
    }
  }
  const g = h.gust;
  if (g) {
    g.timer -= dt;
    while (g.timer <= 0) {
      if (g.phase === 'idle') {
        const a = rng.range(0, Math.PI * 2);
        g.dir = [Math.cos(a), Math.sin(a)];
        g.phase = 'tell';
        g.timer += GUST_TELL;
        events.push({ type: 'gustTell', dir: [...g.dir] });
      } else if (g.phase === 'tell') { g.phase = 'blow'; g.timer += GUST_TIME; events.push({ type: 'gust', dir: [...g.dir] }); }
      else { g.phase = 'idle'; g.timer += rng.range(...GUST_IDLE); }
    }
  }
  return events;
}
