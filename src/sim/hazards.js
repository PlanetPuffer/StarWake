// A surface's hazard: one per planet type, none in the city. A desert's sandstorms drift across the map and hide
// whoever is inside one; lava's vents tell with a glow, then throw up a column of fire; ice's wind tells with a
// rising wind, then gusts, shoving the ship sideways; the ocean's waterspouts wander the sea in plain sight, throwing
// what touches them; a rocky world's cliffs near the player tell with a dust puff, then drop boulders. Planned from
// the seed and stepped here; what they do to ships is the sim's (world.js), and every one is told before it acts.
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';

export const HAZARD_OF = Object.freeze({ desert: 'storm', lava: 'geyser', ice: 'gust', ocean: 'spout', rocky: 'rockfall' });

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

const SPOUTS = 4;
const SPOUT_START = 400;       // spouts start this far from the start…
const SPOUT_SPEED = 20;        // …wandering this fast…
const SPOUT_TURN = [4, 8];     // …on a new heading this often (seconds)
export const SPOUT = Object.freeze({ radius: 24, height: 320 }); // a funnel this wide, this high over the sea
export const SPOUT_HURT = 10;  // a touch hurts this much…
export const SPOUT_LIFT = 150; // …and throws the ship up this fast (u/s), spun aside half as fast…
export const SPOUT_AGAIN = 1.5; // …and not again for this long

const ROCK_IDLE = [5, 9];      // seconds between rockfalls…
const ROCK_RING = [150, 350];  // …from a cliff this far from the player…
const ROCK_LOOKS = 16;         // …the steepest of this many looks…
const ROCK_SLOPE = 3;          // …if it is this steep (rise over run)
export const ROCK_TELL = 1.5;  // a dust puff and pebbles this long before the boulders fall
const ROCK_COUNT = 3;
const ROCK_G = 80;             // they fall this hard (u/s²)…
const ROCK_LIFE = 8;           // …for at most this long
export const BOULDER = Object.freeze({ radius: 5, hurt: 22, knock: 70 });
const TRIES = 400;

/**
 * The hazard of a surface `terrain` of `biome` for `seed`, its vents kept VENT_START from `start` ({ x, z }) and their
 * columns (and the spouts) out of each circle of `clear` ([{ x, z, r }]: the sites, the landmark), or null for a world
 * without one: `{ kind, storms: [{ x, z, radius, vx, vz }], vents: [{ x, z, y, timer, phase }], gust, spouts, rock,
 * boulders }`: the gust `{ timer, phase, dir: [x, z] }` or null; the spouts `[{ x, z, vx, vz, timer }]`; the rockfall
 * `{ phase, timer, pos, dir }` or null, and its falling boulders `[{ pos, vel, life }]`.
 */
export function planHazards(terrain, seed, biome, { start, clear = [] }) {
  const kind = HAZARD_OF[biome];
  if (!kind) return null;
  const r = createRng(seed).fork('hazards');
  const h = { kind, storms: [], vents: [], gust: null, spouts: [], rock: null, boulders: [] };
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
  } else if (kind === 'spout') {
    for (let t = 0; h.spouts.length < SPOUTS && t < TRIES; t++) {
      const x = r.range(-VENT_FIELD, VENT_FIELD), z = r.range(-VENT_FIELD, VENT_FIELD);
      if (Math.hypot(x - start.x, z - start.z) < SPOUT_START || terrain.liquidAt(x, z) === null) continue;
      if (clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + SPOUT.radius)) continue;
      const a = r.range(0, Math.PI * 2);
      h.spouts.push({ x, z, vx: Math.cos(a) * SPOUT_SPEED, vz: Math.sin(a) * SPOUT_SPEED, timer: r.range(...SPOUT_TURN) });
    }
  } else if (kind === 'rockfall') h.rock = { phase: 'idle', timer: r.range(...ROCK_IDLE), pos: null, dir: [1, 0] };
  else h.gust = { timer: r.range(...GUST_IDLE), phase: 'idle', dir: [1, 0] };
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

/** The spout of `h` whose funnel holds (x, y, z), to `pad` past its radius, or null. */
export const inSpout = (h, x, y, z, pad = 0) =>
  h?.spouts.find((p) => Math.hypot(x - p.x, z - p.z) < SPOUT.radius + pad && y < SPOUT.height + pad) ?? null;

/** The top of the steepest cliff of `terrain` in the ring round `focus` among ROCK_LOOKS looks, or null if none is steep enough. */
function seekCliff(terrain, rng, focus) {
  let best = null;
  for (let k = 0; k < ROCK_LOOKS; k++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(...ROCK_RING);
    const x = focus.x + Math.cos(a) * d, z = focus.z + Math.sin(a) * d, e = 6;
    if (terrain.liquidAt(x, z) !== null) continue;
    const gx = (terrain.surfaceAt(x + e, z) - terrain.surfaceAt(x - e, z)) / (2 * e), gz = (terrain.surfaceAt(x, z + e) - terrain.surfaceAt(x, z - e)) / (2 * e);
    const slope = Math.hypot(gx, gz);
    if (slope >= ROCK_SLOPE && (best === null || slope > best.slope)) best = { x, z, slope, dir: [-gx / slope, -gz / slope] };
  }
  return best && { pos: { x: best.x, y: terrain.surfaceAt(best.x, best.z) + BOULDER.radius, z: best.z }, dir: best.dir };
}

/**
 * Step the hazard `h` by `dt`, `rng` drawing the next rests, winds and headings, `focus` the player's position (or
 * null): storms drift (turning back at the arena's edge), spouts wander the sea (turning back at a shore or the edge),
 * vents, the wind and the rockfall run through rest, tell and act, and boulders fall. The events the step made:
 * `geyserTell` and `geyser` ({ pos }), `gustTell` and `gust` ({ dir }), `rockTell`, `rockfall` and `rockLand` ({ pos }).
 */
export function stepHazards(h, terrain, rng, dt, focus = null) {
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
  for (const p of h.spouts) {
    p.timer -= dt;
    if (p.timer <= 0) {
      const a = rng.range(0, Math.PI * 2);
      p.vx = Math.cos(a) * SPOUT_SPEED;
      p.vz = Math.sin(a) * SPOUT_SPEED;
      p.timer += rng.range(...SPOUT_TURN);
    }
    const x = p.x + p.vx * dt, z = p.z + p.vz * dt;
    if (Math.max(Math.abs(x), Math.abs(z)) > ARENA || terrain.liquidAt(x, z) === null) { p.vx = -p.vx; p.vz = -p.vz; } // back from a shore
    else { p.x = x; p.z = z; }
  }
  const rock = h.rock;
  if (rock) {
    rock.timer -= dt;
    if (rock.timer <= 0 && rock.phase === 'idle') {
      const cliff = focus && seekCliff(terrain, rng, focus);
      if (cliff) {
        Object.assign(rock, { phase: 'tell', pos: cliff.pos, dir: cliff.dir });
        rock.timer += ROCK_TELL;
        events.push({ type: 'rockTell', pos: new Vector3(cliff.pos.x, cliff.pos.y, cliff.pos.z) });
      } else rock.timer += rng.range(...ROCK_IDLE);
    } else if (rock.timer <= 0) {
      const { pos, dir } = rock;
      for (let k = 0; k < ROCK_COUNT; k++) {
        const speed = rng.range(15, 30), side = rng.range(-8, 8);
        h.boulders.push({
          pos: new Vector3(pos.x + rng.range(-4, 4), pos.y + rng.range(0, 6), pos.z + rng.range(-4, 4)),
          vel: new Vector3(dir[0] * speed - dir[1] * side, rng.range(0, 10), dir[1] * speed + dir[0] * side),
          life: ROCK_LIFE,
        });
      }
      events.push({ type: 'rockfall', pos: new Vector3(pos.x, pos.y, pos.z) });
      rock.phase = 'idle';
      rock.pos = null;
      rock.timer += rng.range(...ROCK_IDLE);
    }
  }
  for (let i = h.boulders.length - 1; i >= 0; i--) {
    const b = h.boulders[i];
    b.vel.y -= ROCK_G * dt;
    b.pos.x += b.vel.x * dt;
    b.pos.y += b.vel.y * dt;
    b.pos.z += b.vel.z * dt;
    b.life -= dt;
    const floor = terrain.surfaceAt(b.pos.x, b.pos.z) + BOULDER.radius;
    if (b.pos.y <= floor || b.life <= 0) {
      b.pos.y = Math.max(b.pos.y, floor);
      events.push({ type: 'rockLand', pos: new Vector3(b.pos.x, b.pos.y, b.pos.z) });
      h.boulders.splice(i, 1);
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
