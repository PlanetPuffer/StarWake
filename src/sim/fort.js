// A sky fortress in the world (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The sky fortress"): how it flies, lists,
// sinks and lays its guns, and what of it is lit, open or gone, for the picture (render/fortview.js) to draw. Nothing here hurts or
// is hurt: its fight (sim/fortfight.js) drives this state.
import { Euler, Quaternion, Vector3 } from 'three';
import { FORT } from '../gen/fortplan.js';
import { onLoop } from '../gen/diverloop.js';
import { layFor, mouthAt } from '../gen/diverplan.js';
import { createFlightState } from './flight.js';

const DRIFT = 6;              // how fast it goes along its loop
export const SINKS = 90;      // with its fans gone it settles this much lower…
const SETTLES = 9;            // …in so many seconds, listing
const SWINGS = 1.1;           // radians a second a gun is laid at
export const BURNS = 9;       // seconds from its core's end till the last of its pieces has burnt out
const LIST = 0.14, DIP = 0.06; // how far each fan lost leans it over its side, and over its end

/** How it hangs with the fans `gone` (a list of true and false, by the plan's order): { roll, pitch, falls }, `falls` once enough are. */
export function hangs(gone) {
  let roll = 0, pitch = 0, lost = 0;
  FORT.fans.forEach((f, i) => { if (gone[i]) { roll -= f.side * LIST; pitch += Math.sign(f.at[2]) * DIP; lost++; } });
  const falls = lost >= FORT.falls;
  if (falls && Math.abs(roll) < LIST / 2) roll = LIST / 2; // (two across from each other: it wallows)
  return { roll, pitch, falls };
}

const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const EULER = new Euler(), INV = new Quaternion();
const _at = { x: 0, z: 0, yaw: 0, pace: 1 }, _to = new Vector3(), _aim = { yaw: 0, pitch: 0 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const gunState = (g) => ({ alive: true, yaw: g.rest, pitch: 0, kicked: -9 });

/** The fortress that `navy` built (whose cut and paint it has) in `sim`, on its way round `loop` (gen/fortloop.js planFortLoop). */
export function createFort(sim, navy, loop) {
  const flight = createFlightState({ position: new Vector3() });
  let roll = 0, pitch = 0, hang = { roll: 0, pitch: 0, falls: false }, around = loop.from;
  const fort = {
    navy, body: { flight, radius: FORT.radius }, place: { yaw: 0, sunk: 0 },
    mode: 'work', diedAt: -1, settled: false,
    fans: FORT.fans.map(() => ({ alive: true })), turrets: FORT.turrets.map(gunState), flak: gunState(FORT.flak),
    turn: 0, going: 1,             // how hard it steers (radians a second to the left, for its fans to tip to) and drives
    loads: [], launching: false,   // what each launch still aboard brings (fortlaunch.js); its jaws open to launch, and with none left stay dark
    rockets: { open: false, spent: 0 }, hatches: false,
    lit: { guns: 0, flak: 0, rockets: 0, missiles: 0, beam: 0 }, // how far each attack's warning has gone, 0 to 1
    left: 1,                       // the share of its core's hull
    bare: false,                   // enough of its fans are gone, and it hangs open
    /** Its fan `i` is shot out. */
    lose(i) { this.fans[i].alive = false; hang = hangs(this.fans.map((f) => !f.alive)); this.bare = hang.falls; },
    die() { this.mode = 'dead'; this.diedAt = sim.time; },
    /** `gun` of the plan's (its `state` here) turned for `dt` to look at `to`, or back to rest with null: how far round it still is off it (radians). */
    lay(gun, state, to, dt) {
      if (to) layFor(gun, this.within(to, _to), _aim);
      else { _aim.yaw = gun.rest; _aim.pitch = 0; }
      if (gun.arc >= Math.PI) state.yaw = wrap(state.yaw + toward(0, wrap(_aim.yaw - state.yaw), SWINGS * dt));
      else state.yaw = gun.rest + toward(wrap(state.yaw - gun.rest), wrap(_aim.yaw - gun.rest), SWINGS * dt); // (never through what is behind it)
      state.pitch = toward(state.pitch, _aim.pitch, SWINGS * dt);
      return Math.abs(wrap(_aim.yaw - state.yaw));
    },
    /** Mouth `m` of `gun` as `state` has it laid: where in the world into `at`, the way it looks into `way`. */
    mouth(gun, state, m, at, way) {
      mouthAt(gun, state, m, at, way);
      at.applyQuaternion(flight.quaternion).add(flight.position);
      way.applyQuaternion(flight.quaternion);
    },
    /** Point `p` of the world in its own frame, into `out`; and `[x, y, z]` of its own in the world. */
    within: (p, out) => out.copy(p).sub(flight.position).applyQuaternion(INV.copy(flight.quaternion).invert()),
    out: ([x, y, z], out) => out.set(x, y, z).applyQuaternion(flight.quaternion).add(flight.position),
    step(dt) {
      const { place } = this;
      if (this.mode === 'dead') { flight.velocity.set(0, 0, 0); this.settled = sim.time - this.diedAt > BURNS; return; }
      const was = place.yaw, v = DRIFT * this.going;
      around += (v * dt) / onLoop(loop, around, _at).pace;
      onLoop(loop, around, _at);
      place.yaw = _at.yaw;
      if (dt > 0) this.turn = wrap(place.yaw - was) / dt;
      const fall = toward(place.sunk, hang.falls ? SINKS : 0, (SINKS / SETTLES) * dt) - place.sunk;
      place.sunk += fall;
      flight.velocity.set(-Math.sin(place.yaw) * v, dt > 0 ? -fall / dt : 0, -Math.cos(place.yaw) * v);
      flight.position.set(_at.x, loop.y - place.sunk, _at.z);
      roll += (hang.roll - roll) * Math.min(1, dt * 0.6);
      pitch += (hang.pitch - pitch) * Math.min(1, dt * 0.6);
      flight.quaternion.setFromEuler(EULER.set(pitch, place.yaw, roll + 0.012 * Math.sin(sim.time * 0.5), 'YXZ'));
    },
  };
  fort.step(0);
  return fort;
}
