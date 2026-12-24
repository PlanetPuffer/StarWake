// Shared helpers for the landing tests (not a test file itself): a quiet arena flown for a side, your side's carrier
// arrived in it, and an approach to one of its bays.
import { Quaternion, Vector3 } from 'three';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { createSim } from '../src/sim/world.js';
import { hullPoint } from '../src/sim/boss.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { GLIDE_TIME } from '../src/sim/landing.js';
import { DT, controls, openSpace, run } from './simkit.js';

export const AT = new Vector3(0, 0, -700);
export const ALONG = new Quaternion();
export const BAY = 0; // the first bay of the carrier's plan, open to +x (its size and place read from the plan)
export const typed = (events, type) => events.filter((e) => e.type === type);

/** Ship `id` flown for `side` with every track at level 5 (see progress.js shipStats). */
export function maxedShip(id, side) {
  const base = startingProgress(1);
  const tracks = Object.fromEntries(trackIds(id).map((t) => [t, 5]));
  return shipStats({ ...base, side, ship: id, fleet: { ...base.fleet, [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
}

/** A quiet belt arena (as simkit's arena) flown for the `side` (in `ship`, a stock Wayfarer by default), the player mortal. */
export function quiet(side = 'compact', loadout = {}, ship = shipStats({ ...startingProgress(1), side })) {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout(loadout), ship });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

/** The carrier of `side` (the player's by default) at AT, arrived, in open space (see simkit's openSpace). */
export function withCarrier(sim, side = sim.ship.side) {
  const cap = openSpace(sim).warpCapital(AT, ALONG, 'meridian', { side });
  sim.invincible = true; // nothing about the arrival is under test
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  sim.invincible = false;
  return cap;
}

/**
 * Point the player at bay `bay`'s mouth, `out` short of it along its path, at `speed` (throttle set for it, at most
 * full): its path crosses the mouth `along` and `up` off its middle (in the carrier's frame), `angle` degrees off
 * straight in, turned toward the carrier's stern.
 */
export function approach(sim, cap, speed, { bay = BAY, out = 20, along = 0, up = 0, angle = 0 } = {}) {
  const b = cap.plan.bays[bay], n = new Vector3(...b.open);
  if (Math.abs(n.x) !== 1) throw new Error('approach() flies into bays that open to the side (±x)');
  const cross = new Vector3(...b.center).addScaledVector(n, b.half[0]).add(new Vector3(0, up, along));
  const dir = n.clone().negate().applyAxisAngle(new Vector3(0, 1, 0), Math.sign(n.x) * (angle * Math.PI) / 180);
  const f = sim.player.flight, p = sim.playerParams;
  f.position.copy(hullPoint(cap, cross.addScaledVector(dir, -out), new Vector3()));
  const inward = dir.applyQuaternion(cap.flight.quaternion);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), inward);
  f.throttle = Math.min(1, (speed - p.minSpeed) / (p.maxSpeed - p.minSpeed));
  f.velocity.copy(inward).multiplyScalar(speed).add(cap.flight.velocity);
}

/** The player put `out` short of your Hive-ark's maw, flying straight in at `speed`. */
export function headIn(sim, speed = 25, out = 60) {
  const cap = sim.home.cap, maw = cap.plan.maw, way = new Vector3(...maw.open);
  const f = sim.player.flight, p = sim.playerParams;
  const at = new Vector3(...maw.center).addScaledVector(way, maw.half[2] + out);
  f.position.copy(hullPoint(cap, at, new Vector3()));
  const inward = way.negate().applyQuaternion(cap.flight.quaternion);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), inward);
  f.throttle = Math.min(1, Math.max(0, (speed - p.minSpeed) / (p.maxSpeed - p.minSpeed)));
  f.velocity.copy(inward).multiplyScalar(speed).add(cap.flight.velocity);
}

/** Fly on, holding the heading, until the player is aboard (or `seconds` run out); every event. */
export const flyIn = (sim, seconds = 1.5 + GLIDE_TIME + 0.1) => run(sim, seconds, () => controls(sim));

/** A sim flown for `side` with its carrier, the player landed and aboard; `{ sim, cap }`. */
export function aboard(side = 'compact', loadout = {}) {
  const sim = quiet(side, loadout);
  const cap = withCarrier(sim);
  approach(sim, cap, 20);
  flyIn(sim);
  if (sim.player.landing?.phase !== 'aboard') throw new Error('not aboard');
  return { sim, cap };
}

