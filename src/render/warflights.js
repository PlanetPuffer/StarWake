// The lines that ships over two armies draw behind them (sim/warair.js): a streak in their navy's light where the engine is and pale
// vapour after it, so that from anywhere over the field you see who crosses, who turns and who is after whom. Two draws, a side each.
import * as THREE from 'three';
import { THEIRS, YOURS, RUN } from '../sim/warair.js';
import { createExhaust } from './exhaust.js';

export const LINE = Object.freeze({ most: 30, life: 1.7, wide: 0.6, step: 6.5 });
const HOT = Object.freeze({ compact: new THREE.Color(0.16, 0.4, 1), hegemony: new THREE.Color(1, 0.36, 0.1) }), COOL = new THREE.Color(0.32, 0.31, 0.3);
const BESIDE = 2; // a Reaver's escort may bring a few more than THEIRS

/** The lines of `sim`'s fliers under `group`: `update(time, drawn)` each frame, `drawn(id)` where ship `id` is drawn in it (null: not yet). */
export function createWarFlights(sim, group) {
  const { air, armies } = sim.groundFight, _at = new THREE.Vector3();
  const sides = armies.map(({ side }, k) => {
    const lines = k ? THEIRS + BESIDE : YOURS + RUN.ships;
    return { exhaust: createExhaust(group, { ...LINE, lines, hot: HOT[side], cool: COOL }), of: new Array(lines).fill(null) };
  });
  /** Ship `e`'s line, its tail's end at `_at`. */
  function draw({ exhaust, of }, e, time, drawn) {
    const p = drawn(e.id);
    if (!p) return;
    let l = of.indexOf(e);
    if (l < 0) l = of.indexOf(null);
    if (l < 0) return;
    of[l] = e;
    exhaust.lay(l, _at.set(0, 0, e.radius * 0.9).applyQuaternion(e.flight.quaternion).add(p), time);
  }
  return {
    update(time, drawn) {
      for (const { exhaust, of } of sides) for (let l = 0; l < of.length; l++) if (of[l] && !of[l].alive) { of[l] = null; exhaust.lay(l, null, time); }
      for (const e of air.theirs) if (e.alive) draw(sides[1], e, time, drawn);
      for (const e of air.ours) if (e.alive) draw(sides[0], e, time, drawn);
      for (const { ship } of air.bombers) if (ship.alive) draw(sides[0], ship, time, drawn);
      for (const { exhaust } of sides) exhaust.update(time);
    },
  };
}
