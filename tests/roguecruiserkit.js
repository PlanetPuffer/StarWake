// Pilots for the rogues' cruiser to fly round, and how near its hull goes by them: tests/roguecruiserflight.test.js, roguecruisersim.test.js and
// tests/tools/roguecruiserflown.mjs.
import { Vector3 } from 'three';
import { hullGap, hullOf } from '../src/sim/boss.js';
import { SHEATH, standHull } from '../src/sim/roguecruiser.js';
import { FLIGHT, OFF, charge, createFlight, stepFlight } from '../src/sim/roguecruiserflight.js';

export const DT = 1 / 60, RADIUS = 6;
const _to = new Vector3(), _aft = new Vector3();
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
/** One who comes after it at `speed` whatever it does, always at its middle; `rams`: sharply. */
export const chaser = (speed, rams = false) => ({ pos: new Vector3(), vel: new Vector3(), step(t, s) { this.vel.lerp(_to.subVectors(s.pos, this.pos).setLength(speed), rams ? 0.1 : 0.03); this.pos.addScaledVector(this.vel, DT); } });
/** One who sits 100 behind its stern, on the boost if that is what it takes. */
export const sitter = () => ({ pos: new Vector3(), vel: new Vector3(), step(t, s) { _to.subVectors(_aft.set(0, 0, OFF.long + 100).applyQuaternion(s.q).add(s.pos), this.pos).multiplyScalar(1.5).add(s.vel).clampLength(0, 150); this.vel.lerp(_to, 0.05); this.pos.addScaledVector(this.vel, DT); } });
/** Every pilot it is measured against, each made anew: the calm ones, then those who come after it. */
export const AGAINST = Object.freeze({
  still: () => pilot('still'), straight: () => pilot('straight'), circles: () => pilot('circles'), weaves: () => pilot('weaves'),
  c60: () => chaser(60), c80: () => chaser(80), c110: () => chaser(110), c150: () => chaser(150), sits: sitter, rams: () => chaser(150, true),
});
export const CALM = Object.freeze(['still', 'straight', 'circles', 'weaves']);
/** What it can have lost, as `flown` takes it: the fins gone, then `eN` for the engines left. */
export function lost(code) {
  const [fins, engines = '3'] = code.split('e');
  return { gone: fins === '-' ? [] : [...fins].map(Number), engines: Number(engines) };
}
/** None; one, two and three fins; two engines. */
export const LOSSES = Object.freeze(['-', '1', '02', '012', '-e1']);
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
/**
 * One flown for `seconds` (as createFlight has it, and `engines` of its engines) round `target`: its longest `run`, `charge` and `opening` in seconds,
 * its `shortest` whole glide, the share of its time it is in the `glide`, `opened` when it first is, and how `near` its hull comes to them
 * (under nought: it has touched them). `charges`: a charge is asked of it
 * as soon as each glide has lasted as long as one must.
 */
export function flown(target, { seed, engines = 3, gone = [], seconds = 120, around, charges = false, each = () => {}, ...how }) {
  const s = createFlight({ seed, at: [0, 0, 430], gone, ...how }), hull = hullBy(s, new Set(gone.map((i) => `fin ${i + 1}`)));
  const got = { run: 0, charge: 0, opening: 0, shortest: Infinity, glide: 0, near: Infinity, opened: Infinity };
  let state = s.state, since = 0;
  s.engines = engines;
  fly(s, target, seconds, (t) => {
    if (s.state !== state) {
      if (state === 'glide') got.shortest = Math.min(got.shortest, since);
      state = s.state; since = 0;
    }
    since += DT;
    if (charges && state === 'glide' && since >= FLIGHT.least && !s.charges) charge(s); // (asked, it launches at once)
    if (state === 'run') { if (s.charging) got.charge = Math.max(got.charge, since); else got.run = Math.max(got.run, since); }
    if (state === 'opens') got.opening = Math.max(got.opening, since);
    if (state === 'glide') { got.glide += DT / seconds; got.opened = Math.min(got.opened, t); }
    if (s.pos.distanceToSquared(target.pos) < 420 ** 2) got.near = Math.min(got.near, hull.gap(target.pos));
    each(t, s);
  }, around);
  return got;
}
