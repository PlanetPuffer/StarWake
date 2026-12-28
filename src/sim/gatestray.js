// A horn or a bow shot off the Gate (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Leave nobody outside"): it drifts, lights
// its engines, and flies home along a line drawn from it to its gap, where it sits again at half its strength. It is its own thing till then: it
// passes nothing of what hits it to the hull, burns whoever is in its way, and dead on its way it never comes back. It does so once.
import { Quaternion, Vector3 } from 'three';
import { TURNED, UNIT, clamp } from '../gen/warships/gate/rig.js';
import { PARTS } from '../gen/warships/gate/body.js';

export const STRAY = Object.freeze({
  drifts: 6, away: 60, tumbles: 0.35, // seconds it only drifts, how fast at first, and how fast it turns about itself (radians a second)
  lights: 1.1,                        // seconds its engines are lit, and its line drawn, before it goes
  pace: 300, quick: 260,              // how fast it flies home, over the Gate's own way, and how quickly it comes to that
  joins: 2.5,                         // seconds of its flight till it goes round and along with the Gate as its place does: its place goes faster than anything could fly after it
  reach: 900,                         // …and, from farther out than this, round it no faster than from here
  seats: 220, home: 26,               // within so far of its place it turns to sit in it; within so far it is home
  takes: 22, wide: 45,                // what it does to whoever is in its way, flying, and how wide it is
});
/** The parts that come home so. */
export const COMES_HOME = new Set(['gatehorn', 'gatebow']);

const _to = new Vector3(), _home = new Vector3(), _p = new Vector3(), _s = new Vector3(), _q = new Quaternion(), AHEAD = new Vector3(0, 0, -1);

/** Part `part` of the Gate `boss`, just off it: how it goes on. */
export function strayOf(boss, part) {
  const out = part.flight.position.clone().sub(boss.flight.position).normalize();
  return { t: 0, mill: boss.ai.body.mill, at: part.flight.position.clone(), turn: part.flight.quaternion.clone(), vel: boss.flight.velocity.clone().multiplyScalar(0.4).addScaledVector(out, STRAY.away), axis: new Vector3(out.y, out.z, out.x).normalize(), own: null, by: boss.flight.position.clone(), stood: new Quaternion(), burnt: new Set() };
}
/** Whether it has lit its engines: its line is drawn. */
export const homing = (stray) => stray.t >= STRAY.drifts;
/** Where part `n` of the Gate sits, in the world: its middle into `at`, and how it stands into `turn`. */
export function seatOf(boss, n, at, turn) {
  const p = PARTS[n], f = boss.flight;
  boss.ai.stand[p.on].decompose(_p, turn, _s);
  turn.premultiply(f.quaternion);
  return at.fromArray(p.middle).applyMatrix4(boss.ai.stand[p.on]).multiplyScalar(UNIT).applyQuaternion(f.quaternion).add(f.position);
}

/** How the arc that part `n` of `boss` sits on stands, in the world, into `out`: as the ring goes round, or its broken wheel. */
const arcOf = (boss, n, out) => { boss.ai.stand[PARTS[n].root.on].decompose(_p, out, _s); return out.premultiply(boss.flight.quaternion); };
/** Stray `s`, part `n` of `boss`, a step on: true once it is home. */
export function stepStray(boss, n, s, dt) {
  s.t += dt;
  seatOf(boss, n, _home, _q);
  const goes = s.t - STRAY.drifts - STRAY.lights, far = _to.copy(_home).sub(s.at).length();
  if (goes < 0) {
    s.vel.multiplyScalar(1 - 0.12 * dt);
    s.at.addScaledVector(s.vel, dt);
    s.turn.premultiply(_tumble.setFromAxisAngle(s.axis, STRAY.tumbles * dt * clamp(-goes / STRAY.lights)));
  } else {
    // Its `own` way, straight home; and on top of it, more and more, what the Gate itself went and turned this step.
    const f = boss.flight, joined = clamp(goes / STRAY.joins);
    s.own ??= s.vel.clone();
    _to.divideScalar(far || 1).multiplyScalar(STRAY.pace).addScaledVector(f.velocity, 1 - joined).sub(s.own);
    const more = _to.length();
    s.own.addScaledVector(_to, more > 0 ? Math.min(1, (STRAY.quick + 400 * clamp(goes)) * dt / more) : 0);
    const { mill } = boss.ai.body, flips = mill > 0 && mill < TURNED, off = PARTS[n].role === 'gatebow' ? (s.mill - mill) * UNIT : 0; // (a wheel on its way off is turned right about, quicker than anything could go round with it: it flies on by itself meanwhile)
    _turned.identity().slerp(_tumble.copy(s.stood).conjugate().premultiply(arcOf(boss, n, _arc)), flips ? 0 : joined * Math.min(1, STRAY.reach / (s.at.distanceTo(s.by) || 1)));
    _p.copy(s.at);
    s.at.sub(s.by).applyQuaternion(_turned).add(s.by).addScaledVector(_s.copy(f.position).sub(s.by), joined).addScaledVector(s.own, dt).addScaledVector(_s.set(0, 0, 1).applyQuaternion(f.quaternion), off * joined); // (…and along with its wheel, as that stands off)
    s.own.applyQuaternion(_turned);
    s.turn.premultiply(_turned);
    s.vel.copy(s.at).sub(_p).divideScalar(dt);
    if (far < STRAY.seats) s.turn.slerp(_q, Math.min(1, 6 * dt)); else s.turn.slerp(_toward.setFromUnitVectors(AHEAD, _to.copy(_home).sub(s.at).normalize()), Math.min(1, 2 * dt));
  }
  s.by.copy(boss.flight.position);
  s.mill = boss.ai.body.mill;
  arcOf(boss, n, s.stood);
  return goes >= 0 && far < STRAY.home + STRAY.pace * dt;
}
const _tumble = new Quaternion(), _toward = new Quaternion(), _turned = new Quaternion(), _arc = new Quaternion();
/** Whether stray `s` burns a ship `r` wide at `at` that it had not: one ahead of it on its line, not one the ring carries it by sideways. */
export const inItsWay = (s, id, at, r) => {
  if (s.own === null || s.burnt.has(id)) return false;
  const far = _to.copy(at).sub(s.at).length();
  return far < STRAY.wide + r && _to.dot(s.own) >= 0.5 * far * s.own.length();
};
