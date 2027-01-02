// A surface's hazard: one per planet type, none in the city. A desert's storms are two walls of dust, which drift across
// the map and hide whoever is inside one, and two tornadoes, which are the ocean's waterspouts on sand; lava's vents tell
// with a glow, then throw up a column of fire; ice's wind tells with a rising wind, then gusts, shoving the ship
// sideways; the ocean's waterspouts wander the sea in plain sight, throwing what touches them; a rocky world's cliffs and a forest's
// near the player tell with a dust puff, then drop boulders; a gas giant's cloud glows from inside at one spot, then a bolt
// of lightning stands there. Planned from the seed and stepped here; what they do to
// ships is the sim's (world.js), and every one is told before it acts.
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';

export const HAZARD_OF = Object.freeze({ desert: 'storm', lava: 'geyser', ice: 'gust', ocean: 'spout', rocky: 'rockfall', forest: 'rockfall', gas: 'lightning' });

const ARENA = 1700;            // storms keep their centres this far in each way…
const STORMS = 2;
const STORM_RADIUS = [180, 260];
const STORM_SPEED = [10, 18];  // …drifting this fast
export const STORM_TOP = 370;  // a wall's top is level, this high over the surface's mean height
/**
 * A wall of dust's shape: an oval `long` of its radius to each side of its heading and `short` fore and aft, its edge
 * pushed in and out by `lobes` ([waves round it, their reach, their share of its phase]), its sides upright to `dome` of
 * its height and rounding in over that to its top. The rule (stormGap) and the drawing (render/storm.js) both read it.
 */
export const STORM_SHAPE = Object.freeze({ long: 1.6, short: 0.625, dome: 0.45, lobes: Object.freeze([[3, 0.07, 1], [5, 0.05, 2.3], [9, 0.03, 4.1]]) });

const VENTS = 6;
const VENT_FIELD = 1500;       // vents stand inside this each way…
const VENT_START = 300;        // …this far from the start, clear of what already stands…
const VENT_GAP = 120;          // …and this far from each other
const VENT_LEVEL = [[1, 2], [1.5, 5], [2, 8], [3, 16]]; // …on ground no more than so much (the second) over or under it, this many of a vent's own radius out: its glow lies flat, and no cliff's columns stand in it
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
const TORNADOES = 2;
const SPOUT_START = 400;       // spouts start this far from the start…
const SPOUT_SPEED = 20;        // …wandering this fast…
const SPOUT_TURN = [4, 8];     // …on a new heading this often (seconds)
const SPOUT_SWAY = 0.5;        // …a leaning column turning this fast (radians a second)
/**
 * A twisting column, of water at sea (SPOUT) or of dust on sand (TORNADO): its `radius` (a scale), its `height` over its
 * foot, and its profile, shares of the radius at each share of the height: `waist` all the way up, `foot` more at the
 * ground (fading out by `footTo`) and `flare` more toward the top (from `flareFrom`). `lean` is how far its top sways out
 * from over its foot. Over `thins` of its height its dust thins, to nothing at the top, and it touches only as far up as
 * half of that is left. The rule (inSpout) and the drawing both read it.
 */
export const SPOUT = Object.freeze({ radius: 24, height: 320, waist: 0.7, foot: 0.5, footTo: 0.15, flare: 1.1, flareFrom: 0.35, lean: 0, thins: 1 });
export const TORNADO = Object.freeze({ radius: 24, height: 470, waist: 0.6, foot: 0.9, footTo: 0.2, flare: 3.2, flareFrom: 0.12, lean: 40, thins: 0.72 });
const SAND_RISE = 20;          // a tornado keeps to sand under this much over the mean height (the dunes; a mesa is over it)…
const SAND_REACH = 60;         // …all round it this far out, and at this many points…
const SAND_LOOKS = 12;
const WALL_CLEAR = 110;        // …and this far from the edge of a wall of dust, as a wall keeps from it
export const SPOUT_HURT = 10;  // a touch hurts this much…
export const SPOUT_LIFT = 150; // …and throws the ship up this fast (u/s), spun aside half as fast…
export const SPOUT_AGAIN = 1.5; // …and not again for this long

const ROCK_IDLE = [5, 9];      // seconds between rockfalls…
const ROCK_RING = [150, 350];  // …from a cliff this far from the player…
const ROCK_LOOKS = 16;         // …the steepest of this many looks…
const ROCK_SLOPE = 3;          // …if it is this steep (rise over run), the boulders falling from its top, where
const ROCK_LIP = 1;            // it eases to this…
const ROCK_CLIMB = [3, 40];    // …climbing from the look in steps of this length, at most this many
export const ROCK_TELL = 1.5;  // a dust puff and pebbles this long before the boulders fall
const ROCK_COUNT = 3;
const ROCK_G = 80;             // they fall this hard (u/s²)…
const ROCK_LIFE = 8;           // …for at most this long, tumbling on down a face they meet…
const ROCK_ROLL = 0.97;        // …keeping this share of their run each step they touch it…
const ROCK_REST = 8;           // …and coming to rest where the ground eases (ROCK_LIP) once slower than this (u/s)
export const BOULDER = Object.freeze({ radius: 5, hurt: 22, knock: 70 });
const BOLT_IDLE = [4, 8];      // seconds between a gas giant's bolts
export const BOLT_TELL = 1.8;  // the cloud glows this long where one will stand…
export const BOLT_TIME = 0.35; // …and it stands this long, hurting a ship once
export const BOLT = Object.freeze({ radius: 22.5, hurt: 25 });
const BOLT_NEAR = 40;          // half of them stand this near where you will be if you fly straight on…
const BOLT_ROUND = [90, 420];  // …and the rest this far round you
const BOLT_LOOKS = 8;          // tries for a place clear of the works
const BOULDER_FADE = 0.4;      // a boulder shrinks away over its last this many seconds, and stays this long once at rest

/** A boulder's radius with `life` seconds left: whole, then shrinking away over BOULDER_FADE. What hits is what is drawn. */
export const boulderRadius = (life) => BOULDER.radius * Math.min(1, Math.max(0, life / BOULDER_FADE));
const TRIES = 400;

/** Whether the ground round (x, z) is level enough, and dry, for a vent, or for a creature to lie buried where cliffs stand in columns. */
export function ventLevel(terrain, x, z) {
  const y = terrain.surfaceAt(x, z);
  return VENT_LEVEL.every(([far, rise]) => {
    for (let a = 0; a < 24; a++) {
      const px = x + Math.cos(a * Math.PI / 12) * far * GEYSER.radius, pz = z + Math.sin(a * Math.PI / 12) * far * GEYSER.radius;
      if (terrain.liquidAt(px, pz) !== null || Math.abs(terrain.surfaceAt(px, pz) - y) > rise) return false;
    }
    return true;
  });
}

/**
 * The hazard of a surface `terrain` of `biome` for `seed`, its vents kept VENT_START from `start` ({ x, z }) and their
 * columns (and the spouts) out of each circle of `clear` ([{ x, z, r }]: the sites, the landmark), or null for a world
 * without one: `{ kind, storms, vents: [{ x, z, y, timer, phase }], gust, spouts, rock, boulders, keepOut }`: the storms
 * (walls of dust) `[{ x, z, radius, heading, vx, vz, phase }]` (`heading` the way it faces, kept when it turns back;
 * `phase` its lobes'); the gust `{ timer, phase, dir: [x, z] }` or null; the spouts (a desert's are its tornadoes)
 * `[{ x, y, z, vx, vz, timer, funnel, sway }]` (y its sea's level or its sand's) and the circles they keep out of; the
 * rockfall `{ phase, timer, pos, dir }` or null, and its falling boulders `[{ pos, vel, life }]`; a gas giant's lightning `{ phase, timer, x, z, met }`
 * or null (`met`, the ids of the ships it has hurt), kept out of the circles too.
 */
export function planHazards(terrain, seed, biome, { start, clear = [] }) {
  const kind = HAZARD_OF[biome];
  if (!kind) return null;
  const r = createRng(seed).fork('hazards');
  const h = { kind, storms: [], vents: [], gust: null, spouts: [], rock: null, boulders: [], bolt: null, keepOut: [] };
  if (kind === 'storm') {
    for (let k = 0; k < STORMS; k++) {
      const radius = r.range(...STORM_RADIUS), reach = ARENA - radius, heading = r.range(0, Math.PI * 2), speed = r.range(...STORM_SPEED);
      h.storms.push({ x: r.range(-reach, reach), z: r.range(-reach, reach), radius, heading, vx: Math.cos(heading) * speed, vz: Math.sin(heading) * speed, phase: 0 });
    }
    for (const s of h.storms) s.phase = r.range(0, Math.PI * 2);
    placeSpouts(h, terrain, r, { funnel: TORNADO, count: TORNADOES, start, clear });
  } else if (kind === 'geyser') {
    for (let t = 0; h.vents.length < VENTS && t < TRIES; t++) {
      const x = r.range(-VENT_FIELD, VENT_FIELD), z = r.range(-VENT_FIELD, VENT_FIELD);
      if (Math.hypot(x - start.x, z - start.z) < VENT_START || terrain.liquidAt(x, z) !== null) continue;
      if (h.vents.some((v) => Math.hypot(x - v.x, z - v.z) < VENT_GAP) || clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + GEYSER.radius)) continue;
      if (!ventLevel(terrain, x, z)) continue;
      h.vents.push({ x, z, y: terrain.surfaceAt(x, z), timer: r.range(...VENT_IDLE), phase: 'idle' });
    }
  } else if (kind === 'spout') {
    placeSpouts(h, terrain, r, { funnel: SPOUT, count: SPOUTS, start, clear });
  } else if (kind === 'lightning') {
    h.bolt = { phase: 'idle', timer: r.range(...BOLT_IDLE), x: 0, z: 0, met: new Set() };
    h.keepOut = clear.map((c) => ({ x: c.x, z: c.z, r: c.r + BOLT.radius }));
  } else if (kind === 'rockfall') h.rock = { phase: 'idle', timer: r.range(...ROCK_IDLE), pos: null, dir: [1, 0] };
  else h.gust = { timer: r.range(...GUST_IDLE), phase: 'idle', dir: [1, 0] };
  return h;
}

/** Where the next bolt of `h` stands, for a ship at `focus` flying at `velocity`: half the time across its way. Null where the works leave it no place. */
function boltPlace(h, rng, focus, velocity) {
  const ahead = rng.chance(0.5), x = focus.x + (ahead ? velocity.x * BOLT_TELL : 0), z = focus.z + (ahead ? velocity.z * BOLT_TELL : 0);
  for (let k = 0; k < BOLT_LOOKS; k++) {
    const a = rng.range(0, Math.PI * 2), d = ahead ? rng.range(0, BOLT_NEAR) : rng.range(...BOLT_ROUND), at = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
    if (h.keepOut.every((c) => Math.hypot(at.x - c.x, at.z - c.z) >= c.r)) return at;
  }
  return null;
}

/** Whether a ship `pad` round at (x, z) is in the bolt of `h` standing now: from the cloud up, so at any height. */
export const inBolt = (h, x, z, pad = 0) => h.bolt?.phase === 'strike' && Math.hypot(x - h.bolt.x, z - h.bolt.z) < BOLT.radius + pad;

/** How hard the wind of `h` blows, 0 to 1: rising over its tell, full while it gusts. */
export const gustStrength = (h) => {
  const g = h?.gust;
  return !g ? 0 : g.phase === 'blow' ? 1 : g.phase === 'tell' ? 1 - g.timer / GUST_TELL : 0;
};

/** Plan `count` spouts of `funnel` into `h`, SPOUT_START from `start`, each on ground it may cross (see spoutMayStand). */
function placeSpouts(h, terrain, r, { funnel, count, start, clear }) {
  h.keepOut = clear.map(({ x, z, r: radius }) => ({ x, z, r: radius + funnel.radius })); // what a spout never enters
  for (let t = 0; h.spouts.length < count && t < TRIES; t++) {
    const x = r.range(-VENT_FIELD, VENT_FIELD), z = r.range(-VENT_FIELD, VENT_FIELD);
    if (Math.hypot(x - start.x, z - start.z) < SPOUT_START || !spoutMayStand(h, terrain, funnel, x, z)) continue;
    const a = r.range(0, Math.PI * 2);
    h.spouts.push({ x, y: terrain.surfaceAt(x, z), z, vx: Math.cos(a) * SPOUT_SPEED, vz: Math.sin(a) * SPOUT_SPEED, timer: r.range(...SPOUT_TURN), funnel, sway: a });
  }
}

/**
 * Whether a spout of `funnel` may stand at (x, z) of `terrain`: in the arena, out of the clearings, and a waterspout at
 * sea, a tornado on open sand (no mesa, and no water, within SAND_REACH) clear of the walls of dust.
 */
function spoutMayStand(h, terrain, funnel, x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) > ARENA || h.keepOut.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) return false;
  if (funnel === SPOUT) return terrain.liquidAt(x, z) !== null;
  if (h.storms.some((s) => nearWall(s, terrain, x, z))) return false;
  const sand = (px, pz) => terrain.heightAt(px, pz) < terrain.mean + SAND_RISE && terrain.liquidAt(px, pz) === null;
  for (let k = 0; k < SAND_LOOKS; k++) {
    const a = (k / SAND_LOOKS) * Math.PI * 2;
    if (!sand(x + Math.cos(a) * SAND_REACH, z + Math.sin(a) * SAND_REACH)) return false;
  }
  return sand(x, z);
}

/** Whether the edge of the wall of dust `s` is within WALL_CLEAR of (x, z), at the ground. */
const nearWall = (s, terrain, x, z) => stormGap(s, terrain.mean, x, terrain.mean, z) < WALL_CLEAR;

/** How far out a wall of dust's edge is at angle `a` round it (0 the way it faces), a share of its oval's, for its lobes' `phase`. */
export const stormLobe = (a, phase) => STORM_SHAPE.lobes.reduce((sum, [waves, reach, share]) => sum + reach * Math.sin(waves * a + share * phase), 1);

/**
 * How far (x, y, z) is outside the wall of dust `s` over ground of mean height `mean`, about in units (under 0 inside it):
 * near the edge, the distance to it as if the oval had no lobes, so up to twice too much on a lobe's steep side, and 0
 * exactly on the edge itself. It has no lower limit: the plain under a mesa it covers is inside it too.
 */
export function stormGap(s, mean, x, y, z) {
  const { long, short, dome } = STORM_SHAPE;
  const c = Math.cos(s.heading), n = Math.sin(s.heading), dx = x - s.x, dz = z - s.z;
  const along = (c * dx + n * dz) / (s.radius * short), across = (c * dz - n * dx) / (s.radius * long);
  const lobe = stormLobe(Math.atan2(across, along), s.phase), round = STORM_TOP * (1 - dome);
  const u = along / lobe, v = across / lobe, w = Math.max(0, y - mean - STORM_TOP * dome) / round;
  const q = Math.max(Math.hypot(u, v, w), 1e-3); // 1 on the edge
  return ((q - 1) * q) / Math.max(Math.hypot(u / (s.radius * short), v / (s.radius * long), w / round), 1e-3 / (s.radius * short));
}

/** Whether (x, y, z) is where nothing sees in or out: inside a wall of dust of `h` (null: no hazard), or in a gas giant's cloud. */
export const inStorm = (h, terrain, x, y, z) => (terrain !== null && terrain.cloud !== null && y < terrain.cloud) || (h !== null && h.storms.some((s) => stormGap(s, terrain.mean, x, y, z) < 0));

/** Whether a burning vent's column of `h` holds (x, y, z), to `pad` past its radius. */
export const inFire = (h, x, y, z, pad = 0) =>
  h !== null && h.vents.some((v) => v.phase === 'burn' && Math.hypot(x - v.x, z - v.z) < GEYSER.radius + pad && y >= v.y - pad && y <= v.y + GEYSER.height + pad);

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The radius of `funnel` (SPOUT or TORNADO) at share `k` (0 at its foot, 1 at the top) of its height. */
export const funnelRadius = ({ radius, waist, foot, footTo, flare, flareFrom }, k) =>
  radius * (waist + foot * (1 - smoothstep(0, footTo, k)) + flare * smoothstep(flareFrom, 1, k));

/** How far the middle of spout `p`'s column is from over its foot at share `k` of its height, [x, z]. */
export const funnelLean = ({ funnel, sway }, k) => [funnel.lean * k * Math.sin(4.2 * k + sway), funnel.lean * k * Math.cos(3.3 * k + sway)];

/** The spout of `h` whose funnel holds (x, y, z), to `pad` past its surface, or null. */
export const inSpout = (h, x, y, z, pad = 0) =>
  h?.spouts.find((p) => {
    const at = (y - p.y) / p.funnel.height, past = pad / p.funnel.height;
    if (at <= -past || at >= (1 + p.funnel.thins) / 2 + past) return false;
    const k = Math.min(1, Math.max(0, at)), [lx, lz] = funnelLean(p, k);
    return Math.hypot(x - p.x - lx, z - p.z - lz) < funnelRadius(p.funnel, k) + pad;
  }) ?? null;

/** The ground's rise over run at (x, z) of `terrain`, [x, z]. */
function gradient(terrain, x, z, e = 6) {
  return [(terrain.surfaceAt(x + e, z) - terrain.surfaceAt(x - e, z)) / (2 * e), (terrain.surfaceAt(x, z + e) - terrain.surfaceAt(x, z - e)) / (2 * e)];
}

/**
 * The top of the steepest cliff of `terrain` in the ring round `focus` among ROCK_LOOKS looks, or null if none is
 * steep enough: `{ pos: { x, z }, dir }`, where the climb from that look up its face eases to ROCK_LIP or crests, and
 * the way down the face from there (dir, [x, z]).
 */
function seekCliff(terrain, rng, focus) {
  let best = null;
  for (let k = 0; k < ROCK_LOOKS; k++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(...ROCK_RING);
    const x = focus.x + Math.cos(a) * d, z = focus.z + Math.sin(a) * d;
    if (terrain.liquidAt(x, z) !== null) continue;
    const slope = Math.hypot(...gradient(terrain, x, z));
    if (slope >= ROCK_SLOPE && (best === null || slope > best.slope)) best = { x, z, slope };
  }
  if (!best) return null;
  let { x, z } = best, dir = null;
  for (let i = 0; i < ROCK_CLIMB[1]; i++) {
    const [gx, gz] = gradient(terrain, x, z), slope = Math.hypot(gx, gz);
    if (slope < ROCK_LIP) break;
    dir = [-gx / slope, -gz / slope]; // down the face from here
    const nx = x - dir[0] * ROCK_CLIMB[0], nz = z - dir[1] * ROCK_CLIMB[0];
    if (terrain.surfaceAt(nx, nz) <= terrain.surfaceAt(x, z)) break; // a crest: the next step would go down
    x = nx;
    z = nz;
  }
  return { pos: { x, z }, dir };
}

/**
 * Step the hazard `h` by `dt`, `rng` drawing the next rests, winds and headings, `focus` the player's position (or
 * null): walls of dust drift (going back the way they came at the arena's edge or short of a tornado), spouts wander the
 * sea or the open sand (turning back where they may not stand, see spoutMayStand),
 * vents, the wind and the rockfall run through rest, tell and act, and boulders fall. The events the step made:
 * `geyserTell` and `geyser` ({ pos }), `gustTell` and `gust` ({ dir }), `rockTell`, `rockfall` and `rockLand` ({ pos }), `boltTell` and `bolt` ({ pos }). `velocity` is the player's.
 */
export function stepHazards(h, terrain, rng, dt, focus = null, velocity = null) {
  const events = [];
  for (const s of h.storms) {
    const from = { x: s.x, z: s.z }, reach = ARENA - s.radius;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (Math.max(Math.abs(s.x), Math.abs(s.z)) <= reach && !h.spouts.some((p) => nearWall(s, terrain, p.x, p.z))) continue;
    Object.assign(s, from, { vx: -s.vx, vz: -s.vz });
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
    p.sway += SPOUT_SWAY * dt;
    if (p.timer <= 0) {
      const a = rng.range(0, Math.PI * 2);
      p.vx = Math.cos(a) * SPOUT_SPEED;
      p.vz = Math.sin(a) * SPOUT_SPEED;
      p.timer += rng.range(...SPOUT_TURN);
    }
    const x = p.x + p.vx * dt, z = p.z + p.vz * dt;
    if (!spoutMayStand(h, terrain, p.funnel, x, z)) { p.vx = -p.vx; p.vz = -p.vz; } // back the way it came
    else { p.x = x; p.z = z; p.y = terrain.surfaceAt(x, z); }
  }
  const rock = h.rock;
  if (rock) {
    rock.timer -= dt;
    if (rock.timer <= 0 && rock.phase === 'idle') {
      const cliff = focus && seekCliff(terrain, rng, focus);
      if (cliff) {
        const pos = { ...cliff.pos, y: terrain.surfaceAt(cliff.pos.x, cliff.pos.z) };
        Object.assign(rock, { phase: 'tell', pos, dir: cliff.dir });
        rock.timer += ROCK_TELL;
        events.push({ type: 'rockTell', pos: new Vector3(pos.x, pos.y, pos.z) });
      } else rock.timer += rng.range(...ROCK_IDLE);
    } else if (rock.timer <= 0) {
      const { pos, dir } = rock;
      for (let k = 0; k < ROCK_COUNT; k++) {
        const speed = rng.range(15, 30), side = rng.range(-8, 8), along = rng.range(-4, 4); // spread along the lip
        const x = pos.x - dir[1] * along, z = pos.z + dir[0] * along;
        h.boulders.push({
          pos: new Vector3(x, terrain.surfaceAt(x, z) + BOULDER.radius + rng.range(1, 4), z),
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
    if (b.resting) { // fading where it came to rest
      b.life -= dt;
      if (b.life <= 0) h.boulders.splice(i, 1);
      continue;
    }
    b.vel.y -= ROCK_G * dt;
    b.pos.x += b.vel.x * dt;
    b.pos.y += b.vel.y * dt;
    b.pos.z += b.vel.z * dt;
    b.life -= dt;
    const floor = terrain.surfaceAt(b.pos.x, b.pos.z) + BOULDER.radius;
    if (b.pos.y > floor && b.life > 0) continue; // falling
    b.pos.y = Math.max(b.pos.y, floor);
    const [gx, gz] = gradient(terrain, b.pos.x, b.pos.z), slope = Math.hypot(gx, gz);
    const run = Math.hypot(b.vel.x, b.vel.z);
    if (b.life > 0 && (slope >= ROCK_LIP || run > ROCK_REST)) {
      // On the ground it tumbles down the face, gathering speed as a steep one pulls it on, following the ground down.
      const down = slope > 1e-6 ? [-gx / slope, -gz / slope] : [b.vel.x / (run || 1), b.vel.z / (run || 1)];
      const on = run * ROCK_ROLL + ROCK_G * (slope / Math.hypot(1, slope)) * dt;
      b.vel.set(down[0] * on, -slope * on, down[1] * on);
      continue;
    }
    events.push({ type: 'rockLand', pos: new Vector3(b.pos.x, b.pos.y, b.pos.z) });
    if (b.life <= 0) h.boulders.splice(i, 1);
    else { // at rest: it stays a moment, fading
      b.resting = true;
      b.vel.set(0, 0, 0);
      b.life = Math.min(b.life, BOULDER_FADE);
    }
  }
  const b = h.bolt;
  if (b && (b.timer -= dt) <= 0) {
    const at = b.phase === 'idle' ? focus && boltPlace(h, rng, focus, velocity) : b;
    if (b.phase === 'strike' || !at) Object.assign(b, { phase: 'idle', timer: b.timer + rng.range(...BOLT_IDLE) });
    else {
      const strikes = b.phase === 'tell';
      Object.assign(b, { phase: strikes ? 'strike' : 'tell', timer: b.timer + (strikes ? BOLT_TIME : BOLT_TELL), x: at.x, z: at.z });
      b.met.clear();
      events.push({ type: strikes ? 'bolt' : 'boltTell', pos: new Vector3(b.x, terrain.mean, b.z) });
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
