// The rogues at work (sim/roguegangs.js), from your seat: slowly in on a wreck, cutters on a cut, the crane lowering a
// plate to the hauler, the tugs with their ring and a pass among them that they let be, a shot at the cutters that turns
// them on you, and a wave out from behind the wrecks. A scene throws if a gang minds you where it should not.
//
//   npm run film -- rogue-gangs <out> --sound --mb 11 [--seed 3]
import { engage, f, inShip, nose, point, sector, sim, steer, sw, taken, v } from '../kit.js';

const at = (a) => v(a[0], a[1], a[2]);
let SEED = 3;
let way = null, mark = null;

/** The space laid out from `SEED`, the gangs at work, no wave till a scene calls one. */
function enter() {
  inShip('wayfarer', { side: 'compact' });
  sector(6);
  sw.rogueSpace(SEED);
  taken();
  sim.phaseTimer = Infinity;
  wait(1);
}
const crew = (kind) => sim.gangs.crews.find((g) => g.kind === kind);
/** The gangs' ships still at peace. */
const working = () => sim.gangs.crews.filter((g) => g.state === 'work').flatMap((g) => g.ships.filter((s) => s.alive));
const atPeace = () => { const g = sim.gangs.crews.find((c) => c.state !== 'work'); if (g) throw new Error(`the ${g.kind} mind you`); };
/** `seconds` on, your ship held still where it is (it would fly on among the gangs). */
function wait(seconds) {
  const here = f.position.clone();
  for (let t = 0; t < seconds; t += 0.1) { f.position.copy(here); f.velocity.set(0, 0, 0); f.throttle = 0; sw.advance(0.1); }
}
/** How far `p` is from the nearest thing solid. */
function room(p) {
  let least = Infinity;
  for (const s of sim.greatPieces) for (const b of s.spheres) least = Math.min(least, p.distanceTo(b.pos) - b.radius);
  for (const a of sim.asteroids) if (a.alive !== false) least = Math.min(least, p.distanceTo(a.pos) - a.radius);
  least = Math.min(least, p.distanceTo(sim.gangs.bulk.flight.position) - sim.gangs.bulk.radius);
  return least;
}
/** Whether the line from `a` to `b` keeps `wide` of everything solid and `off` of everybody at work, your eye behind it too. */
function open(a, b, wide, off) {
  const back = a.clone().sub(b).normalize().multiplyScalar(30);
  if (room(a.clone().add(back)) < wide) return false;
  const gangs = off ? working() : [], p = v(0, 0, 0);
  for (let i = 0; i <= 40; i++) {
    p.copy(a).lerp(b, i / 40);
    if (room(p) < wide || gangs.some((s) => s.flight.position.distanceTo(p) - s.radius < off)) return false;
  }
  return true;
}
/** The first of the ways `make` gives, over directions all round (level ones first), that is open. */
const around = (make, wide, off) => {
  for (const high of [0.25, 0, 0.5, -0.3, 0.8, -0.7]) for (let k = 0; k < 36; k++) {
    const dir = v(Math.cos(k * Math.PI / 18), high, Math.sin(k * Math.PI / 18)).normalize(), [a, b] = make(dir);
    if (open(a, b, wide, off)) return { a, b };
  }
  throw new Error('no open way');
};
/** Your ship at `p`, its nose on `to`, going `speed`. */
function put(p, to, speed) {
  f.position.copy(p);
  f.velocity.copy(to).sub(p).normalize().multiplyScalar(speed);
  f.throttle = 0.5;
  sw.input.fire = false;
  point(to);
}
/** Along `way` over `seconds`, at one speed, the nose on `look()`. */
const glide = (seconds, look) => (u) => put(way.a.clone().lerp(way.b, u), look(u), way.a.distanceTo(way.b) / seconds);
const scene = (seconds, set, fly) => ({ seconds, seat: true, set, fly });
/** Between the watched cutter's nose and its cut. */
const cutLook = () => mark.j.beam.to.clone().lerp(mark.j.beam.from, 0.6);
/** A scene seen from `eye(u)` looking at `look()`, not from your seat. */
const outside = (seconds, set, eye, look, fov) => ({ seconds, set, eye, at: look, fov, fly: () => { f.velocity.set(0, 0, 0); atPeace(); } });
/** Your ship left at `p`, facing `to`. */
function held(p, to) {
  put(p, to, 0);
  f.throttle = 0;
}
const nearest = (list) => list.reduce((m, o) => (!m || o.flight.position.distanceTo(f.position) < m.flight.position.distanceTo(f.position) ? o : m), null);
const foes = () => sim.enemies.filter((e) => e.alive && !e.friendly);

const tugsAt = () => sim.gangs.tugs[0].flight.position.clone().add(sim.gangs.tugs[1].flight.position).multiplyScalar(0.5);
/** Whether nothing solid stands between `p` and the cut at `c`. */
function seen(p, c) {
  const q = v(0, 0, 0), short = 1 - 14 / p.distanceTo(c);
  for (let i = 0; i <= 40; i++) if (room(q.copy(p).lerp(c, (i / 40) * short)) < 2) return false;
  return true;
}
/** A cutter's cut in plain sight from square to its beam: sets `way`, the glide in on it, and returns its gang and job. */
function watched() {
  for (const g of sim.gangs.crews.filter((c) => c.kind === 'cutters')) for (const j of g.jobs) {
    const c = j.beam.to.clone(), along = c.clone().sub(j.beam.from).normalize(), u = along.clone().cross(v(0, 1, 0)).normalize(), w = along.clone().cross(u);
    for (let k = 0; k < 24; k++) for (const back of [0.35, 0.7, 0]) {
      const d = u.clone().multiplyScalar(Math.cos(k * Math.PI / 12)).addScaledVector(w, Math.sin(k * Math.PI / 12)).addScaledVector(along, -back).normalize();
      const side = v(0, 1, 0).cross(d).normalize(), a = c.clone().addScaledVector(d, 165).addScaledVector(side, -35), b = c.clone().addScaledVector(d, 132).addScaledVector(side, 18);
      if (!open(a, b, 12, 126) || !seen(a, c) || !seen(b, c)) continue;
      way = { a, b };
      return { g, j };
    }
  }
  throw new Error('no cut to be watched');
}

export const SCENES = (opts) => {
  SEED = Number(opts.seed) || SEED;
  return {
    approach: scene(9, () => {
      enter();
      const pieces = sim.plan.litter.ships.filter((s) => s.kind !== 'wreck').flatMap((s) => s.pieces).sort((p, q) => q.reach - p.reach);
      for (const piece of pieces) {
        const c = at(piece.pos);
        try {
          way = around((d) => [c.clone().addScaledVector(d, piece.reach + 480), c.clone().addScaledVector(d, piece.reach + 70)], 25, 140);
        } catch { continue; }
        mark = c;
        return;
      }
      throw new Error('no wreck to come in on');
    }, (u) => { glide(9, () => mark)(u); atPeace(); }),
    // From outside and close, your ship held behind the eye, too far off to be minded and near enough to hear them.
    cutters: outside(8, () => {
      enter();
      wait(4);
      mark = watched();
      held(way.a.clone().sub(mark.j.beam.to).setLength(165).add(mark.j.beam.to), mark.j.beam.to);
    }, (u) => cutLook().add(way.a.clone().lerp(way.b, u).sub(mark.j.beam.to).setLength(62 - 14 * u)), () => cutLook(), 48),
    crane: outside(9, () => {
      enter();
      wait(17 - (sim.time % 17)); // the hook at the top of its round
      const w = sim.plan.litter.work, c = at(w.hauler.at), along = at(w.hauler.out).sub(c).normalize(), side = c.clone().sub(at(w.crane.pos));
      side.y = 0;
      side.addScaledVector(along, -side.dot(along)).normalize();
      const from = (out, on, up) => c.clone().addScaledVector(side, out).addScaledVector(along, on).add(v(0, up, 0));
      way = { a: from(230, 400, 150), b: from(170, 290, 120) };
      mark = c.clone().add(v(0, 85, 0));
      held(from(330, 560, 200), c);
    }, (u) => way.a.clone().lerp(way.b, u), () => mark, 50),
    tugs: outside(7, () => {
      enter();
      const ring = sim.gangs.ring, side = ring.dir.clone().cross(v(0, 1, 0)).normalize(), c = tugsAt();
      let k = 1;
      if (!open(c.clone().addScaledVector(side, 180), c, 12, 0)) k = -1;
      way = { a: side.clone().multiplyScalar(105 * k).addScaledVector(ring.dir, 75).add(v(0, 30, 0)), b: side.clone().multiplyScalar(70 * k).addScaledVector(ring.dir, 25).add(v(0, 16, 0)) };
      held(c.clone().addScaledVector(side, 185 * k).addScaledVector(ring.dir, 40), c);
    }, (u) => tugsAt().add(way.a.clone().lerp(way.b, u)), () => tugsAt().addScaledVector(sim.gangs.ring.dir, -30), 50),
    pass: scene(4.5, () => {
      enter();
      const ring = sim.gangs.ring, d = ring.dir.clone(), side = d.clone().cross(v(0, 1, 0)).normalize(), up = side.clone().cross(d);
      for (let k = 0; k < 24; k++) {
        const out = up.clone().multiplyScalar(Math.cos(k * Math.PI / 12)).addScaledVector(side, Math.sin(k * Math.PI / 12)).multiplyScalar(76);
        const meet = ring.pos.clone().addScaledVector(d, 75).add(out);
        way = { a: meet.clone().addScaledVector(d, 480), b: meet.clone().addScaledVector(d, -240) };
        if (open(way.a, way.b, 16, 0)) return;
      }
      throw new Error('no way among the tugs');
    }, (u) => {
      const ease = Math.min(1, Math.max(0, (u - 0.45) / 0.4));
      glide(4.5, () => tugsAt().lerp(way.b, ease * ease * (3 - 2 * ease)))(u);
      atPeace();
    }),
    stir: scene(9, () => {
      enter();
      wait(4);
      mark = watched();
    }, (u) => {
      const t = u * 9, e = nearest(mark.g.ships.filter((s) => s.alive));
      if (!e) { sw.input.fire = false; return; }
      if (mark.g.state === 'work') {
        put(way.a.clone().lerp(way.b, Math.min(1, t / 6)), t < 1.5 ? mark.j.beam.to : e.flight.position, 16);
        sw.input.fire = t > 2;
      } else engage(e);
    }),
    wave: scene(13.5, () => {
      enter();
      const wreck = at(sim.plan.litter.ships.find((s) => s.kind === 'wreck').pieces[0].pos), spot = f.position.clone().lerp(wreck, 0.3);
      for (let i = 0; i < 40 && room(spot) < 70; i++) spot.y += 15;
      put(spot, wreck, 40);
      sim.phaseTimer = 0;
      for (let i = 0; i < 100 && !foes().some((e) => !e.gang); i++) wait(0.1);
      const first = nearest(foes());
      if (!first) throw new Error('no wave came');
      point(first.flight.position);
    }, () => {
      const e = nearest(foes());
      const probe = f.position.clone().addScaledVector(nose(), 55);
      if (room(probe) < 14) { steer(probe.add(v(0, 70, 0)), 0.12); f.throttle = 0.3; sw.input.fire = false; } else if (e) engage(e); else sw.input.fire = false;
    }),
  };
};
