// A sky fortress in the world (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The sky fortress"): how it flies, lists,
// sinks and lays its guns, and what of it is lit, open or gone, for the picture (render/fortview.js) to draw. It has no fight yet, and
// no sector brings one: Tab+PgUp stands it. What the fight drives is the state itself; nothing here hurts or is hurt.
import { Euler, Quaternion, Vector3 } from 'three';
import { FORT } from '../gen/fortplan.js';
import { layFor } from '../gen/diverplan.js';
import { createFlightState } from './flight.js';

const DRIFT = 6;       // how fast it goes along its loop
const TURNS = 0.03;           // …and turns as it does, radians a second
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
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const gunState = (g) => ({ alive: true, yaw: g.rest, pitch: 0, kicked: -9 });

/** `side`'s fortress in `sim`, its middle at `at`, looking along `yaw`. */
export function createFort(sim, side, at, yaw = 0) {
  const flight = createFlightState({ position: at }), aim = { yaw: 0, pitch: 0 }, to = new Vector3();
  let roll = 0, pitch = 0, hang = { roll: 0, pitch: 0, falls: false };
  const lay = (g, state, dt) => {
    layFor(g, to, aim);
    if (g.arc >= Math.PI) state.yaw = wrap(state.yaw + toward(0, wrap(aim.yaw - state.yaw), SWINGS * dt));
    else state.yaw = g.rest + toward(wrap(state.yaw - g.rest), wrap(aim.yaw - g.rest), SWINGS * dt); // (never through what is behind it)
    state.pitch = toward(state.pitch, aim.pitch, SWINGS * dt);
  };
  const fort = {
    side, body: { flight, radius: FORT.radius }, place: { yaw, sunk: 0 },
    mode: 'whole', diedAt: -1, settled: false,
    fans: FORT.fans.map(() => ({ alive: true })), turrets: FORT.turrets.map(gunState), flak: gunState(FORT.flak),
    turn: TURNS, going: 1,         // how hard it steers (1 right round to the left, for its fans to tip to) and drives
    fighters: 8, launching: false, // its jaws open to launch; with none left they stay dark
    rockets: { open: false, spent: 0 }, hatches: false,
    lit: { guns: 0, flak: 0, rockets: 0, missiles: 0, beam: 0 }, // how far each attack's warning has gone, 0 to 1
    left: 1,                       // the share of its core's hull
    bare: false,                   // enough of its fans are gone, and it hangs open
    /** Its fan `i` is shot out. */
    lose(i) { this.fans[i].alive = false; hang = hangs(this.fans.map((f) => !f.alive)); this.bare = hang.falls; },
    die() { this.mode = 'dead'; this.diedAt = sim.time; },
    step(dt) {
      const { place } = this;
      if (this.mode === 'dead') { this.settled = sim.time - this.diedAt > BURNS; return; }
      place.yaw += this.turn * dt;
      const v = DRIFT * this.going;
      flight.velocity.set(-Math.sin(place.yaw) * v, 0, -Math.cos(place.yaw) * v);
      const fall = toward(place.sunk, hang.falls ? SINKS : 0, (SINKS / SETTLES) * dt) - place.sunk;
      place.sunk += fall;
      flight.position.addScaledVector(flight.velocity, dt);
      flight.position.y -= fall;
      roll += (hang.roll - roll) * Math.min(1, dt * 0.6);
      pitch += (hang.pitch - pitch) * Math.min(1, dt * 0.6);
      flight.quaternion.setFromEuler(EULER.set(pitch, place.yaw, roll + 0.012 * Math.sin(sim.time * 0.5), 'YXZ'));
      to.copy(sim.player.flight.position).sub(flight.position).applyQuaternion(INV.copy(flight.quaternion).invert());
      for (let i = 0; i < FORT.turrets.length; i++) if (this.turrets[i].alive) lay(FORT.turrets[i], this.turrets[i], dt);
      if (this.flak.alive) lay(FORT.flak, this.flak, dt);
    },
  };
  fort.step(0);
  return fort;
}
