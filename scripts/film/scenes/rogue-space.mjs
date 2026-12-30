// The rogues' space (Tab+Home), from your seat: in with the field ahead, along a stripped hull, through a thick place's
// rings, a wave met among the wrecks, loose scrap and a tank shot apart, and a last look over it all to the world's edge.
//
//   npm run film -- rogue-space <out> --sound --mb 11 [--seed 11]
import { engage, f, inShip, nose, point, run, sector, sim, steer, sw, taken, v } from '../kit.js';

const at = (a) => v(a[0], a[1], a[2]);
const eased = (u) => u * u * (3 - 2 * u);
let SEED = 11;
let balls = [], way = null, mark = null;

/** The space laid out from `SEED`, nobody in it until a scene calls a wave. */
function enter() {
  inShip('wayfarer', { side: 'compact' });
  sector(9);
  sw.rogueSpace(SEED);
  taken();
  run(1);
  sim.phaseTimer = Infinity;
  for (const e of sim.enemies) if (!e.friendly) e.alive = false;
  balls = sim.greatPieces.flatMap((p) => p.spheres);
}
/** How far `p` is from the nearest thing solid. */
function room(p) {
  let least = Infinity;
  for (const s of balls) least = Math.min(least, p.distanceTo(s.pos) - s.radius);
  for (const a of sim.asteroids) if (a.alive !== false) least = Math.min(least, p.distanceTo(a.pos) - a.radius);
  return least;
}
/** Your ship at `p`, its nose on `to`, going `speed`. */
function put(p, to, speed) {
  f.position.copy(p);
  const d = to.clone().sub(p).normalize();
  f.velocity.copy(d).multiplyScalar(speed);
  f.throttle = 0.5;
  sw.input.fire = false;
  point(to);
}
/** From `a` to `b` in a scene of `seconds`, the nose held on `look(u)`. */
const glide = (a, b, seconds, look) => (u) => put(a().lerp(b(), u), look(u), a().distanceTo(b()) / seconds);
/** Out of the way of what is just ahead. */
function shy() {
  const probe = f.position.clone().addScaledVector(nose(), 55);
  if (room(probe) > 14) return false;
  let worst = null, least = Infinity;
  for (const s of balls) { const d = probe.distanceTo(s.pos) - s.radius; if (d < least) { least = d; worst = s; } }
  if (!worst) return false;
  steer(probe.clone().addScaledVector(probe.clone().sub(worst.pos).normalize(), 80), 0.12);
  return true;
}

/** The way along a thin ship's side that comes nearest its plating and still touches nothing. */
function alongside() {
  let best = null;
  for (const ship of sim.plan.litter.ships.filter((s) => s.kind !== 'thick' && s.kind !== 'wreck')) {
    const first = at(ship.pieces[0].pos), last = at(ship.pieces.at(-1).pos), line = last.clone().sub(first).normalize();
    const side = v(0, 1, 0).cross(line).normalize(), up = line.clone().cross(side);
    for (const from of [first, last]) {
      const to = from === first ? last : first, d = to.clone().sub(from).normalize();
      for (let k = 0; k < 12; k++) for (let off = 40; off <= 130; off += 6) {
        const out = side.clone().multiplyScalar(Math.cos(k / 2 * Math.PI / 3) * off).addScaledVector(up, Math.sin(k / 2 * Math.PI / 3) * off);
        const a = from.clone().addScaledVector(d, -110).add(out), b = to.clone().addScaledVector(d, 40).add(out);
        let least = Infinity;
        for (let i = 0; i <= 30; i++) least = Math.min(least, room(a.clone().lerp(b, i / 30)));
        const score = off + (out.y < 0 ? 15 : 0);
        if (least > 14 && (!best || score < best.score)) best = { score, a, b, out };
      }
    }
  }
  if (!best) throw new Error('no way alongside');
  return best;
}

/** A tank in open view, with the most loose things round it, and where to look at it from (your seat's eye clear too). */
function tankShot() {
  const things = sim.asteroids.filter((r) => r.litter), company = (a) => things.filter((o) => o.pos.distanceTo(a.pos) < 90).length;
  for (const a of things.filter((r) => r.litter.kind === 'tank').sort((p, q) => company(q) - company(p))) {
    for (let k = 0; k < 48; k++) {
      const turn = k * Math.PI / 12, out = v(Math.cos(turn), k < 24 ? 0.25 : 0.7, Math.sin(turn)).normalize(), from = a.pos.clone().addScaledVector(out, 130);
      let clear = room(from.clone().addScaledVector(out, 35).add(v(0, 10, 0))) > 25;
      for (let i = 0; i < 8; i++) clear &&= room(from.clone().lerp(a.pos, i / 10)) > 18;
      if (clear) return { tank: a, from };
    }
  }
  throw new Error('no tank to be seen');
}
const loose = () => sim.asteroids.filter((a) => a.litter && a.alive !== false && a.litter.kind !== 'tank');
const nearest = (list, p) => list.reduce((m, o) => (!m || o.pos.distanceTo(p) < m.pos.distanceTo(p) ? o : m), null);
const foes = () => sim.enemies.filter((e) => e.alive && !e.friendly);
const scene = (seconds, set, fly) => ({ seconds, seat: true, set, fly });

export const SCENES = (opts) => {
  SEED = Number(opts.seed) || SEED;
  return {
    arrive: scene(9, () => {
      enter();
      const home = f.position.clone(), d = at(sim.plan.litter.lane[1]).sub(at(sim.plan.litter.lane[0])).normalize();
      mark = { home, d };
    }, (u) => {
      const p = mark.home.clone().addScaledVector(mark.d, 470 * u);
      put(p, p.clone().addScaledVector(mark.d, 400).add(v(0, -45, 0)), 52);
    }),
    hull: scene(9, () => { enter(); way = alongside(); }, (u) => {
      const p = way.a.clone().lerp(way.b, u), d = way.b.clone().sub(way.a).normalize();
      put(p, p.clone().addScaledVector(d, 150).addScaledVector(way.out, -0.6), way.a.distanceTo(way.b) / 9);
    }),
    through: scene(9, () => {
      enter();
      const [a, b] = sim.plan.litter.ships.find((s) => s.through).through.map(at), d = b.clone().sub(a).normalize();
      way = { a: a.addScaledVector(d, -100), b: b.addScaledVector(d, 70) };
    }, (u) => {
      const p = way.a.clone().lerp(way.b, u), d = way.b.clone().sub(way.a).normalize();
      put(p, p.clone().addScaledVector(d, 200), way.a.distanceTo(way.b) / 9);
    }),
    fight: scene(15, () => {
      enter();
      const wreck = at(sim.plan.litter.ships.find((s) => s.kind === 'wreck').pieces[0].pos), home = f.position.clone();
      let spot = home.clone().lerp(wreck, 0.6);
      for (let i = 0; i < 40 && room(spot) < 70; i++) spot.y += 15;
      put(spot, wreck, 45);
      sim.phaseTimer = 0;
      for (let i = 0; i < 80 && !foes().some((e) => e.flight.position.distanceTo(f.position) < 320); i++) run(0.1);
    }, () => {
      const e = foes().reduce((m, o) => (!m || o.flight.position.distanceTo(f.position) < m.flight.position.distanceTo(f.position) ? o : m), null);
      if (shy()) { sw.input.fire = false; f.throttle = 0.3; } else if (e) engage(e); else sw.input.fire = false;
    }),
    scrap: scene(8, () => {
      enter();
      const shot = tankShot();
      mark = shot;
      put(shot.from, shot.tank.pos.clone(), 14);
    }, (u) => {
      const t = u * 8;
      f.throttle = 0.12;
      const target = mark.tank.alive !== false && t < 6 ? mark.tank : nearest(loose().filter((a) => a.pos.clone().sub(f.position).normalize().dot(nose()) > 0.5 && a.pos.distanceTo(f.position) < 300), f.position);
      if (!target) { sw.input.fire = false; return; }
      steer(target.pos, 0.3);
      sw.input.fire = t > 1.8 && nose().angleTo(target.pos.clone().sub(f.position)) < 0.05;
    }),
    last: scene(7, () => {
      enter();
      const [a, b] = sim.plan.litter.lane.map(at), d = b.clone().sub(a).normalize();
      way = { a: v(-620, 330, 620), b: v(-520, 360, 760), d };
    }, (u) => {
      const p = way.a.clone().lerp(way.b, u);
      put(p, v(150, -40, -500).lerp(v(-250, 60, -900), eased(u)), 0);
    }),
  };
};
