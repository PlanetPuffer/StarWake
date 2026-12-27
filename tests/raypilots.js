// The scripted pilots of the Devilfish's harness (devilfishfight.test.js), which tests/tools/devilfishminute.mjs flies too.
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { controls } from './simkit.js';
import { WAYS_OUT } from './raykit.js';

const RING_AXIS = new Vector3(0.3, 1, 0.2).normalize(), RING = 320, RING_PULL = 100;

/** The strafer: circles it at cruise, never shooting, never reacting to anything. */
export function strafer(sim, boss) {
  const out = sim.player.flight.position.clone().sub(boss.flight.position), d = Math.max(out.length(), 1e-6);
  out.divideScalar(d);
  return controls(sim, { aimDir: new Vector3().crossVectors(RING_AXIS, out).normalize().addScaledVector(out, (RING - d) / RING_PULL).normalize(), throttle: 1 });
}
/** The sitter: holds still where it is. */
export const sitter = (sim) => controls(sim);

/** Whether the player's boost would go on (or stays on): held down while drained, it would latch off. */
const canBoost = (sim) => sim.player.flight.boosting || sim.player.flight.boost >= TUNING_DEFAULTS.boostMinStart;

const SEEN = 0.3; // the ace is this long into a warning before it does anything about it
/** The ace reads every warning and takes the way out of it, boosting out of its hold and off the great ones; else it circles as the strafer does. */
export function ace(sim, boss, mind) {
  const { act, caught, noose } = boss.ai;
  if (caught?.who === sim.player) return controls(sim, { throttle: 1, boost: canBoost(sim) });
  if (act && act.mode !== 'set' && act.who === sim.player && (act.mode === 'do' || act.t > SEEN)) {
    const way = WAYS_OUT[act.what](sim, boss, act);
    if (way) mind.way = way;
    mind.until = sim.time + 1.6; // what it fired is still on its way
    mind.hard = act.what === 'wrap' || act.what === 'breach' || act.what === 'horns';
  } else if (noose?.who === sim.player) [mind.way, mind.until] = [new Vector3(0, 1, 0), sim.time + 0.2];
  if (mind.way && sim.time < (mind.until ?? 0)) return controls(sim, { aimDir: mind.way.clone().normalize(), throttle: Math.min(1, mind.way.length()), boost: mind.hard && canBoost(sim) });
  mind.way = null;
  return strafer(sim, boss);
}

const TRAIL = 200;
/** The follower: sits behind its tail, as one who chases it would. */
export function follower(sim, boss) {
  const to = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(-TRAIL).add(boss.flight.position).sub(sim.player.flight.position), d = to.length();
  return controls(sim, { aimDir: to.divideScalar(Math.max(d, 1e-6)), throttle: 1, boost: d > 40 && canBoost(sim) });
}
