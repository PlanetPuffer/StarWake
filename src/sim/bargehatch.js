// The hatch at the back of the prison barge's yard (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): it swings up, and the
// ships of a wave ride out of it a row at a time, over the yard and up between her gantries. Her riot line (bargeriot.js) and her elites
// (bargeelites.js) both come by it, one wave after another (bargewaves.js).
import { CatmullRomCurve3, Vector3 } from 'three';
import { HATCH, UNIT } from '../gen/warships/bargelayout.js';
import { createMount } from './boss.js';

/** It opens in `opens`; `abreast` at a time ride out, `apart` from one row to the next, `ride` seconds from the back of it to clear of her. */
export const RIDES = Object.freeze({ opens: 1.1, abreast: 3, apart: 0.7, ride: 1.7 });
const OUT = new CatmullRomCurve3(HATCH.way.map((p) => new Vector3(...p).multiplyScalar(UNIT)));
const ABREAST = 4.6 * UNIT; // from one to the next as they ride out
const _a = new Vector3(), _b = new Vector3();

/** `open`, 0 to 1. */
export const createHatch = () => ({ open: 0 });
/** A wave that comes by it: `size` how many, `out` how many have come, `next` seconds to the next row; `ships` them all; `places`, one a ship, each paid for once however often the wave comes. */
export const createWave = () => ({ size: 0, out: 0, next: 0, ships: [], places: [] });

/** How many of `wave`, under way, have yet to come out: the field keeps their places. */
export const yetToCome = ({ size, out }) => size - out;
/** Whether one of `wave` is still on its way out of her. */
export function riding({ ships }) {
  for (const s of ships) if (s.alive && s.mount) return true;
  return false;
}
/** How many of `wave` there are still to fight. */
export function standing(wave) {
  let n = yetToCome(wave);
  for (const s of wave.ships) if (s.alive) n++;
  return n;
}
/** Where one of a row, `i` its place in it from the middle, is, `t` of its ride out (0 to 1), in her own frame. */
export const rideAt = (i, t, out) => { OUT.getPoint(t * t * (3 - 2 * t) * 0.4 + t * 0.6, out); out.x += i * ABREAST; return out; };
/** Where they come clear of her, in the world: into `out`. */
export const clearOf = ({ flight: { position, quaternion } }, out) => rideAt(0, 1, out).applyQuaternion(quaternion).add(position);
/** Where the sign that they are coming is, in the world: into `out`. */
export const doorOf = ({ flight: { position, quaternion } }, out) => rideAt(0, 0.4, out).applyQuaternion(quaternion).add(position);

/** `wave` is called out: `size` of them to come. */
export const callOut = (wave, size) => Object.assign(wave, { size, out: 0, next: 0, ships: [] });
/** The next row of `wave` starts out of the back of the hatch, each as `recruit(i, pos)` makes it, `i` its place in the wave; whom it is for, `who`. */
export function row(ship, sim, wave, who, recruit) {
  const n = Math.min(RIDES.abreast, wave.size - wave.out);
  wave.next = RIDES.apart;
  for (let i = 0; i < n; i++) {
    const lane = i - (n - 1) / 2, pos = rideAt(lane, 0, new Vector3()), s = recruit(wave.out, pos);
    s.mount = createMount(ship, { kind: 'rail', pos: pos.toArray() });
    Object.assign(s.mount, { vel: new Vector3(), shut: true }); // nothing reaches it in there
    Object.assign(s.ai, { ride: 0, lane, quarry: who === sim.player ? null : who });
    s.place = wave.places[wave.out] ??= { paid: false };
    wave.ships.push(s);
    wave.out++;
  }
}

/** Every ship of `wave` still riding out, a step on. */
export function rideOut(ship, wave, dt) {
  for (const s of wave.ships) {
    if (!s.alive || !s.mount) continue;
    const { mount: m, ai } = s, was = Math.min(1, ai.ride / RIDES.ride);
    ai.ride += dt;
    const now = Math.min(1, ai.ride / RIDES.ride);
    rideAt(ai.lane, was, _a);
    m.offset.copy(rideAt(ai.lane, now, _b));
    m.vel.copy(_b).sub(_a).divideScalar(dt).applyQuaternion(ship.flight.quaternion).add(ship.flight.velocity);
    m.shut = _b.z > (HATCH.face - 0.5) * UNIT;
    if (now < 1) continue;
    s.flight.velocity.copy(m.vel);
    s.mount = null;
    ai.ride = Infinity;
  }
}

/** The door a step on: up while it is `called` or anybody is on the way out by it. */
export function stepHatch(hatch, called, dt) {
  hatch.open = Math.max(0, Math.min(1, hatch.open + (called ? 1 : -0.6) * (dt / RIDES.opens)));
}
