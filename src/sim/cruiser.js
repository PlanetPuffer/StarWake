// A fleet battle's cruisers, one a side (docs/superpowers/specs/2026-12-24-cruisers-design.md; their plans
// gen/cruiserplan.js). Each comes with its capital, holds a place over its shoulder and does one job till the parts that
// keep it alive are broken. The Compact's Vigil burns down the missiles fired near it, a lamp gun a missile; the
// Hegemony's Bombard charges for six seconds in plain sight, its lane lit, and takes one great shot at the enemy
// capital's bar. Their small guns are their capitals' own turrets (ai.js capitalGun). A cruiser is a host of parts as a
// capital is, with no sections, shields or doors: `cruiser` marks one, `flagship` is the capital it flies with. Pure of drawing: the
// world hands in what it needs, and draws from no stream but the one it is handed.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CRUISER_OF, CRUISER_PLANS, DYING, PART_ROLES } from '../gen/cruiserplan.js';
import { planShip } from '../gen/shipplan.js';
import { bodiesNear, bodyClearance, holdClear, CAPITAL_KEEP } from './bodyclear.js';
import { hullOf, hullPoint } from './boss.js';
import { layLane, layShot, shotMark, stepVolley } from './broadside.js';
import { CAPITAL_GRIND, CAPITAL_SPEED } from './capital.js';
import { TURRET } from './capitalraid.js';
import { forwardOf, upOf } from './flight.js';
import { arriving } from './hyperspace.js';
import { ON_AIM } from './pivots.js';
import { hostile } from './sides.js';
import { createRng } from '../core/rng.js';

/** Its place, from its capital: this far toward the enemy, on along the capital's way (behind it below 0), and over it. */
export const STATION = Object.freeze({ vigil: Object.freeze([220, 200, 280]), bombard: Object.freeze([150, -260, 340]) });
/** At most this many times its capital's full speed, and turning this fast (rad/s). */
export const CRUISER_PACE = 2.2, CRUISER_TURN = (3 * Math.PI) / 180;
/** A lamp lights its missile for `light` s, then burns it; it lights one every `every` s, within `reach` of the ship, which looks for them every `look` s. */
export const LAMP = Object.freeze({ every: 3, light: 0.4, reach: 600, look: 0.25 });
/**
 * The great gun: a shot every `every` s and `ram` more for each recoil ram broken, over the last `charge` of them its
 * breech open and its lane lit, for `damage` off the enemy's bar; `spoil` of the breech's whole hull lost meanwhile and
 * the wait starts again.
 */
export const GREAT_GUN = Object.freeze({ every: 20, ram: 5, charge: 6, damage: 30, spoil: 0.25 });
/** Its shots land this far along the enemy's hull from the middle, in turn. */
const MARKS = Object.freeze([0, 90, -90]);
/** As it comes apart, a large blast at each break hurts what is within `radius` by `damage`. */
export const CRUISER_BLAST = Object.freeze({ damage: 40, radius: 60 });
const EASE = 0.2;      // it makes for its place at this share of its distance a second…
const SETTLE = 0.5;    // …its way changing by this share a second
const MIN_BAR = 1;     // a bar's last point, which no shot of its takes

const ORIGIN = new Vector3();
const _f = new Vector3(), _at = new Vector3(), _want = new Vector3(), _was = new Vector3(), _toward = new Vector3(), _gun = new Vector3();
const _q = new Quaternion(), _wasTurn = new Quaternion();
const _m = new Matrix4();
const _near = [], _missiles = [];

/** Whether ship `e` is a small gun of a cruiser's: it shoots back, and keeps nothing alive. */
export const isSmallGun = (e) => e.role === TURRET && Boolean(e.mount?.host.flagship ?? e.mount?.host.leads);

/** The nearest to `from` of cruiser `c`'s parts that keep it alive, or null. */
export function vitalPart(c, from) {
  let best = null, bestD = Infinity;
  for (const p of c.vital) {
    if (!p.alive) continue;
    const d = p.flight.position.distanceToSquared(from);
    if (d < bestD) [best, bestD] = [p, d];
  }
  return best;
}

/** Where cruiser `c` belongs, from where its capital and the enemy's lie now, into `out`; its frame (`toward`, `along`, `up`) is brought up to date. */
export function stationOf(c, out) {
  const { cap, foe, toward, along, up } = c;
  if (cap.alive && foe.alive) toward.copy(foe.flight.position).sub(cap.flight.position).normalize();
  forwardOf(cap.flight.quaternion, _f);
  _f.addScaledVector(toward, -_f.dot(toward));
  if (_f.lengthSq() > 1e-4) along.copy(_f).normalize(); // nose on to the enemy, its last beam does
  up.crossVectors(toward, along).multiplyScalar(c.hand);
  const [near, on, over] = STATION[c.design];
  return out.copy(cap.flight.position).addScaledVector(toward, near).addScaledVector(along, on).addScaledVector(up, over * c.over);
}

/** How cruiser `c` at `position` lies, into `out`: the Vigil as its capital, upright; the Bombard with its gun at `mark`. */
function lieOf(c, position, mark, out) {
  if (c.design === 'bombard') _m.lookAt(position, mark, c.up);
  else _m.lookAt(ORIGIN, forwardOf(c.cap.flight.quaternion, _f), c.up);
  return out.setFromRotationMatrix(_m);
}

/** A cruiser of `plan`, flying for `side` in `palette`, `arrival` seconds from here, with `more` of its own (a battle's: `stand` below; a wave's: cruiserwave.js). Its parts are still to come (armCruiser). */
export function makeCruiser(world, plan, { side, palette, arrival, ...more }) {
  const hull = hullOf(plan);
  return {
    id: world.newId(), design: plan.design, side, plan, hull, radius: hull.reach, palette,
    alive: true, capital: true, cruiser: true, fenced: false,
    arrival, grind: 0, doors: [],
    crippled: false, core: null, shields: new Set(), silent: new Set(), fallen: new Set(), engaged: null, // as a capital's: `crippled` is its guns silent
    flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() },
    parts: [], vital: [],
    lamps: [], look: 0, burnt: 0,           // the Vigil's
    wait: GREAT_GUN.every, unmarked: false, whole: 0, shots: 0, spoilt: 0, volley: null, aim: new Quaternion(), // the Bombard's: seconds to its shot, its breech's hull as it opened
    dying: null, apart: false,              // seconds since it was broken, and whether it has come apart
    ...more,
  };
}

/** Cruiser `c`'s parts pinned on it, their looks by `rng`: a battle's `paid`, so they pay nothing; its small guns' mounts of `cone`, if any (see ai.js turret). */
export function armCruiser(world, c, rng, { paid = false, cone } = {}) {
  const looks = {};
  for (const p of c.plan.parts) {
    const role = PART_ROLES[p.kind], look = (looks[role] ??= rng.int(0, 0xffffffff));
    const plan = planShip(createRng(look), role), under = cone !== undefined && role === TURRET;
    if (under) plan.pivots = [{ ...plan.pivots[0], pitch: [Math.asin(cone) - ON_AIM / 2, Math.PI / 2] }];
    const part = world.addPart(c, plan, { kind: role, pos: p.pos, normal: p.normal, ...(under && { cone }) }, { paid });
    part.arrival = c.arrival;
    part.idle = role !== TURRET;
    part.mending = false;
    part.dmg.hull = part.dmg.hullMax = p.hull * world.sim.difficulty.hull;
    part.of = p.name; // which of its plan's it is, for its view
    if (p.vital) c.vital.push(part);
    if (p.kind === 'lamp') c.lamps.push({ part, wait: 0, lit: 0, shot: null, serial: 0 });
  }
}

export const breechOf = (c) => c.parts.find((p) => p.role === PART_ROLES.breech);
/** Seconds from one shot of `c`'s to the next: more for each ram broken. */
export const waitOf = (c, every = GREAT_GUN.every) => every + GREAT_GUN.ram * c.parts.reduce((n, p) => n + (p.role === PART_ROLES.ram && !p.alive), 0);
/** Whether `breech` of `c`'s, open, has lost enough hull that the shot is spoiled. */
export const isSpoiled = (c, breech) => c.whole - breech.dmg.hull >= GREAT_GUN.spoil * breech.dmg.hullMax;

/** The lamps let go of what they hold: their ship is done with. */
const lampsOut = (c) => { for (const l of c.lamps) l.shot = null; };
/** Every part of `c` still standing is taken off it, unscored. */
const strip = (world, c) => { for (const p of c.parts) if (p.alive) world.withdraw(p); };

/** `c`'s last part that counts is down, by `by`: it is broken, and comes apart in DYING seconds. */
export function breakUp(world, c, by) {
  c.alive = false;
  c.dying = 0;
  lampsOut(c);
  strip(world, c);
  if (by === 'player') world.defeat(c.design);
  world.emit({ type: 'cruiserDown', id: c.id, design: c.design, side: c.side, by, ...(c.leads && { leads: true }), pos: c.flight.position.clone() });
}

/** `c`, broken, drifts and dies: at DYING it comes apart, a blast at each break; its pieces are scenery. */
export function comeApart(world, c, dt) {
  if (c.apart) return;
  c.dying += dt;
  if (c.dying < DYING - 1e-9) return;
  c.apart = true;
  c.flight.velocity.set(0, 0, 0);
  for (const z of c.plan.breaks) world.blast(hullPoint(c, _at.set(0, 0, z), new Vector3()), CRUISER_BLAST);
}

/**
 * The cruisers of a sector's battle, kept in `world.sim.cruisers`. `world`: `{ sim, seed, emit, newId(), addPart(host,
 * plan, mount, place), withdraw(part), grind(c), blast(pos, damage, radius), bodies, defeat(design), answer(cap), lost() }`, `answer`
 * telling capital `cap`'s commander you broke a part that counts, `lost` whether your side's battle is lost and the enemy's cruiser may yet shoot at you.
 */
export function createCruisers(world) {
  const { sim, emit, bodies } = world;
  const rng = createRng(world.seed).fork('cruiser');

  /** The cruiser of capital `cap`'s side comes with it to fight `foe`, jumping in as it does; null for a side with none. */
  function stand(cap, foe) {
    const plan = CRUISER_PLANS[CRUISER_OF[cap.side]];
    if (!plan) return null;
    const c = makeCruiser(world, plan, {
      side: cap.side, palette: cap.palette, arrival: cap.arrival, flagship: cap, battle: true, // its parts are a battle capital's: who may break them, how they shoot
      cap, foe, toward: new Vector3(), along: new Vector3(), up: new Vector3(), hand: 1, over: 1, // its frame (see stationOf): over its capital, or under it (-1)
    });
    stationOf(c, c.flight.position);
    c.hand = c.up.dot(upOf(cap.flight.quaternion, _at)) < 0 ? -1 : 1;
    let room = -Infinity;
    for (const over of [1, -1]) { // over it, or under it where a planet or the star's heat leaves no room
      const { over: held } = c;
      c.over = over;
      stationOf(c, _at);
      lieOf(c, _at, foe.flight.position, _q);
      const gap = bodyClearance(c.hull, _at, _q, bodies, CAPITAL_KEEP * 2);
      if (gap <= room) { c.over = held; continue; }
      room = gap;
      c.flight.position.copy(_at);
      c.flight.quaternion.copy(_q);
    }
    stationOf(c, _at);
    armCruiser(world, c, rng, { paid: true }); // what they pay is still to come (the design, §12: build 3)
    cap.cruiser = c;
    sim.cruisers.push(c);
    return c;
  }

  /** Whether cruiser `c` does its job: whole enough, here, and both bars up. */
  const working = (c) => c.alive && !arriving(c) && c.cap.alive && c.foe.alive && c.cap.hullBar.hp > 0 && c.foe.hullBar.hp > 0;

  /** Cruiser `c` a step on toward its place; charging, on as it goes. A Bombard's gun lies on its shot all the while: the next, or the one in its lane. */
  function fly(c, dt) {
    const f = c.flight, charging = c.volley?.shells[0].state === 'laid';
    _was.copy(f.position);
    _wasTurn.copy(f.quaternion);
    const near = bodiesNear(c.hull, f.position, bodies, CAPITAL_KEEP * 2, _near);
    const before = near.length ? bodyClearance(c.hull, f.position, f.quaternion, near, CAPITAL_KEEP) : Infinity;
    if (c.alive && !charging) {
      if (sim.battleOver) _want.set(0, 0, 0); // the way out opens as a battle ends, and it cannot steer round it: it lies where it is
      else {
        stationOf(c, _want).sub(f.position).multiplyScalar(EASE).add(c.cap.flight.velocity);
        _want.clampLength(0, CRUISER_PACE * CAPITAL_SPEED);
      }
      f.velocity.lerp(_want, Math.min(1, SETTLE * dt));
    }
    if (c.alive && !sim.battleOver) {
      if (c.design !== 'bombard') lieOf(c, f.position, c.foe.flight.position, c.aim);
      else if (c.volley) bear(c, f.position, c.volley.shells[0].to);
      else {
        sight(c, GREAT_GUN.charge);
        bear(c, f.position, _toward);
      }
    }
    f.position.addScaledVector(f.velocity, dt);
    if (c.alive) f.quaternion.rotateTowards(c.aim, CRUISER_TURN * dt);
    holdClear(c, _was, _wasTurn, before, near);
    if ((c.grind -= dt) > 1e-9) return;
    c.grind = CAPITAL_GRIND;
    world.grind(c);
  }

  /** Each lamp's missile a step on, and every `LAMP.look` a missile for each lamp with none, the nearest to the ship first. */
  function stepLamps(c, dt) {
    let free = 0;
    for (const l of c.lamps) {
      l.wait -= dt;
      if (l.shot && !(l.part.alive && l.shot.active && l.shot.serial === l.serial)) { // it is gone, or the lamp is
        l.shot = null;
        l.wait = 0;
      }
      if (l.shot && (l.lit -= dt) <= 1e-9) {
        emit({ type: 'lampBurn', id: c.id, from: l.part.flight.position.clone(), to: l.shot.pos.clone() });
        sim.ordnance.shootDown(l.shot);
        l.shot = null;
        c.burnt++;
      }
      if (l.part.alive && !l.shot && l.wait <= 1e-9) free++;
    }
    if ((c.look -= dt) > 1e-9) return;
    c.look = LAMP.look;
    if (free === 0) return;
    _missiles.length = 0;
    sim.ordnance.forEachActive((o) => {
      if (o.kind !== 'missile' || o.owner !== 'enemy' || !hostile(c.side, o.side)) return; // never yours or your mates', whoever's lamp it is
      if (o.pos.distanceToSquared(c.flight.position) > LAMP.reach ** 2 || c.lamps.some((l) => l.shot === o)) return;
      _missiles.push(o);
    });
    _missiles.sort((a, b) => a.pos.distanceToSquared(c.flight.position) - b.pos.distanceToSquared(c.flight.position) || a.index - b.index);
    for (const o of _missiles) {
      if (free-- === 0) break;
      let best = null, most = -Infinity;
      for (const l of c.lamps) { // the lamp that looks at it best
        if (!l.part.alive || l.shot || l.wait > 1e-9) continue;
        const k = l.part.mount.up.dot(_at.copy(o.pos).sub(l.part.flight.position).normalize());
        if (k > most) [best, most] = [l, k];
      }
      Object.assign(best, { shot: o, serial: o.serial, lit: LAMP.light, wait: LAMP.every });
    }
    _missiles.length = 0;
  }

  /** The great gun a step on: its wait, its breech open and its lane laid for the last of it, and its shot, unless it is spoiled. */
  function stepGun(c, dt, on) {
    const breech = breechOf(c), charging = c.volley?.shells[0].state === 'laid';
    if (on && breech.alive) {
      if (charging && isSpoiled(c, breech)) {
        c.volley = null;
        c.wait = waitOf(c);
        c.spoilt++;
        emit({ type: 'shotSpoiled', id: c.id, pos: breech.flight.position.clone() });
        return;
      }
      c.wait -= dt;
      if (!c.volley && c.wait <= GREAT_GUN.charge + 1e-9) charge(c, breech);
    }
    if (!c.volley) return;
    const [shell] = c.volley.shells;
    if (shell.state === 'laid') holdLane(c);
    c.volley = stepVolley(c, dt, { off: shell.state === 'laid' && !(on && breech.alive), damage: GREAT_GUN.damage, emit, land(s) {
      const { hullBar: bar } = c.foe;
      if (!c.foe.alive || bar.hp <= MIN_BAR || c.cap.hullBar.hp <= 0) return; // a bar's last is its rival's, or yours
      bar.hp = Math.max(MIN_BAR, bar.hp - s.damage);
      emit({ type: 'broadsideHit', id: c.foe.id, from: c.id, pos: hullPoint(c.foe, s.local, new Vector3()), damage: s.damage, great: true });
    } });
    if (charging && shell.state !== 'laid') {
      c.shots++;
      c.wait = waitOf(c);
    }
  }

  /** Bombard `c`, at `at`, is to lie with its barrel on `mark`: into `c.aim`. */
  function bear(c, at, mark) {
    _gun.set(0, c.plan.muzzle[1], 0).applyQuaternion(c.aim).add(at); // its barrel runs over its middle
    c.aim.setFromRotationMatrix(_m.lookAt(_gun, mark, c.up));
  }

  /** Where the muzzle of `c` is, at `at` and turned `turn`, into `_gun`. */
  const muzzleOf = (c, at, turn) => _gun.fromArray(c.plan.muzzle).applyQuaternion(turn).add(at);

  /** Where a shot of `c`'s that leaves `s` seconds from now is to land, into `_toward`, `c` going on as it goes till then, and its muzzle by then, into `_gun`; returns how far along its foe's hull that is. */
  function sight(c, s) {
    const along = MARKS[c.shots % MARKS.length];
    _at.copy(c.flight.position).addScaledVector(c.flight.velocity, s);
    hullPoint(c.foe, _toward.set(0, 0, along), _toward);
    for (let i = 0; i < 2; i++) { // on where its mark will be, then from where that puts its muzzle
      bear(c, _at, _toward);
      shotMark(muzzleOf(c, _at, c.aim), c.foe, s, along, _toward);
    }
    bear(c, _at, _toward);
    muzzleOf(c, _at, c.aim);
    return along;
  }

  /** `c`'s breech opens: its lane is laid on its shot's mark, which lies still from now on; its near end goes with the muzzle (holdLane). */
  function charge(c, breech) {
    const s = Math.max(0, c.wait), along = sight(c, s);
    c.whole = breech.dmg.hull;
    c.volley = layShot(_gun, c.foe, { at: s, along });
    c.volley.great = true;
    bear(c, c.flight.position, c.volley.shells[0].to);
    emit({ type: 'cruiserCharge', id: c.id, side: c.side, pos: breech.flight.position.clone(), time: s });
  }

  /** `c`'s lane, till its shot leaves, starts at its muzzle where that is now. */
  const holdLane = (c) => layLane(c.volley, muzzleOf(c, c.flight.position, c.flight.quaternion), c.volley.shells[0].to);

  /** Part `part` of cruiser `c`'s is down, by `by`: one that kept it alive counts against you with its capital's commander, and the last of them ends it. */
  function partDown(c, part, by) {
    if (!c.alive || isSmallGun(part)) return;
    if (by === 'player') world.answer(c.cap);
    if (part.role === PART_ROLES.ram && c.volley?.shells[0].state !== 'laid') c.wait += GREAT_GUN.ram; // the shot waited for is later too
    if (c.vital.some((p) => p.alive)) return;
    breakUp(world, c, by);
  }

  return {
    stand, partDown,
    /** Every cruiser a step on. */
    step(dt) {
      for (const c of sim.cruisers) {
        if (arriving(c)) {
          c.arrival = Math.max(0, c.arrival - dt);
          continue;
        }
        if (c.apart) {
          if (c.volley) stepGun(c, dt, false);
          continue;
        }
        const on = working(c);
        c.crippled = !on && !(c.alive && c.cap.alive && world.lost() && !c.foe.alive);
        if (c.alive) fly(c, dt);
        else {
          c.flight.position.addScaledVector(c.flight.velocity, dt);
          comeApart(world, c, dt);
        }
        if (c.design === 'bombard') stepGun(c, dt, on);
        else if (on) stepLamps(c, dt);
        else lampsOut(c);
      }
    },
    /** Beaten capital `cap`'s cruiser jumps out with its fleet, unpaid; one already broken stays, a wreck. */
    leave(cap) {
      const c = cap.cruiser;
      if (!c?.alive) return;
      c.alive = false;
      lampsOut(c);
      for (const s of c.volley?.shells ?? []) s.state = 'done'; // it goes with its ship: nothing steps it on
      c.volley = null;
      strip(world, c);
      sim.cruisers.splice(sim.cruisers.indexOf(c), 1);
      emit({ type: 'cruiserOut', id: c.id, pos: c.flight.position.clone() });
    },
  };
}
