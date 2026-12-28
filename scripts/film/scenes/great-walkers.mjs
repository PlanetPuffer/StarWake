// The great walkers leading their army in the ground war (sim/warwalker.js): the Keep in full (out of the haze, its line and its strike on your tanks, you at its knees,
// turned on you, its fall, their army giving way), then the siege gun's strike and the gantry's. You fly for the Compact.
//
//   npm run film -- great-walkers <out folder> [--stills] [--mb 12]
import { eye, f, groundWar, inShip, point, ride, sim, sw, v } from '../kit.js';

let g = null, w = null, side = 1, path = null, mark = null, sent = 0, left = [], seen = null;
const away = () => { f.position.set(0, sim.terrain.surfaceAt(0, 0) + 900, 0); f.velocity.set(0, 0, 0); sw.input.fire = false; };
/** The battle goes on, you far off, till `done`. */
const till = (done, most = 200) => {
  for (let t = 0; t < most; t += 1 / 60) { if (done()) return; away(); sw.advance(1 / 60); }
  throw new Error(`never: ${done}`);
};
const at = () => g.field.at, W = () => w.body.flight.position, wu = () => at().u(W().x, W().z), wv = () => at().v(W().x, W().z);
const on = (u, side_, up) => { const x = at().x(u, side_), z = at().z(u, side_); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const front = () => (g.armies[0].fore + 1200 - g.armies[1].fore) / 2;
/** A new battle led by the `shape`, its walker come up to `from` past the middle. */
function battle(shape, from = 560) {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker', 'seeker'] });
  groundWar('push', { n: 8, walker: shape });
  g = sim.groundFight; w = sim.walker; sim.invincible = true; mark = null; sent = 0;
  side = Math.sign(at().v(w.beat.places[0].x, w.beat.places[0].z)) || 1;
  till(() => w.army.out && wu() < front() + from);
}
/** The Keep's battle that is on, or a new one, where the scenes are filmed one by one. */
function keeps() { if (sim?.walker?.id !== 'keep' || sim.walker.mode === 'dead') battle('keep', 340); }
/** A shot of yours that takes the last of `e`. */
function breaks(e) {
  e.dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(v(0, 40, 0)), vel: v(0, -300, 0), damage: 60, owner: 'player', life: 1, radius: 3 });
}
/** `m` up from the ground at `p`. */
const up = (p, m) => v(p.x, sim.terrain.surfaceAt(p.x, p.z) + m, p.z);
/** From beyond `p` as the walker sees it, `far` on, `aside` and `high`. */
function beyond(p, far, aside, high) {
  const way = p.clone().sub(W()).setY(0).normalize(), q = p.clone().addScaledVector(way, far).add(v(-way.z * aside, 0, way.x * aside));
  return up(q, high);
}
/** You in the seat at `from`, your nose on `to()`. */
const seat = (from, to) => {
  path = from;
  for (let i = 0; i < 40; i++) { ride(path, 0); point(to()); sw.advance(1 / 60); }
};
const flown = (seconds, to, fire) => (u) => { ride(path, u * seconds); point(to()); sw.input.fire = fire(u); };
/** Its mark seen from beyond your tanks with it behind, and as the Keep sends them, the missiles leaving its crown. */
function strike() {
  const shot = w.army.shot;
  if (shot) mark = shot.at.clone();
  if (sent || shot?.phase === 'sends') sent += 1 / 60; // (from the first missile out of its crown, and on as they climb)
  const crown = sent > 0 && sent < 1.5;
  return crown
    ? { eye: up(W().clone().add(v(-at().x(1, 0) + at().x(0, 0), 0, -at().z(1, 0) + at().z(0, 0)).multiplyScalar(190)), 60), at: W().clone().add(v(0, 85, 0)) }
    : { eye: beyond(mark, 120, 60, 62), at: up(mark.clone().lerp(W(), 0.22), 26) };
}
let view = null;
const struck = (words, seconds, set) => ({
  words, seconds, fov: 54, rigid: true, set() { sent = 0; set(); view = strike(); }, fly() { away(); view = strike(); }, eye: () => view.eye, at: () => view.at,
});

export const SCENES = {
  haze: {
    words: 'From sector 5 a great walker leads their army. It comes out of the haze', seconds: 6, fov: 44, rigid: true,
    set() {
      battle('keep', 640);
      const tanks = g.armies[0].driven.list.map((t) => t.ship.flight.position).sort((a, b) => at().u(b.x, b.z) - at().u(a.x, a.z)).slice(0, 5);
      const mid = tanks.reduce((sum, p) => sum.add(p), v(0, 0, 0)).divideScalar(tanks.length), way = up(W(), 0).sub(mid).setY(0).normalize();
      seen = [up(mid.clone().addScaledVector(way, -150), 48), up(mid.clone().addScaledVector(way, -90), 36)];
    },
    fly: away, eye: (u) => seen[0].clone().lerp(seen[1], u), at: () => up(W(), 60),
  },
  strikes: struck('Its mark, on your tanks. Its missiles climb, and come down together', 9,
    () => { keeps(); till(() => wu() < front() + 340); till(() => !w.army.shot); till(() => w.army.shot?.phase === 'lays'); }),
  knees: {
    words: 'It leaves you alone till you shoot it. Keep it at you and your army is spared', seconds: 6.5, seat: true,
    set() {
      keeps();
      till(() => !w.army.shot);
      const to = () => w.knees[0].flight.position;
      seat((t) => on(wu() + 215 - 14 * t, wv() + side * (80 - 16 * t), 46), to);
    },
    fly: (u) => flown(7, () => w.knees.find((k) => k.alive).flight.position, () => u > 0.1)(u),
  },
  turned: {
    words: 'Then it turns on you', seconds: 6.5, seat: true,
    set() { keeps(); till(() => w.mode === 'fight' || (w.takes(w.knees[0], 'player', 999), false), 2); seat((t) => on(wu() - 290 + 12 * t, wv() - side * (130 - 24 * t), 70), () => up(W(), 60)); },
    fly: flown(6.5, () => up(W(), 55), (u) => u > 0.55),
  },
  fall: {
    words: 'Three knees, then its core', seconds: 7, fov: 52, rigid: true,
    set() { keeps(); left = [...w.knees.filter((k) => k.alive).slice(0, 3 - w.knees.filter((k) => !k.alive).length), w.core]; seen = [on(wu() - 250, wv() - side * 220, 80), up(W(), 45)]; },
    fly(u) { away(); while (left.length && u > (left.length === 1 ? 0.14 : 0.02)) breaks(left.shift()); },
    eye: () => seen[0], at: () => seen[1],
  },
  gives: {
    words: 'Their army falls back and holds its fire, and their next place is yours', seconds: 7, fov: 50, rigid: true,
    set() {
      battle('keep', 330);
      till(() => !w.army.shot);
      const place = g.places.find((p) => p.side !== g.yours);
      const { x, z } = place.spot, u = at().u(x, z), across = at().v(x, z);
      seen = [on(u - 120, across + side * 25, 85), on(u + 25, across, 8)];
      for (const k of w.knees.slice(0, 3)) breaks(k);
      for (let i = 0; i < 200; i++) { away(); sw.advance(1 / 60); }
      left = [w.core];
    },
    fly(u) { away(); if (left.length && u > 0.08) breaks(left.shift()); },
    eye: (u) => seen[0].clone().lerp(seen[1], 0.15 * u), at: () => seen[1],
  },
  siege: struck('The siege gun: one great shell', 6, () => { battle('siege', 520); till(() => !w.army.shot); till(() => w.army.shot?.phase === 'lays' && w.army.shot.t > 1); }),
  gantry: struck('The gantry: its beam, drawn along the ground', 6.5, () => { battle('gantry', 520); till(() => !w.army.shot); till(() => w.army.shot?.phase === 'lays' && w.army.shot.t > 1.2); }),
};
