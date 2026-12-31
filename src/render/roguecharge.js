// The charge of the rogues' cruiser (sim/roguecruiserguns.js BEAM, sim/roguecruiserflight.js), as it is seen: its two stolen Bloom peaks light one
// after another as it shuts; a thin line from where their beams will meet on down the way it will come, and, once its guns are in and out of
// their way, one from each to there; then the beams themselves (crescentbeams.js), gone the moment the sim's are.
import * as THREE from 'three';
import { HOLDS, PEAKS, UNIT, peakAt } from '../gen/roguecruiserplan.js';
import { FLIGHT, lightsIn, meeting } from '../sim/roguecruiserflight.js';
import { createCrescentBeams } from './crescentbeams.js';
import { SLIM } from './lines.js';

const WARNS = FLIGHT.shuts + FLIGHT.beat + FLIGHT.lights;
const LIGHTS = 0.45;                                   // each peak takes so much of the warning to light: the second begins as the first is full
const ACID = new THREE.Color(0.5, 1.15, 0.12);
const THIN = Object.freeze({ wide: 0.22, on: 700, near: 60, past: 400 }); // the lines: half their width, how far on past where they meet, and where they fade by your eye
// How far open it is, and how far off its nose they are to meet, as the peaks' lines come in, and as they are whole: any further and its guns or its point stand across them
const CLEARS = Object.freeze({ open: [0.3, 0.45], off: [HOLDS, 1.5 * HOLDS] });
const FAINT = 0.03;                                    // a peak's line under so much of full is not drawn: it would show only where it cuts across the prow
const SIZE = Object.freeze({ wide: PEAKS[0].r * UNIT, meet: 9, seen: 0.1, down: 0.45, thins: 'past' }); // (down their length, from your seat, the two are one white column with its ship behind it)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color();

/** How far the charge of cruiser `c` has warned, 0 to 1: 0 with none under way, 1 while its beams burn. */
export const warned = (c) => (c.alive && c.fly.charging && (c.fly.state === 'shuts' || c.fly.state === 'run') ? THREE.MathUtils.clamp(1 - lightsIn(c.fly) / WARNS, 0, 1) : 0);
/** How bright peak `i` is `share` of the way through the warning. */
export const peakLit = (i, share) => THREE.MathUtils.smoothstep(share, i * LIGHTS, (i + 1) * LIGHTS);

/** Under `root`: for each frame `begin()`, `add(d, lines)` for each cruiser as drawn (`c`, `ship`), its lines into that pool (lines.js), `end(time)`. */
export function createRogueCharge(root) {
  const beams = createCrescentBeams(root, SIZE), kept = PEAKS.map(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3() })), some = [[], kept.slice(0, 1), kept]; // (a list filled anew would be made anew)
  let n = 0;
  return {
    beams,
    begin() { n = 0; },
    add({ c, ship: { object, state } }, lines) {
      const share = warned(c);
      for (let i = 0; i < PEAKS.length; i++) state.peaks[i] = c.gone.has(PEAKS[i].name) ? 0 : peakLit(i, share);
      if (!share) return;
      let burns = false;
      meeting(c.fly, _b).sub(c.flight.position); // from where it is drawn, not where the sim has it
      const off = _b.angleTo(_a.set(0, 0, -1).applyQuaternion(object.quaternion)), shut = (1 - THREE.MathUtils.smoothstep(state.act, CLEARS.open[0], CLEARS.open[1])) * (1 - THREE.MathUtils.smoothstep(off, CLEARS.off[0], CLEARS.off[1]));
      _b.add(object.position);
      for (let i = 0; i < PEAKS.length; i++) {
        if (c.gone.has(PEAKS[i].name)) continue;
        peakAt(i, state.act, _a).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
        let shot = null;
        for (let l = 0; l < c.arms.lines.length; l++) if (c.arms.lines[l].ship.of === PEAKS[i].name) shot = c.arms.lines[l];
        if (shot?.phase === 'burn') {
          burns = true;
          if (n < kept.length) { kept[n].from.copy(_a); kept[n++].to.copy(_b); }
        } else if (shut * state.peaks[i] >= FAINT && (shot || c.fly.state === 'shuts')) lines.add(_a, _b, _c.copy(ACID).multiplyScalar(shut * state.peaks[i]), THIN.wide, THIN.near, 1, 0, SLIM);
      }
      if (!burns) lines.add(_b, _a.copy(_b).addScaledVector(c.fly.line, THIN.on), _c.copy(ACID).multiplyScalar(0.7 * share), THIN.wide, THIN.past, 1, 0, SLIM);
    },
    end(time) { beams.sync(some[n], true, 1, time); },
    dispose() { beams.dispose(); },
  };
}
