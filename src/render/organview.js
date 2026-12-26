// How the Organ's fittings stand and its side jets fire (docs/superpowers/specs/2026-12-25-organ-design.md), for
// warshipview.js and actors.js. Look only: nothing here pushes it or hurts anyone.
import { SAT_ENDS } from '../gen/warships/organ.js';
import { JETS } from '../gen/warships/organlayout.js';

const REST = 0.4; // the lamps of its horns and its satellites glow so much at rest

/** The Organ's `fittings` (warship.js, by name) this frame. */
export function poseOrgan(fittings) {
  for (const [name, state] of Object.entries(fittings)) if (name === 'horns' || name.startsWith('sat-')) state.heat = state.gone ? 0 : REST;
}

/** Its end, `t` seconds in (breakup.js): its horns go dark, and its satellites burst one after another. */
export function organDies(ship, t) {
  ship.fittings.horns.heat = REST * Math.max(0, 1 - t);
  SAT_ENDS.forEach((at, i) => { if (t >= at && !ship.fittings[`sat-${i + 1}`].gone) ship.hurt(`sat-${i + 1}`); });
  ship.pose();
}

/** How hard a burst lit `since` seconds ago still fires: at once, held a moment, gone inside a second. */
export const burst = (since) => (since < 0 ? 0 : since < 0.22 ? 1 : Math.max(0, 1 - (since - 0.22) / 0.55));

const TURNS = 0.03; // it is turning from this fast (radians a second)…
const PUSH = 1.7, CATCH = 0.95, CAUGHT = 0.6; // …a burst this often drives it round, and this long after each a softer one from its other side catches it
const TRIM = 3.4, TRIMMED = 0.45; // at rest a soft burst this often, from one side and then the other
/** Which way each bank turns it about its upright axis (+ to its left), as a share of the bank that turns it hardest. */
const TWIST = JETS.map(({ p, n }) => p[0] * n[2] - p[2] * n[0]).map((t, _, all) => t / Math.max(...all.map(Math.abs)));

/** How hard each of its nozzles fires at `time` as it turns at `spin` (radians a second about its upright axis, + to its left), 0 to 1, bank by bank as its plan has them, into `out`. */
export function bankLevels(spin, time, out) {
  const turning = Math.abs(spin) > TURNS, side = turning ? Math.sign(spin) : Math.floor(time / TRIM) % 2 ? 1 : -1;
  const drive = turning ? burst(time % PUSH) : TRIMMED * burst(time % TRIM), held = turning ? CAUGHT * burst((time % PUSH) - CATCH) : 0;
  let n = 0;
  JETS.forEach(({ count }, i) => {
    const twist = TWIST[i] * side, level = Math.min(1, 1.6 * Math.abs(twist)) * (twist > 0 ? drive : held);
    for (let k = 0; k < count; k++) out[n++] = level;
  });
  return out;
}
