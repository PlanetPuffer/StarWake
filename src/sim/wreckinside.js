// What is inside the dead ship (see deadship.js and docs/superpowers/specs/2026-12-23-dead-ship-design.md, "Built: its
// guns and crates"): a few of its own small guns, which still work, and two or three old crates adrift.
//
// The guns are nobody's. One sleeps until someone comes near and in sight, wakes with its eye lit as it turns to them, and
// then fires at whoever is nearest in bursts: its barrel holds still through one, so a ship that turns as it fires is
// missed. Shot, it stays broken. A crate breaks to your fire only and lets go of a consumable. The world meets both as it
// meets a derelict satellite (see its hurtRock): `satellite` says so.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { leadTarget } from './ai.js';
import { hullGap, shipHit, toLocal } from './boss.js';

export const GUN = Object.freeze({
  count: Object.freeze([5, 7]), radius: 4, hull: 45, // its hull times the sector's growth, as an enemy's
  reach: 170,    // it sees this far
  wake: 1.1,     // seconds from the first light of its eye to when it may fire
  sleep: 6,      // seconds with nobody near before it goes dark again
  turn: 2.2,     // radians a second its barrel turns…
  cone: 0.1,     // …and it fires within this of where it wants to point (the sine of the least it stands off its wall)
  near: 0.12,    // radians off its mark it may fire
  steady: 0.35,  // seconds its barrel holds still, its eye bright, before the first shot of a burst
  shots: 5, gap: 0.13, rest: 1.4, // a burst, and the seconds between two
  speed: 260, damage: 8, spread: 2, life: 1.2, // a bolt's (its spread in degrees); its damage times the sector's growth, as an enemy's
});
export const CRATE = Object.freeze({ count: Object.freeze([2, 3]), radius: 3.2, hull: 10 });
/** Your shield recharges at this share of its rate inside it. */
export const INSIDE_REGEN = 0.5;
/** This near its walls you are told what it is. */
const TOLD_AT = 260;

/** It points where they will be this many seconds on, as the middle of its burst leaves it. */
const AHEAD = GUN.steady + ((GUN.shots - 1) / 2) * GUN.gap;
/** A gun looks for whoever is nearest this often. */
const LOOK = 0.2;
/** Nothing of a gun is nearer than this to the line through the wreck, nor a crate. */
const OFF_LINE = 26, CRATE_OFF_LINE = 17;
/** A gun is at least this far from every way in, and from the other guns. */
const OFF_WAYS = 40, APART = 45;
/** The halls that have them (a tight way has neither: they would fill it), and of those the ones a crate drifts in. */
const HALLS = ['roofless', 'hall', 'heart', 'sideless'], DEEP = ['heart', 'hall', 'sideless'];
/** A crate drifts this near a wall, at the place of so many tried that the fewest ways in look onto (from as far out as VIEWS past each), and there with the least sky. */
const BY_WALL = Object.freeze([8, 22]), PLACES = 24, VIEWS = Object.freeze([0, 60, 180]);
/** The ways out looked along for sky, evenly round. */
const WAYS = Array.from({ length: 40 }, (_, j) => {
  const u = -1 + (2 * (j + 0.5)) / 40, a = j * 2.39996, s = Math.sqrt(1 - u * u);
  return new Vector3(s * Math.cos(a), u, s * Math.sin(a));
});
const SKY = 1200;

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _to = new Vector3();

/** How far `p` is from the stretch a → b. */
function offStretch(p, a, b) {
  _a.copy(b).sub(a);
  const t = Math.max(0, Math.min(1, _b.copy(p).sub(a).dot(_a) / _a.lengthSq()));
  return _b.copy(a).addScaledVector(_a, t).distanceTo(p);
}

/** Whether `p`, in the frame of `plan` (a dead ship's), is inside its hull, its torn halls and the break included. */
export function withinWreck(plan, p) {
  return plan.pieces.some((piece, i) => {
    const { turn, size: [x, y] } = piece, [aft, fore] = ends(plan, i);
    _a.copy(p).sub(piece.center);
    if (turn) _a.applyQuaternion(_q.copy(turn).invert());
    return Math.abs(_a.x) < x && Math.abs(_a.y) < y && _a.z > aft && _a.z < fore;
  });
}
/** The same room as solid boxes (see boss.js hullOf): `plan`'s halls, for a ship that must take them as filled in. */
export const hallsOf = (plan) => plan.pieces.map(({ center, turn, size: [x, y] }, i) => {
  const [aft, fore] = ends(plan, i), middle = new Vector3(0, 0, (aft + fore) / 2);
  return { type: 'box', center: (turn ? middle.applyQuaternion(turn) : middle).add(center).toArray(), half: [x, y, (fore - aft) / 2], turn };
});
/** From where to where along it piece `i` of `plan` runs, by its middle: half the room where the back broke is its own. */
const ends = ({ breakAt }, i) => [-HALF - (i === breakAt ? BROKEN : 0), HALF + (i === breakAt - 1 ? BROKEN : 0)];
/** Half a piece's length, and half the room where its back broke. */
const HALF = 42, BROKEN = 24;
const _q = new Quaternion();

/**
 * Where the guns and the crates of dead ship `plan` are, `hull` its own (boss.js hullOf), in its own frame, by its seed:
 * `{ guns: [{ pos, up, piece }], crates: [{ pos, piece }] }`, a gun's `pos` the middle of it, `up` the way out of its wall.
 */
export function fittings(plan, hull) {
  const rng = createRng(plan.seed).fork('dead ship inside');
  const still = { hull, flight: { position: new Vector3(), quaternion: new Quaternion() } };
  const hit = (from, dir, far) => shipHit(still, from, _c.copy(from).addScaledVector(dir, far), 0, 1);
  const offLine = (p) => Math.min(...plan.line.slice(1).map((b, i) => offStretch(p, plan.line[i], b)));
  const offWays = (p) => Math.min(...plan.ways.map(({ inside, outside }) => offStretch(p, inside, outside)));
  const offPoints = (p) => Math.min(...plan.points.map((q) => q.distanceTo(p)));

  const halls = plan.pieces.map((p, i) => ({ ...p, i })).filter(({ kind, i }) => HALLS.includes(kind) && i > 0 && i < plan.pieces.length - 1);
  const guns = [];
  /** A gun on a wall, the floor or the roof of hall `piece`, or none if no place tried will do. */
  function mount({ i, middles, turn }) {
    for (let k = 0; k < 40; k++) {
      const up = new Vector3().setComponent(rng.int(0, 1), rng.chance(0.5) ? 1 : -1), along = new Vector3(0, 0, 1), side = new Vector3(up.y, up.x, 0);
      const from = new Vector3(rng.range(-26, 26) * side.x, rng.range(-22, 22) * side.y, rng.range(-28, 28));
      if (turn) for (const v of [up, along, side, from]) v.applyQuaternion(turn);
      from.add(middles[0]);
      const down = up.clone().negate(), t = hit(from, down, 140);
      if (!t || [along, side].some((v) => [-6, 6].some((s) => Math.abs((hit(_to.copy(from).addScaledVector(v, s), down, 140) ?? 9) - t) > 0.004))) continue; // flat, all round its foot
      const pos = from.addScaledVector(down, t * 140 - GUN.radius * 0.8);
      if (offLine(pos) < OFF_LINE || offWays(pos) < OFF_WAYS || offPoints(pos) < OFF_LINE - 4 || guns.some((g) => g.pos.distanceTo(pos) < APART)) continue;
      guns.push({ pos, up, piece: i });
      return;
    }
  }
  for (const hall of halls) mount(hall);
  const count = rng.int(...GUN.count);
  for (let k = 0; k < 24 && guns.length < count; k++) mount(rng.pick(halls));

  const views = plan.ways.map(({ inside, outside }) => VIEWS.map((out) => _to.copy(outside).sub(inside).setLength(out).add(outside).clone()));
  /** The place in hall `piece` near a wall that is least seen from outside. */
  function drift({ i, center, turn, size: [x, y] }) {
    let best = null, least = Infinity;
    for (let k = 0, tried = 0; k < 600 && tried < PLACES; k++) {
      const p = new Vector3(rng.range(-1, 1) * (x - 20), rng.range(-1, 1) * (y - 20), rng.range(-30, 30));
      if (turn) p.applyQuaternion(turn);
      p.add(center);
      const gap = hullGap(still, p);
      if (gap < BY_WALL[0] || gap > BY_WALL[1] || offLine(p) < CRATE_OFF_LINE || offPoints(p) < CRATE_OFF_LINE || guns.some((g) => g.pos.distanceTo(p) < 24)) continue;
      tried++;
      const seen = WAYS.length * views.filter((from) => from.some((q) => shipHit(still, q, p, 0, 1) === null)).length;
      if (seen >= least) continue;
      const sky = seen + WAYS.filter((d) => hit(p, d, SKY) === null).length;
      if (sky < least) [best, least] = [p, sky];
    }
    return best && { pos: best, piece: i };
  }
  const deep = DEEP.map((kind) => halls.find((h) => h.kind === kind)), two = rng.int(...CRATE.count) === 2;
  if (two) deep.splice(rng.int(1, 2), 1);
  return { guns, crates: deep.map(drift).filter(Boolean) };
}

/**
 * The inside of dead ship `wreck` in `sim`: puts its `guns` and `crates` on it, in the world. The world hands in `id()` (a
 * fresh one a call), `rng`, `targets()` (all a gun may fire at), `give(pos)` (a crate's consumable, let go there), `say()`
 * (the comms' line), a bolt's `radius`, `spread` (the world's spreadDirection) and `emit`.
 */
export function createWreckInside(sim, wreck, { id, rng, targets, give, say, radius: boltRadius, spread, emit }) {
  const { position, quaternion } = wreck.flight, inside = fittings(wreck.plan, wreck.hull);
  const world = (v) => v.clone().applyQuaternion(quaternion).add(position);
  const thing = (at, radius, hp, more) => ({ id: id(), pos: world(at.pos), radius, hp, hpMax: hp, alive: true, satellite: 'wreck', ...more });
  wreck.guns = inside.guns.map((g) => {
    const up = g.up.clone().applyQuaternion(quaternion), aim = new Vector3(0, 0, 1).applyQuaternion(quaternion);
    return thing(g, GUN.radius, GUN.hull * sim.difficulty.hull, {
      gun: true, up, aim: aim.addScaledVector(up, 0.4).normalize(),
      mode: 'asleep', t: 0, look: rng.range(0, LOOK), left: 0, mark: null, quiet: 0, fired: -Infinity,
    });
  });
  wreck.crates = inside.crates.map((c) => thing(c, CRATE.radius, CRATE.hull, { yours: true }));
  const _local = new Vector3(), _aim = new Vector3(), _axis = new Vector3();
  let told = false;

  /** The nearest a gun may fire at, in reach, clear of its own wall and in its sight, or null. */
  function nearest(gun) {
    let best = null, near = GUN.reach;
    for (const s of targets()) {
      const at = s.flight.position, d = at.distanceTo(gun.pos);
      if (d >= near || _to.copy(at).sub(gun.pos).dot(gun.up) < GUN.cone * d) continue;
      if (shipHit(wreck, _to.copy(gun.pos).addScaledVector(gun.up, 2), at, 0, 1) === null) [best, near] = [s, d];
    }
    return best;
  }

  /** The gun's barrel turned toward `to` (a unit way) by no more than it can in `dt`; how far off it still is. */
  function turn(gun, to, dt) {
    const off = gun.aim.angleTo(to);
    if (off > 1e-4) gun.aim.applyAxisAngle(_axis.crossVectors(gun.aim, to).lengthSq() > 1e-9 ? _axis.normalize() : gun.up, Math.min(off, GUN.turn * dt)).normalize();
    return Math.max(0, off - GUN.turn * dt);
  }

  /** One bolt along the gun's barrel, nobody's: it hurts whoever it meets, and nobody is paid for it. */
  function fire(gun) {
    const dir = spread(gun.aim, GUN.spread, rng, _aim), pos = _to.copy(gun.pos).addScaledVector(dir, GUN.radius + 2 * boltRadius);
    const vel = _axis.copy(dir).multiplyScalar(GUN.speed);
    const fired = sim.projectiles.spawn({ pos, vel, damage: GUN.damage * sim.difficulty.damage, owner: 'enemy', side: 'wreck', life: GUN.life, radius: boltRadius, damageKind: null });
    if (fired) emit({ type: 'shot', owner: 'enemy', id: gun.id, kind: 'kinetic', pos: pos.clone(), dir: dir.clone() });
    gun.fired = sim.time;
  }

  function stepGun(gun, dt) {
    gun.t += dt;
    if ((gun.look -= dt) <= 0) {
      gun.look += LOOK;
      gun.mark = nearest(gun);
    }
    if (gun.mark && !gun.mark.alive) gun.mark = null;
    gun.quiet = gun.mark ? 0 : gun.quiet + dt;
    const become = (mode) => { gun.mode = mode; gun.t = 0; };
    if (gun.mode === 'asleep') {
      if (!gun.mark) return;
      become('waking');
      emit({ type: 'wreckGunWakes', id: gun.id, pos: gun.pos.clone(), delay: GUN.wake });
      return;
    }
    if (gun.mode === 'steady') { // its barrel still, for all that they turn
      if (gun.t >= GUN.steady) {
        become('burst');
        gun.left = GUN.shots;
      }
      return;
    }
    if (gun.mode === 'burst') {
      if (gun.t < (GUN.shots - gun.left) * GUN.gap) return;
      fire(gun);
      if (--gun.left === 0) become('rest');
      return;
    }
    if (gun.quiet >= GUN.sleep) return become('asleep');
    if (!gun.mark) return;
    const { position: at, velocity } = gun.mark.flight;
    _to.copy(at).addScaledVector(velocity, AHEAD);
    if (!leadTarget(gun.pos, _to, velocity, GUN.speed, _aim)) _aim.copy(_to);
    const off = turn(gun, _aim.sub(gun.pos).normalize(), dt);
    if (gun.t >= (gun.mode === 'waking' ? GUN.wake : GUN.rest) && off < GUN.near && gun.aim.dot(gun.up) > 0) become('steady');
  }

  return {
    /** All that is met as rock is, for the world's grid. */
    things: [...wreck.guns, ...wreck.crates],
    /** Whether you are inside it, where your shield is slow. */
    get slow() {
      return sim.player.alive && withinWreck(wreck.plan, toLocal(wreck, sim.player.flight.position, _local));
    },
    step(dt) {
      for (const gun of wreck.guns) if (gun.alive) stepGun(gun, dt);
      if (told || !sim.player.alive || hullGap(wreck, sim.player.flight.position) > TOLD_AT) return;
      told = true;
      say();
    },
    /** One of `things` is out of hull. */
    broken(thing) {
      thing.alive = false;
      if (thing.gun) emit({ type: 'explode', pos: thing.pos.clone(), size: 2.5, id: -1, role: 'wreckgun' });
      else {
        emit({ type: 'asteroidBreak', index: -1, pos: thing.pos.clone(), radius: thing.radius, satellite: true });
        give(thing.pos);
      }
    },
  };
}
