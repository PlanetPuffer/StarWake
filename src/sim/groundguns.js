// The pop-up gun, the flak battery and the smoke gun (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md). Each goes for
// you, sometimes for one of your wing, and for the wing when you are out of its reach, by the bosses' own rule
// (bossquarry.js). What any ship flies and aims by is ai.js's, which hands it to each (its HELM): that file imports this one.
import { Vector3 } from 'three';
import { holdMark, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { barrel, gunPoint, pivotPoint, reachLeft, turnPivot } from './pivots.js';
import { SMOKE_TELL, mayBeSent, send, smokeSpot, veiled } from './smoke.js';

/**
 * A pop-up gun rests sunk, its lids shut; with somebody in reach it rises, levels its barrel on where they will be,
 * holds it still for the last `lock` of its aim, fires one shell, stays up a while and sinks (seconds, all).
 */
export const POPUP = Object.freeze({ reach: 650, rest: Object.freeze([4, 6]), rise: 1, aim: 1, lock: 0.3, stay: 1.5, sink: 0.8, speed: 230, damage: 16, blast: 8, fuse: 4 });
/**
 * A flak battery lights for `light` seconds, a ring showing where each of its ten shells will burst, fires, and they burst
 * `fly` later: a wall across its mark's way, where they will be by then. The wall is files of two, one over the other,
 * `rows` off its middle, `files` along it; `files` leaves one out to one side of straight ahead, whose rings are 40 apart.
 */
export const FLAK_WALL = Object.freeze({ reach: 700, rest: Object.freeze([5, 8]), light: 1.2, fly: 0.5, damage: 7, blast: 14, rows: Object.freeze([-13.5, 13.5]), files: Object.freeze([-52, -26, 0, 68, 94]), cools: 2.5 });
export const WALL_SHELLS = FLAK_WALL.rows.length * FLAK_WALL.files.length;
/**
 * A smoke gun marks where its bomb will burst, a spark there, SMOKE_TELL before it leaves (see smoke.js smokeSpot), and has
 * its next rolled in `loads` seconds later; it rests `rest`, and longer while its mark has had smoke lately.
 */
export const SMOKE_GUN = Object.freeze({ reach: 650, rest: 4, loads: 3 });
const LOOKS = 0.25;   // a smoke gun looks for a place this often (seconds), and a flak battery whose own airfield is in its way
const PASSES = 1;     // with no place for one meant for a wingman it is you it looks to, this long (seconds)
const BEARS = (10 * Math.PI) / 180; // a flak battery lights, or a smoke gun marks, once its barrels are this near its mark
const LOW = 7;        // no ring's middle is nearer the ground than this
const WALLS_APART = 400; // one battery lays no wall while another's hangs this near its mark
const HOLDS_WAY = 5;  // slower than this a mark has no way of its own, and the wall is laid across the line to it

const UP = new Vector3(0, 1, 0);
const _at = new Vector3(), _from = new Vector3(), _way = new Vector3(), _side = new Vector3(), _over = new Vector3(), _to = new Vector3();

/** What the fire of a gun of yours goes up by for a mark on the ground, a share of the way there: over your wall, or as low as its barrel comes. */
const OVER = 0.3;

/** Whom `attack` of ground gun `ship`'s, that carries `reach`, is for (see markFor): nobody while a storm or smoke is over it. `mates`: whether it may be a wingman. */
export function preyOf(ship, sim, helm, attack, reach, held, mates = true) {
  if (ship.friendly) return ship.ai.quarry?.alive && helm.visible(sim, ship) ? ship.ai.quarry : null; // your base's: whom baseguns.js has it on
  const p = ship.flight.position;
  if (veiled(sim, p)) return null;
  // (an airfield's gun sees past nothing the field has standing)
  const may = (f) => f.position.distanceTo(p) <= reach && !ship.field?.hides(p, f.position);
  return markFor(ship, sim, attack, { seen: helm.visible(sim, ship), may, mayMate: mates ? may : () => false, held, squad: true });
}

/** A pop-up gun's state: `up` how far out of the ground it is (0 to 1), `charge` its aim's. */
export const popupState = (rng) => ({ mode: 'shut', timer: rng.range(0.5, 2.5), up: 0, charge: 0, locked: false });

export function popup(ship, sim, dt, helm) {
  const ai = ship.ai;
  ai.timer = Math.max(0, ai.timer - dt);
  if (ai.mode === 'stay') {
    if (ai.timer <= 0) ai.mode = 'sink';
    return helm.HOLD;
  }
  if (ai.mode === 'sink') {
    ai.up = Math.max(0, ai.up - dt / POPUP.sink);
    if (ai.up > 0) return helm.HOLD;
    ai.mode = 'shut';
    ai.timer = restAfter(ship, 'shot', sim.rng.range(...POPUP.rest), sim.time, POPUP.rise + POPUP.aim);
    spend(ship, 'shot');
    return helm.HOLD;
  }
  if (ai.mode === 'shut' && ai.timer > 0) return helm.HOLD;
  const mark = preyOf(ship, sim, helm, 'shot', POPUP.reach, ai.mode !== 'shut');
  if (ai.mode === 'shut') {
    if (!mark) return helm.HOLD;
    ai.mode = 'rise';
  }
  if (!mark) { // gone: it goes back down with its shot
    giveUp(ai);
    return helm.HOLD;
  }
  if (ai.mode === 'rise') {
    ai.up = Math.min(1, ai.up + dt / POPUP.rise);
    layPivot(ship, helm.attackAim(ship, sim, 'shot'), POPUP.aim + (1 - ai.up) * POPUP.rise, POPUP.speed, dt, helm);
    if (ai.up < 1) return helm.HOLD;
    ai.mode = 'aim';
    return { ...helm.HOLD, act: 'cue' };
  }
  ai.charge = Math.min(1, ai.charge + dt / POPUP.aim);
  if (!ai.locked) layPivot(ship, helm.attackAim(ship, sim, 'shot'), (1 - ai.charge) * POPUP.aim, POPUP.speed, dt, helm);
  ai.locked = ai.charge > 1 - POPUP.lock / POPUP.aim;
  if (ai.charge < 1) return helm.HOLD;
  if (ship.field?.inWay(gunPoint(ship, 0, _from), barrel(ship, 0, _to).multiplyScalar(POPUP.reach).add(_from))) { // its own field, or one of its fighters, before its barrel or past its mark
    giveUp(ai);
    return helm.HOLD;
  }
  Object.assign(ai, { mode: 'stay', timer: POPUP.stay, charge: 0, locked: false });
  return { ...helm.HOLD, act: 'popShot' };
}

/** Turns a ground gun's barrel for `dt` to where its shot, fired in `wait` seconds at `speed`, meets ship's flight `t` flying on as it is; up over it for a mark on the ground, whose shot falls (see baseguns.js fallTo). */
export function layPivot(ship, t, wait, speed, dt, helm) {
  const from = pivotPoint(ship, 0, _from), soon = _at.copy(t.velocity).multiplyScalar(wait).add(t.position);
  if (!helm.leadTarget(from, soon, t.velocity, speed, _way)) _way.copy(soon);
  _way.sub(from);
  if (ship.ai.quarry?.grounded) _way.y += _way.length() * OVER;
  turnPivot(ship, 0, _way.normalize(), dt);
}

/** A pop-up gun loses its shot: it stands a moment and sinks. */
export function giveUp(ai) {
  if (ai.mode === 'rise' || ai.mode === 'aim') Object.assign(ai, { mode: 'stay', timer: POPUP.stay, charge: 0, locked: false });
}

/** A flak battery's state: `cool` how hot it still is (1 just fired to 0), `laid` the wall it lights for: where its shells burst (`marks`), its middle (`at`), when (`till`), and whether they have left. */
export const flakBatteryState = (rng) => ({ mode: 'rest', timer: rng.range(2, 4), charge: 0, cool: 0, laid: null });

export function flakbattery(ship, sim, dt, helm) {
  const ai = ship.ai;
  ai.timer = Math.max(0, ai.timer - dt);
  ai.cool = Math.max(0, ai.cool - dt / FLAK_WALL.cools);
  if (ai.mode === 'light') {
    if (!preyOf(ship, sim, helm, 'wall', FLAK_WALL.reach, true)) { // gone, or cloaked: no wall for nobody
      spoilWall(ai);
      return helm.HOLD;
    }
    turnPivot(ship, 0, _way.copy(ai.laid.at).sub(pivotPoint(ship, 0, _from)).normalize(), dt);
    ai.charge = Math.min(1, ai.charge + dt / FLAK_WALL.light);
    if (ai.charge < 1) return helm.HOLD;
    ai.laid.fired = true;
    showsTill(ship, 'wall', sim.time + FLAK_WALL.fly);
    Object.assign(ai, { mode: 'rest', charge: 0, cool: 1, timer: restAfter(ship, 'wall', sim.rng.range(...FLAK_WALL.rest), sim.time, FLAK_WALL.light + FLAK_WALL.fly) });
    spend(ship, 'wall');
    return { ...helm.HOLD, act: 'wall' };
  }
  if (ai.cool > 0.4) { // its barrels tipped up while its breeches stand open
    turnPivot(ship, 0, UP, dt);
    return helm.HOLD;
  }
  const mark = preyOf(ship, sim, helm, 'wall', FLAK_WALL.reach, false);
  if (!mark) return helm.HOLD;
  const t = mark.flight, from = pivotPoint(ship, 0, _from);
  _way.copy(t.velocity).multiplyScalar(FLAK_WALL.light + FLAK_WALL.fly).add(t.position).sub(from).normalize();
  turnPivot(ship, 0, _way, dt);
  if (ai.timer > 0 || reachLeft(ship, 0, _way) > BEARS || sim.ordnance.max - sim.ordnance.activeCount < WALL_SHELLS || walled(ship, sim, t.position)) return helm.HOLD;
  const hand = sim.rng.chance(0.5) ? 1 : -1, stopped = (w) => Boolean(ship.field) && w.marks.some((m) => ship.field.inWay(from, m));
  let wall = layWall(t, from, hand, sim.terrain);
  if (stopped(wall)) wall = layWall(t, from, -hand, sim.terrain);
  if (stopped(wall)) { // its own field, or a fighter off it, is in the way of both
    ai.timer = LOOKS;
    return helm.HOLD;
  }
  ai.laid = wall;
  ai.laid.till = sim.time + FLAK_WALL.light + FLAK_WALL.fly;
  ai.mode = 'light';
  holdMark(ship, 'wall', sim.time);
  return { ...helm.HOLD, act: 'wallWarn' };
}

/** Whether another battery's wall still hangs near `at`: two laid across each other would close each other's gaps. */
function walled(ship, sim, at) {
  for (const e of sim.enemies) {
    if (e !== ship && e.alive && e.role === 'flakbattery' && e.ai.laid?.till > sim.time && e.ai.laid.at.distanceTo(at) < WALLS_APART) return true;
  }
  return false;
}

/**
 * The wall laid for a ship flying on as flight `t` has it, by a gun at `from`: `{ at, marks, fired }`, its gap to one
 * `hand` of straight ahead (1 or -1), and all of it lifted together where a ring would lie on the ground.
 */
export function layWall(t, from, hand, terrain) {
  const at = t.velocity.clone().multiplyScalar(FLAK_WALL.light + FLAK_WALL.fly).add(t.position);
  _way.copy(t.velocity.length() > HOLDS_WAY ? t.velocity : _at.copy(t.position).sub(from)).normalize();
  _side.crossVectors(_way, UP);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize();
  _over.crossVectors(_side, _way);
  const marks = FLAK_WALL.files.flatMap((x) => FLAK_WALL.rows.map((y) => at.clone().addScaledVector(_side, x * hand).addScaledVector(_over, y)));
  const lift = terrain ? Math.max(0, ...marks.map((m) => terrain.surfaceAt(m.x, m.z) + LOW - m.y)) : 0;
  for (const m of [at, ...marks]) m.y += lift;
  return { at, marks, fired: false };
}

/** A flak battery's wall is spoilt: it rests a moment and lays another. */
export function spoilWall(ai) {
  if (ai.mode === 'light') Object.assign(ai, { mode: 'rest', charge: 0, laid: null, timer: 1 });
}

/** A smoke gun's state: `load` how far its next bomb has rolled (1 in), `charge` its barrel's, `hand` the side of its mark's way the next goes to, `lays` where its barrel is laid meanwhile (null: on its mark), `place` the last marked: where (`at`), how long the bomb flies (`flies`), whose it is (`by`), and the `bomb` once it is away. */
export const smokeGunState = (rng) => ({ mode: 'rest', timer: rng.range(1, 2), look: 0, charge: 0, load: 1, hand: 1, lays: null, place: null, passes: 0 });

export function smokegun(ship, sim, dt, helm) {
  const ai = ship.ai;
  ai.timer = Math.max(0, ai.timer - dt);
  ai.look = Math.max(0, ai.look - dt);
  ai.load = Math.min(1, ai.load + dt / SMOKE_GUN.loads);
  const held = ai.mode === 'marked', mates = held || (sim.time >= ai.passes && mayBeSent(sim, 'wing'));
  const mark = preyOf(ship, sim, helm, 'smoke', SMOKE_GUN.reach, held, mates), from = gunPoint(ship, 0, _from);
  if (held) {
    if (!mark) { // gone, or cloaked: its spark goes out
      spoilSmoke(ai);
      return helm.HOLD;
    }
    turnPivot(ship, 0, _way.copy(ai.place.at).sub(from).normalize(), dt);
    ai.charge = Math.min(1, ai.charge + dt / SMOKE_TELL);
    if (ai.charge < 1) return helm.HOLD;
    showsTill(ship, 'smoke', sim.time + ai.place.flies);
    Object.assign(ai, { mode: 'rest', charge: 0, load: 0, timer: restAfter(ship, 'smoke', SMOKE_GUN.rest, sim.time, SMOKE_TELL + ai.place.flies) });
    spend(ship, 'smoke');
    return { ...helm.HOLD, act: 'smokeShot' };
  }
  if (!mark || (mark === sim.player && !mayBeSent(sim, 'you'))) return helm.HOLD;
  let spot = null;
  if (ai.look <= 0) {
    ai.look = LOOKS;
    spot = smokeSpot(sim, mark, from, ai.hand) ?? smokeSpot(sim, mark, from, -ai.hand);
    if (!spot && mark !== sim.player) ai.passes = sim.time + PASSES;
    ai.lays = spot?.at ?? null;
  }
  turnPivot(ship, 0, _way.copy(ai.lays ?? mark.flight.position).sub(from).normalize(), dt);
  if (!spot || ai.timer > 0 || ai.load < 1 || reachLeft(ship, 0, _way) > BEARS || sim.ordnance.activeCount === sim.ordnance.max) return helm.HOLD;
  Object.assign(ai, { mode: 'marked', hand: -ai.hand, place: { ...spot, by: send(sim, mark, spot.at), bomb: null } });
  holdMark(ship, 'smoke', sim.time);
  return { ...helm.HOLD, act: 'smokeMark' };
}

/** A smoke gun loses its shot: its spark goes out, and whoever it was for has the rest of one sent. */
export function spoilSmoke(ai) {
  if (ai.mode === 'marked') Object.assign(ai, { mode: 'rest', charge: 0, place: null, timer: 1 });
}
