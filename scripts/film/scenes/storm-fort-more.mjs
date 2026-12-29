// The Storm Fort's new attacks: the wall and the surge it now has from the start, its chain lightning, run through you and three
// wingmen and then got clear of, and its Thunderhead (src/sim/stormcloud.js), its great strike from outside and from the seat,
// and the fort spent. The pilot and the wing are flown by this file; when each attack comes, and the hull, are the film's.
//
//   npm run film -- storm-fort-more <out> --sound
import { clearOf } from '../../../src/sim/stormcloud.js';
import { boss, f, inShip, point, say, sim, slow, steer, sw, v } from '../kit.js';

let g, t, way, turns;
const at = () => g.flight.position;
const cloud = () => g.ai.thunder;

/** The Storm Fort at the end of its second stage, `ahead` of you; `skip` seconds of its Thunderhead gone already. */
function stage(ahead, skip = 0, from = v(0, 60, 1), seed = 5) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('stormfort', { n: 12, ahead: 700, sectorSeed: seed });
  g = sim.boss;
  sim.waveIndex = sim.waveTotal; // nobody else comes
  for (const e of [g, ...g.parts]) e.arrival = 0;
  g.phase = 2;
  g.dmg.hull = 0.36 * g.dmg.hullMax;
  sim.invincible = true;
  f.position.copy(at()).add(from.setLength(ahead));
  point(at());
  f.velocity.copy(v(0, 0, -60).applyQuaternion(f.quaternion));
  sw.advance(1 / 60);
  Object.assign(g.ai, { phase: 2, wait: 99 });
  t = 0; way = null; turns = 0;
  alone();
  if (!skip) return;
  g.dmg.hull = 0.33 * g.dmg.hullMax;
  g.phase = 3;
  const here = f.position.clone();
  for (let s = 0; s < skip; s += 1 / 60) { sw.advance(1 / 60); f.position.copy(here); }
  if (from.x) cloud().strikes.length = 0; // (laid for one who held still)
  point(at());
}

/** Nobody else is in it, nor anything they threw. */
function alone() {
  for (const e of sim.enemies) if (e.mount?.host !== g && e !== g) e.alive = false;
  sim.ordnance.forEachActive((o) => { if (!o.ball && o.owner === 'enemy') o.active = false; });
}
/** Flies toward `to` at `speed`, but round whatever way is laid ahead of it: of the headings near the one it wants, the one with the most room as each strikes. */
function weave(to, speed, ease = 0.055) {
  t += 1 / 60;
  alone();
  const want = to.clone().sub(f.position).normalize(), laid = cloud()?.strikes.filter((s) => !s.struck) ?? [];
  if (turns-- <= 0 || !way) {
    turns = 6;
    const x = want.clone().cross(v(0, 1, 0)).normalize(), y = x.clone().cross(want);
    let best = -Infinity;
    for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
      const go = want.clone().addScaledVector(x, i * 0.3).addScaledVector(y, j * 0.28).normalize();
      let room = 60;
      for (const s of laid) for (const u of [0.6, 1]) room = Math.min(room, clearOf(s, f.position.clone().addScaledVector(go, -s.t * speed * u)));
      const worth = Math.min(room, 34) * 0.05 + go.dot(want) + (way ? 0.7 * go.dot(way) : 0);
      if (worth > best) [best, way] = [worth, go];
    }
  }
  steer(f.position.clone().addScaledVector(way, 200), ease);
  f.velocity.lerp(v(0, 0, -speed).applyQuaternion(f.quaternion), 0.08);
}
/** Round the fort `out` off its middle, `up` over it, a little ahead of where you are. */
function round(out, up, turn = 0.5) {
  const a = Math.atan2(f.position.x - at().x, f.position.z - at().z) + turn;
  return at().clone().add(v(Math.sin(a) * out, up, Math.cos(a) * out));
}

/** The Storm Fort whole, `ahead` of you, about to begin the `next` of phase `phase`'s round; `wing` wingmen with you. */
function early(phase, next, ahead, wing = 0, from = v(0.1, 0.15, 1)) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('stormfort', { n: 12, ahead: 700, sectorSeed: 5, mix: { kind: 'squadron', role: 'defence', wing } });
  g = sim.boss;
  sim.waveIndex = sim.waveTotal;
  for (const e of [g, ...g.parts, ...sim.wing]) e.arrival = 0;
  g.phase = phase;
  g.dmg.hull = [1, 0.6][phase - 1] * g.dmg.hullMax;
  sim.invincible = true;
  f.position.copy(at()).add(from.setLength(ahead));
  point(at());
  f.velocity.copy(v(0, 0, -40).applyQuaternion(f.quaternion));
  sw.advance(1 / 60);
  Object.assign(g.ai, { phase, next, wait: 0.5 });
  t = 0; way = null; turns = 0;
  alone();
}
/** Slides `up` and `side` (u/s) with the nose held on `look`, so that what comes stays in the picture. */
function slide(look, up, side = 0) {
  t += 1 / 60;
  alone();
  steer(look, 0.06);
  f.position.addScaledVector(v(0, 1, 0), up / 60).addScaledVector(v(1, 0, 0).applyQuaternion(f.quaternion), side / 60);
}
/** Its round stops at what was begun. */
const once = (begun) => { if (begun) g.ai.wait = 99; };
/** Flies to `to` at `speed`, turning `ease` of the way there each step. */
function go(to, speed, ease = 0.05) {
  t += 1 / 60;
  alone();
  steer(to, ease);
  f.velocity.lerp(v(0, 0, -speed).applyQuaternion(f.quaternion), 0.08);
}
/** Three wingmen held ahead of where you began, a jump apart from you and each other. */
function chainStage() {
  early(2, 0, 520, 3);
  const me = f.position.clone(), fwd = at().clone().add(v(0, 190, 0)).sub(me).normalize(), right = fwd.clone().cross(v(0, 1, 0)).normalize();
  point(me.clone().add(fwd));
  berths = [[50, -55, 6], [110, 30, 28], [170, -40, -2]].map(([on, side, up]) => me.clone().addScaledVector(fwd, on).addScaledVector(right, side).add(v(0, up, 0)));
  aim = me.clone().addScaledVector(fwd, 200);
  holdWing();
}
/** The pilot and the wing held where the scene wants them. */
function holdWing() {
  f.velocity.set(0, 0, 0);
  sim.wing.forEach((w, i) => {
    w.flight.position.copy(berths[i]);
    w.flight.quaternion.copy(f.quaternion);
    w.flight.velocity.set(0, 0, 0);
  });
}
let berths, aim;

export const SCENES = {
  wall: {
    words: 'Now from the start: its rods stand a live wall across your way', seconds: 8, seat: true, set: () => early(1, 4, 640),
    fly() {
      const w = g.ai.walls[0];
      once(w);
      if (w && w.t > 2.4) say('Go over it, or round it, or shoot a rod');
      if (w && w.t > 2.4) slide(at(), 70);
      else go(at(), 55, 0.04);
    },
  },
  surge: {
    words: 'And the surge: its ring spins up…', seconds: 8, seat: true, set: () => early(1, 1, 540, 0, v(0.1, 0.06, 1)),
    fly() {
      const s = g.ai.surge;
      once(s);
      f.velocity.set(0, 0, 0);
      if (s && s.t > -0.6) say('…and flings it out level. Go over it or under it');
      slide(at(), s && s.t > -0.3 && s.t < 2.8 ? 55 : 0);
    },
  },
  chain: {
    words: 'Chain lightning: its gas comes for you, then feels on from ship to ship', seconds: 6.5, seat: true, set: chainStage,
    fly() {
      const c = g.ai.chains[0];
      once(c);
      alone();
      steer(aim, 0.05);
      holdWing();
      if (c?.to) say('Stay at its end and it runs through all of you');
    },
  },
  clear: {
    words: 'Again. As the gas stops moving, get off its end', seconds: 6.5, seat: true, set: chainStage,
    fly() {
      const c = g.ai.chains[0];
      once(c);
      holdWing();
      if (c && c.t > -c.hold + 0.25) slide(aim, c.to ? 10 : 70, c.to ? 5 : 45);
      else alone();
      if (c?.to) say('Nothing near its end, so it catches nobody');
    },
  },
  comes: {
    words: 'Its last stage. The ring stops, and it lets go all its gas', seconds: 12.5, seat: true, set: () => stage(690),
    fly() {
      if (t > 1.2 && !cloud()) g.dmg.hull = 0.333 * g.dmg.hullMax;
      const s = cloud();
      if (s?.t > 3.2) say('Lightning follows the glowing gas. Fly between the paths');
      if (s?.t > 8) say('Faster and faster');
      if (!s || s.t < 3) { sw.input.fire = t < 1.6; weave(at().clone().add(v(0, 40, 0)), 30); } else weave(round(500, 40 + 50 * Math.sin(t * 0.5), 0.75), 95);
    },
  },
  size: {
    words: 'Its last strike: every coil at once', seconds: 6, rigid: true, set: () => stage(480, 13),
    fly() { weave(round(480, 60), 90); if (cloud()?.strikes.some((s) => s.great && s.struck)) slow(0.4); },
    eye: (u) => at().clone().add(v(560 - 260 * u, 330, 1350)), at,
  },
  great: {
    words: 'The same from your seat. Get between its paths before it comes', seconds: 9.8, seat: true, set: () => stage(640, 12, v(0.8, 0.25, 1)),
    fly() {
      const s = cloud();
      if (s && s.ended === null) return weave(at().clone().add(v(0, 60, 0)), 45, 0.04);
      if (!s || s.t - s.ended > 0.8) say(g.ai.spent > 0 ? 'Spent: bubble down, coils cold. Hit it now!' : '');
      sw.input.fire = true;
      t += 1 / 60;
      alone();
      steer(at().clone().add(v(0, 20, 0)), 0.05);
      f.velocity.lerp(v(0, 0, -(f.position.distanceTo(at()) > 410 ? 70 : -6)).applyQuaternion(f.quaternion), 0.05);
    },
  },
};
