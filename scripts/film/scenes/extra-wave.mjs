// The extra wave of a fleet battle (src/sim/extrawave.js): the rival's capital falls behind, calls, its ships jump in behind it
// and cross to your capital, their hits going through to its hull, and you turn on them; then your own capital's wave.
import { battle, engage, eye, f, follow, from, point, run, sim, steer, sw, tough, until, v } from '../kit.js';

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

export const SCENES = {
  ahead: {
    words: 'A fleet battle: the enemy capital is far behind', seconds: 7, hud: 'comms',
    set: () => stage(75, 'theirs'),
    eye: (u) => behind(ours.flight.position, theirs.flight.position, 420 - 60 * u, 240, 260 - 80 * u),
    at: () => ours.flight.position.clone().lerp(theirs.flight.position, 0.6),
  },
  call: {
    words: 'It calls for help, once a battle', seconds: 8, hud: 'comms',
    set: () => stage(75, 'theirs'),
    fly: (u) => { if (u > 0.12) call(theirs, ours); },
    eye: (u) => behind(theirs.flight.position, ours.flight.position, 760 - 80 * u, 330 - 40 * u, 300),
    at: () => (heavy(theirs).length ? mid(wave(theirs)).lerp(theirs.flight.position, 0.4) : theirs.flight.position.clone().add(v(0, 90, 0))),
  },
  cross: {
    words: "Their hits go through to our capital's hull", seconds: 8, hud: 'comms',
    set: () => { stage(75, 'theirs'); call(theirs, ours); until(() => heavy(theirs).some((e) => e.flight.position.distanceTo(ours.flight.position) < 620), 60); },
    eye: (u) => behind(ours.flight.position, theirs.flight.position, 230, 210 - 30 * u, 190),
    at: () => ours.flight.position.clone().lerp(heavy(theirs).length ? mid(heavy(theirs)) : theirs.flight.position, 0.7),
  },
  answer: {
    words: 'Shoot them down early and they do little', seconds: 9, hud: 'comms',
    set: () => {
      stage(75, 'theirs'); call(theirs, ours); until(() => heavy(theirs).some((e) => !(e.arrival > 0)), 20); run(3);
      foe = heavy(theirs)[0]; tough(foe, 2); from(foe.flight.position, 230, 40, 50); point(foe.flight.position); eye.copy(f.position).add(v(0, 14, 40));
    },
    fly: (u) => {
      if (u > 0.45 && foe.alive) { foe.dmg.shield = 0; foe.dmg.hull = Math.min(foe.dmg.hull, 1); }
      if (!foe.alive) { const next = heavy(theirs)[0]; if (next && u < 0.8) { foe = next; return; } sw.input.fire = false; steer(ours.flight.position, 0.05); return; }
      engage(foe);
    },
    eye: () => follow(16, 6), at: () => f.position.clone().lerp(foe.flight.position, 0.6),
  },
  ours: {
    words: 'Yours calls too, when you are the one behind', seconds: 8, hud: 'comms',
    set: () => stage(75, 'ours'),
    fly: (u) => { if (u > 0.12) call(ours, theirs); },
    eye: (u) => behind(ours.flight.position, theirs.flight.position, 760 - 80 * u, 330 - 40 * u, 300),
    at: () => (heavy(ours).length ? mid(wave(ours)).lerp(ours.flight.position, 0.4) : ours.flight.position.clone().add(v(0, 90, 0))),
  },
};
