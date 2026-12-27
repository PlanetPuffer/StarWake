// A warden (src/sim/warden.js) at its site on a real surface, for its tests and tools/wardenflight.mjs (not a test file).
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';

const AHEAD = new Vector3(0, 0, -1);
export const wardenOf = (sim) => sim.enemies.find((e) => e.role === 'warden');

/** The first surface from `seed` on (at most `tries`) with a warden: its sim, you unhurt and far off, everybody else gone. */
export function wardenSim({ seed = 1, tries = 40, alone = true, ...over } = {}) {
  for (let s = seed; s < seed + tries; s++) {
    const sim = surfaceSim({ biome: 'desert', number: 8, ...over, seed: s }), one = wardenOf(sim);
    if (!one) continue;
    sim.invincible = true;
    if (alone) for (const e of sim.enemies) if (e !== one) e.alive = false;
    return { sim, one, seed: s };
  }
  throw new Error(`no warden from seed ${seed} on: ${JSON.stringify(over)}`);
}

/** You at `at`, flying at `vel`, your nose that way (or at `look`). */
export function put(sim, at, vel = new Vector3(), look = null) {
  const f = sim.player.flight, way = (look ? look.clone().sub(at) : vel.lengthSq() ? vel.clone() : AHEAD.clone()).normalize();
  f.position.copy(at);
  f.velocity.copy(vel);
  f.quaternion.setFromUnitVectors(AHEAD, way);
}

/** `seconds` of `sim`, `where(t)` ({ at, vel, look }) placing you before every step and `each(events, t)` told of it; nobody new comes. */
export function flyOn(sim, seconds, where = null, each = null) {
  for (let i = 0; i < seconds / DT; i++) {
    if (where) { const w = where(i * DT); put(sim, w.at, w.vel, w.look); }
    sim.spawnTimer = 1e9;
    sim.step(DT, controls(sim));
    each?.(sim.drainEvents(), i * DT);
  }
}

/** Round where `one` is now, at `r`, `up` over the ground there and `rate` radians a second, from `from` (radians). */
export const roundIt = (sim, one, { r = 250, up = 45, rate = 0.3, from = 0, c = one.flight.position.clone() } = {}) => (t) => {
  const a = from + rate * t, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
  return { at: new Vector3(x, Math.max(sim.terrain.surfaceAt(x, z) + up, 0), z), vel: new Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * rate), look: c };
};
