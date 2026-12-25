// The Ironmaw's fight (docs/superpowers/specs/2026-12-24-four-bosses-design.md §3): how it comes on, its railgun, the bow
// that opens for each pull of its intake and the molten spit after it, its jaws, the shock machines it launches, and the
// blade launcher down each flank, a ship of its own to the sim. What any ship flies and aims by is ai.js's, which hands it
// in (its HELM): that file imports this one.
import { Quaternion, Vector3 } from 'three';
import { BOW_SWING, LAUNCHER_OUT, LAUNCHER_REACH, MUZZLE, REACH, launcherOut } from '../gen/warships/ironmaw.js';
import { jammed, mawOf, phaseOf, shipHit } from './boss.js';
import { fairGame, markFor, mateOf, restAfter, spend } from './bossquarry.js';
import { createCharge, stepCharge } from './charge.js';
import { forwardOf } from './flight.js';
import { barrel, gunPoint, pivotPoint, turnPivot } from './pivots.js';
import { solidBounds } from './solids.js';

const DEG = Math.PI / 180;
const LEADS = 4;  // a blade is led to where you will be as it gets there, worked out in this many passes
const LAID = 0.2; // a launcher's rail this near its line is laid

/**
 * A blade launcher: with its mark within `start` of it and a line clear of the hull, a blade spins up for `spin`; then
 * `burst` leave it `gap` apart, each led afresh, straight, at `speed`. A blade is `radius` round past the ship it meets,
 * does `damage`, flies `reach` and fades for `fade` seconds more, harmless. Its rack holds `rack`. It bears from `inward`
 * of dead ahead to `aft` round its own side and `pitch` up and down; with the bow open, only `clear` or more off ahead.
 */
export const BLADES = Object.freeze({ start: 350, spin: 0.8, burst: 3, gap: 0.25, speed: 220, radius: 3.5, damage: 12, reach: 420, fade: 0.6, rack: 9, inward: 15 * DEG, aft: 195 * DEG, pitch: 80 * DEG, clear: 13 * DEG, first: 4, jam: 5, wait: 2 });
/** The bow: it opens `pull` seconds before each spit, for a mark within the spit's reach of the maw and its cone off the nose (`spew`, ai.js); its halves part at `rate` of their travel a second, twice that for jaws, which part them `wide` of a pull. */
export const BOW = Object.freeze({ pull: 4, rate: 1.2, wide: 1.8 });

const _a = new Vector3(), _way = new Vector3(), _c = new Vector3(), _aim = new Vector3(), _off = new Vector3(), _nose = new Vector3(), _maw = new Vector3();
const _dir = new Vector3(), _from = new Vector3(), _to = new Vector3(), _l = new Vector3(), _q = new Quaternion();

/** Its mind as it arrives, `spew` its first phase's spit clock. */
export const createIronmaw = (rail, launch, spew, haul) => ({
  charge: createCharge(rail), aim: new Vector3(0, 0, -1), launch, seen: null, turn: new Vector3(),
  spew, slam: 0, jaws: 0, chewed: 0, // its spit's and its jaws' clocks, what it has chewed
  pull: false, open: 0,             // whether its bow is pulling, and how far its halves stand parted (of a pull's travel)
  drift: new Vector3(), haul, hauling: 0, sealed: false,
});

/** A launcher's mind: which side it is on comes of where it is mounted. */
export const createLauncher = () => ({ mode: 'reload', clock: null, t: 0, left: 0, loaded: BLADES.rack, rest: 0, lost: 0, dir: new Vector3(0, 0, -1), from: new Vector3(), out: 0 });

/** Its bow's hit boxes parted as far as its halves stand (`ai.open`), and its hull's bounds with them. */
function swingBow(ship) {
  const ai = ship.ai, hull = ship.hull, unit = ship.plan.radius / REACH;
  ai.bow ??= hull.solids.filter((s) => s.center.z < -4 * unit).map((solid) => ({ solid, x: solid.center.x }));
  if (ai.swung === ai.open) return;
  ai.swung = ai.open;
  for (const { solid, x } of ai.bow) {
    solid.center.x = x + Math.sign(x) * (BOW_SWING.slide * unit + Math.sin(BOW_SWING.turn) * (BOW_SWING.hinge * unit - solid.center.z)) * ai.open;
  }
  hull.min.setScalar(Infinity);
  hull.max.setScalar(-Infinity);
  for (const s of hull.solids) solidBounds(s, hull.min, hull.max);
  hull.reach = 0;
  for (const s of hull.solids) hull.reach = Math.max(hull.reach, s.center.length() + s.extent);
  hull.clusters = null;
}

/** Whether `pos` is within `reach` of `ship`'s maw and within `cone` off its nose. */
function before(ship, pos, reach, cone) {
  _off.copy(pos).sub(mawOf(ship, _maw));
  const d = _off.length();
  return d <= reach && _off.dot(forwardOf(ship.flight.quaternion, _nose)) >= d * Math.cos(cone);
}

/**
 * The share of its jaws that go for your wing: whoever is nearest its bow, you favoured (you count as 0.6 of your
 * distance), so it is all of them or none.
 */
function jawsShare(ship, sim, spec) {
  const p = sim.player, maw = mawOf(ship, _maw);
  const you = p.alive && !p.unseen && before(ship, p.flight.position, spec.reach, spec.cone) ? p.flight.position.distanceTo(mawOf(ship, _maw)) * 0.6 : Infinity;
  for (const w of sim.wing) if (fairGame(w, sim) && before(ship, w.flight.position, spec.reach, spec.cone) && w.flight.position.distanceTo(mawOf(ship, maw)) < you) return 1;
  return 0;
}

/**
 * The Ironmaw closes to its phase's range, its front (its nose) on the player, and inside it slows and turns its
 * front onto them. Its acts, one a step:
 * - its railgun (see charge.js, by RAIL and its phase's `rail` rest), fed by its capacitor banks, as long as the line to
 *   its mark does not cross its own hull (the launchers cover what it cannot).
 * - its bow: `pull` seconds before each spit, with its mark before it, the halves part (`bowOpen`) and its intake pulls;
 *   in the last second the furnace brightens (`spewGather`); it spits and shuts. A pull begun finishes even if the mark
 *   leaves; with nobody before it, it stays shut and the spit's clock holds.
 * - its jaws (`jaws`, then `slam`): in a phase with a `slam` clock, while their gear isn't jammed and no pull is under
 *   way, a tell at whoever is nearest the bow, then the slam. The spit's clock holds while they act.
 * - `detach`: every its phase's `launch` seconds, while fewer than its `machines` of its own fly free and one rides.
 * It never stands: it trudges on a level arc round you, and every `haul.every` seconds (and as a phase seals it) it hauls
 * in at you.
 */
export function ironmaw(ship, sim, dt, helm) {
  const { RAIL, ROLE_STATS, attackAim, attackTurn, curveAhead, jawsClock, readTurn, sideways, slide, steer, target, visible } = helm;
  const ai = ship.ai, f = ship.flight, stats = ROLE_STATS.ironmaw, params = stats.flight, phase = phaseOf(ship), t = target(sim);
  readTurn(ai, t, dt);
  _a.copy(t.position).sub(f.position);
  const d = _a.length();
  _a.normalize();
  const { haul, trudge } = stats, sealed = ship.dmg.staying?.seal > 0, stop = phase.range - haul.short;
  ai.haul -= dt;
  let roars = false;
  if (ai.hauling <= 0 && d > stop && (ai.haul <= 0 || (sealed && !ai.sealed))) {
    ai.hauling = haul.time;
    ai.haul = haul.every;
    roars = true;
  }
  ai.sealed = sealed;
  if (ai.hauling > 0) {
    ai.hauling -= dt;
    _way.copy(_a).multiplyScalar(Math.min(haul.speed, Math.sqrt(2 * params.accel * Math.max(0, d - stop))));
  } else {
    sideways(_way, _a).multiplyScalar(trudge).addScaledVector(_a, Math.max(-trudge / 2, Math.min(trudge, (d - phase.range) * 0.1)));
    _way.setLength(trudge);
  }
  const c = { ...steer(ship, sim, _a, 0), ...slide(ship, sim, _way, params) };
  // The bow's halves ease to where its pull or its jaws want them; the slam shuts them at once (below).
  const want = ai.jaws > 0 ? BOW.wide : ai.pull ? 1 : 0;
  const part = BOW.rate * (ai.jaws > 0 ? 2 : 1) * dt;
  ai.open += Math.max(-part, Math.min(part, want - ai.open));
  swingBow(ship);
  if (ship.well) ship.well.off = !ai.pull; // its intake pulls and chews only while its bow is open
  let banks = 0, standing = 0, flying = 0, riding = 0;
  for (const p of ship.parts) {
    if (p.role === 'capacitor') {
      banks++;
      if (p.alive) standing++;
    } else if (p.alive && p.mount.detach) {
      if (p.mount.free) flying++;
      else riding++;
    }
  }
  const seen = visible(sim, ship);
  const from = pivotPoint(ship, 0, _c);
  const may = markFor(ship, sim, 'rail', { seen, may: (at) => at.position.distanceTo(f.position) <= RAIL.reach && clearOfHull(ship, from, at.position), held: ai.charge.mode !== 'idle' }) !== null;
  const r = attackAim(ship, sim, 'rail'), bend = attackTurn(ship, sim, 'rail');
  const spews = markFor(ship, sim, 'spew', { seen, may: (at) => before(ship, at.position, stats.spew.reach, stats.spew.cone), held: ai.pull }) !== null;
  if (roars) return { ...c, act: 'haul' }; // the roar is heard: its other acts wait a step
  // Nothing through its own hull: a full charge whose shot, from its muzzle along its barrel, would cross it is held, unlit, till it would not.
  const full = ai.charge.mode === 'lock' ? ai.charge.lock <= dt : ai.charge.mode === 'charge' && ai.charge.charge >= 1;
  const lit = !full || clearOfHull(ship, gunPoint(ship, 0, _from), barrel(ship, 0, _dir).multiplyScalar(RAIL.reach).add(_from));
  const act = stepCharge(ai.charge, lit ? standing : 0, banks, RAIL, phase.rail, dt);
  if (act === 'fire') ai.charge.timer = restAfter(ship, 'rail', ai.charge.timer, sim.time); // the world fires it, and spends its mark
  if (act === 'lock') ai.aim.copy(curveAhead(r.position, r.velocity, bend, RAIL.lock, _aim)).sub(from).normalize();
  if (ai.charge.mode === 'lock') turnPivot(ship, 0, ai.aim, dt);
  else turnPivot(ship, 0, (ai.charge.mode === 'charge' ? curveAhead(r.position, r.velocity, bend, RAIL.lock, _aim) : _aim.copy(r.position)).sub(from).normalize(), dt);
  ai.launch = Math.max(0, ai.launch - dt);
  if (act) return { ...c, act: act === 'charge' ? 'railCharge' : act === 'lock' ? 'railLock' : 'rail' };
  // Its jaws: a slam that comes due waits for a pull and its spit.
  if (!(ai.jaws > 0)) spend(ship, 'jaws');
  const share = ai.jaws > 0 ? 0 : jawsShare(ship, sim, stats.jaws);
  const bites = Number.isFinite(phase.slam) && markFor(ship, sim, 'jaws', { seen, may: (at) => before(ship, at.position, stats.jaws.reach, stats.jaws.cone), held: ai.jaws > 0, share }) !== null;
  const jaws = jawsClock(ai, stats.jaws, phase.slam, !jammed(ship, 'slam') && !ai.pull, bites, dt);
  if (jaws === 'slam') {
    ai.open = 0;
    swingBow(ship);
    ai.slam = restAfter(ship, 'jaws', ai.slam, sim.time, stats.jaws.tell);
  }
  if (jaws) return { ...c, act: jaws };
  if (ai.jaws > 0) return c;
  // Its spit: the clock runs while it can see its mark before it, and through a pull once begun.
  const was = ai.spew;
  if (ai.pull || spews) ai.spew -= dt;
  if (!ai.pull && spews && ai.spew <= BOW.pull) {
    ai.pull = true;
    ai.spew = BOW.pull;
    return { ...c, act: 'bowOpen' };
  }
  if (ai.pull && ai.spew <= 0) {
    ai.pull = false;
    ai.spew = restAfter(ship, 'spew', phase.spew, sim.time, BOW.pull);
    return { ...c, act: 'spew' };
  }
  if (ai.pull && was >= stats.spew.tell && ai.spew < stats.spew.tell) return { ...c, act: 'spewGather' };
  if (ai.launch > 0 || flying >= phase.machines || riding === 0) return c;
  ai.launch = phase.launch;
  return { ...c, act: 'detach' };
}

/** Whether the line from `from` to `to` (world) meets none of `host`'s own hull. */
export const clearOfHull = (host, from, to) => shipHit(host, from, to, 0, 1) === null;

/** Which side of its host `gun` rides: 1 the right, -1 the left. */
export const sideOf = (gun) => Math.sign(gun.mount.offset.x) || 1;

/** Whether `ship`'s bow is parted, or about to be. */
const bowOpen = (ship) => ship.ai.pull || ship.ai.jaws > 0 || ship.ai.open > 0.05;

/**
 * Where launcher `gun`'s mouth is and whether it may throw along `dir` (a world unit vector): inside its swivel and with
 * the hull clear of its way (with the bow open or wide, `clear` or more off dead ahead). The mouth is written to `from`.
 */
export function mouthOf(gun, dir, from) {
  const host = gun.mount.host, side = sideOf(gun), unit = gun.plan.radius / LAUNCHER_REACH;
  _l.copy(dir).applyQuaternion(_q.copy(host.flight.quaternion).invert());
  let out = Math.atan2(side * _l.x, -_l.z); // from dead ahead round its side, on past astern
  if (out < -Math.PI / 2) out += 2 * Math.PI;
  const pitch = Math.asin(Math.max(-1, Math.min(1, _l.y)));
  const slid = launcherOut(out, pitch); // swung astern, or far up or down, it runs out on its arm, clear of its bay
  from.set(side * LAUNCHER_OUT * slid * unit, 0, 0).applyQuaternion(host.flight.quaternion).add(gun.flight.position).addScaledVector(dir, MUZZLE * unit);
  const open = bowOpen(host);
  const inside = out >= -BLADES.inward && out <= BLADES.aft && Math.abs(pitch) <= BLADES.pitch;
  return { inside, slid, clear: inside && (!open || Math.acos(Math.max(-1, Math.min(1, -_l.z))) >= BLADES.clear) };
}

/** Launcher `gun`'s spin-up or burst broken off, by a stun or by losing its mark: the next begins with a new spin-up. */
export function breakOff(ai, gun) {
  if (ai.mode === 'reload') return;
  ai.mode = 'reload';
  ai.clock = 0;
  spend(gun, 'blade');
}

/**
 * A blade launcher on its flank. It reloads its phase's `blade` seconds; then, with its mark within reach of it and
 * bearing, a blade spins up (`bladeSpin`; behind a parted bow too) and, once its line is clear of the hull, it throws
 * its burst (`blade`), each led afresh. A mark gone from its reach or its swivel for `wait`, or dead, breaks it off, as a stun does
 * (its gear's jam among them: ai.js INTERRUPTS).
 */
export function launcher(gun, sim, dt, helm) {
  const { HOLD, attackAim, curveAhead, visible } = helm;
  const host = gun.mount.host, ai = gun.ai, side = sideOf(gun), every = phaseOf(host).blade;
  if (every === undefined) return HOLD;
  ai.clock ??= BLADES.first + (side > 0 ? 0 : (every + BLADES.spin + 2 * BLADES.gap) / 2); // the two half a cycle apart
  /** The way a blade to `at` would leave, led along the turn its host reads you flying, into `_dir`, and whether it may leave so. */
  const lay = (at) => {
    const turn = mateOf(gun, 'blade') ? sim.zero : host.ai.turn;
    ai.from.copy(gun.flight.position);
    let way = null;
    for (let k = 0, t = 0; k < LEADS; k++) { // the mouth moves as the rail turns, so each pass lays it again
      t = curveAhead(at.position, at.velocity, turn, t, _to).distanceTo(ai.from) / BLADES.speed;
      way = mouthOf(gun, _dir.copy(_to).sub(ai.from).normalize(), ai.from);
    }
    return way;
  };
  const near = (at) => gun.flight.position.distanceTo(at.position) <= BLADES.start;
  const held = ai.mode !== 'reload';
  const mark = markFor(gun, sim, 'blade', {
    seen: visible(sim, host), held,
    // With the bow parted, one may spin up behind its halves, to throw as they shut.
    may: (at) => near(at) && lay(at).inside && (held || bowOpen(host) || clearOfHull(host, ai.from, at.position)),
  });
  ai.lost = mark || !held ? 0 : ai.lost + dt;
  if (ai.lost > BLADES.wait) breakOff(ai, gun); // gone, not just crossing out of its reach or swivel
  let way = null, lined = false;
  if (mark) {
    const at = attackAim(gun, sim, 'blade');
    way = lay(at);
    ai.dir.copy(_dir);
    lined = way.clear && clearOfHull(host, ai.from, at.position); // nothing leaves through its own hull
  } else {
    forwardOf(_q.setFromAxisAngle(_a.set(0, 1, 0), -side * 0.1).premultiply(host.flight.quaternion), ai.dir);
  }
  const off = turnPivot(gun, 0, ai.dir, dt); // a blade leaves only once its rail lies along its way
  ai.out = mouthOf(gun, ai.dir, ai.from).slid;
  if (ai.mode === 'reload') {
    ai.clock = Math.max(0, ai.clock - dt);
    if (ai.rest > 0) ai.loaded = BLADES.rack - Math.ceil((BLADES.rack - ai.rack) * Math.min(1, ai.clock / ai.rest)); // fed up again as it reloads
    if (ai.clock > 0 || !mark) return HOLD;
    ai.mode = 'spin';
    ai.t = BLADES.spin;
    return { ...HOLD, act: 'bladeSpin' };
  }
  ai.t = Math.max(0, ai.t - dt);
  if (ai.mode === 'spin') {
    if (ai.t > 0 || !lined || off > LAID) return HOLD; // its blade screams on until its line is clear and its rail laid
    ai.mode = 'burst';
    ai.left = BLADES.burst;
    ai.t = 0;
  }
  if (ai.t > 0 || !lined || off > LAID) return HOLD;
  ai.t = BLADES.gap;
  ai.left -= 1;
  ai.loaded -= 1;
  if (ai.left === 0) {
    ai.mode = 'reload';
    ai.clock = restAfter(gun, 'blade', every, sim.time, BLADES.spin);
    ai.rest = ai.clock;
    ai.rack = ai.loaded;
    spend(gun, 'blade');
  }
  return { ...HOLD, act: 'blade' };
}
