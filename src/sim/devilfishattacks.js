// What the Devilfish's ten attacks are, and what they do in the world (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §3).
// Which it takes and how it flies them is devilfishmind.js's; the world steps `stepRay` once its body stands where it will be
// drawn, so all it fires leaves the gun, the horn or the eye you see it leave. Nothing here leaves its body but its fire.
//
// An attack is `ai.act`: { what, who (the ship it is for), mode ('set': getting into place; 'tell': its warning; 'do'), t (seconds
// into that), side, ghost (from its `fix` on: where its mark will be if they fly on as they were) }. What outlives it: `ai.noose`, `ai.salvo` (its missiles), `ai.spit` (its small guns), and `ai.over`, a volley whose last shots go as the next begins.
import { Quaternion, Vector3 } from 'three';
import { GUNS, STUDS, PORTS, WINGTIP, EYE, placeOf, sideName } from '../gen/warships/devilfishrig.js';
import { segmentSphereHit } from './collision.js';

const DEG = Math.PI / 180;
/** Where a horn's beam leaves it: near its point, on its outer length (the right one's). */
const HORN_MUZZLE = Object.freeze([2.42, 0.04, -16.6]);
/**
 * Each attack: `stage` it comes from, `tell` seconds of warning, `does` seconds of the attack itself, `fix` seconds into the warning
 * where its mark was headed is taken, `straight`: …as if they flew straight on, `level`: …or on round as they turn, but no more steeply up or down; `up` whether you leave it over or under; `near`, `far` how far off it is begun, `face` how
 * nearly ahead of it its mark must be (radians); `least`: …once it has tried for a while; `room`: how much farther out it goes, to come about in; `holds`: it is a shape, for which it slips by its mark, its face to them, about so far off; `again`: seconds into it at which their mark is taken afresh, for the next of its volleys; `follows`: …and its aim goes after them all the while, so fast (units a second); `trails`: it flies on for its next this long before its last shots are out; `body`: it is its own body that hits you; `snaps`: how many times its horns may shut, one after another, while they shut on nobody (a range: no more than three), and how fast (units a second) its aim `chases` them from the second on; `stands`: how far off them it is as they shut, and between: nearer, whoever leaves flies into its horns; `comes`: how fast it comes at them for it, at most, over what they fly; `looks`: how near their nose it is before its sign begins, where that is nearer than for the others; and what it does.
 */
export const RAY = Object.freeze({
  ripple: { stage: 1, tell: 0.9, does: 1.15, fix: 0.8, again: [1.5], follows: 40, level: true, up: true, near: 420, far: 760, face: 0.6, holds: 470, trails: 0.7, step: 0.075, gap: 0.1, shots: 7, lane: 34, aside: 30, speed: 480, reach: 900, damage: 11, second: 1.6 },
  drill: { stage: 1, tell: 1.3, does: 2.4, fix: 0.6, up: false, near: 570, least: 540, far: 1250, room: 120, face: 0.45, ends: 420, passes: 280, every: 0.05, guns: 3, apart: 30, speed: 430, reach: 1300, damage: 15, radius: 5, spin: 120 * DEG, aside: 60, drift: 60 },
  horns: { body: true, stage: 1, tell: 1.3, does: 0.8, fix: 0.35, up: true, near: 430, far: 620, room: 30, face: 0.55, comes: 330, shuts: 0.3, half: 120, thick: 20, ahead: 180, stands: 170, joins: 0.08, burns: 0.7, damage: 62, shove: 60, snaps: [2, 3], chases: 50, hold: { grip: 12, squeeze: 12, beat: 0.5, lasts: 3, mate: 1.5, boost: 0.3, breaks: 60 } },
  lance: { stage: 1, tell: 1.5, does: 0.6, fix: 0.7, up: false, near: 120, far: 900, sees: 0.7, cone: 20 * DEG, width: 4.5, reach: 900, damage: 70, sweep: 15 * DEG, sweeps: 0.8 },
  whip: { stage: 1, tell: 1.2, does: 1.8, fix: 0.9, follows: 60, straight: true, up: true, near: 390, far: 760, face: 0.6, holds: 430, trails: 1.2, every: 0.03, beat: 5, bend: 70, high: 5, speed: 440, reach: 1000, damage: 15 },
  cross: { stage: 2, tell: 0.9, does: 2.2, fix: 0.65, again: [0.6, 1.6], follows: 45, straight: true, up: true, near: 395, far: 800, face: 0.6, holds: 435, trails: 0.1, walls: 3, apart: 1, hole: 48, rows: 2, late: 0.13, passes: 240, speed: 500, reach: 900, damage: 15 },
  breach: { body: true, stage: 2, tell: 1.6, does: 2, rises: 1.6, under: 620, half: 120, bare: 70, thick: 17, damage: 85, weak: 60, shove: 80 },
  noose: { stage: 2, tell: 1, does: 9, up: true, near: 420, far: 760, face: 0.6, holds: 460, radius: 230, flies: 300, pace: 620, high: 22, follows: 55, damage: 50, tight: 1.3, least: 1, thick: 3, clear: 10, dies: 0.35, quits: 4 },
  shears: { stage: 2, tell: 1, does: 1.7, fix: 0.35, follows: 40, up: true, near: 440, far: 850, face: 0.6, holds: 470, looks: 0.35, wide: 35 * DEG, past: 8 * DEG, shuts: 1.4, width: 4.5, reach: 900, damage: 70 },
  wrap: { body: true, stage: 2, tell: 2.6, does: 1.8, up: false, near: 560, least: 460, far: 1200, room: 40, face: 1.2, pace: 280, blind: 480, half: 200, prow: 30, inner: 90, over: 24, under: 32, mouth: 110, long: 130, damage: 130, opens: 3, passes: 1.2, takes: 1.5 },
});
/**
 * Its missiles, let go now and then whatever else it is at: `count` of them by its stage, one every `apart` seconds, from its wings by turns, `every` so many seconds (a range, by its stage) at whoever
 * is `near` to `far` off; and no more while `most` of its are flying. Like any other's they follow, are told by the usual warning, and are lost to flares, decoys and a shot.
 */
export const SEEKERS = { count: [2, 3, 4], every: [[18, 23], [17, 22], [12, 16]], first: 8, apart: 0.22, near: 220, far: 1000, most: 4, splay: 0.5, speed: 150, turnRate: 1.1, life: 8, damage: 6 };
/**
 * Its small guns, while it gets into place for its next: a burst of `shots`, one every `gap` seconds, every so many (at sector 4, and from 12 on), at whoever is `near` to `far` off and within `wide`
 * of its nose (radians), where they will be if they fly straight on, `strays` off that at most: to turn is to be out of it. None once its next sign has begun.
 */
export const SPIT = { shots: 3, gap: 0.12, every: [1.6, 0.9], near: 130, far: 700, wide: 2, strays: 8, speed: 460, reach: 800, damage: 4 };
/** The radius of what its guns fire. */
const BOLT = 3;

/** Whether its joints stand open after its great move: all that lands on its hull then does RAY.wrap.takes. */
export const jointsOpen = (ship) => ship.ai.open > 0;

/** Whether it is at whoever its body meets, itself: its horns, its breach or its great move is what hurts then, not the bump. Asked of it or of a part of it. */
export function bearsDown(host) {
  const { role, ai } = host.mount?.host ?? host;
  return role === 'devilfish' && (Boolean(ai.caught) || (ai.act?.mode === 'do' && RAY[ai.act.what].body === true));
}

const _a = new Vector3(), _b = new Vector3(), _dir = new Vector3(), _right = new Vector3(), _up = new Vector3(), _at = new Vector3(), _to = new Vector3(), _inv = new Vector3(), _q = new Quaternion();
const UP = new Vector3(0, 1, 0);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Point `p` of the drawing's right side that rides on joint `on`, on side `s` (1 right, -1 left), in the world, into `out`. */
function bodyPoint(ship, on, p, s, out) {
  return placeOf(s === 0 ? on : `${on} ${sideName(s)}`, _inv.set((s || 1) * p[0], p[1], p[2]), ship.ai.body, out).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
}
const eyePoint = (ship, out) => bodyPoint(ship, 'head', EYE, 0, out);
export const hornMuzzle = (ship, s, out) => bodyPoint(ship, 'fore', HORN_MUZZLE, s, out);
/** Lamp `i` along the inside of horn `s`. */
export const lampPoint = (ship, s, i, out) => bodyPoint(ship, STUDS[i].on, STUDS[i].at, s, out);
export const tipPoint = (ship, s, out) => bodyPoint(ship, 'tip', WINGTIP, s, out);
/** Gun `i` of side `s`'s wing (0 at its root). */
export const portPoint = (ship, s, i, out) => bodyPoint(ship, PORTS[i].on, PORTS[i].at, s, out);

const wingGone = (ship, s) => (s > 0 ? ship.ai.lost.wingR : ship.ai.lost.wingL);
const hornGone = (ship, s) => (s > 0 ? ship.ai.lost.hornR : ship.ai.lost.hornL);
/** How many of side `s`'s guns it still has: all, or but those on what is left of the wing. */
export const gunsOf = (ship, s) => (wingGone(ship, s) ? GUNS.findIndex(([on]) => on === 'mid') : GUNS.length);

/** Level across the way from `from` to `to`, into `out`: to the right of one who looks along it. */
function acrossTo(from, to, out) {
  out.copy(to).sub(from).cross(UP);
  return out.lengthSq() < 1 ? out.set(1, 0, 0) : out.normalize();
}

/** It reckons on a turn it sees dying away: down to a third of it this many seconds on. */
export const TURN_LASTS = 0.8;
/** Fire a bolt of `spec`'s from `from` to where `ghost`, flying on and turning as it does, will be when it is there, `offset` aside. */
function fireAt(ship, from, ghost, offset, spec, io) {
  let t = 0;
  for (let k = 0; k < 4; k++) t = _to.copy(ghost.position).add(offset).addScaledVector(ghost.velocity, t).addScaledVector(ghost.turn, TURN_LASTS * (t - TURN_LASTS * (1 - Math.exp(-t / TURN_LASTS)))).distanceTo(from) / spec.speed;
  io.bolt(ship, from, _dir.copy(_to).sub(from).normalize(), spec, spec.radius ?? BOLT);
}

const ATTACKS = {
  /** A wing's guns, root to tip, each down its own lane; the dark one's is left open, a step aside from you. */
  ripple(ship, act, dt, io) {
    const spec = RAY.ripple, volleys = act.twice ? 2 : 1;
    for (let v = 0; v < volleys; v++) {
      const t = act.t - v * spec.second, s = v ? -act.side : act.side, guns = gunsOf(ship, s), whole = guns === GUNS.length, dark = whole ? act.dark[v] : -1;
      if (t < 0 || t > spec.does + dt) continue;
      acrossTo(ship.flight.position, act.ghost.position, _right);
      for (let i = 0; i < guns; i++) {
        if (i === dark) continue;
        const was = act.t - dt - v * spec.second - i * spec.step, now = t - i * spec.step;
        for (let n = 0; n < spec.shots; n++) {
          const due = n * spec.gap;
          if (due > now || due <= was) continue;
          portPoint(ship, s, i, _at);
          if (n === 0) io.emit('gun', _at.clone(), act.who, { of: 'ripple' });
          // Its lanes lie as its guns do, root to tip, about the dark one; with no dark one, about you.
          _b.copy(_right).multiplyScalar(whole ? act.gap[v] * spec.aside + s * (i - dark) * spec.lane : s * (i - 1) * spec.lane);
          fireAt(ship, _at, act.ghost, _b, spec, io);
        }
      }
    }
  },

  /** Both wings' three outer guns as it rolls (what is left of a torn one, a single one): two lanes that turn round a middle beside you, and drift on. */
  drill(ship, act, dt, io) {
    const spec = RAY.drill, { ghost } = act;
    if (Math.floor(act.t / spec.every) === Math.floor((act.t - dt) / spec.every)) return;
    act.across ??= acrossTo(ship.flight.position, ghost.position, new Vector3()); // the way its middle drifts, whichever way it flies itself
    _right.copy(act.across).multiplyScalar(act.side * (spec.aside + spec.drift * act.t));
    const line = _up.copy(ghost.position).add(_right).sub(ship.flight.position).normalize();
    for (const s of [1, -1]) {
      const guns = gunsOf(ship, s), least = spec.aside + spec.drift * act.t; // as far off the middle as you are, if you stay: inside that is clear
      for (let n = 0; n < (guns < GUNS.length ? 1 : spec.guns); n++) {
        portPoint(ship, s, guns - (guns < GUNS.length ? 1 : spec.guns) + n, _at);
        _b.copy(_at).sub(ship.flight.position);
        _b.addScaledVector(line, -_b.dot(line)).setLength(least + n * spec.apart).add(_right);
        fireAt(ship, _at, ghost, _b, spec, io);
      }
    }
    if (Math.floor(act.t / 0.24) !== Math.floor((act.t - dt) / 0.24)) io.emit('gun', ship.flight.position.clone(), act.who, { of: 'drill' });
  },

  /** Its horns shut, and the lamps down the inside of them join across the gap, pair by pair from the root: whoever is in that web of light is burned and thrown on ahead; or kept. With a horn gone there is no web: the one left cuts across its own half. */
  horns(ship, act, dt, io) {
    const spec = RAY.horns, web = webOf(ship);
    if (act.t >= spec.shuts && !act.shut) {
      act.shut = true;
      io.emit('snap', _at.set(0, 0, -spec.ahead).applyQuaternion(ship.flight.quaternion).add(ship.flight.position).clone(), act.who);
    } else if (web === null || web.lit === 0 || web.k === 0) return;
    // All they sweep over as they shut is swept into it; shut, it is as wide as they stand apart.
    const lit = web?.lit ?? STUDS.length, deep = lit < STUDS.length ? -bodyFrame(ship, STUDS[lit - 1], _b).z : spec.ahead, shut = act.t > spec.shuts + dt;
    io.each((o) => {
      if (act.struck.has(o.id) || ship.ai.caught) return;
      const p = inFrame(ship, o.flight.position, _a), r = io.radius(o);
      if (Math.abs(p.y) > spec.thick + r || p.z < -deep - r || p.z > -20) return;
      if (hornGone(ship, p.x > 0 ? 1 : -1) && Math.abs(p.x) > r) return; // that half of its mouth is open
      if (Math.abs(p.x) > (shut ? gapAt(ship, p.z) : spec.half) + r) return;
      act.struck.add(o.id);
      if (act.holds) {
        ship.ai.caught = { who: o, t: 0, beat: 0, boost: 0, horns: hornsLeft(ship) };
        io.emit('held', o.flight.position.clone(), o);
        io.damage(o, spec.hold.grip, o.flight.position.clone(), noseBack(ship), ship);
        return;
      }
      io.shove(o, _dir.set(0, 0, -spec.shove).applyQuaternion(ship.flight.quaternion).clone());
      strike(ship, o, 'horns', spec.damage, io);
    });
  },

  /** The eye at the end of its tail: one beam down the line that stood still, or, late in the fight, swept once across it. */
  lance(ship, act, dt, io) {
    if (act.t - dt <= 0) io.emit('beam', eyePoint(ship, new Vector3()), act.who);
    act.struck ??= new Set();
    lanceLine(ship, act, _at, _to);
    burn(ship, act, 0, _at, _to, 'lance', io);
  },

  /** Its tail lashes from side to side, and its fire weaves over to you: a flat ribbon. */
  whip(ship, act, dt, io) {
    const spec = RAY.whip;
    if (Math.floor(act.t / spec.every) === Math.floor((act.t - dt) / spec.every)) return;
    eyePoint(ship, _at);
    acrossTo(_at, act.ghost.position, _right).multiplyScalar(spec.bend * whipSwing(act.t));
    for (const up of [spec.high, -spec.high]) fireAt(ship, _at, act.ghost, _b.copy(_right).addScaledVector(UP, up), spec, io);
    if (Math.floor(act.t / 0.15) !== Math.floor((act.t - dt) / 0.15)) io.emit('gun', _at.clone(), act.who, { of: 'whip' });
  },

  /** Each wing across to the far side of you: two walls that are one as they come to you, a hole every so far; the first lies level, the next stands upright, the last level again, each laid on you afresh. */
  cross(ship, act, dt, io) {
    const spec = RAY.cross;
    if (ship.flight.position.distanceTo(act.who.flight.position) < spec.passes) return; // passing by them already
    for (let wall = 0; wall < spec.walls; wall++) for (let row = 0; row < spec.rows; row++) {
      const due = wall * spec.apart + row * spec.late;
      if (due > act.t || due <= act.t - dt) continue;
      acrossTo(ship.flight.position, act.ghost.position, _right);
      if (wall % 2) _right.cross(_dir.copy(act.ghost.position).sub(ship.flight.position)).normalize(); // this one upright
      const on = ((wall ? -act.side : act.side) * spec.hole) / 2;
      for (const s of [1, -1]) {
        const guns = gunsOf(ship, s);
        for (let i = 0; i < guns; i++) {
          const lane = -s * (spec.hole / 2 + spec.hole * (guns - 1 - i)); // (its right is your left: it crosses over)
          portPoint(ship, s, i, _at);
          fireAt(ship, _at, act.ghost, _b.copy(_right).multiplyScalar(on + lane), spec, io);
        }
      }
      if (row === 0) io.emit('walls', ship.flight.position.clone(), act.who, { of: 'cross' });
    }
  },

  /** Up from under you, through the place its light marked. */
  breach(ship, act, dt, io) {
    const spec = RAY.breach, bare = ship.ai.lost.hornR && ship.ai.lost.hornL;
    act.struck ??= new Set();
    io.each((o) => {
      if (act.struck.has(o.id)) return;
      const p = inFrame(ship, o.flight.position, _a), r = io.radius(o);
      if (Math.abs(p.x) > (bare ? spec.bare : spec.half) + r || Math.abs(p.y) > spec.thick + r || p.z < -170 - r || p.z > 40) return;
      act.struck.add(o.id);
      io.shove(o, _dir.copy(ship.flight.velocity).normalize().multiplyScalar(spec.shove).clone());
      strike(ship, o, 'breach', bare ? spec.weak : spec.damage, io);
    });
  },

  noose() {}, // its fire is stepNoose's

  /** A beam from each horn, shutting on where you were headed, level. */
  shears(ship, act, dt, io) {
    if (act.t - dt <= 0) io.emit('cut', ship.flight.position.clone(), act.who);
    act.struck ??= new Set();
    for (const s of [1, -1]) {
      if (hornGone(ship, s)) continue;
      shearLine(ship, act, s, _at, _to);
      burn(ship, act, s, _at, _to, 'shears', io);
    }
  },

  /** On its side, its horns and its wings shut on the place it steers for as it goes by it. */
  wrap(ship, act, dt, io) {
    const spec = RAY.wrap;
    if (act.shut || (act.t < spec.does && _a.copy(act.place).sub(ship.flight.position).dot(_dir.copy(ship.flight.velocity).normalize()) > spec.mouth)) return;
    act.shut = true;
    ship.ai.open = spec.opens;
    io.emit('shut', ship.flight.position.clone(), act.who);
    io.each((o) => {
      const p = inFrame(ship, o.flight.position, _a), r = io.radius(o), s = p.x > 0 ? 1 : -1, far = Math.abs(p.x);
      if (far > spec.half + r || p.y > spec.over || p.y < -spec.under || Math.abs(p.z + spec.mouth) > spec.long) return;
      if (far > spec.inner ? wingGone(ship, s) : far > spec.prow && hornGone(ship, s)) return; // each one gone is a gap, but its body still comes
      strike(ship, o, 'wrap', spec.damage, io);
    });
  },
};

/** The lamp of its right horn (one of `STUDS`) as its body stands, in its own frame, into `out`. */
const bodyFrame = (ship, { on, at }, out) => placeOf(`${on} right`, _inv.fromArray(at), ship.ai.body, out);
/** Half the gap between its horns at `z` in its frame. */
function gapAt(ship, z) {
  let near = bodyFrame(ship, STUDS[0], _b).x, was = _b.z;
  for (let i = 1; i < STUDS.length; i++) {
    const x = bodyFrame(ship, STUDS[i], _b).x;
    if (_b.z <= z) return near + ((x - near) * clamp01((z - was) / (_b.z - was)));
    [near, was] = [x, _b.z];
  }
  return near;
}
const _web = { lit: 0, k: 0 };
/** The web between its two horns as they shut: how many pairs of lamps have joined (`lit`, from the root), and how bright (`k`); null with either horn gone, or at nothing with them. */
export function webOf({ ai: { act, caught, lost } }) {
  const spec = RAY.horns;
  if (lost.hornR || lost.hornL || (!caught && (act?.what !== 'horns' || act.mode !== 'do'))) return null;
  if (caught) Object.assign(_web, { lit: STUDS.length, k: 0.16 }); // (low: you look along it from inside)
  else Object.assign(_web, { lit: Math.ceil(STUDS.length * clamp01((act.t - spec.joins) / (spec.shuts - spec.joins))), k: 1 - clamp01((act.t - spec.burns) / 0.1) });
  return _web;
}

/** Whether point `p` lies in the web, or where it burns as they shut: from there one looks along it, all of it at once. */
export function inWeb(ship, p) {
  const spec = RAY.horns, { x, y, z } = inFrame(ship, p, _a);
  return Math.abs(x) < spec.half && Math.abs(y) < 2 * spec.thick && z < 0 && z > -spec.ahead - spec.thick;
}

const hornsLeft = (ship) => ship.parts.reduce((n, p) => n + (p.role === 'rayhorn' && p.alive ? p.dmg.hull : 0), 0);
const noseBack = (ship) => new Vector3(0, 0, 1).applyQuaternion(ship.flight.quaternion);
/** World point `p` in its own frame, into `out`. */
const inFrame = ({ flight }, p, out) => {
  out.copy(p).sub(flight.position);
  return out.applyQuaternion(_q.copy(flight.quaternion).conjugate());
};

/** Where its tail's line starts and ends as it stands, into `from` and `to`. */
export function lanceLine(ship, act, from, to) {
  const spec = RAY.lance;
  eyePoint(ship, from);
  _dir.copy(act.place).sub(from).normalize();
  if (act.sweeps && act.mode === 'do') turnLevel(_dir, act.side * spec.sweep * (0.5 - clamp01(act.t / spec.sweeps)));
  return to.copy(from).addScaledVector(_dir, spec.reach);
}
/** …and the beam's from horn `s`. */
export function shearLine(ship, act, s, from, to) {
  const spec = RAY.shears, u = act.mode === 'do' ? clamp01(act.t / spec.shuts) : 0;
  hornMuzzle(ship, s, from);
  _dir.copy(act.ghost.position).sub(from).normalize();
  turnLevel(_dir, -s * (spec.wide - (spec.wide + spec.past) * u));
  return to.copy(from).addScaledVector(_dir, spec.reach);
}
/** Unit `dir` turned `by` radians (to the left as it goes) in the plane that holds it and is level across it. */
function turnLevel(dir, by) {
  _right.copy(dir).cross(UP);
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  return dir.multiplyScalar(Math.cos(by)).addScaledVector(_right.normalize(), -Math.sin(by));
}
/** Where its tail has swung to, `t` into its lashing: -1 to 1. */
export const whipSwing = (t) => Math.sin(RAY.whip.beat * t);

/** It hits `o` with `what`, for `damage`. */
function strike(ship, o, what, damage, io) {
  io.emit('hit', o.flight.position.clone(), o, { of: what });
  io.damage(o, damage, o.flight.position.clone(), _dir.copy(ship.flight.position).sub(o.flight.position).normalize().clone(), ship);
}
/** Its beam (horn `side`'s, or its tail's, 0) from `from` to `to`, `width` in half, on whoever it meets, each once an attack. */
function burn(ship, act, side, from, to, what, io) {
  const { width, damage } = RAY[what];
  if (io.stopped(from, to, _b)) to.copy(_b);
  (act.stops ??= {})[side] = from.distanceTo(to); // how far it is drawn
  io.each((o) => {
    if (act.struck.has(o.id) || segmentSphereHit(from, to, o.flight.position, width + io.radius(o)) === null) return;
    act.struck.add(o.id);
    strike(ship, o, what, damage, io);
  });
}

/** Whoever its horns hold, a step on: carried between them till they boost, enough is shot off its horns, or it lets go. */
function stepHeld(ship, dt, io) {
  const { caught: held } = ship.ai, { who } = held, spec = RAY.horns.hold;
  held.t += dt;
  held.boost = who.flight.boosting ? held.boost + dt : 0;
  const free = held.boost > spec.boost || held.horns - hornsLeft(ship) >= spec.breaks || held.t > (io.you(who) ? spec.lasts : spec.mate);
  if (free || !who.alive || hornsLeft(ship) <= 0) {
    if (who.alive) io.emit('freed', who.flight.position.clone(), who);
    ship.ai.caught = null;
    return;
  }
  _at.set(0, -4, -145).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  who.flight.position.lerp(_at, Math.min(1, 10 * dt));
  who.flight.velocity.copy(ship.flight.velocity);
  held.beat += dt;
  if (held.beat < spec.beat) return;
  held.beat -= spec.beat;
  io.damage(who, spec.squeeze * spec.beat, null, null, ship);
}

/** Whether ship `o` is out of `noose`: over it, under it or past it, clear of its fire by a little. */
const outOf = (noose, o, r) => Math.abs(_a.copy(o.flight.position).sub(noose.at).y) > RAY.noose.high + r + RAY.noose.clear || Math.hypot(_a.x, _a.z) > noose.radius + r + RAY.noose.clear;

/** Its line of fire, a step on: drawn as it goes round, coming up or down after whoever it is for, then, closed, drawn tight; whoever it goes over is burned, once. It breaks off the moment they are out of it (or gone), and dies. */
function stepNoose(ship, dt, io) {
  const { noose } = ship.ai, spec = RAY.noose, { who } = noose;
  noose.at.addScaledVector(noose.velocity, dt);
  if (noose.dies !== null) {
    noose.dies += dt;
    if (noose.dies > spec.dies) ship.ai.noose = null;
    return;
  }
  const off = who.flight.position.y - noose.at.y;
  if (noose.shut === null) noose.at.y += Math.sign(off) * Math.min(Math.abs(off), spec.follows * dt);
  if (!who.alive || outOf(noose, who, io.radius(who))) {
    noose.dies = 0;
    ship.ai.quit = spec.quits;
    return;
  }
  if (noose.shut !== null) noose.shut += dt;
  noose.radius = noose.shut === null ? spec.radius : spec.radius + (spec.least - spec.radius) * clamp01(noose.shut / spec.tight);
  io.each((o) => {
    if (noose.struck.has(o.id)) return;
    _a.copy(o.flight.position).sub(noose.at);
    const r = io.radius(o), flat = Math.hypot(_a.x, _a.z), was = noose.was.get(o.id) ?? flat - noose.radius, now = flat - noose.radius;
    noose.was.set(o.id, now);
    if (Math.abs(_a.y) > spec.high + r || !inNoose(noose, Math.atan2(_a.x, _a.z))) return;
    if (Math.abs(now) > spec.thick + r && was * now > 0) return;
    noose.struck.add(o.id);
    strike(ship, o, 'noose', spec.damage, io);
  });
  if (noose.shut > spec.tight) {
    io.emit('tight', noose.at.clone(), noose.who);
    ship.ai.noose = null;
  }
}

/** Its missiles, let go one by one from its wings' guns, each out to its own side before it comes round on whoever they are for. */
function stepSeekers(ship, dt, io) {
  const { ai } = ship, { salvo } = ai;
  if (!salvo.who.alive) {
    ai.salvo = null;
    return;
  }
  salvo.t -= dt;
  if (salvo.t > 0) return;
  const s = wingGone(ship, salvo.side) ? -salvo.side : salvo.side;
  portPoint(ship, s, gunsOf(ship, s) - 1, _at);
  io.missile(ship, _at, _dir.set(s * SEEKERS.splay, 0.25, -1).normalize().applyQuaternion(ship.flight.quaternion), SEEKERS, salvo.who);
  [salvo.t, salvo.side] = [SEEKERS.apart, -salvo.side];
  if (--salvo.left <= 0) ai.salvo = null;
}
/** Its small guns' burst, a step on: from the outer gun on their side of it. */
function stepSpit(ship, dt, io) {
  const { ai } = ship, { spit } = ai;
  spit.t -= dt;
  if (spit.t > 0) return;
  const { flight: q } = spit.who, s = inFrame(ship, q.position, _a).x < 0 ? -1 : 1;
  portPoint(ship, s, gunsOf(ship, s) - 1, _at);
  Object.assign(_mark, { position: q.position, velocity: q.velocity });
  fireAt(ship, _at, _mark, spit.off, SPIT, io);
  if (spit.left === SPIT.shots) io.emit('gun', _at.clone(), spit.who, { of: 'spit' });
  spit.t = SPIT.gap;
  if (--spit.left <= 0 || !spit.who.alive) ai.spit = null;
}
const _mark = { position: null, velocity: null, turn: new Vector3() }; // whom they are on: flying straight on

/** Whoever lies against its hull is thrown clear of it, over or under, or it would carry them on before it as it flies. */
const RIDES = { half: 130, high: 50, long: 150, after: 0.5, shove: 90 };
function shakeOff(ship, dt, io) {
  const { ai } = ship;
  if (ai.caught || (ai.act?.mode === 'do' && RAY[ai.act.what].body)) return;
  io.each((o) => {
    const p = inFrame(ship, o.flight.position, _a), on = Math.abs(p.x) < RIDES.half && Math.abs(p.y) < RIDES.high && Math.abs(p.z) < RIDES.long, t = on ? (ai.rides.get(o.id) ?? 0) + dt : 0;
    ai.rides.set(o.id, t < RIDES.after ? t : 0);
    if (t >= RIDES.after) io.shove(o, _dir.set(0, p.y < 0 ? -RIDES.shove : RIDES.shove, 0).applyQuaternion(ship.flight.quaternion).clone());
  });
}

/** Whether its fire has been drawn at bearing `a` yet. */
function inNoose(noose, a) {
  const round = 2 * Math.PI, off = (((a - noose.from) * noose.side) % round + round) % round;
  return off <= noose.swept;
}

/**
 * What it does to the world, a step on. `io`: `each(fn)`, you and every wingman it may hit; `radius(ship)`, how near is a hit;
 * `damage(ship, amount, at, from, by)`; `shove(ship, way)`; `stopped(from, to, out)`, whether a rock or a body is in the way, and
 * where; `you(ship)`; `bolt(ship, from, dir, spec, radius)`; `missile(ship, from, dir, spec, who)`; `emit(what, pos, who, more)`.
 */
export function stepRay(ship, dt, io) {
  const { ai } = ship;
  if (!ship.alive) return;
  for (const d of ai.did) io.emit(d.what, ship.flight.position.clone(), d.who, d.more);
  ai.did.length = 0;
  if (ai.over) ATTACKS[ai.over.what](ship, ai.over, dt, io);
  if (ship.alive && ai.act?.mode === 'do') ATTACKS[ai.act.what](ship, ai.act, dt, io);
  if (ship.alive && ai.caught) stepHeld(ship, dt, io);
  if (ship.alive && ai.noose) stepNoose(ship, dt, io);
  if (ship.alive && ai.salvo) stepSeekers(ship, dt, io);
  if (ship.alive && ai.spit) stepSpit(ship, dt, io);
  if (ship.alive) shakeOff(ship, dt, io);
}
