// The Crescent's beam (src/sim/crescentbeam.js): the whole of it from the side; from your seat, breaking aside as its line
// shows; a horn shot off and the other firing straight at you by itself; and one on a squadmate.
//
//   npm run film -- crescent-beam <out>
import { f, point, sim, steer, sw, v } from '../kit.js';
import { BEAM } from '../../../src/sim/crescentbeam.js';
import { c, clear, frames, its, stage } from './crescent.mjs';

const only = () => { clear(); for (const e of sim.enemies) if (e.alive && e.woken && !e.borne) e.alive = false; };
/** Alone with it, its lines empty, neither a pack, thorns nor a beam under way. */
function bare() {
  stage(3);
  for (const l of c.lines) if (l.wreck) l.wreck.husk.alive = false;
  c.pack.next = c.beam.next = c.thorns.next = Infinity;
}
let spot = null, go = null, gone = 0, told = false, mate = null, seen = null, middle = null;
const still = () => { f.position.copy(spot); f.velocity.set(0, 0, 0); point(c.flight.position); };
const held = () => { sw.input.fire = false; f.throttle = 0; still(); only(); };
/** It has turned on you, held at `p` of its frame, and is `t` s into `phase`. */
function comes(p, phase, t = 0) {
  spot = its(...p);
  c.beam.next = 0;
  frames(30, () => { still(); only(); return c.beam.phase === phase && c.beam.t >= t; });
  still();
  go = null;
  gone = 0;
}
/** Aside from its line on a boost, as soon as a pilot would have seen it. */
function aside() {
  only();
  const s = c.beam;
  if (!go && !(s.phase === 'wind' && s.t >= BEAM.shown + 0.25)) return void still();
  go ??= c.flight.position.clone().sub(spot).cross(v(0, 1, 0).applyQuaternion(f.quaternion)).normalize(); // square across its line
  gone += 1 / 60;
  f.throttle = gone < 1.6 ? 1 : 0.1;
  steer(c.flight.position, 0.08);
  f.velocity.copy(go).multiplyScalar(gone < 1.6 ? Math.min(150, 40 + gone * 220) : Math.max(20, f.velocity.length() * 0.97));
}

export const SCENES = {
  whole: {
    seconds: 8.5, words: 'Both horns feed one light, and one beam burns out of it',
    set() { bare(); comes([0, 20, -640], 'wind', 0); },
    fly: held, eye: (u) => its(-600 + 60 * u, 110 + 50 * u, -290), at: () => its(0, 0, -270), rigid: true,
  },
  seat: {
    seconds: 11, seat: true, words: 'Its line shows before it burns: break aside',
    set() { bare(); comes([-560, 20, -200], 'turn', 0.6); },
    fly: aside,
  },
  one: {
    seconds: 11, words: 'Shoot a horn off: the other fires straight at you, half as hard',
    set() { bare(); spot = its(0, 20, -620); told = false; still(); },
    fly(u) {
      held();
      if (!told && u * 11 > 1) {
        told = true;
        const p = c.parts.find((q) => q.of === 'peak-1');
        sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, 20), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e5, owner: 'player', life: 1, radius: 0.6 });
      }
      if (u * 11 > 2.8 && !c.beam.phase && c.beam.next > 0 && u < 0.4) c.beam.next = 0;
    },
    eye: (u) => { const k = Math.min(1, Math.max(0, u * 11 - 2) / 2); return its(-210 - 350 * k, 120 + 90 * k, -330 + 40 * k); },
    at: (u) => { const k = Math.min(1, Math.max(0, u * 11 - 2) / 2); return its(0, 0, -100 - 180 * k); }, rigid: true,
  },
  mate: {
    seconds: 10, words: 'It fires on your squadmates too, and they get out of its way',
    set() {
      bare();
      sim.callWing();
      frames(2, () => { only(); return false; });
      mate = sim.wing.find((w) => w.alive && w.flying?.dodge) ?? sim.wing.find((w) => w.alive);
      spot = its(-430, 40, -330);
      mate.flight.position.copy(spot);
      mate.flight.velocity.set(0, 0, 0);
      const out = spot.clone().sub(c.flight.position).normalize();
      seen = spot.clone().addScaledVector(out, 75).addScaledVector(out.cross(v(0, 1, 0)).normalize(), 26).add(v(0, 16, 0));
      middle = spot.clone().lerp(c.flight.position, 0.25);
      Object.assign(c.beam, { phase: 'turn', t: 0, at: mate, sat: null });
    },
    fly() {
      only();
      // you just behind the film's eye: a thin line is drawn thin to your camera, so that is where the film's must be
      f.position.copy(seen).addScaledVector(seen.clone().sub(middle).normalize(), 12); f.velocity.set(0, 0, 0); point(c.flight.position);
      if (c.beam.phase === 'turn') { mate.flight.position.copy(spot); mate.flight.velocity.set(0, 0, 0); }
    },
    eye: () => seen, at: () => middle, rigid: true,
  },
};
