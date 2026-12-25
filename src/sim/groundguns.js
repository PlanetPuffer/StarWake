// The pop-up gun and the flak battery (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md). Each goes for
// you, sometimes for one of your wing, and for the wing when you are out of its reach, by the bosses' own rule
// (bossquarry.js). What any ship flies and aims by is ai.js's, which hands it to each (its HELM): that file imports this one.
import { Vector3 } from 'three';
import { holdMark, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { inStorm } from './hazards.js';
import { pivotPoint, reachLeft, turnPivot } from './pivots.js';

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
const BEARS = (10 * Math.PI) / 180; // a flak battery lights once its barrels are this near its mark
const LOW = 7;        // no ring's middle is nearer the ground than this
const WALLS_APART = 400; // one battery lays no wall while another's hangs this near its mark
const HOLDS_WAY = 5;  // slower than this a mark has no way of its own, and the wall is laid across the line to it

const UP = new Vector3(0, 1, 0);
const _at = new Vector3(), _from = new Vector3(), _way = new Vector3(), _side = new Vector3(), _over = new Vector3();

/** Whom `attack` of ground gun `ship`'s, that carries `reach`, is for (see markFor): nobody while a storm is over it. */
export function preyOf(ship, sim, helm, attack, reach, held) {
  const p = ship.flight.position;
  if (inStorm(sim.hazards, sim.terrain, p.x, p.y, p.z)) return null;
  return markFor(ship, sim, attack, { seen: helm.visible(sim, ship), may: (f) => f.position.distanceTo(p) <= reach, held, squad: true });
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
  Object.assign(ai, { mode: 'stay', timer: POPUP.stay, charge: 0, locked: false });
  return { ...helm.HOLD, act: 'popShot' };
}

/** Turns a ground gun's barrel for `dt` to where its shot, fired in `wait` seconds at `speed`, meets ship's flight `t` flying on as it is. */
export function layPivot(ship, t, wait, speed, dt, helm) {
  const from = pivotPoint(ship, 0, _from), soon = _at.copy(t.velocity).multiplyScalar(wait).add(t.position);
  if (!helm.leadTarget(from, soon, t.velocity, speed, _way)) _way.copy(soon);
  turnPivot(ship, 0, _way.sub(from).normalize(), dt);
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
  ai.laid = layWall(t, from, sim.rng.chance(0.5) ? 1 : -1, sim.terrain);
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
