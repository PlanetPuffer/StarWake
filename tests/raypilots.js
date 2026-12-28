// The scripted pilots of the Devilfish's harness (devilfishfight.test.js), which tests/tools/devilfishminute.mjs flies too.
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { RAY } from '../src/sim/devilfishattacks.js';
import { forwardOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { HANDS, shooter } from './handskit.js';
import { controls } from './simkit.js';
import { WAYS_OUT } from './raykit.js';
import { eyeOf } from './rayseen.js';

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
  } else if (noose?.who === sim.player && noose.dies === null) [mind.way, mind.until] = [new Vector3(0, 1, 0), sim.time + 0.2];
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

/** How the hands of handskit.js heed its signs: the share of them they notice, how long that takes them, how long they fly on after it is over, and how far off its way out they fly (radians, at most). */
const HEEDS = { average: { sees: 0.75, late: 0.6, after: 0.9, strays: 0.6 }, good: { sees: 0.92, late: 0.4, after: 0.9, strays: 0.3 } };
/** …as `(seed) => (sim) => controls`: they fight it as those do, and take the way out of what they see coming, as a person might and not as the ace does: what has been on their screen, or marked at its edge, since its sign began. */
export const heeder = (hands) => (seed) => {
  const fly = shooter(HANDS[hands], seed), rng = createRng(seed).fork('heeds'), { sees, late, after, strays } = HEEDS[hands], stray = new Vector3(), eye = eyeOf();
  let act = null, notes = false, sign = 0, seen = false, way = null, until = 0;
  const known = [];
  const flies = (sim) => {
    const { boss, player } = sim, shoots = fly(sim), ai = boss?.role === 'devilfish' && boss.alive ? boss.ai : null;
    if (!ai) return shoots;
    if (ai.caught?.who === player) return { ...shoots, throttle: 1, boost: canBoost(sim) };
    const now = ai.act, told = eye.told(sim);
    if (now && now !== act && now.mode !== 'set' && now.who === player) {
      [act, notes, seen, known.length] = [now, rng.next() < sees, false, 0];
      stray.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(Math.tan(strays) / Math.sqrt(3));
    }
    if (now && now === act) [sign, seen] = [now.missed ?? 0, told || (seen && sign === (now.missed ?? 0))]; // each time its horns come again is a sign of its own
    if (now && now === act && notes && seen && !(act.what === 'noose' && outOf(ai.noose, player))) known.push([sim.time, WAYS_OUT[act.what](sim, boss, act)?.clone() ?? null]);
    while (known.length > 0 && known[0][0] <= sim.time - late) { // what they see they have acted on so long after: that its aim was taken afresh, too
      const [, to] = known.shift();
      if (to) [way, until] = [to.addScaledVector(stray, to.length()), sim.time + (act.what === 'noose' ? 0.1 : after)];
    }
    if (!way || sim.time > until) return shoots;
    return controls(sim, { aimDir: way.clone().normalize(), throttle: Math.min(1, way.length()), boost: (act.what === 'wrap' || act.what === 'horns') && canBoost(sim) });
  };
  flies.notes = () => notes; // whether they saw the one that comes at them now
  return flies;
};
/** Whether `ship` is clear over or under its ring of fire. */
const outOf = (noose, ship) => noose !== null && Math.abs(ship.flight.position.y - noose.at.y) > RAY.noose.high + 25;
