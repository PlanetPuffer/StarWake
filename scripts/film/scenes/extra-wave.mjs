// The extra wave of a fleet battle (src/sim/extrawave.js): the rival's capital falls far behind and calls, its ships jump in behind
// it and cross to your capital, their hits going through to its hull, and you turn on them; then your own capital's wave.
import { battle, chase, clearAir, engage, eye, f, follow, nose, outline, overlay, point, run, sim, steer, sw, tough, v } from '../kit.js';

let ours, theirs, foe, called;
const wave = (cap) => sim.enemies.filter((e) => e.alive && e.extra && e.carrier === cap.id);
const heavy = (cap) => wave(cap).filter((e) => e.bomber);
/** From `p`: `far` toward `q` along the flat, `up` over it and `off` to its side. */
function by(p, q, far, up, off = 0) {
  const to = q.clone().sub(p).setY(0).normalize();
  return p.clone().addScaledVector(to, far).add(v(-to.z, 0, to.x).multiplyScalar(off)).add(v(0, up, 0));
}
/** The battle on till `done()` (at most `most` seconds), you over your own capital and out of it. */
const on = (done, most) => {
  for (let t = 0; t < most && !done(); t += 0.1) { f.position.copy(ours.flight.position).add(v(0, 230, 0)); f.velocity.set(0, 0, 0); sim.player.dmg.shield = sim.player.dmg.shieldMax; sw.advance(0.1); }
};
/** A fleet battle 75 seconds in, under a clear sky, `cap`'s bar just short of the call. */
function stage(behind) {
  battle({ sectorSeed: 4444 });
  run(0.2);
  clearAir();
  for (const a of [...sim.asteroids, ...sim.hulks]) a.alive = false;
  [ours, theirs] = [true, false].map((mine) => sim.capitals.find((c) => (c.side === sim.ship.side) === mine));
  on(() => false, 75);
  [called, foe] = [false, null];
  const mine = behind === 'ours';
  bars(mine ? theirs : ours, 0.78, mine ? ours : theirs, 0.54);
}
const bars = (a, high, b, low) => { a.hullBar.hp = a.hullBar.max * high; b.hullBar.hp = b.hullBar.max * low; };
/** `cap` falls the last of the way, and calls. */
const call = (cap, other) => { if (!called) bars(other, 0.8, cap, 0.44); called = true; };
/** A bracket round each ship `cap` called, in `colour`. */
const marked = (cap, colour) => overlay(() => {
  for (const e of wave(cap)) {
    if (e.arrival > 0) continue;
    const p = e.flight.position, r = 16, up = v(0, r, 0), side = v(0, 0, 0).crossVectors(p.clone().sub(eye), v(0, 1, 0)).setLength(r);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const at = (i, j) => p.clone().addScaledVector(side, x * i).addScaledVector(up, y * j).toArray();
      outline([at(1, 0.5), at(1, 1), at(0.5, 1)], { colour, wide: 2 });
    }
  }
});
const RED = '#ff8a7a', BLUE = '#8fd0ff';
/** `cap` calls and its ships jump in behind it, seen from behind them, both capitals beyond. */
const calling = (words, cap, other, who, colour) => ({
  words, seconds: 10, hud: 'comms', cut: true,
  set: () => { stage(who); marked(cap(), colour); },
  fly: (u) => { on(() => true, 0); if (u > 0.12) call(cap(), other()); },
  eye: (u) => eye.copy(by(cap().flight.position, other().flight.position, -590 + 90 * u, 300 - 30 * u, 110)),
  at: () => by(cap().flight.position, other().flight.position, 60, 110),
});

export const SCENES = {
  ahead: {
    words: 'Their capital is falling far behind', seconds: 7, seat: true, top: 130,
    set: () => { stage('theirs'); f.position.copy(by(ours.flight.position, theirs.flight.position, 350, 260, 60)); point(theirs.flight.position); },
    fly: (u) => { f.velocity.copy(theirs.flight.position).sub(f.position).setLength(40); steer(theirs.flight.position, 0.2); bars(ours, 0.79, theirs, 0.6 - 0.1 * u); },
  },
  call: calling('It calls for help: more of its ships jump in behind it', () => theirs, () => ours, 'theirs', RED),
  cross: {
    words: 'The big ones cross to our capital, and their hits reach its hull', seconds: 9, hud: 'comms', cut: true,
    set: () => { stage('theirs'); call(theirs, ours); on(() => heavy(theirs).some((e) => e.flight.position.distanceTo(ours.flight.position) < 620), 80); foe = heavy(theirs).sort((a, b) => a.flight.position.distanceTo(ours.flight.position) - b.flight.position.distanceTo(ours.flight.position))[0]; for (const e of heavy(theirs)) tough(e, 6); },
    fly: () => on(() => true, 0),
    eye: (u) => by(foe.flight.position, ours.flight.position, -44 + 8 * u, 15, 16),
    at: () => foe.flight.position.clone().lerp(ours.flight.position, 0.25),
  },
  answer: {
    words: 'Turn on the big ones early, and they do little', seconds: 11, hud: 'comms',
    set: () => {
      stage('theirs'); call(theirs, ours); on(() => heavy(theirs).some((e) => !(e.arrival > 0) && e.flight.position.distanceTo(theirs.flight.position) > 500 && e.flight.position.distanceTo(ours.flight.position) < 1300), 60);
      foe = heavy(theirs).sort((a, b) => a.flight.position.distanceTo(ours.flight.position) - b.flight.position.distanceTo(ours.flight.position))[0];
      tough(foe, 2); chase(foe, 90); eye.copy(f.position).add(v(0, 10, 0)).addScaledVector(nose(), -26); marked(theirs, RED);
    },
    fly: (u) => {
      if (u > 0.4 && foe.alive) { foe.dmg.shield = 0; foe.dmg.hull = Math.min(foe.dmg.hull, 1); }
      if (foe.alive) return engage(foe);
      const next = heavy(theirs).filter((e) => e !== foe).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0];
      if (next) engage(next); else { sw.input.fire = false; f.throttle = 0.5; }
    },
    eye: () => follow(15, 6), at: () => (foe.alive ? f.position.clone().lerp(foe.flight.position, 0.7) : f.position.clone().addScaledVector(nose(), 60)),
  },
  ours: calling('When we are the ones behind, ours calls too', () => ours, () => theirs, 'ours', BLUE),
};
