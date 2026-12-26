// How the Organ's fittings stand and its side jets fire (docs/superpowers/specs/2026-12-25-organ-design.md), for
// warshipview.js and actors.js. Look only: nothing here pushes it or hurts anyone.
import { SAT_ENDS } from '../gen/warships/organ.js';
import { HORNS, JETS } from '../gen/warships/organlayout.js';
import { charges, swelling } from './organsound.js';

const REST = 0.4; // the lamps of its horns and its satellites glow so much at rest

const LAMPS = ['horns', ...SAT_ENDS.map((_, i) => `sat-${i + 1}`)];

const levels = new Float32Array(LAMPS.length - 1 + HORNS.length);
/** The Organ's `fittings` (warship.js, by name) this frame: its lamps come up and the drivers in its horns pump as they shudder. */
export function poseOrgan(fittings, _, host, time) {
  charges(host, time, levels);
  fittings.horns.heat = REST + (1 - REST) * levels[0];
  fittings.horns.open = levels[0] * Math.abs(Math.sin(time * 19));
  for (let i = 1; i < LAMPS.length; i++) fittings[LAMPS[i]].heat = REST + (1 - REST) * levels[HORNS.length - 1 + i];
}

const SHAKES = 1.3, GIVES = Object.freeze({ back: 9, pitch: 0.014, roll: 0.008 }); // units, and radians, at the most
const out = (x) => 1 - (1 - Math.min(1, x)) ** 3, ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** How far a blast `since` seconds ago has shoved it, 0 to 1: given at once, then caught by its jets and brought back. */
export const shoved = (since) => (since < 0 || since > 1.85 ? 0 : since < 0.45 ? out(since / 0.45) : 1 - ease((since - 0.45) / 1.4));
/** Its hull `object` as it stands off its place: it shudders as its horns fill, and gives as they sound; `calm`: neither. */
export function rockOrgan(object, { ai }, time, calm) {
  const shake = calm ? 0 : SHAKES * (ai.song ? swelling(ai, time) : 0), give = calm || !ai.loud ? 0 : shoved(time - ai.sounded);
  object.position.set(shake * Math.sin(time * 71), shake * Math.cos(time * 87), shake * Math.sin(time * 53) + GIVES.back * give);
  object.rotation.set(GIVES.pitch * give, 0, GIVES.roll * give);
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
const ANSWERS = 0.32; // seconds after a blast that its jets fire against the shove
/** Which way each bank turns it about its upright axis (+ to its left), as a share of the bank that turns it hardest. */
const TWIST = JETS.map(({ p, n }) => p[0] * n[2] - p[2] * n[0]).map((t, _, all) => t / Math.max(...all.map(Math.abs)));

/** How hard each of its nozzles fires at `time` as it turns at `spin` (radians a second about its upright axis, + to its left), 0 to 1, bank by bank as its plan has them, into `out`; all of them `since` a blast has shoved it back. */
export function bankLevels(spin, time, out, since = Infinity) {
  const turning = Math.abs(spin) > TURNS, side = turning ? Math.sign(spin) : Math.floor(time / TRIM) % 2 ? 1 : -1;
  const drive = turning ? burst(time % PUSH) : TRIMMED * burst(time % TRIM), held = turning ? CAUGHT * burst((time % PUSH) - CATCH) : 0, kicked = burst(since - ANSWERS);
  for (let i = 0, n = 0; i < JETS.length; i++) {
    const twist = TWIST[i] * side, level = Math.max(kicked, Math.min(1, 1.6 * Math.abs(twist)) * (twist > 0 ? drive : held));
    for (let k = 0; k < JETS[i].count; k++) out[n++] = level;
  }
  return out;
}
