// The grazer (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2): a fast raider met only over a
// planet, always in a pair, that hugs the ground. It flies in low to a place off your bow, turns in, pops up where it will
// see you over the ground with its lamps lit, fires one burst, hangs there a moment and drops again. The two come in from
// either side and never pop up together. With someone on its tail, you or your wing, it turns hard round the nearest rise or
// solid thing, or weaves where there is none, till its next burst is due; all at a pace your wing can shoot at.
// (It does not look for hills to hide behind: over most ground there is none it could get behind without flying into it.)
//
// It never flies into a hill: several times a second it lays out the turns it could make, follows the ground along each
// for LOOK seconds, and takes one it can climb (see chooseWay); every step its nose is held high enough to clear all that
// lies on that path (see slopeAlong); and the pull-up every flier has is still behind it (ai.js pullUp).
// Pure: it draws as any raider does (ai.js drawsOf), and imports nothing of ai.js, which hands it a helm.
import { Vector3 } from 'three';
import { ATMOSPHERE, STEER_GAIN, forwardOf, steerTo } from './flight.js';
import { turnPivot } from './pivots.js';
import { hostile } from './sides.js';

/**
 * Its numbers: how high over the ground (its own radius beside) it runs (`low`) and pops up to (`high`), the most it ever
 * plans to stand over what is under it (`most`); how long its lamps burn before its burst (`lamps`), the burst (`burst`),
 * how long it hangs there after, still coming on, for you and your wing to hit (`hang`), and the rest between two (`rest`), in
 * seconds; how near and how far off, over the ground, it may start one (`near`, `far`) and the most it is from its quarry
 * then (`reach`); the speed it keeps to, but when it is left far behind (`cruise`).
 */
export const GRAZER = Object.freeze({ low: 13, high: 36, most: 60, lamps: 0.6, burst: 0.48, hang: 1.2, rest: Object.freeze([3, 5]), near: 90, far: 330, reach: 390, cruise: 72 });

const LOOK = 3.6, POINTS = 18, STEP = LOOK / POINTS; // it follows the ground this many seconds ahead, at so many points,
const EVERY = 0.15;             // and chooses its way anew this often (s)
const WAYS = [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, 1.9, -1.9, 2.7]; // the turns it weighs off the way it would like (radians)
const TURN = 1.05;              // it comes round at about this rate (radians a second)
const CLIMBS = 0.7, SINKS = 0.8; // the steepest it plans to climb and to come down (rise over run)
const LEAD = 2;                 // its nose is held for where it must be this many points on (what it takes to answer)
const BANKS = 1.2;              // it leans into a turn no further round than this at a time (radians)
const SHOT = 330;               // about how fast its shots close (units a second)
const EDGE = 1850;              // it turns back from the map's edge out here
const BESIDE = 230, AHEAD = 130; // it waits its turn this far to a side of its quarry's path, and this far up it
const TAILED = 460, BEHIND = Math.cos(0.45); // somebody this near behind with their nose this near on it is on its tail
const BULK = 12, TALL = 18, BEND = 150; // it turns round a solid thing this big, or ground this far over it, no further off than this,
const CLOSE = 45, HUGS = 2.6;   // this near by it, for this long (s),
const WEAVE = 0.95, SWINGS = 0.9; // or else swings this far to either side (radians), a swing this long (s)
const BEARS = 0.35, LOW = 0.21;  // it pops up at one no further round than this from its way (radians) as its burst starts, and no lower under it (fall over run): its guns' reach (shipplan.js CRADLE_MOUNT)
const SIGHT = 6;                // how closely it looks along the line to its quarry for ground in the way
const ROOM = 11, SOLID = 900;   // it keeps this much off anything solid, before all else
const OFF = 450;                // further off than this it comes on flat out
const APART = 40;               // and this much off its mate
const UP = new Vector3(0, 1, 0);

/** A grazer's mind, `side` the side of its quarry it comes in from; `mate` its pair's other, once there is one (see pairUp). */
export const createGrazer = (rng) => ({ mode: 'graze', timer: rng.range(1.5, 3), charge: 0, side: rng.next() < 0.5 ? -1 : 1, way: null, chased: false, bend: null, look: rng.range(0, EVERY), mate: null, told: false });

/** `a` and `b` are a pair: they come in from either side, one a while after the other. */
export function pairUp(a, b) {
  a.ai.mate = b;
  b.ai.mate = a;
  b.ai.side = -a.ai.side;
  b.ai.timer = a.ai.timer + 1.6;
}

const _near = [], _dir = new Vector3(), _sees = new Vector3();
const _g = new Float64Array(POINTS + 1), _x = new Float64Array(POINTS + 1), _z = new Float64Array(POINTS + 1), _y = new Float64Array(POINTS + 1);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The way `a` (radians, 0 along -z, growing to its right). */
const headingOf = (x, z) => Math.atan2(x, -z);

/** The ground under it: the surface, or away from any planet (the pages show it alone) a plain under its quarry. */
const groundOf = (sim, t) => sim.terrain?.air ?? sim.terrain ?? { surfaceAt: () => t.position.y - 25 };

/** The points it passes, turning from the way it flies onto `to`, at `speed`, and the highest ground at each and half way to it: _x, _z, _g. */
function follow(f, ground, to, speed) {
  let a = headingOf(f.velocity.x, f.velocity.z);
  _x[0] = f.position.x; _z[0] = f.position.z; _g[0] = ground.surfaceAt(_x[0], _z[0]);
  for (let k = 1; k <= POINTS; k++) {
    const left = wrap(to - a), most = TURN * STEP;
    a += left < -most ? -most : left > most ? most : left;
    _x[k] = _x[k - 1] + Math.sin(a) * speed * STEP;
    _z[k] = _z[k - 1] - Math.cos(a) * speed * STEP;
    _g[k] = Math.max(ground.surfaceAt(_x[k], _z[k]), ground.surfaceAt((_x[k] + _x[k - 1]) / 2, (_z[k] + _z[k - 1]) / 2));
  }
}

/** Whether, popped up to `up` over the ground, its guns will bear on its quarry `t` as its burst starts: the ground turns it no other way, and they are not under its chin. */
function bears(f, ai, t, ground, up) {
  const on = GRAZER.lamps, x = f.position.x + f.velocity.x * on, z = f.position.z + f.velocity.z * on, dx = t.position.x + t.velocity.x * on - x, dz = t.position.z + t.velocity.z * on - z;
  const to = headingOf(dx, dz), under = ground.surfaceAt(x, z) + up - t.position.y - t.velocity.y * on;
  return Math.abs(wrap(to - headingOf(f.velocity.x, f.velocity.z))) < BEARS && Math.abs(wrap(to - ai.way)) < BEARS && under < Math.hypot(dx, dz) * LOW;
}

/** Whether, popped up to `up` over the ground on its line, it will see its quarry `t` over the ground from its burst's first shot to its last. */
function willSee(f, ground, t, up) {
  const { position: p, velocity: v } = f, { position: q, velocity: w } = t;
  for (const on of [GRAZER.lamps, GRAZER.lamps + GRAZER.burst]) {
    const x = p.x + v.x * on, z = p.z + v.z * on, y = ground.surfaceAt(x, z) + up, ex = q.x + w.x * on, ey = q.y + w.y * on, ez = q.z + w.z * on, far = Math.hypot(ex - x, ez - z);
    for (let s = SIGHT / far; s < 1; s += SIGHT / far) {
      if (ground.surfaceAt(x + (ex - x) * s, z + (ez - z) * s) > y + (ey - y) * s) return false;
    }
  }
  return true;
}

/**
 * Of the turns it could make, the one it takes: the nearest to `want` (a heading) that it can climb, that lifts it no
 * higher over the ground than it must, that keeps low ground under it and is clear of all that is solid.
 */
function chooseWay(ship, sim, ground, want, gap) {
  const f = ship.flight, ai = ship.ai, speed = Math.max(40, Math.hypot(f.velocity.x, f.velocity.z)), run = speed * STEP;
  let best = want, least = Infinity;
  _near.length = 0;
  sim.obstacleGrid?.query(f.position, speed * LOOK + 30, _near);
  for (const off of WAYS) { // (popped up, it holds to its quarry unless it must turn)
    const to = wrap(want + off);
    follow(f, ground, to, speed);
    let cost = Math.abs(off) * (ai.mode === 'graze' ? 14 : 45) + (ai.way === null ? 0 : Math.abs(wrap(to - ai.way)) * 9);
    // What it must be at by each point to climb all that comes after, then the way it would come down to that.
    let tall = -Infinity, low = 0;
    for (let k = POINTS; k >= 0; k--) { tall = Math.max(_g[k] + gap, tall - CLIMBS * run); _y[k] = tall; low += _g[k]; }
    cost += Math.max(0, _y[0] - f.position.y) * 40; // it is already too low for that one
    for (let k = 1; k <= POINTS; k++) {
      _y[k] = Math.max(_y[k], (k === 1 ? f.position.y : _y[k - 1]) - SINKS * run);
      cost += Math.max(0, _y[k] - _g[k] - GRAZER.most * 0.8) * 1.5;
      const out = Math.max(Math.abs(_x[k]), Math.abs(_z[k])) - EDGE;
      if (out > 0) cost += 20 + out;
    }
    cost += (low / (POINTS + 1) - _g[0]) * 0.35; // down the valley before up the side
    for (const o of _near) {
      if (o.alive === false) continue;
      const room = o.radius + ship.radius + ROOM;
      for (let k = 1; k <= POINTS; k++) { // by the nearest it comes on each stretch, at the height it means to have there or has now
        if (o.pos.y - room > Math.max(_y[k], f.position.y) || o.pos.y + room < Math.min(_y[k], f.position.y)) continue;
        const ax = _x[k - 1] - o.pos.x, az = _z[k - 1] - o.pos.z, bx = _x[k] - _x[k - 1], bz = _z[k] - _z[k - 1];
        const s = Math.max(0, Math.min(1, -(ax * bx + az * bz) / (bx * bx + bz * bz || 1))), d = Math.hypot(ax + bx * s, az + bz * s);
        if (d < room) { cost += SOLID * (1 + (POINTS - k) / POINTS) * (2 - d / room); break; }
      }
    }
    if (cost < least) [least, best] = [cost, to];
  }
  return best;
}

/** How steeply (rise over run) it must point to clear, by `gap`, everything on its way for the next LOOK seconds, leaving each climb as late as it can. */
function slopeAlong(ship, ground, to, gap) {
  const f = ship.flight, speed = Math.max(40, Math.hypot(f.velocity.x, f.velocity.z)), run = speed * STEP;
  follow(f, ground, to, speed);
  let y = -Infinity;
  for (let k = 0; k <= POINTS; k++) y = Math.max(y, _g[k] + gap - CLIMBS * run * Math.max(0, k - LEAD));
  return Math.max(-SINKS, Math.min(1.6, (y - f.position.y) / (LEAD * run)));
}

/** Who is on its tail: the nearest of you and your wing close behind it with their nose on it (their flight), else null. */
function chaser(ship, sim) {
  const f = ship.flight;
  let who = null, near = TAILED;
  for (let i = -1; i < sim.wing.length; i++) {
    const s = i < 0 ? sim.player : sim.wing[i];
    if (!s.alive || !hostile(ship.side, s.side)) continue;
    const { position, velocity } = s.flight, d = _sees.copy(f.position).sub(position).length(), speed = velocity.length();
    if (d < near && speed > 20 && _sees.dot(velocity) > BEHIND * d * speed && _sees.dot(f.velocity) > 0) [who, near] = [s.flight, d];
  }
  return who;
}

/** What it can turn round, near and not behind it: `{ x, z, r }`, a solid thing that stands as high as it flies, or ground that stands over it; or null. */
function cornerNear(ship, sim, ground) {
  const { position: p, velocity: v } = ship.flight, now = headingOf(v.x, v.z);
  let best = null, least = BEND;
  _near.length = 0;
  sim.obstacleGrid?.query(p, BEND, _near);
  for (const o of _near) {
    if (o.alive === false || o.radius < BULK || o.pos.y + o.radius < p.y) continue;
    const x = o.pos.x - p.x, z = o.pos.z - p.z, d = Math.hypot(x, z) - o.radius;
    if (d < least && Math.abs(wrap(headingOf(x, z) - now)) < 1.7) [best, least] = [{ x: o.pos.x, z: o.pos.z, r: o.radius }, d];
  }
  for (const far of [60, 95, 130]) for (const off of [0.35, -0.35, 0.8, -0.8, 1.3, -1.3]) {
    if (far >= least) break;
    const x = p.x + Math.sin(now + off) * far, z = p.z - Math.cos(now + off) * far;
    if (ground.surfaceAt(x, z) > p.y + TALL) [best, least] = [{ x, z, r: 0 }, far];
  }
  return best;
}

/** The heading it takes with `from` on its tail: hard round what it can turn round, else from side to side, away from them. */
function shake(ship, sim, dt, ground, from) {
  const { position: p, velocity: v } = ship.flight, { ai } = ship, now = headingOf(v.x, v.z);
  if (!ai.bend || (ai.bend.left -= dt) <= 0) {
    const c = cornerNear(ship, sim, ground);
    ai.bend = c ? { ...c, side: Math.sign(wrap(headingOf(c.x - p.x, c.z - p.z) - now)) || 1, left: HUGS } : { r: -1, side: -(ai.bend?.side ?? ai.side), left: SWINGS };
  }
  const { bend } = ai;
  if (bend.r < 0) return headingOf(p.x - from.position.x, p.z - from.position.z) + bend.side * WEAVE;
  const x = bend.x - p.x, z = bend.z - p.z, off = Math.hypot(x, z) - bend.r - CLOSE; // keeping it on that side, CLOSE by
  return headingOf(x, z) - bend.side * Math.max(0.6, Math.min(2.2, Math.PI / 2 - off / 60));
}

/** A grazer's controls this step; `helm` is ai.js's (see its HELM), `t` the flight of who it goes for. */
export function grazer(ship, sim, dt, helm, t) {
  const f = ship.flight, ai = ship.ai, params = helm.ROLE_STATS.grazer.flight, ground = groundOf(sim, t);
  const dx = t.position.x - f.position.x, dz = t.position.z - f.position.z, flat = Math.hypot(dx, dz), dist = t.position.distanceTo(f.position);
  const pops = ai.mode !== 'graze', to = headingOf(dx, dz), off = Math.abs(wrap(to - headingOf(f.velocity.x, f.velocity.z)));
  ai.timer -= dt;
  if (!pops) {
    const other = ai.mate?.alive && ai.mate.ai.mode !== 'graze';
    if (other) ai.timer = Math.max(ai.timer, 0.8); // one at a time
    if (ai.timer <= 0 && flat > GRAZER.near && flat < GRAZER.far && dist < GRAZER.reach && off < BEARS && bears(f, ai, t, ground, GRAZER.high + ship.radius) && helm.visible(sim, ship) && willSee(f, ground, t, GRAZER.high + ship.radius)) [ai.mode, ai.timer] = ['rise', GRAZER.lamps];
  } else if (ai.timer <= 0) {
    if (ai.mode === 'rise') [ai.mode, ai.timer] = ['fire', GRAZER.burst];
    else if (ai.mode === 'fire') [ai.mode, ai.timer] = ['hang', GRAZER.hang];
    else drop(ship, helm.draws(ship, sim));
  }
  ai.charge = ai.mode === 'rise' ? 1 - Math.max(0, ai.timer) / GRAZER.lamps : ai.mode === 'fire' ? 1 : 0;
  const up = ai.mode !== 'graze', gap = (up ? GRAZER.high : GRAZER.low) + ship.radius;
  // Where it would like to be: on its quarry as it comes in, else at its place beside their path, going their way.
  const from = up ? null : chaser(ship, sim), speed = Math.hypot(t.velocity.x, t.velocity.z);
  ai.chased = from !== null;
  if (!from || ai.timer <= 0) ai.bend = null; // (its next burst due, it comes round at its quarry, whoever is behind it)
  const soon = dist / SHOT; // it comes in where they will be as its shots get there
  let want = headingOf(dx + t.velocity.x * soon, dz + t.velocity.z * soon), pace = flat > OFF ? params.maxSpeed : GRAZER.cruise;
  if (!up && ai.timer > 0) {
    const ax = speed > 5 ? t.velocity.x / speed : -dz / (flat || 1), az = speed > 5 ? t.velocity.z / speed : dx / (flat || 1);
    const px = dx + ax * AHEAD - az * BESIDE * ai.side, pz = dz + az * AHEAD + ax * BESIDE * ai.side;
    let vx = t.velocity.x + px * 0.5, vz = t.velocity.z + pz * 0.5;
    const v = Math.hypot(vx, vz);
    if (v < GRAZER.cruise) { vx += (-dz / (flat || 1)) * ai.side * GRAZER.cruise; vz += (dx / (flat || 1)) * ai.side * GRAZER.cruise; } // it never stands: round them, then
    want = from ? shake(ship, sim, dt, ground, from) : headingOf(vx, vz);
  }
  const { mate } = ai;
  if (mate?.alive) {
    const mx = f.position.x - mate.flight.position.x, mz = f.position.z - mate.flight.position.z, d = Math.hypot(mx, mz);
    if (d < APART && d > 1e-6) want = headingOf(Math.sin(want) + (mx / d) * (1.4 - d / APART), -Math.cos(want) + (mz / d) * (1.4 - d / APART));
  }
  ai.look -= dt;
  if (ai.way === null || ai.look <= 0 || ai.was !== ai.mode) {
    ai.way = chooseWay(ship, sim, ground, want, gap);
    ai.look = EVERY;
    ai.was = ai.mode;
  }
  const slope = slopeAlong(ship, ground, ai.way, gap);
  grazerWay(ship, _dir).setY(slope).normalize();
  return { ...steerTo(f, _dir, UP, STEER_GAIN, ATMOSPHERE.bank), throttle: helm.throttleFor(f, params, pace), boost: false, fire: false };
}

/** The level way it is turning onto, into `out`: its chosen way, by no more than BANKS off its nose at a time, so that it comes round flat and does not go over the top. */
export function grazerWay(ship, out) {
  const { velocity: v } = ship.flight, now = headingOf(v.x, v.z), a = now + Math.max(-BANKS, Math.min(BANKS, wrap(ship.ai.way - now)));
  return out.set(Math.sin(a), 0, -Math.cos(a));
}

/** It drops back to the ground, to come again from the other side. */
function drop(ship, rng) {
  Object.assign(ship.ai, { mode: 'graze', timer: rng.range(...GRAZER.rest), charge: 0, side: -ship.ai.side });
}
/** Stunned, it loses its burst (ai.js INTERRUPTS). */
export function spoilBurst(ai) { if (ai.mode !== 'graze') Object.assign(ai, { mode: 'graze', timer: GRAZER.rest[0], charge: 0 }); }

/** Its two guns, on one cradle that tips up at who it goes for, laid from the moment its lamps light: whether they fire. */
export function grazerGuns(ship, sim, dt, helm, t) {
  if (ship.ai.mode === 'graze' || !helm.visible(sim, ship)) {
    turnPivot(ship, 0, forwardOf(ship.flight.quaternion, _dir), dt); // back down along its chin
    return false;
  }
  return helm.track(ship, sim, dt, t) < helm.ON_AIM && ship.ai.mode === 'fire';
}
