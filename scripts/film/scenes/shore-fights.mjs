// The fights on the Breaking Shore (sim/yards.js, sim/shorewaves.js): in over the sea with a beacon wing, the guns on a hull's
// back, cover along her side, a reactor shot till it breaks, her guns dying and hanging, rogues out of the open hull and you
// through it, the last wave over the sea and the last yard broken. Staged: the wing is the debug beacon (Tab+B), you cannot be
// hurt, reactors are given little hull so that they break in the scene, and waves are kept off where a scene is about other
// things. A scene throws if the eye comes inside anything solid or under the ground.
//
//   npm run film -- shore-fights <out> --sound --mb 12 [--seed 3]
import { f, inShip, key, point, ride, sector, sim, sw, tail, ahead, taken, v } from '../kit.js';

const at = (a) => v(a[0], a[1], a[2]);
let SEED = 3, span = 0, shore = null, yards = null, path = null, mark = null, t0 = 0, seconds = 1;

/** The shore laid out from `SEED` at sector 8, waves held off. */
function enter() {
  inShip('wayfarer', { side: 'compact' });
  sector(8);
  sw.rogueSpace(SEED, { leg: 'surface', sector: 8 });
  taken();
  shore = sim.terrain.plan.shore;
  yards = sim.yards.list;
  sim.phaseTimer = Infinity;
  sw.input.fire = false;
}
/** Rogues in the air gone (never ones in sight: they set out far off or hidden). */
const calm = () => { for (const e of sim.enemies) if (e.alive && !e.grounded && !e.friendly && e.side === 'rogue') { e.alive = false; e.flight.position.set(0, -4000, 0); } };
/** A path through `points` (Vector3s), `long` seconds from first to last, going on straight either side. */
function curve(points, long) {
  const n = points.length - 1, P = (i) => (i < 0 ? points[0].clone().multiplyScalar(2).sub(points[1]) : i > n ? points[n].clone().multiplyScalar(2).sub(points[n - 1]) : points[i]);
  return (t) => {
    const s = (t / long) * n;
    if (s < 0) return points[0].clone().addScaledVector(points[1].clone().sub(points[0]), s);
    if (s > n) return points[n].clone().addScaledVector(points[n].clone().sub(points[n - 1]), s - n);
    const i = Math.min(n - 1, Math.floor(s)), u = s - i, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), u2 = u * u, u3 = u2 * u;
    const k = (x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * u + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * u2 + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * u3);
    return v(k('x'), k('y'), k('z'));
  };
}
/** Whether `p` is clear of the ground, the sea and everything solid by `wide`; else what it is in. */
function within(p, wide) {
  if (p.y < Math.max(0, shore.land(p.x, p.z)) + wide) return 'the ground';
  for (const s of [...shore.hulls, ...shore.things]) for (const b of s.spheres) if (at(b.pos).distanceTo(p) < b.radius + wide) return s.name ?? 'a hull';
  return null;
}
function clear(p, wide = 3, who = 'the eye') {
  const what = within(p, wide);
  if (what) throw new Error(`${who} is in ${what} at ${p.toArray().map(Math.round)}`);
  return p;
}
/** Whether all of `way`, `long` seconds of it, keeps `wide` of everything. */
const open = (way, long, wide = 8) => Array.from({ length: 41 }, (_, i) => way((long * i) / 40)).every((p) => !within(p, wide));
/** The first of `list` that `ok` holds for. */
function first(list, ok, what) {
  const found = list.find(ok);
  if (found === undefined) throw new Error(`no ${what}`);
  return found;
}
/** You (and two wingmen, called by a beacon, if `wing`) flown `lead` seconds up to the start of `way`, so that all are in place as the scene begins. */
function settle(way, { lead = 6, wing = false, foes = false } = {}) {
  path = way;
  if (wing) {
    ride(path, -lead);
    sim.callBeacon({ elite: false });
    if (sim.wing.length < 2) throw new Error('no wing came');
  }
  for (let t = -lead; t < 0; t += 1 / 30) { ride(path, t); if (!foes) calm(); if (wing) formation(); sw.advance(1 / 30); }
  ride(path, 0);
}
/** Your two wingmen held in station, one off each side (staged: their own places are far astern). */
function formation() {
  [[-17, 3, 6], [19, 1, 15]].forEach((p, i) => {
    const w = sim.wing[i].flight;
    w.position.set(...p).applyQuaternion(f.quaternion).add(f.position);
    w.quaternion.copy(f.quaternion);
    w.velocity.copy(f.velocity);
  });
}
/** A scene of `long` seconds; `eye(u)` seen clear of everything. */
function scene(long, words, set, fly, eye, look, fov = 58) {
  return { seconds: long, words, set() { seconds = long; t0 = 0; set(); }, fly, eye: (u) => clear(eye(u)), at: look, fov };
}
/** You along `path` as the scene goes. */
const along = (u) => { ride(path, u * seconds); clear(f.position, 1, 'your ship'); };
const reactor = (i = 0) => yards[i].e.flight.position.clone();
const off = (p, x, y, z) => p.clone().add(v(x, y, z));
const gunsMid = (i = 0) => yards[i].guns.reduce((m, g) => m.add(g.flight.position), v(0, 0, 0)).multiplyScalar(1 / yards[i].guns.length);
/** Which side of yard `i` (±1 along the row) the reactor's films look from: the one with the more room. */
const sideOf = (i = 0) => (shore.hulls.some((h) => !h.inland && h.pos[2] > reactor(i).z + 40 && h.pos[2] < reactor(i).z + 260) ? -1 : 1);
/** Shot `i`'s reactor dead at once. */
function fell(i) {
  const { e } = yards[i];
  sim.projectiles.spawn({ pos: off(e.flight.position, 0, e.radius + 5, 0), vel: v(0, -420, 0), damage: 1e7, owner: 'player', life: 1, radius: 0.6 });
  for (let k = 0; k < 30 && e.alive; k++) sw.advance(1 / 60);
  if (e.alive) throw new Error('the reactor stands');
}
/** Your guns on reactor `i`, from `from` to `to` (from it), its hull so little that it breaks about `share` through. */
function dive(i, from, to, hull) {
  const e = yards[i].e;
  mark = { e, a: off(reactor(i), ...from), b: off(reactor(i), ...to) };
  e.dmg.hull = e.dmg.hullMax = hull;
  e.dmg.shield = 0;
}
function diving(u) {
  const c = mark.e.flight.position, k = Math.min(1, u / 0.82), p = mark.a.clone().lerp(mark.b, k);
  f.position.copy(p);
  f.velocity.copy(mark.b).sub(mark.a).multiplyScalar(1 / (seconds * 0.82));
  if (mark.e.alive) point(c); else { point(off(p, 100, 45, 0)); f.position.y += (u - 0.5) * 30; }
  f.throttle = 0.5;
  sw.input.fire = mark.e.alive && u > 0.06;
  calm();
}
/** Rogues sent till `count` of them set out from inside the open hull; those by other ways are taken back (all out of sight as they go). */
function fromHull() {
  const [a, b] = shore.through.map(at), inside = (p) => Math.abs(p.x - a.x) < 60 && Math.abs(p.z - (a.z + b.z) / 2) < Math.abs(b.z - a.z) / 2 && p.y < 130;
  for (let i = 0; i < 40; i++) {
    const had = new Set(sim.enemies);
    if (!sim.shoreWaves.send('gunboat', 2)) continue;
    const fresh = sim.enemies.filter((e) => !had.has(e));
    if (inside(fresh[0].flight.position)) return fresh;
    for (const e of fresh) { e.alive = false; e.flight.position.set(0, -4000, 0); }
    sw.advance(1 / 60);
  }
  throw new Error('nobody came from the hull');
}
const flying = () => sim.enemies.filter((e) => e.alive && !e.grounded && !e.friendly);
const middle = (list) => list.reduce((m, e) => m.add(e.flight.position), v(0, 0, 0)).multiplyScalar(1 / Math.max(1, list.length));

export const SCENES = (opts) => {
  SEED = Number(opts.seed) || SEED;
  return {
    come: scene(8, 'Dawn on the Breaking Shore', () => {
      enter();
      const x = shore.edge(0);
      settle(curve([v(x + 560, 105, 460), v(x + 340, 90, 300), v(x + 140, 85, 150)], 8), { wing: true });
    }, (u) => { along(u); formation(); calm(); }, () => tail(46, 15), () => ahead(70).add(v(0, -3, 0))),

    guns: scene(6, 'Stolen guns on a hull’s back', () => {
      enter();
      const m = gunsMid(), ways = [1, -1].flatMap((s) => [150, 175, 130, 200].flatMap((z) => [70, 90, 115].map((up) => ({
        s, way: curve([off(m, 170, up, z * s), off(m, 40, up - 8, (z - 25) * s), off(m, -90, up, z * s)], 6),
      }))));
      const pick = first(ways, (w) => open(w.way, 6, 10) && open((t) => off(w.way(t), 12, 9, 30 * w.s), 6, 4), 'way past her guns');
      mark = pick.s;
      settle(pick.way, { lead: 3 });
    }, (u) => { along(u); calm(); }, () => off(f.position, 12, 9, 30 * mark), () => f.position.clone().lerp(gunsMid(), 0.7), 50),

    cover: scene(5, 'Keep her hull between you and them', () => {
      enter();
      const m = gunsMid(), ways = [1, -1].flatMap((s) => [62, 70, 80, 92, 106].flatMap((z) => [16, 24, 34].map((up) => {
        const y = Math.max(shore.land(m.x, m.z + z * s), 0) + up;
        return { s, way: curve([v(m.x + 130, y + 6, m.z + (z + 6) * s), v(m.x, y, m.z + z * s), v(m.x - 130, y + 4, m.z + (z + 6) * s)], 5) };
      })));
      const eyeAt = (way, s, t) => way(t).add(v(34, 12, 22 * s));
      const pick = first(ways, (w) => open(w.way, 5, 6) && open((t) => eyeAt(w.way, w.s, t), 5, 4), 'way along her side');
      mark = pick.s;
      settle(pick.way, { lead: 2 });
    }, (u) => { along(u); calm(); }, () => f.position.clone().add(v(34, 12, 22 * mark)), () => f.position.clone().add(v(-18, 5, -12 * mark)), 64),

    reactor: scene(8, 'Her own reactor feeds them', () => {
      enter(false);
      const s = sideOf();
      dive(0, [-270, 100, 120 * s], [-75, 30, 40 * s], 420);
    }, diving, () => clearTail(), () => reactor().add(v(0, 8, 0)), 55),

    die: scene(5.5, 'Break it: her guns die', () => {
      enter(false);
      fell(0);
      mark = gunsMid();
      span = Math.max(...yards[0].plan.seats.slice(0, yards[0].guns.length).map((q) => at(q.pos).distanceTo(mark))) * 0.85 + 50;
      f.position.set(mark.x, 600, mark.z);
    }, () => { f.velocity.set(0, 0, 0); calm(); }, (u) => off(mark, (-0.45 + 0.15 * u) * span, 0.6 * span, (1.05 - 0.12 * u) * span * sideOf()), () => off(mark, -4, -6, 0), 54),

    hung: scene(3.5, 'and hang on their chains', () => {
      enter(false);
      fell(0);
      for (let t = 0; t < 8; t += 0.1) { f.position.set(0, 700, 0); f.velocity.set(0, 0, 0); calm(); sw.advance(0.1); }
      const seat = yards[0].plan.seats[0], end = at(seat.hang.at(-1));
      mark = { end, s: Math.sign(end.z - seat.pos[2]) };
    }, () => { f.velocity.set(0, 0, 0); calm(); }, (u) => off(mark.end, -70 + 30 * u, 26, (72 - 8 * u) * mark.s), () => off(mark.end, 0, 6, 0), 50),

    out: scene(4.5, 'Rogues out of the open hull', () => {
      enter(false);
      const [a, b] = shore.through.map(at), dir = b.clone().sub(a).normalize();
      f.position.copy(b).addScaledVector(dir, 420).add(v(420, 150, 0));
      f.velocity.set(0, 0, 0);
      const them = fromHull(), from = them[0].flight.position.z, way = from > (a.z + b.z) / 2 ? 1 : -1;
      mark = { mouth: way > 0 ? (a.z > b.z ? a : b) : (a.z > b.z ? b : a), way, them };
      const eyes = [34, 24, 45, -24, -40, 60].flatMap((x) => [70, 60, 90, 120, 150].flatMap((z) => [10, 22, 40].map((y) => (u) => off(mark.mouth, x * (1 - 0.2 * u), y, (z - 15 * u) * mark.way))));
      mark.eye = first(eyes, (eye) => open(eye, 1, 5), 'place to see the mouth from');
      f.position.copy(mark.mouth).add(v(130, 45, 240 * way));
      point(mark.mouth);
      for (let k = 0; k < 600 && Math.abs(middle(them).z - mark.mouth.z) > 170; k++) { f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      mark.look = mark.mouth.clone();
    }, () => { f.velocity.set(0, 0, 0); }, (u) => mark.eye(u), () => outLook(), 55),

    through: scene(6, 'and you, straight through her', () => {
      enter();
      const [a, b] = shore.through.map(at), dir = b.clone().sub(a).normalize(), speed = (a.distanceTo(b) + 150) / 6;
      settle((t) => a.clone().addScaledVector(dir, speed * t - 60), { lead: 1 });
    }, (u) => { along(u); calm(); }, () => tail(17, 3), () => ahead(45), 70),

    last: scene(7.5, 'One yard left: all of them, over the sea', () => {
      enter();
      for (let i = 1; i < yards.length; i++) fell(i);
      const x = shore.edge(0) + 520;
      const way = curve([v(x + 40, 90, 420), v(x, 85, 200), v(x - 20, 90, -60)], 7.5);
      // Held where the scene begins till the last wave is on its way in; then you and your wing come to it.
      for (let i = 0; i < 1800 && !flying().some((e) => e.flight.position.distanceTo(way(0)) < 700); i++) { f.position.copy(way(0)); f.velocity.set(0, 0, 0); sw.advance(1 / 30); }
      settle(way, { lead: 3, wing: true, foes: true });
      if (!flying().length) throw new Error('no last wave');
    }, (u) => {
      along(u * 0.6);
      formation();
      const e = flying().reduce((m, o) => (!m || o.flight.position.distanceTo(f.position) < m.flight.position.distanceTo(f.position) ? o : m), null);
      if (e && u > 0.25) { point(e.flight.position); sw.input.fire = true; } else sw.input.fire = false;
      mark = flying();
    }, () => { const n = near(); return f.position.clone().addScaledVector(n.clone().sub(f.position).normalize(), -34).add(v(0, 12, 0)); }, () => f.position.clone().lerp(near(), 0.5), 60),

    broken: scene(5.5, 'The last yard broken', () => {
      enter();
      for (let i = 1; i < yards.length; i++) fell(i);
      for (let t = 0; t < 4; t += 0.1) { f.position.set(0, 700, 0); f.velocity.set(0, 0, 0); calm(); sw.advance(0.1); }
      const s = sideOf(0);
      dive(0, [-230, 90, -100 * s], [-90, 40, -45 * s], 90);
    }, (u) => diving(u * 1.6), (u) => off(reactor(), -125 - 45 * u, 62 + 30 * u, (125 + 25 * u) * sideOf()), () => reactor().add(v(45, 20, 0)), 56),
  };
};

/** The mouth and the ships coming out of it, the eye going with them a little way past it and no farther. */
function outLook() {
  const m = middle(mark.them.filter((e) => e.alive));
  if (m.distanceTo(mark.mouth) < 125) mark.look.copy(mark.mouth).lerp(m, 0.75);
  return mark.look.clone();
}
/** The eye behind and above you on a dive, looking past you. */
function clearTail() {
  const way = mark.b.clone().sub(mark.a).normalize();
  return (mark.e.alive ? f.position.clone() : mark.b.clone()).addScaledVector(way, -34).add(v(0, 13, 0));
}
/** The nearest of the last wave (your nose's way where none is left). */
function near() {
  const list = flying();
  if (!list.length) return ahead(80);
  return list.reduce((m, o) => (!m || o.flight.position.distanceTo(f.position) < m.distanceTo(f.position) ? o.flight.position : m), null).clone();
}
