// The warden (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2): a slow armoured raider met only over a
// planet, that guards one site. It waits low beside it, behind a rise where there is one near, and comes up as anybody it
// fights comes within `wakes`, or shoots it from further off; then it keeps between them and its site, never further from it
// than `leash`, always with its plough to whoever it goes for. The plough stops every shot that comes at it from the 90
// degrees ahead; it turns slowly, and at half that with a lift engine shot off (pieces.js), so it can be gone round or over.
// Its long guns fire in bursts, its lamps lit for `lamps` before each, at you or one of your wing, and at whoever hurts it.
//
// It hovers: it slides where its mind sets, whatever way it faces (flight.js `drift`), and is never let down onto what is
// under it or before it (see hold).
// Pure: it draws from the stream it is made with, and imports nothing of ai.js, which hands it a helm.
import { Vector3 } from 'three';
import { harmed } from './bossquarry.js';
import { throttleFor, uprightTo } from './flight.js';

/**
 * Its numbers: it wakes to anybody this near (`wakes`), goes back to its place once they are all further than `leaves` for
 * `calm` seconds, never goes further from its site than `leash`, and stands about `stand` off who it goes for; how high over the
 * ground it waits (`low`) and fights (`high`), its middle over the highest of it near; the seconds its lamps burn before a burst (`lamps`),
 * the burst (`burst`: eight shots, at its role's fireInterval) and the rest after it, which together are a gunboat's fire; how far its guns reach (`reach`);
 * and the open ground its post needs round it (`room`).
 */
export const WARDEN = Object.freeze({ wakes: 500, leaves: 700, calm: 8, leash: 260, stand: 210, low: 11, high: 26, lamps: 0.5, burst: 1.05, rest: 1.25, reach: 450, room: 22 });
/** Half the angle ahead of it that its plough covers (radians). */
export const PLOUGH = Math.PI / 4;

const EDGE = 25;                // it turns its way along its leash this far short of the end of it,
const RIM = 100;                // and this far short of the arena's edge, as near as its post may be (the world's isClearSpawn)
const WEAVES = 0.5, SWING = 9;  // it does not stand still: it swings this far either side of the line to its quarry (radians), there and back in so long (s)
const EASE = 0.7;               // it closes on where it would be at this share of what is left, a second,
const STOPS = 0.53;             // but no faster than it can still stop there from at this share of its acceleration, the rest being for its height (see DROPS),
const CLIMB = 24, SINK = 14;    // and goes up and down no faster than this (u/s),
const HIGH = 20;                // from this far over where it would be,
const DROPS = 0.845;            // thrown high by a whirlwind, it comes down as fast as it can still stop from at this share of its acceleration (with STOPS, the two sides of all of it)
const REACHES = [0, 0.4, 0.8, 1.3, 2.2]; // it looks at the ground it will be over this many seconds on the way it would go,
const GOING = [0.35, 0.75];     // and on the way it still goes, which it cannot leave at once,
const LAG = 0.3;                // (it takes so long to begin a climb)
const ROUND = 11;               // and this far round it at each
const TIPS = 0.26;              // it dips or lifts its nose no further than this at who it goes for (radians)
const HEEL = 0.2;               // and leans this far into a turn
const LAYS = 0.05;              // it comes down to meet one lower than itself, till it looks down at them no steeper than this (rise over run)
const LIFTS = 45, LIFTING = 14; // with the ground between them it comes up as much as this over its height, this fast (u/s)
const SIGHT = 12;               // how closely it looks along that line,
const LOOKS = 0.3;              // and how often (s)
const ROOM = 9;                 // it keeps this much off anything solid
const FACES = 0.6;              // its lamps light once its guns have no more than this left to turn (radians)
const STEP = 6;                 // its post is level to within this
const HELD = 0.4;               // a post it can be seen at counts as this share of one the ground hides

/** A warden's mind; the world gives it the `site` it keeps and its `post` there, both on the ground (see stationWarden). */
export const createWarden = (rng) => ({
  mode: 'wait', timer: 0, charge: 0, up: false, left: 0, lift: 0, look: 0, clear: true, swing: rng.range(0, Math.PI * 2),
  site: null, post: null, face: null, drift: new Vector3(), quarry: null, quarryT: 0, told: 'wait',
});
/** `ship` keeps `site`, waiting at `post` with its plough toward `face` (points on the map: { x, z }). */
export const stationWarden = (ship, site, post, face) => Object.assign(ship.ai, { site: { x: site.x, z: site.z }, post: { x: post.x, z: post.z }, face });

const _to = new Vector3(), _way = new Vector3(), _want = new Vector3(), _near = [];

/** Whether its plough stops a hit on `ship`: flying at `vel`, or with none come from `from` (from its middle, any length); one that comes from nowhere passes. */
export function ploughStops(ship, vel, from) {
  if (vel) _to.copy(vel).negate();
  else if (from) _to.copy(from);
  else return false;
  return _to.lengthSq() > 1e-12 && _to.angleTo(_way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion)) < PLOUGH;
}

const ROUND_TO = [1, 1.6], ROUND_FROM = 0.85, OVER = [100, 120]; // one of your wing goes over it till so far off its nose (radians), the further with it after them, and again once its plough comes to within this of them; so wide of its middle and so high over it
/** Into `out`, the way for wingman `w` over warden `ship` and past it to where its plough is off them, `going` there already or not; null where they may turn on it. */
export function wayRound(ship, w, going, out) {
  const p = ship.flight.position, f = w.flight, off = _to.copy(f.position).sub(p), angle = off.angleTo(_way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion));
  if (angle > (going ? ROUND_TO[Number(ship.ai.quarry === w)] : ROUND_FROM)) return null;
  const x = off.x, z = off.z, far = Math.hypot(x, z) || 1, side = angle > 0.4 ? Math.sign(_way.x * z - _way.z * x) : w.id % 2 ? 1 : -1; // the side of its nose they are on; before it, two of them part
  return out.set(p.x + (-z / far) * side * OVER[0], p.y + OVER[1], p.z + (x / far) * side * OVER[0]).sub(f.position).normalize();
}

/** The ground under it, buildings and all; away from any planet (the pages show it alone) a plain under it. */
const groundOf = (sim, y) => sim.terrain?.air ?? sim.terrain ?? { surfaceAt: () => y };
/** The highest ground near (x, z). */
function topAt(ground, x, z) {
  let top = ground.surfaceAt(x, z);
  for (let i = 0; i < 6; i++) top = Math.max(top, ground.surfaceAt(x + Math.cos((i * Math.PI) / 3) * ROUND, z + Math.sin((i * Math.PI) / 3) * ROUND));
  return top;
}
/** Whether nothing of the ground stands between two points, or within `pad` under the line. */
function clearLine(ground, a, b, pad = 0) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / SIGHT);
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (ground.surfaceAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > a.y + (b.y - a.y) * t - pad) return false;
  }
  return true;
}

/**
 * Where a warden waits by `site` (`{ x, z, clear }`): of the places round it that `fits` (a test of { x, y, z }), one the ground
 * hides from who comes from `from` ({ x, z }) if there is one, the nearest to the site; else the nearest on that side. Null: none fits.
 */
export function postBy(site, from, terrain, fits, rng) {
  const size = Math.max(...site.clear.map((c) => Math.hypot(c.x - site.x, c.z - site.z) + c.r)), turn = rng.range(0, Math.PI * 2);
  const a = Math.atan2(from.z - site.z, from.x - site.x), eye = new Vector3(site.x + Math.cos(a) * WARDEN.wakes, 0, site.z + Math.sin(a) * WARDEN.wakes);
  eye.y = terrain.surfaceAt(eye.x, eye.z) + 60;
  let best = null, most = -Infinity;
  for (const out of [25, 45, 70, 100]) for (let i = 0; i < 18; i++) {
    const b = turn + (i * Math.PI) / 9, d = Math.min(size + out, WARDEN.leash - EDGE), p = { x: site.x + Math.cos(b) * d, z: site.z + Math.sin(b) * d };
    p.y = topAt(terrain, p.x, p.z) + WARDEN.low;
    if (p.y - terrain.surfaceAt(p.x, p.z) > WARDEN.low + STEP) continue; // under a cliff, it would stand over it
    if (!fits(p)) continue;
    const worth = (clearLine(terrain, eye, p) ? HELD : 1) * (1 - (0.3 * d) / WARDEN.leash) + 0.15 * Math.cos(b - a);
    if (worth > most) [best, most] = [p, worth];
  }
  return best;
}

/** Whether anybody it fights is within `range` of `ship`: you, seen, or one of your wing. */
function foeWithin(ship, sim, range) {
  const { player } = sim, at = ship.flight.position;
  return (player.alive && !player.unseen && player.flight.position.distanceTo(at) < range) || sim.wing.some((w) => w.alive && !w.hidden && w.flight.position.distanceTo(at) < range);
}

/** How fast a ship goes to a place `d` off to come to rest there, on its `params`. */
function speedTo(d, params) {
  const brakes = STOPS * params.accel, near = brakes / EASE ** 2; // (within `near` of it, easing in asks no more than that of it)
  return Math.min(params.maxSpeed, d < near ? EASE * d : Math.sqrt(brakes * (2 * d - near)));
}
/** `out`, the level velocity that brings a ship at `p` to rest at (x, z). */
function toward(p, x, z, params, out) {
  out.set(x - p.x, 0, z - p.z);
  return out.setLength(speedTo(out.length(), params));
}

/**
 * `want` brought as near as a ship going `v` can come to it in `dt` at `accel`, its way over the ground sure of its share of that
 * (STOPS) and its height of the rest, however much the other asks: so it stops where it meant to while it also comes down.
 */
function share(want, v, accel, dt) {
  const x = want.x - v.x, y = want.y - v.y, z = want.z - v.z, all = accel * dt, flat = Math.hypot(x, z), tall = Math.abs(y);
  if (Math.hypot(flat, tall) <= all) return;
  const along = Math.min(flat, Math.max(STOPS * all, Math.sqrt(Math.max(0, all * all - tall * tall)))), k = flat > 0 ? along / flat : 0;
  want.set(v.x + x * k, v.y + Math.sign(y) * Math.min(tall, Math.sqrt(all * all - along * along)), v.z + z * k);
}

/** How fast it may sink with ground `room` below it that it is over in `s` seconds, braking at `accel`: so that it stops short of it, or has come up again by then. */
const sinkFor = (room, s, accel) => (accel * s * s <= 2 * room ? Math.sqrt(2 * accel * room) : room / s + (accel * s) / 2);

/** `want` (a level velocity) turned off whatever is solid and near, and given the climb that keeps `gap` over the ground now and on that way (to `to`, { x, z }), or as near `level` as it may wait, where that is lower. */
function hold(ship, sim, ground, want, gap, params, to, level = Infinity) {
  const { position: p, velocity: v } = ship.flight;
  _near.length = 0;
  sim.obstacleGrid?.query(p, ship.radius + 60, _near);
  for (const o of _near) {
    if (o.alive === false) continue;
    const x = p.x - o.pos.x, y = p.y - o.pos.y, z = p.z - o.pos.z, room = o.radius + ship.radius + ROOM, flat = Math.hypot(x, z) || 1;
    const gapTo = Math.hypot(x, y, z) - room, inward = -(want.x * x + want.z * z) / flat;
    if (Math.abs(y) > room || inward <= Math.max(0, gapTo)) continue; // over it, or not closing on it faster than it can stop
    const back = inward - (gapTo > 0 ? gapTo : -12);
    want.x += (x / flat) * back;
    want.z += (z / flat) * back;
  }
  let need = -Infinity;
  const over = (x, z) => { const top = topAt(ground, x, z); return Math.max(top + Math.min(gap, WARDEN.low + 4), Math.min(level, top + gap)); }; // how high it would be there
  const look = (way, s) => { need = Math.max(need, over(p.x + way.x * s, p.z + way.z * s) - CLIMB * 0.6 * Math.max(0, s - LAG)); };
  for (const s of REACHES) look(want, s);
  for (const s of GOING) look(v, s);
  const under = topAt(ground, p.x, p.z) + WARDEN.low * 0.9, short = Math.max(need - p.y - 6, 0);
  want.multiplyScalar(1 / (1 + short * 0.2)); // it does not run at a slope it has yet to climb
  const rise = Math.max(need, under) - p.y;
  want.y = Math.max(-SINK, Math.min(CLIMB, rise * 1.4));
  if (rise > -HIGH) return want;
  // Thrown high, it falls faster than it could turn into a climb: so by all the ground between it and `to`, and what it is carried over.
  const accel = DROPS * params.accel, spare = HIGH - (SINK * SINK) / (2 * accel), x = to.x - p.x, z = to.z - p.z, far = Math.hypot(x, z) || 1; // (at SINK by HIGH over it)
  let sink = sinkFor(p.y - under - spare, 0, accel);
  const passes = (ox, oz, s) => { sink = Math.min(sink, sinkFor(p.y - over(p.x + ox, p.z + oz) - spare, s, accel)); };
  for (const s of GOING) passes(v.x * s, v.z * s, s);
  for (let d = far; d > 0; d -= SIGHT) passes((x * d) / far, (z * d) / far, d / params.maxSpeed);
  want.y = Math.min(CLIMB, -sink);
  return want;
}

/** A warden's controls this step; `helm` is ai.js's (see its HELM), `t` the flight of who it goes for. */
export function warden(ship, sim, dt, helm, t) {
  const f = ship.flight, ai = ship.ai, params = ship.pieces?.flight ?? helm.ROLE_STATS.warden.flight, p = f.position;
  if (!ai.post) stationWarden(ship, p, p, null);
  const ground = groundOf(sim, (ai.plain ??= p.y - WARDEN.low));
  // Awake or not.
  if (foeWithin(ship, sim, ai.up ? WARDEN.leaves : WARDEN.wakes) || harmed(ship, sim.time) > 0.5) ai.left = WARDEN.calm;
  else ai.left = Math.max(0, ai.left - dt);
  if (ai.up !== ai.left > 0) Object.assign(ai, { up: ai.left > 0, mode: ai.left > 0 ? 'rest' : 'wait', timer: WARDEN.rest, charge: 0, lift: 0 });
  ai.swing += (dt * 2 * Math.PI) / SWING;
  if (!ai.up) {
    toward(p, ai.post.x, ai.post.z, params, _want);
    const { face } = ai;
    if (face) _way.set(face.x - p.x, 0, face.z - p.z).normalize();
    else _way.set(0, 0, -1).applyQuaternion(f.quaternion).setY(0).normalize();
    hold(ship, sim, ground, _want, WARDEN.low, params, ai.post);
  } else {
    // Between its site and them, out toward them, swinging from side to side of that line.
    const { site } = ai, dx = t.position.x - site.x, dz = t.position.z - site.z, far = Math.hypot(dx, dz), a = Math.atan2(dz, dx) + WEAVES * Math.sin(ai.swing);
    const out = Math.max(40, Math.min(WARDEN.leash - EDGE, far - WARDEN.stand));
    _to.set(site.x + Math.cos(a) * out, 0, site.z + Math.sin(a) * out).clampLength(0, sim.plan.arena - RIM);
    toward(p, _to.x, _to.z, params, _want);
    if ((ai.look -= dt) <= 0) [ai.look, ai.clear] = [LOOKS, !sim.terrain || clearLine(ground, p, t.position, 5)];
    ai.lift = Math.max(0, Math.min(LIFTS, ai.lift + (ai.clear ? -0.3 : 1) * LIFTING * dt));
    hold(ship, sim, ground, _want, WARDEN.high + ai.lift, params, _to, t.position.y + ai.lift + LAYS * Math.hypot(t.position.x - p.x, t.position.z - p.z));
    _way.copy(t.position).sub(p);
    if (_way.lengthSq() < 1) _way.set(0, 0, -1).applyQuaternion(f.quaternion);
    _way.normalize();
    fight(ship, sim, dt, helm, t);
  }
  // Nor over the end of its leash, whatever it goes round.
  const ox = p.x - ai.site.x, oz = p.z - ai.site.z, off = Math.hypot(ox, oz), outward = off > 1 ? (_want.x * ox + _want.z * oz) / off : 0, rope = WARDEN.leash - 5 - off, most = rope > 0 ? Math.sqrt(STOPS * params.accel * rope) : -speedTo(-rope, params);
  if (outward > most) {
    _want.x -= (ox / off) * (outward - most);
    _want.z -= (oz / off) * (outward - most);
  }
  share(_want, f.velocity, params.accel, dt);
  return { ...uprightTo(f.quaternion, _way, { ...params, climbMost: TIPS }, HEEL), drift: ai.drift.copy(_want), boost: false, fire: false, throttle: throttleFor(f, params, params.maxSpeed * (ai.up ? 0.6 : 0.1)) };
}

/** Its bursts: a rest, then its lamps once it may fire at `t`, then the burst; whoever they lit for keeps it to its end. */
function fight(ship, sim, dt, helm, t) {
  const { ai } = ship;
  ai.timer -= dt;
  if (ai.mode === 'rest') {
    ai.charge = 0;
    if (ship.disarmed || ai.timer > 0 || !ai.clear || !(ai.turned < FACES) || !helm.visible(sim, ship) || t.position.distanceTo(ship.flight.position) > WARDEN.reach) return;
    Object.assign(ai, { mode: 'lamps', timer: WARDEN.lamps, quarryT: WARDEN.lamps + WARDEN.burst });
  } else if (ai.timer <= 0) Object.assign(ai, ai.mode === 'lamps' ? { mode: 'burst', timer: WARDEN.burst } : { mode: 'rest', timer: WARDEN.rest });
  ai.charge = ai.mode === 'lamps' ? 1 - Math.max(0, ai.timer) / WARDEN.lamps : ai.mode === 'burst' ? 1 : 0;
}

/** Stunned, it loses its burst (ai.js INTERRUPTS). */
export function spoilGuns(ai) { if (ai.up) Object.assign(ai, { mode: 'rest', timer: WARDEN.rest, charge: 0 }); }

/** Its two long guns, laid on who it goes for from the moment it is up: whether they fire. */
export function wardenGuns(ship, sim, dt, helm, t) {
  const { ai } = ship;
  if (!ai.up || !helm.visible(sim, ship)) return false;
  ai.turned = helm.track(ship, sim, dt, t);
  return ai.mode === 'burst' && ai.turned < helm.ON_AIM;
}
