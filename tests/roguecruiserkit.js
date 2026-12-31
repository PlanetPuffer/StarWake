// Pilots for the rogues' cruiser to fly round, and how near its hull goes by them: tests/roguecruiserflight.test.js and roguecruisersim.test.js.
import { Vector3 } from 'three';
import { hullGap, hullOf } from '../src/sim/boss.js';
import { SHEATH, standHull } from '../src/sim/roguecruiser.js';
import { stepFlight } from '../src/sim/roguecruiserflight.js';

export const DT = 1 / 60, RADIUS = 6;
const _to = new Vector3();
/** How each pilot flies: sets `p.vel` from the time `t`, their place and the cruiser `s`. */
export const PILOTS = {
  still: (p) => p.vel.set(0, 0, 0),
  straight: (p) => p.vel.set(0, 0, -60),
  weaves: (p, t) => { const a = t * 0.1 + 0.8 * Math.sin(t * 0.31); p.vel.set(Math.sin(a) * 50, 10 * Math.sin(t * 0.4), -Math.cos(a) * 50); },
  circles: (p, t) => p.vel.set(Math.cos(t * 0.2) * 60, 0, Math.sin(t * 0.2) * 60),
  at: (p, t, s) => p.vel.lerp(_to.subVectors(s.pos, p.pos).setLength(60), 0.03), // at it, all the time
  boosts: (p, t) => { const a = Math.floor(t / 6) * 2.1; p.vel.lerp(_to.set(Math.sin(a), 0.1 * Math.sin(t), -Math.cos(a)).multiplyScalar(t % 6 < 2.5 ? 150 : 60), 0.05); },
};
export const pilot = (how) => ({ pos: new Vector3(), vel: new Vector3(), step(t, s) { PILOTS[how](this, t, s); this.pos.addScaledVector(this.vel, DT); } });
/** The cruiser's hull as it is hit, stood by flight `s`: `gap(p)`, from it to a pilot at `p`. */
export function hullBy(s, gone = new Set()) {
  const ship = { hull: hullOf(SHEATH), flight: { position: s.pos, quaternion: s.q } };
  return { gap(p) { standHull(ship.hull, s.act, s.lean, gone); return hullGap(ship, p) - RADIUS; } };
}
/** `s` flown for `seconds` round `target`, `each(t)` after every step. */
export function fly(s, target, seconds, each = () => {}, around) {
  for (let t = 0; t < seconds; t += DT) { target.step?.(t, s); stepFlight(s, target, DT, around); each(t); }
  return s;
}
