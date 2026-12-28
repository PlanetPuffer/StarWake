// The sky fortress's beam as lines (sim/fortattacks.js; lines.js draws them): violet and thin as it follows you, bright and shaking once it
// stands, then the beam, from its keel down to the ground.
import { Color } from 'three';
import { BEAM_CORE } from './lines.js';

const SIGHT = new Color(1.0, 0.3, 1.9), GLOW = new Color(1.25, 0.4, 2.2);
const THIN = 0.5, STOPPED = 0.85, NEAR = 60; // nearer your eye than this the line thins away
const WIDE = 0.8, CORE = 0.24, BEAM_NEAR = 18; // of the beam's half-width, how far out its glow and its core are drawn; whole from so many half-widths off your eye
const _color = new Color();

/** What fortress `sim.fort` shows of its beam now, into `lines`. */
export function fortLines(lines, { fort, time }) {
  const beam = fort?.attacks?.beam;
  if (!beam) return;
  const { half } = fort.attacks.table.beam;
  if (beam.burns > 0) {
    lines.add(beam.from, beam.to, _color.copy(GLOW).multiplyScalar(0.8 + 0.2 * Math.sin(time * 30)), half * WIDE, half * BEAM_NEAR);
    lines.add(beam.from, beam.to, BEAM_CORE, half * CORE, half * BEAM_NEAR);
  } else lines.add(beam.from, beam.to, _color.copy(SIGHT).multiplyScalar(beam.stands ? 1.3 + 0.5 * Math.sin(time * 40) : 0.5 + 0.4 * fort.lit.beam), beam.stands ? STOPPED : THIN, NEAR);
}
