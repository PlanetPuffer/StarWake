// Shared helpers for the boss tests (not a test file itself): a boss plan's drawn structure and its hit boxes,
// and a crude pilot that fights a boss.
import { Vector3 } from 'three';
import { leadTarget } from '../src/sim/ai.js';
import { guardsNow } from '../src/sim/stages.js';
import { forwardOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { controls } from './simkit.js';

/** The parts that make a boss's shape: its hulls and what stands out of them (not windows, greebles, masts or engines). */
export const STRUCTURE = new Set(['hull', 'spike', 'keel', 'tower', 'deck', 'sponson', 'outrigger', 'boom', 'spine', 'barrel', 'fin', 'prong']);

/** A drawn part's half-width and half-height at z: a tapered part narrows toward its front (-Z) by its taper. */
export function halfAt(p, z) {
  const t = Math.min(1, Math.max(0, (z - p.pos[2]) / p.size[2] + 0.5));
  const [fx, fy] = p.taper ?? [1, 1];
  return [(p.size[0] / 2) * (fx + (1 - fx) * t), (p.size[1] / 2) * (fy + (1 - fy) * t)];
}

/** Each structural part of a plan as drawn, on both sides when mirrored. */
export const structure = (plan) => plan.parts.filter((p) => STRUCTURE.has(p.kind))
  .flatMap((p) => (p.mirror ? [p, { ...p, pos: [-p.pos[0], p.pos[1], p.pos[2]] }] : [p]));

/** Points over a drawn part, corners and faces included (n per side). */
export function samples(p, n = 5) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const z = p.pos[2] + p.size[2] * (k / (n - 1) - 0.5), [hx, hy] = halfAt(p, z);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      out.push([p.pos[0] + hx * (2 * i / (n - 1) - 1), p.pos[1] + hy * (2 * j / (n - 1) - 1), z]);
    }
  }
  return out;
}



/**
 * An aim-and-fire pilot: at the nearest enemy, or in the boss stage at the boss's first standing guard, then its hull.
 * With a `close`, it flies off when that near what it fights, to come round again, so it never sits against a boss
 * that holds still (the ovarch). With `lead`, it aims at where its bolts will meet what it fights, as a player on the
 * lead marker does, so it hits a boss part that sweeps round it (the leviathan's coil).
 */
export function pilot(sim, { close = 0, lead = false } = {}) {
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  const guard = sim.boss && guardsNow(sim.boss)[0];
  const target = sim.boss ? (guard ?? sim.boss) : sim.enemies.filter((e) => e.alive)
    .reduce((a, e) => (a && a.flight.position.distanceTo(p.position) <= e.flight.position.distanceTo(p.position) ? a : e), null);
  const range = target ? target.flight.position.distanceTo(p.position) : Infinity;
  const at = target && lead
    ? leadTarget(p.position, target.flight.position, target.flight.velocity.clone().sub(p.velocity), TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? target.flight.position
    : target?.flight.position;
  const toward = target ? at.clone().sub(p.position).normalize()
    : p.position.length() > 600 ? p.position.clone().negate().normalize() : fwd;
  const fire = toward.dot(fwd) > 0.97 && range < 450;
  const aimDir = range < close ? toward.clone().negate() : toward;
  return { ...controls(sim), aimDir, throttle: range < close || range >= 120 ? 1 : 0, fire, secondary: fire };
}
