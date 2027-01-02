// A navy's cruiser that leads the last wave of its own space where that ends on a wave (docs/superpowers/specs/2026-12-24-cruisers-design.md,
// build 7): the ship of the fleet battle (cruiser.js), its parts, guns and warnings, with no capital there to fight for. The
// Bombard stands off and swings its whole length after one of you, its breech open and its lane lit; for the last of that the
// lane lies still, and its shot goes the length of the sector. The Vigil comes after you, slowly: each of its lamps lights a
// ship of its wave, which takes less harm for it (the shield drone's ward: see the world's ward), and a lamp with nobody to
// cover burns one of you, down a line that follows, holds still and burns (lineshot.js). A missile of yours no lamp ever
// touches. Whom each attack is for: bossquarry.js. It is in `sim.cruisers`, which draws it, and is `sim.waveCruiser`.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CRUISER_OF, CRUISER_PLANS, errandPlan } from '../gen/cruiserplan.js';
import { createRng } from '../core/rng.js';
import { CAPITAL_KEEP, bodiesNear, bodyClearance, holdClear } from './bodyclear.js';
import { hullGap, shipHit } from './boss.js';
import { fairGame, holdMark, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { LANE_RADIUS, LANE_TIME, lanePoint, layLane, openShot, shellAt, shellMeets, stepVolley } from './broadside.js';
import { CAPITAL_ARRIVAL, CAPITAL_GRIND } from './capital.js';
import { segmentSphereHit } from './collision.js';
import { CRESCENT_FROM } from './crescent.js';
import { GREAT_GUN, LAMP, armCruiser, breakUp, breechOf, comeApart, isSmallGun, isSpoiled, makeCruiser, waitOf } from './cruiser.js';
import { ROLE_STATS } from './ai.js';
import { createBreach } from './breach.js';
import { createDamageable, loseHull } from './damage.js';
import { upOf } from './flight.js';
import { arriving } from './hyperspace.js';
import { addLine } from './lineshot.js';
import { toughenPart } from './parthold.js';
import { EASE, lieAt, wayIn, wayOn, wayRound } from './ring.js';
import { bloomHeld } from './territory.js';

/** A navy's leads a wave from this sector on. */
export const NAVY_FROM = 4;
/**
 * The Bombard's great gun in a wave: a shot every `every` s (the first `first` s after it is here), for `harm` before the
 * sector's scale, down a lane `reach` long. It goes its way after its mark at `pace` till it is `off` from them, then round them, side on, its deck rolled to you (`lean`: a tangent; over one, right over for one under it), and from
 * `turns` s before its breech opens swings its gun after its mark at `swing` radians a second; over the last `brake` of them it slows
 * to a stand, and lies so till the shot has gone, so that its lane starts at its muzzle and lies still.
 */
export const SIEGE = Object.freeze({ every: 15, first: 13, harm: 60, off: 380, turns: 6, swing: 0.24, lean: 1.5, reach: 2200, pace: 28, brake: 4 });
/** The share of its pace Bombard `c`, leading a wave, may make, its next shot near: none from the moment its breech opens. */
export const braking = (c) => (breechOf(c).alive && !c.unmarked ? Math.min(1, Math.max(0, (c.wait - GREAT_GUN.charge) / SIEGE.brake)) : 1);
/** What a lamp's light leaves of a hit on the ship it covers, one of its wave within LAMP.reach. */
export const COVER = Object.freeze({ takes: 0.7 });
/** A free lamp's burn: one from the ship every `gap` s, a lamp's own every `every`, the first `first` s after it is here, down a line as lineshot.js has it. */
export const BURN = Object.freeze({ gap: 3, every: 6, first: 6, line: Object.freeze({ follow: 0.9, hold: 0.65, burn: 0, width: 1.5, damage: 4, reach: 900 }) });
/** The Vigil keeps this far from who it is after, at `pace`, coming round at `turn` radians a second, its top leant to them (`lean`: a tangent). */
export const CHASE = Object.freeze({ off: 420, pace: 28, turn: 0.2, lean: 0.8 });
/** Its parts that count have this share of the hull they have in a battle, where a fleet shoots at them. */
export const TOUGH = Object.freeze({ vigil: 0.8, bombard: 0.5 });
/** Its parts pay this share of what they do in a battle: 600 in all, as the Crescent's. */
export const PAYS = Object.freeze({ vigil: 2 / 3, bombard: 0.6 });
/** Its own hull before the sector's scale: any shot of yours on it counts, as on the Crescent's. Each part that counts takes its share of it when it goes, so with all of them off it is broken too. */
export const HULL = Object.freeze({ vigil: 1250, bombard: 1050 });
/** Its small guns fire this often, with nobody else's beside them. */
export const FIRES = Object.freeze({ vigil: { pdturret: 2.8 }, bombard: { pdturret: 1 } });
/** Its small guns aim this far under their own decks (a mount's cone): the Bombard's mark lies ahead of it, not over it. */
export const GUN_CONE = -0.35;
const LOOKS = 0.05;             // a lamp fires at what is this much over its plate (the sine of it)
const OFF_CAPITAL = 60;         // it keeps this far from a capital's hull

/** Which cruiser leads the last wave of sector `number` in `territory`, one that ends on a wave, for a pilot flying for `you`, or null: the Bloom's in its incursions, a navy's in its own space, but against no Bloom pilot. `twist`: an elite wave has none. */
export function leadsLast({ territory, number, you, twist = null }) {
  if (twist === 'elite' || territory?.kind !== 'rival') return null;
  if (bloomHeld(territory)) return number >= CRESCENT_FROM ? 'crescent' : null;
  return you !== 'bloom' && number >= NAVY_FROM ? CRUISER_OF[territory.sides[0]] ?? null : null;
}

/** One with an errand that is to leave when it is done with it (`errand.out`) is done once its gun is broken too: it is gone so many s later, unless you break it up first. */
export const DISARMED = 10;
const HOLDS_AT = Object.freeze({ ease: 0.35, settle: 0.6, turn: 0.12 }); // one with an errand makes for its place at this share of its distance a second, its way changing by this share, and turns so fast (rad/s)
/** The gun one with an errand fires on what lies below: the Bombard's great gun, or the lens under the Vigil's keel. */
export const errandGun = (c) => c.parts.find((p) => p.role === 'breech' || p.role === 'keellens');

const _a = new Vector3(), _b = new Vector3(), _was = new Vector3(), _want = new Vector3(), _up = new Vector3();
const _from = new Vector3(), _to = new Vector3();
const _q = new Quaternion(), _wasTurn = new Quaternion(), _m = new Matrix4();
const _near = [], _bare = [];

/**
 * A sector's, at most one. `world`: `{ sim, seed, emit, newId(), addPart(host, plan, mount, place), withdraw(part), destroy(part, by), grind(c),
 * blast(pos, harm), defeat(design), bodies, clearOf, sees(c), cut(from, to, wide), shell(ship, harm, met) }`: `clearOf` is what it keeps clear of (the bodies, and a dead ship's balls), `sees` whether it sees you, `cut` breaks the rocks
 * within `wide` of a line, `shell` has its great shot hit `ship` (`met`: broadside.js shellMeets).
 */
export function createWaveCruiser(world) {
  const { sim, emit, bodies, clearOf } = world;
  const rng = createRng(world.seed).fork('wave cruiser');

  /**
   * The cruiser `design` jumps in from the way of `from` (a direction from the middle; see ring.js wayIn), of wave `wave` (null: of none). Null with a cruiser or a battle here.
   * With a `errand` (basespace.js) it hunts nobody: from `errand.from` it makes for `errand.place` at `errand.pace`, holds there with `errand.up` over it, and fires its gun on
   * `errand.mark`, the first shot `errand.first` s after it is here, its small guns resting `errand.rests` times as long between their shots; each that lands is `errand.landed(c)`. `errand.every`: s between two of them, where it is not a battle's; `errand.shots`: how many it has, and once the last has gone, or DISARMED s after its gun is broken (`errand.disarmed()` as it is), `errand.out()`.
   * `errand.again`: it has been here before (baseboth.js): in its place at once, untold, with the `hull` and `parts` (shares, by the part's name; 0: gone) it had. `hull`: so many times as tough. What it is worth is its errand's to say.
   */
  function stand(design, from, { wave = null, palette, errand = null, hull = 1 }) {
    if (sim.waveCruiser || sim.cruisers.length) return null;
    const plan = errand ? errandPlan(design) : CRUISER_PLANS[design], c = makeCruiser(world, plan, {
      side: plan.side, palette, errand, arrival: errand?.again ? 0 : CAPITAL_ARRIVAL, flagship: null, battle: false, leads: true, wave, payScale: PAYS[design],
      normal: null, rounds: null, ai: {}, harm: new Map(), hit: null, // the way round it goes; whom its attacks are for and who has lately hurt it (bossquarry.js); whom its shot has met
      dmg: createDamageable({ hull: HULL[design] * hull * sim.difficulty.hull }),
      // What hurts a ship reads of it (see the world's hurt): its hull takes your side's fire as any ship's does.
      role: design, class: ROLE_STATS[design].class, friendly: false, mount: null, latch: null, breach: createBreach(), burn: null,
      wardedBy: null, wardTakes: 1, stun: 0, jam: 0, hurtAt: -Infinity,
      disarmed: 0, // s since its gun was broken, on an errand
      next: BURN.first, seen: false, turned: false,      // seconds to its lamps' next burn; whether its first charge and its first burn on you have been told
    });
    c.wait = SIEGE.first;
    c.flight.position.copy(errand ? (errand.again ? errand.place : errand.from) : wayIn(c.hull, clearOf, from));
    c.normal = wayRound(c.hull, clearOf, c.flight.position);
    if (errand) {
      c.wait = errand.first;
      lies(c, c.flight.quaternion);
    } else if (design === 'bombard') c.flight.quaternion.setFromRotationMatrix(_m.lookAt(c.flight.position, _a.set(0, 0, 0), c.normal));
    else lieAt(c.flight.position, c.normal, c.flight.quaternion);
    armCruiser(world, c, rng, { cone: GUN_CONE, paid: Boolean(errand) });
    c.fireEvery = { pdturret: FIRES[design].pdturret * (errand?.rests ?? 1) };
    for (const p of c.parts) p.wave = wave;
    for (const p of c.vital) toughenPart(p.dmg, TOUGH[design] * hull);
    for (const l of c.lamps) l.on = null; // the ship it covers
    if (errand?.again) asLeft(c, errand.again);
    sim.waveCruiser = c;
    sim.cruisers.push(c);
    emit({ type: 'cruiserIn', id: c.id, design, ...(errand && { errand: true }), ...(errand?.again && { again: true }), pos: c.flight.position.clone() });
    return c;
  }

  /** `c` with the hull and the parts it was left with. */
  function asLeft(c, { hull, parts }) {
    c.dmg.hull = c.dmg.hullMax * hull;
    for (const p of c.parts) {
      const share = parts[p.of] ?? 1;
      if (share > 0) p.dmg.hull = p.dmg.hullMax * share;
      else world.withdraw(p);
    }
  }

  /** A navy's, if one is here; its satellite over a planet is no ship of its waves (rivalsat.js), nor is the rogues' (roguecruiser.js). */
  const its = () => (sim.waveCruiser?.leads && !sim.waveCruiser.sat && !sim.waveCruiser.rogue ? sim.waveCruiser : null);

  /** Its hull is gone, or its last part that counts, by `by`: those still standing go with it, and pay as if shot off. */
  function down(c, by) {
    if (!c.alive) return;
    c.alive = false;
    if (by) for (const p of c.vital) if (p.alive) world.destroy(p, by);
    breakUp(world, c, by);
  }

  /** Where its movement is for: you, or where you were last seen. */
  const quarry = () => (sim.player.alive && !sim.player.unseen ? sim.player.flight.position : sim.lastSeen);

  /** `c` a step on along its own way (`go(dt)` sets its velocity and turns it), clear of every body and off every capital. */
  function fly(c, dt, go) {
    const f = c.flight;
    _was.copy(f.position);
    _wasTurn.copy(f.quaternion);
    const near = bodiesNear(c.hull, f.position, clearOf, CAPITAL_KEEP * 2, _near);
    const before = near.length ? bodyClearance(c.hull, f.position, f.quaternion, near, CAPITAL_KEEP) : Infinity;
    go(dt);
    for (const cap of sim.capitals) { // it backs off one of yours
      const gap = hullGap(cap, f.position) - c.radius - OFF_CAPITAL;
      if (gap < 0) f.velocity.addScaledVector(_a.copy(f.position).sub(cap.flight.position).normalize(), Math.min(40, -gap) * dt);
    }
    f.position.addScaledVector(f.velocity, dt);
    holdClear(c, _was, _wasTurn, before, near);
    if ((c.grind -= dt) > 1e-9) return;
    c.grind = CAPITAL_GRIND;
    world.grind(c);
  }

  /** On its way at `pace` after its quarry till it is `off` from them, then round them. */
  function follow(c, { off, pace }, dt) {
    const f = c.flight;
    _want.copy(f.position).sub(quarry());
    const r = Math.max(1, _want.length()), inward = Math.max(-pace, Math.min(pace, (off - r) * EASE));
    _want.divideScalar(r);
    _a.crossVectors(c.normal, _want);
    if (_a.lengthSq() < 1e-4) upOf(f.quaternion, _a);
    _want.multiplyScalar(inward).addScaledVector(_a.normalize(), Math.sqrt(Math.max(0, pace * pace - inward * inward)));
    wayOn(c, _want, pace, _near, dt);
  }

  /** The Vigil: after its quarry, its bow along its way. */
  function chase(c, dt) {
    const f = c.flight;
    follow(c, CHASE, dt);
    if (f.velocity.lengthSq() < 1) return;
    _up.copy(quarry()).sub(f.position).normalize();
    _up.multiplyScalar(_up.dot(c.normal) < 0 ? -CHASE.lean : CHASE.lean).add(c.normal); // its deck, and the lamps on it, leant to them, or its keel with you under it
    _q.setFromRotationMatrix(_m.lookAt(_a.set(0, 0, 0), f.velocity, _up));
    f.quaternion.rotateTowards(_q, CHASE.turn * dt);
  }

  /** The Bombard: after its quarry, side on to them; near a shot it slows to a stand and its gun swings after its mark, but while its lane lies still. */
  function bear(c, dt) {
    const f = c.flight, v = c.volley, laid = v?.shells[0].state === 'laid';
    if (laid) f.velocity.set(0, 0, 0); // it stands to fire
    else {
      follow(c, SIEGE, dt);
      f.velocity.clampLength(0, braking(c) * SIEGE.pace);
    }
    if (laid && !v.swings) return;
    if (!v?.swings && !(c.wait <= GREAT_GUN.charge + SIEGE.turns && breechOf(c).alive)) {
      _up.copy(quarry()).sub(f.position).normalize().multiplyScalar(SIEGE.lean).add(c.normal); // its deck, its guns and its breech, rolled to you
      f.quaternion.rotateTowards(_q.setFromRotationMatrix(_m.lookAt(_a.set(0, 0, 0), f.velocity, _up)), SIEGE.swing * dt);
      return;
    }
    const mark = v?.swings ? v.foe : null, to = mark ? _to.copy(mark.flight.position).addScaledVector(mark.flight.velocity, LANE_TIME + mark.flight.position.distanceTo(f.position) / 600) : _to.copy(quarry());
    _from.set(0, c.plan.muzzle[1], 0).applyQuaternion(f.quaternion).add(f.position); // its barrel runs over its middle
    _up.copy(upOf(f.quaternion, _up)).multiplyScalar(20).add(c.normal); // upright, by and by
    _q.setFromRotationMatrix(_m.lookAt(_from, to, _up));
    f.quaternion.rotateTowards(_q, SIEGE.swing * dt);
  }

  /** The lane of `c`'s shot laid as its gun lies: from its muzzle, to SIEGE.reach, or the first body or great hull in it. */
  function lay(c) {
    const f = c.flight, v = c.volley;
    _a.fromArray(c.plan.muzzle).applyQuaternion(f.quaternion).add(f.position);
    _b.set(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(SIEGE.reach).add(_a);
    let k = 1;
    for (const b of bodies) k = Math.min(k, segmentSphereHit(_a, _b, b.pos, b.radius) ?? 1);
    for (const hull of sim.solidHulls) if (hull !== c) k = Math.min(k, shipHit(hull, _a, _b, 0, 1) ?? 1);
    layLane(v, _a, _b.lerpVectors(_a, _b, k));
  }

  const anywhere = () => true;

  /** The great gun a step on (see SIEGE and cruiser.js GREAT_GUN): its wait, its breech open and its lane after its mark, still for the last LANE_TIME of it, and its shot. */
  function stepSiege(c, dt) {
    const breech = breechOf(c), up = c.alive && breech.alive, laid = c.volley?.shells[0].state === 'laid';
    if (up) {
      if (laid && isSpoiled(c, breech)) {
        spoil(c, breech, SIEGE.every);
        spend(c, 'siege');
        return;
      }
      c.wait -= dt;
      if (!c.volley && c.wait <= GREAT_GUN.charge + 1e-9) {
        const mark = markFor(c, sim, 'siege', { seen: world.sees(c), may: anywhere, squad: true });
        if (mark && c.unmarked) { // found again: it stops to fire, as for any shot
          c.unmarked = false;
          c.wait = GREAT_GUN.charge + SIEGE.brake;
        } else if (mark) {
          holdMark(c, 'siege', sim.time);
          c.wait = GREAT_GUN.charge;
          c.whole = breech.dmg.hull;
          c.volley = openShot(mark, c.wait);
          c.volley.great = c.volley.swings = true;
          c.hit = new Set();
          emit({ type: 'cruiserCharge', id: c.id, side: c.side, leads: true, first: !c.seen, ...(mark !== sim.player && { mate: mark.id }), pos: breech.flight.position.clone(), time: c.wait });
          if (mark === sim.player) c.seen = true;
        } else {
          c.wait = GREAT_GUN.charge;
          c.unmarked = true; // nobody to fire at: it goes on after them
        }
      }
    }
    const v = c.volley;
    if (!v) return;
    const [shell] = v.shells;
    if (v.swings && up) {
      if (v.foe.alive) lay(c);
      if (shell.at - v.t <= LANE_TIME + 1e-9) v.swings = false; // from here it lies still
    }
    c.volley = stepVolley(c, dt, { off: shell.state === 'laid' && !up, damage: 0, emit, land() {} });
    if (laid && !c.volley) spend(c, 'siege'); // its breech gone, and the shot with it
    if (laid && shell.state !== 'laid') {
      c.shots++;
      c.wait = restAfter(c, 'siege', waitOf(c, SIEGE.every), sim.time, GREAT_GUN.charge);
      spend(c, 'siege');
    }
    if (shell.state !== 'laid') strikes(c, v, shell);
  }

  /** `c`'s shot under way is spoiled, `gun` of its hurt so much, and the next is `every` s off. */
  function spoil(c, gun, every) {
    c.volley = null;
    c.wait = waitOf(c, every);
    c.spoilt++;
    emit({ type: 'shotSpoiled', id: c.id, leads: true, first: c.spoilt === 1, ...(c.errand && { errand: true }), pos: gun.flight.position.clone() });
  }

  /** `shell` of `c`'s volley `v`, on its way over the last step: it hits each of you it passes, once, and breaks the rocks in its lane. */
  function strikes(c, v, shell) {
    for (const ship of [sim.player, ...sim.wing]) {
      if (c.hit.has(ship.id) || !ship.alive || arriving(ship) || (ship !== sim.player && !fairGame(ship, sim))) continue;
      const met = shellMeets(v, shell, ship.flight.position);
      if (!met) continue;
      c.hit.add(ship.id);
      world.shell(ship, SIEGE.harm * sim.difficulty.damage, met, c.id);
    }
    if (c.volley) world.cut(lanePoint(shell, shellAt(v, shell, v.step), _a), lanePoint(shell, shellAt(v, shell), _b), LANE_RADIUS);
  }

  /** One with an errand lies, its gun on its mark: the Bombard with its whole length, the Vigil level, its bow that way. Into `out`. */
  function lies(c, out) {
    const { mark: { flight: { position: to } }, up } = c.errand, at = c.flight.position;
    _to.copy(to);
    if (c.design !== 'bombard') _to.addScaledVector(up, up.dot(_a.copy(at).sub(to)));
    return out.setFromRotationMatrix(_m.lookAt(at, _to, up));
  }

  /** One with an errand: in to its place and still there, its gun coming onto its mark; it stands to fire. */
  function holdPlace(c, dt) {
    const f = c.flight, { place, pace } = c.errand;
    if (c.volley?.shells[0].state === 'laid') f.velocity.set(0, 0, 0);
    else f.velocity.lerp(_want.copy(place).sub(f.position).multiplyScalar(HOLDS_AT.ease).clampLength(0, pace), Math.min(1, HOLDS_AT.settle * dt));
    f.quaternion.rotateTowards(lies(c, _q), HOLDS_AT.turn * dt);
  }

  /** …and its gun a step on, as stepSiege's: the wait, the warning with its lane lit, a shot that is spoiled, or one that goes down it and lands. */
  function stepErrand(c, dt) {
    const { every = GREAT_GUN.every, shots = Infinity } = c.errand, gone = c.shots + c.spoilt;
    const gun = errandGun(c), up = c.alive && gun.alive;
    if (c.errand.out && c.alive && !gun.alive) {
      if (c.disarmed === 0) c.errand.disarmed();
      c.disarmed += dt;
    }
    if (!c.volley && (gone >= shots || c.disarmed >= DISARMED)) return void c.errand.out();
    const laid = c.volley?.shells[0].state === 'laid';
    if (up) {
      if (laid && isSpoiled(c, gun)) return void spoil(c, gun, every);
      c.wait -= dt;
      if (!c.volley && c.wait <= GREAT_GUN.charge + 1e-9) {
        c.whole = gun.dmg.hull;
        c.volley = openShot(c.errand.mark, c.wait);
        c.volley.great = true;
        c.volley.burns = c.design === 'vigil';
        c.hit = new Set();
        layLane(c.volley, _a.fromArray(c.plan.muzzle).applyQuaternion(c.flight.quaternion).add(c.flight.position), c.errand.mark.flight.position);
        emit({ type: 'cruiserCharge', id: c.id, side: c.side, design: c.design, errand: true, ...(c.errand.mark.sat && { at: 'sat' }), first: c.shots + c.spoilt === 0, pos: gun.flight.position.clone(), time: c.wait });
      }
    }
    const v = c.volley;
    if (!v) return;
    const [shell] = v.shells;
    c.volley = stepVolley(c, dt, { off: shell.state === 'laid' && !up, damage: 0, emit, land: () => c.errand.landed(c) });
    if (laid && shell.state !== 'laid') {
      c.shots++;
      c.wait = waitOf(c, every);
    }
    if (shell.state !== 'laid') strikes(c, v, shell);
  }

  /** Whether lamp `l` of `c`'s has `at` over its own plate with none of its ship between. */
  function looksAt(c, l, at) {
    _b.copy(at).sub(l.part.flight.position);
    const d = _b.length();
    if (d < 1e-6 || _b.dot(l.part.mount.up) < LOOKS * d) return false;
    return shipHit(c, _a.copy(l.part.flight.position).addScaledVector(l.part.mount.up, l.part.radius), at, 0, 1) === null;
  }

  /** The Vigil's free lamps by turns, the one longest cold first: each burns whom it is after. */
  function stepBurn(c, dt) {
    for (const l of c.lamps) l.wait -= dt;
    c.next -= dt;
    if (c.next > 0) return;
    c.next = LAMP.look;
    let cold = null;
    const lamp = (f) => {
      cold = null;
      for (const l of c.lamps) if (l.part.alive && !l.on && l.wait <= 0 && (!cold || l.wait < cold.wait) && looksAt(c, l, f.position)) cold = l;
      return cold !== null;
    };
    const mark = markFor(c, sim, 'burn', { seen: world.sees(c), may: (f) => f.position.distanceTo(c.flight.position) <= BURN.line.reach && lamp(f), squad: true });
    if (!mark || !lamp(mark.flight)) return;
    const l = cold, { follow, hold } = BURN.line;
    const shot = addLine(sim.lines, {
      ship: l.part, spec: BURN.line, muzzle: (out) => out.copy(l.part.flight.position).addScaledVector(l.part.mount.up, l.part.radius),
      lead: (t, out) => out.copy(mark.flight.position).addScaledVector(mark.flight.velocity, t),
    });
    if (!shot) return;
    l.wait = BURN.every;
    holdMark(c, 'burn', sim.time);
    showsTill(c, 'burn', sim.time + follow + hold);
    emit({ type: 'lampTurns', id: c.id, first: !c.turned, ...(mark !== sim.player && { mate: mark.id }), pos: l.part.flight.position.clone(), time: follow + hold });
    if (mark === sim.player) c.turned = true;
    c.next = restAfter(c, 'burn', BURN.gap, sim.time, 0, 1, BURN.gap / 2);
    spend(c, 'burn');
  }

  /** Whether lamp `l`'s hold on ship `e` of `c`'s side may be: here, in reach, and warded by nobody else. */
  const covers = (c, e) => e.alive && !arriving(e) && !e.hidden && !e.mount && e.side === c.side && !e.claim && e.wardedBy === null && !world.wards(e)
    && e.flight.position.distanceToSquared(c.flight.position) <= LAMP.reach ** 2;

  return {
    stand, down,
    /** One with an errand is done with it: it jumps out, unbroken and unpaid. */
    leave() {
      const c = its();
      if (!c?.alive) return;
      c.alive = false;
      for (const l of c.lamps) l.shot = l.on = null;
      for (const p of c.parts) if (p.alive) world.withdraw(p);
      sim.cruisers.splice(sim.cruisers.indexOf(c), 1);
      sim.waveCruiser = null;
      emit({ type: 'cruiserOut', id: c.id, pos: c.flight.position.clone() });
    },
    /** A great blow on one with an errand (satellite.js): the shot it gathers is lost if that `spoils` it, and `share` of all its parts that count off those of them that stand, none left under `least` of its own. Whether a shot was lost. */
    cripple(share, least, spoils) {
      const c = its(), up = c.vital.filter((p) => p.alive), off = (share * c.vital.reduce((n, p) => n + p.dmg.hullMax, 0)) / Math.max(1, up.length), gun = errandGun(c), was = gun.dmg.hull, spoilt = spoils && c.volley?.shells[0].state === 'laid';
      if (spoilt) spoil(c, gun, c.errand.every ?? GREAT_GUN.every);
      for (const { dmg } of up) dmg.hull = Math.max(Math.min(dmg.hull, dmg.hullMax * least), dmg.hull - off);
      if (!spoils) c.whole -= was - gun.dmg.hull; // (nor does what it took off the gun count towards that)
      return spoilt;
    },
    /** After the world's own ward: each lamp keeps the ship it covers while it may, and a free one takes the nearest bare ship. */
    cover() {
      const c = its();
      if (!c?.alive || arriving(c) || !c.lamps.length) return;
      const hold = (l) => {
        l.on.wardedBy = l.part.id;
        l.on.wardTakes = COVER.takes;
      };
      for (const l of c.lamps) {
        if (l.on && l.part.alive && covers(c, l.on)) hold(l);
        else l.on = null;
      }
      if (!c.lamps.some((l) => l.part.alive && !l.on)) return;
      _bare.length = 0;
      for (const e of sim.enemies) if (covers(c, e)) _bare.push(e);
      _bare.sort((a, b) => a.flight.position.distanceToSquared(c.flight.position) - b.flight.position.distanceToSquared(c.flight.position) || a.id - b.id);
      for (const l of c.lamps) {
        if (!l.part.alive || l.on) continue;
        if (!_bare.length) break;
        l.on = _bare.shift();
        hold(l);
      }
      _bare.length = 0;
    },
    /** Its part `part` is down, by `by`: one that counts takes its share of the ship with it, a ram makes its next shot later. */
    partDown(c, part, by) {
      if (!c.alive || isSmallGun(part)) return;
      if (part.role === 'recoilram' && c.volley?.shells[0].state !== 'laid') c.wait += GREAT_GUN.ram;
      loseHull(c.dmg, (c.dmg.hullMax * part.dmg.hullMax) / c.vital.reduce((n, p) => n + p.dmg.hullMax, 0));
      if (c.dmg.hull <= 1e-6 || !c.vital.some((p) => p.alive)) down(c, by);
    },
    step(dt) {
      const c = its();
      if (!c) return;
      if (arriving(c)) {
        c.arrival = Math.max(0, c.arrival - dt);
        return;
      }
      if (c.alive) fly(c, dt, c.errand ? (t) => holdPlace(c, t) : c.design === 'bombard' ? (t) => bear(c, t) : (t) => chase(c, t));
      else {
        if (!c.apart) c.flight.position.addScaledVector(c.flight.velocity, dt);
        comeApart(world, c, dt);
      }
      if (c.errand) stepErrand(c, dt);
      else if (c.design === 'bombard') stepSiege(c, dt);
      if (c.design === 'bombard') return;
      if (c.alive) stepBurn(c, dt);
    },
  };
}
