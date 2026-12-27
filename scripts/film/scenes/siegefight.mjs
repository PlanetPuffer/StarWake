// The siege gun as it is met and fought (src/sim/walkerfight.js): at its work, woken, its great shell from your seat and from
// beside it, its cone, its stamp, its missiles, brought to its knees, its core open and its fire, and its fall. For a change to
// how that fight looks. `--biome ice` for another ground.
//
//   npm run film -- siegefight <out> [--stills] [--biome ice]
import { engage, eye, f, follow, nose, point, sim, steer, sw, tough, v, walker } from '../kit.js';

let w, a, knee, off = false;
const mid = () => v(...w.gait.pos), ground = (x, z) => sim.terrain.surfaceAt(x, z);
/** A place `out` from its middle, `round` degrees from its front, `up` over the ground there. */
const by = (out, round, up) => { const t = w.gait.yaw + (round * Math.PI) / 180, x = w.gait.pos[0] - Math.sin(t) * out, z = w.gait.pos[2] - Math.cos(t) * out; return v(x, ground(x, z) + up, z); };
/** `p`, at least `up` over the ground. */
const lift = (p, up) => { p.y = Math.max(p.y, ground(p.x, p.z) + up); return p; };
/** Your ship at rest `out`, `round` and `up` from it, its nose on it. */
const stand = (out, round, up) => { f.position.copy(by(out, round, up)); point(mid()); f.velocity.copy(nose()).multiplyScalar(5); };
/** On, your ship held where it is, till `done()`. */
const held = (done, most = 90) => {
  const at = f.position.clone(), q = f.quaternion.clone();
  for (let t = 0; t < most; t += 1 / 60) {
    if (done()) return;
    f.position.copy(at); f.quaternion.copy(q); f.velocity.set(0, 0, 0);
    sw.advance(1 / 60);
  }
  throw new Error(`never came: ${done}`);
};
/** Its knees `gone` shot out, as they go. */
const lame = (...gone) => { for (const k of gone) { w.knees[k].alive = false; w.down(w.knees[k], 'player'); } };
/** A siege gun, `gone` of its knees out, woken unless `works`, and your ship set against it. */
function meet(biome, { works = false, gone = [] } = {}) {
  walker(biome);
  w = sim.walker; a = w.attacks; off = false;
  for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  if (!works) w.takes(w.core, 'player');
  lame(...gone);
}
/** Straight on at `to`, the turn eased. */
const fly = (to, ease = 0.06, throttle = 1) => { f.throttle = throttle; sw.input.fire = false; steer(to, ease); };
/** Off the red line once it has stopped, sideways and up. */
const dodge = (to) => {
  if (a.still() && !off) { const n = nose(); off = v(n.x * 90 + n.z * 200, 70, n.z * 90 - n.x * 200); }
  if (off) fly(f.position.clone().add(off), 0.08); else fly(to, 0.04, 0.6);
};

export const SCENES = ({ biome = 'desert' } = {}) => ({
  work: {
    words: 'A siege walker, busy with its own war', seconds: 6,
    set: () => { meet(biome, { works: true }); stand(700, 62, 150); held(() => sim.time - w.kicked < 0.05); held(() => sim.time - w.kicked > 13, 20); },
    fly: () => fly(mid().add(v(0, 60, 0)), 0.02, 0.2),
    eye: (u) => lift(by(290 - 30 * u, 24 + 22 * u, 40 + 20 * u), 14), at: () => mid().lerp(by(150, 0, 80), 0.3),
  },
  wake: {
    words: 'Hit it, and it turns on you', seconds: 6.5, seat: true,
    set: () => { meet(biome, { works: true }); stand(560, 55, 120); f.velocity.copy(nose()).multiplyScalar(60); sw.advance(1); },
    fly: (u) => { f.throttle = 0.7; if (u < 0.62) engage(w.knees.reduce((x, k) => (k.flight.position.distanceTo(f.position) < x.flight.position.distanceTo(f.position) ? k : x))); else fly(mid().add(v(0, 60, 0)), 0.05, 0.4); },
  },
  shell: {
    words: 'Its red line follows you, then stops: get off it', seconds: 6.5, seat: true,
    set: () => { meet(biome); stand(560, 4, 110); held(() => a.lines[0] && a.lines[0].t < 2.5); f.velocity.copy(nose()).multiplyScalar(45); },
    fly: () => dodge(mid().add(v(0, 40, 0))),
  },
  shot: {
    words: 'The great shell', seconds: 4.5,
    set: () => { meet(biome); stand(520, 3, 100); held(() => a.lines[0] && a.lines[0].t < 1.6); },
    fly: () => dodge(mid()),
    eye: (u) => lift(by(235, 24 - 6 * u, 60), 12), at: () => by(95, 2, 62),
  },
  cone: {
    words: 'Nearer, a cone of shot', seconds: 4.5,
    set: () => { meet(biome); stand(330, 6, 95); held(() => a.lit.cone > 0.15, 60); f.velocity.copy(nose()).multiplyScalar(40); eye.copy(by(390, 14, 125)); },
    fly: () => fly(by(330, 75, 170), 0.05),
    eye: (u) => lift(by(390 - 30 * u, 14, 125), 12), at: () => by(150, 3, 70).lerp(f.position, 0.3),
  },
  stamp: {
    words: 'Fly low, and it stamps', seconds: 5,
    set: () => { meet(biome); stand(112, 120, 45); held(() => a.lit.stamp > 0.1, 90); f.velocity.copy(nose()).multiplyScalar(5); },
    fly: () => fly(f.position.clone().add(v(nose().x * 60, 150, nose().z * 60)), 0.06),
    eye: (u) => lift(by(250 + 20 * u, 100, 60 + 30 * u), 12), at: () => mid().lerp(f.position, 0.25),
  },
  missiles: {
    words: 'Fly over it, and it has missiles', seconds: 4.5,
    set: () => { meet(biome); stand(130, 150, 240); held(() => a.lit.missiles > 0.2, 90); },
    fly: () => fly(by(700, 165, 330), 0.05, 0.35),
    eye: (u) => lift(mid().add(by(1, 112, 0).sub(mid()).setY(0).normalize().multiplyScalar(210 + 30 * u)).add(v(0, 55, 0)), 12), at: () => mid().add(v(0, 85, 0)),
  },
  knees: {
    words: 'Any three knees, and it is down on them', seconds: 7.5,
    set: () => { meet(biome, { gone: [0] }); f.position.copy(by(420, 80, 120)); knee = w.knees[2]; point(knee.flight.position); f.velocity.copy(nose()).multiplyScalar(60); tough(knee, 0.3); eye.copy(f.position).addScaledVector(nose(), -30).add(v(0, 9, 0)); },
    fly: (u) => {
      if (u > 0.33 && knee.alive) lame(2);
      if (u > 0.5 && w.knees[4].alive) lame(4);
      if (knee.alive) engage(knee); else fly(by(520, 118, 190), 0.05);
    },
    eye: (u) => (u < 0.33 ? follow(28, 9) : lift(by(275 - 20 * u, 96 - 16 * u, 95), 12)), at: () => (knee.alive ? knee.flight.position.clone() : mid()),
  },
  core: {
    words: 'Then its core is open. White hot: pull off', seconds: 6.5, seat: true,
    set: () => { meet(biome, { gone: [0, 2, 4] }); stand(170, 95, 90); held(() => w.gait.legs[4].fold >= 1 && a.lit.vents > 0.05, 90); stand(300, 95, 110); point(w.core.flight.position); f.velocity.copy(nose()).multiplyScalar(50); },
    fly: () => { engage(w.core); f.throttle = 0.12; },
  },
  fall: {
    words: 'Its fall', seconds: 8,
    set: () => { meet(biome, { gone: [0, 2, 4] }); f.position.copy(by(330, 100, 110)); point(w.core.flight.position); held(() => w.gait.legs[4].fold >= 1, 20); w.core.dmg.hull = 6; f.velocity.copy(nose()).multiplyScalar(40); },
    fly: (u) => { if (w.core.alive) { engage(w.core); if (u > 0.2) sim.projectiles.spawn({ pos: w.core.flight.position.clone().add(v(0, 60, 0)), vel: v(0, -300, 0), damage: 1e4, owner: 'player', life: 0.5, radius: 0.8 }); } else fly(by(700, 130, 300), 0.05); },
    eye: (u) => lift(by(265 - 20 * u, 62 - 22 * u, 90 - 20 * u), 12), at: () => mid().add(v(0, 10, 0)),
  },
});
