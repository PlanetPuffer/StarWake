// A Lance over the gas giant: what a test needs to fire one at something there.
import { Matrix4, Vector3 } from 'three';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls } from './simkit.js';

const UP = new Vector3(0, 1, 0);
/** A loadout with one. */
export const LANCE = mergeLoadout({ primary: { id: 'pulse', level: 1 }, secondaries: [{ id: 'lance', level: 1 }], shield: { id: 'standard', level: 1 }, modules: [] });
/** Your Lance charged and fired at `at` (it may move) from `off` it; the beam's event. */
export function lance(sim, at, off = new Vector3(0, 60, 150)) {
  const f = sim.player.flight;
  sim.invincible = true;
  sim.hazards.bolt.timer = Infinity;
  for (let k = 0; k < 150; k++) {
    f.position.copy(at).add(off);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, at, UP));
    sim.step(DT, controls(sim, { secondary: k < 100 }));
    const beam = sim.drainEvents().find((e) => e.type === 'beam');
    if (beam) return beam;
  }
  throw new Error('no beam');
}
