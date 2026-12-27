// An airfield (src/sim/airfield.js) on a real surface, for its tests and tools (not a test file).
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';
import { put } from './wardenkit.js';

/** The first surface from `seed` on (at most `tries`) with an airfield: `{ sim, field, seed }`, you unhurt and far off, every other target quiet and nobody in the air. */
export function fieldSim({ seed = 1, tries = 20, alone = true, ...over } = {}) {
  for (let s = seed; s < seed + tries; s++) {
    const sim = surfaceSim({ biome: 'desert', number: 8, airfield: true, ...over, seed: s });
    if (!sim.airfield) continue;
    sim.invincible = true;
    if (alone) for (const e of sim.enemies) if (!e.grounded) e.alive = false;
    return { sim, field: sim.airfield, seed: s };
  }
  throw new Error(`no airfield from seed ${seed} on: ${JSON.stringify(over)}`);
}

/** Over the corner of the surface farthest from the field, out of its sight. */
export function farFrom({ sim, field }) {
  const { x, z } = field.e.flight.position, at = new Vector3(-Math.sign(x || 1) * 1500, 0, -Math.sign(z || 1) * 1500);
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 260;
  return at;
}

/** `seconds` with you held at `at`; `each(events, t)` told of every step; `comes`: the surface's director works, else nobody new comes but what the field already owes. */
export function hold(sim, at, seconds, { each = null, comes = false } = {}) {
  for (let i = 0; i < seconds / DT; i++) {
    put(sim, at);
    if (!comes) sim.spawnTimer = 1e9;
    sim.step(DT, controls(sim));
    if (each?.(sim.drainEvents(), i * DT) === false) return;
  }
}
/** Everything in the air gone, as if shot down. */
export const clearSky = (sim) => { for (const e of sim.enemies) if (e.alive && !e.grounded && !e.onStrip) e.alive = false; };
