// The extra wave of a fleet battle (src/sim/extrawave.js): the rival's capital falls behind, calls, its ships jump in behind it
// and cross to your capital, their hits going through to its hull, and you turn on them; then your own capital's wave.
import { battle, chase, engage, eye, f, follow, nose, point, run, sim, steer, sw, tough, until, v } from '../kit.js';

let ours, theirs, foe, called;
const wave = (cap) => sim.enemies.filter((e) => e.alive && e.extra && e.carrier === cap.id);
const heavy = (cap) => wave(cap).filter((e) => e.bomber);
const mid = (list) => list.reduce((sum, e) => sum.add(e.flight.position), v(0, 0, 0)).divideScalar(Math.max(1, list.length));
/** A fleet battle `seconds` in, `behind`'s bar just short of the call. */
function stage(seconds, behind) {
  battle();
  run(seconds);
  [ours, theirs] = [true, false].map((mine) => sim.capitals.find((c) => (c.side === sim.ship.side) === mine));
  ours.hullBar.hp = ours.hullBar.max * (behind === 'theirs' ? 0.78 : 0.5);
  theirs.hullBar.hp = theirs.hullBar.max * (behind === 'theirs' ? 0.54 : 0.74);
  called = false;
}
const [low, high] = [0.47, 0.8];
/** The one behind falls the last of the way, and calls. */
const call = (cap, other) => { if (called) return; called = true; cap.hullBar.hp = cap.hullBar.max * low; other.hullBar.hp = other.hullBar.max * high; };
/** `far` from `p` on the side away from `q`, `up` over it and `off` to its side. */
function behind(p, q, far, up, off) {
  const away = p.clone().sub(q).setY(0).normalize();
  return p.clone().addScaledVector(away, far).add(v(-away.z, 0, away.x).multiplyScalar(off)).add(v(0, up, 0));
}

/** Where the camera stands behind the wave `cap` called, looking over it at the fight (its own place till it is there). */
const over = (cap, other, far, up, off) => behind(wave(cap).length ? mid(wave(cap)) : behind(cap.flight.position, other.flight.position, 300, 200, 0), other.flight.position, far, up, off);
const calling = (cap, other, who) => ({
  seconds: 8, hud: 'comms', cut: true,
  set: () => { stage(75, who); },
  fly: (u) => { if (u > 0.15) call(cap(), other()); },
  eye: (u) => over(cap(), other(), 190 - 40 * u, 60, 110 - 60 * u),
  at: () => (wave(cap()).length ? mid(wave(cap())) : behind(cap().flight.position, other().flight.position, 300, 200, 0)).lerp(other().flight.position, 0.12),
});

export const SCENES = {
  ahead: {
    words: 'Their capital is a quarter of a bar behind', seconds: 7, seat: true,
    set: () => { stage(75, 'theirs'); f.position.copy(behind(ours.flight.position, theirs.flight.position, -180, 170, 120)); point(theirs.flight.position); },
    fly: () => { f.velocity.copy(theirs.flight.position).sub(f.position).setLength(30); steer(theirs.flight.position, 0.2); },
  },
  call: { words: 'It calls for help: more of its ships jump in', ...calling(() => theirs, () => ours, 'theirs') },
  cross: {
    words: "They go for our capital, and their hits reach its hull", seconds: 8, hud: 'comms', cut: true,
    set: () => { stage(75, 'theirs'); call(theirs, ours); until(() => heavy(theirs).some((e) => e.flight.position.distanceTo(ours.flight.position) < 640), 60); foe = heavy(theirs)[0]; for (const e of heavy(theirs)) tough(e, 6); },
    eye: (u) => behind(foe.flight.position, ours.flight.position, 70 - 10 * u, 24, 30),
    at: () => foe.flight.position.clone().lerp(ours.flight.position, 0.25),
  },
  answer: {
    words: 'Shoot the big ones down early and they do little', seconds: 9, hud: 'comms',
    set: () => {
      stage(75, 'theirs'); call(theirs, ours); until(() => heavy(theirs).some((e) => !(e.arrival > 0)), 20); run(5);
      foe = heavy(theirs)[0]; tough(foe, 2); chase(foe, 90); eye.copy(f.position).add(v(0, 10, 0)).addScaledVector(nose(), -26);
    },
    fly: (u) => {
      if (u > 0.4 && foe.alive) { foe.dmg.shield = 0; foe.dmg.hull = Math.min(foe.dmg.hull, 1); }
      if (foe.alive) engage(foe); else { sw.input.fire = false; f.throttle = 0.5; steer(ours.flight.position, 0.05); }
    },
    eye: () => follow(15, 6), at: () => (foe.alive ? f.position.clone().lerp(foe.flight.position, 0.7) : f.position.clone().addScaledVector(nose(), 60)),
  },
  ours: { words: 'Ours calls too, when we are the ones behind', ...calling(() => ours, () => theirs, 'ours') },
};
