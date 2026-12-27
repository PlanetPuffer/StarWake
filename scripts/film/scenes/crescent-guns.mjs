// What the Crescent defends itself with (src/sim/crescentthorns.js, its spitters in src/sim/crescent.js): the spitters turning after you, a
// horn lit and its thorns, how you get out of their row, and a side opened by shooting its two spitters off.
//
//   npm run film -- crescent-guns <out>
import { engage, f, sim, slow, steer, sw, v } from '../kit.js';
import { c, clear, frames, its, put, stage } from './crescent.mjs';

const part = (name) => c.parts.find((p) => p.of === name);
const FLANK = [-260, 60, -90];
let laid = 0, been = 0, foe = null; // seconds since a horn's row was laid, and whether it has been; the part you are on
/** Held at `p` of its frame with it till a horn has been lit for `t` seconds. */
const till = (p, t) => frames(20, () => { put(p, its(0, 20, -20), 0); clear(); return c.thorns.horn >= 0 && c.thorns.t >= t; });

export const SCENES = {
  turn: {
    seconds: 7.5, words: 'It fights back: six spitters that turn on you',
    set() { stage(4, { keep: true }); put([-190, 150, -330], its(-190, 140, 400), 85); },
    fly() { clear(); f.throttle = 1; steer(its(-190, 120, 500), 0.05); },
    eye: () => its(-112, 128, -58), at: () => its(-20, 88, 24), rigid: true,
  },
  seat: {
    seconds: 8, seat: true, words: 'Two or three bear on you wherever you are',
    set() { stage(4, { keep: true }); put([-440, 130, 300], its(-40, 40, 20), 40); },
    fly(u) { clear(); f.throttle = 0.45; steer(its(-60 - 60 * u, 40, 40 - 160 * u), 0.05); },
  },
  thorns: {
    seconds: 5.8, seat: true, words: 'A horn lights from root to tip: thorns, in a flat row',
    set() { stage(4); laid = been = 0; till(FLANK, 0.02); },
    fly() {
      clear();
      if (c.thorns.aim && !been) been = 1;
      if (been) laid += 1 / 60;
      const away = laid > 0 && laid < 1.8;
      const round = laid > 0.4; // its nose off the hull first, then away
      f.throttle = away && round ? 1 : 0;
      sw.input.boost = away && round;
      steer(away ? its(-460, 30, 330) : its(0, 50, 0), away ? 0.12 : 0.05);
    },
  },
  row: {
    seconds: 4.8, words: 'Turn out of the row and it misses',
    set() { stage(4); laid = 0; till(FLANK, 0.5); slow(0.6); },
    fly() {
      clear();
      if (c.thorns.aim) laid += 1 / 60;
      f.throttle = laid > 0.55 ? 1 : 0;
      if (laid > 0.55) steer(f.position.clone().add(its(-90, 20, 300).sub(its(0, 0, 0))), 0.14);
    },
    eye: () => its(-222, 76, -108), at: () => its(-256, 64, -78),
  },
  side: {
    seconds: 10, seat: true, words: 'Shoot the two off one flank',
    set() { stage(4, { keep: true }); foe = part('spit-4'); put([-300, 30, -60], foe.flight.position, 0); },
    fly() { clear(); if (!foe.alive) foe = part('spit-6'); if (foe.alive) engage(foe); else { sw.input.fire = false; steer(its(0, 20, -20), 0.05); } f.throttle = 0; },
  },
  open: {
    seconds: 6.5, seat: true, words: 'and that side is open',
    set() {
      stage(4, { keep: true });
      for (const n of [4, 6]) part(`spit-${n}`).dmg.hull = 0.1;
      for (const n of [4, 6]) { const p = part(`spit-${n}`); sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, 20), vel: p.mount.up.clone().multiplyScalar(-400), damage: 90, owner: 'player', life: 1, radius: 0.6 }); }
      foe = c.vital[0];
      put([-250, 90, -190], foe.flight.position, 0);
    },
    fly() { clear(); if (!foe.alive) foe = c.vital[1]; engage(foe); f.throttle = 0; },
  },
};
