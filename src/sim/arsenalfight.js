// The Arsenal's fight (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md): its course and its half roll, its
// doors stepped (their rules: launchdoors.js) and the missiles they send put into flight, its torpedoes, its rocket
// lane, what a frame blown up or a torpedo shot down beside it tears off it, and how its deck guns take their turns
// between the waves. What any ship flies and aims by is ai.js's, which hands it in (its HELM):
// that file imports this one. The world calls `fireArsenal`, `blowFrame` and `torpedoTears`.
import { Quaternion, Vector3 } from 'three';
import { stageOf } from './boss.js';
import { SHARE, beatAfter, holdMark, markFor, mateOf, restAfter, showsTill, spend } from './bossquarry.js';
import { forwardOf, rightOf } from './flight.js';
import { CAP, DOORS, EVERY, FRAMES, JAM_EVERY, MISSILE, RELOAD, SHUT, createDoors, gunSpeaks, gunsTogether, jammed, loseFrame, sideOf, sideToShow, stepDoors, waving } from './launchdoors.js';
import { barrel, gunPoint, pivotOf } from './pivots.js';

/** A frame's blast knocks the ship this fast (u/s) away from the side it was on, harder with its missiles in it. */
const KNOCK = Object.freeze({ full: 7, empty: 3 });
/** A deck gun fires this many times as often while they fire together. */
export const HEAVY = 3;
const OVER = 2.4; // a wave that goes over the top leaves tipped this much toward the sky, for each 1 straight out

/** Its half roll, to put a fresh side to you: so long to turn over, and no other for `rest` after it. */
export const ROLL = Object.freeze({ time: 5, rest: 12 });
/**
 * Its torpedoes, from phase 2, its hatches in turn: one due `every` this long (a lost hatch's turn goes by), the first
 * `first` after the phase comes, its hatch lifting for `tell` before. Shot down within `near` of its hull it tears
 * `tears` of the hull off.
 */
export const TORPEDO = Object.freeze({ every: 14, first: 3, tell: 1.2, speed: 60, turn: 0.8, damage: 30, life: 11, size: 2.6, near: 70, tears: 0.03 });
/**
 * Its rocket boxes, for a player off its bow (within `cone` of dead ahead and `reach` of it): a lane shows for `tell`,
 * `width` to each side of its middle, then `count` rockets fly straight down it over `over`, half from each box it has.
 */
export const ROCKETS = Object.freeze({ every: 12, tell: 1.2, count: 12, over: 1.5, damage: 8, speed: 260, life: 2.8, cone: (25 * Math.PI) / 180, reach: 600, width: 10 });
const BOW = 125; // where its lane begins, ahead of its middle
const HULL_BOX = Object.freeze([30, 40, 130]); // half its beam, height and length, for how near it a torpedo is

/** Its mind as it arrives: its doors, and its roll, torpedoes and rocket lane. */
export const createArsenal = () => ({
  called: false, // whether its first klaxon has sounded (the comms say what it is for, once)
  doors: createDoors(),
  roll: { up: 1, left: 0, rest: 0, phase: 1, owed: false }, // `up`: -1 once it is belly up; `left`: radians of the roll still to turn
  torpedo: { clock: TORPEDO.first, hatch: 0, since: Infinity }, // `hatch`: whose turn is next; `since`: seconds since the last left
  lane: { clock: ROCKETS.every / 2, tell: 0, sent: 0, wait: 0, firing: false, from: new Vector3(), dir: new Vector3(), far: 0 },
  did: [], // what it did this step besides its doors
});

const _v = new Vector3(), _way = new Vector3(), _up = new Vector3(0, 1, 0), _inv = new Quaternion(), _q = new Quaternion();
const _right = new Vector3(), _fwd = new Vector3(), _across = new Vector3();
const ROLL_AXIS = new Vector3(0, 0, 1);
const clamp1 = (x) => Math.max(-1, Math.min(1, x));

/** The side of `ship` that `at` is on: 1 its right, -1 its left. */
export const sideTo = (ship, at) => (_v.copy(at).sub(ship.flight.position).applyQuaternion(_inv.copy(ship.flight.quaternion).invert()).x >= 0 ? 1 : -1);

/** How many of `ship`'s missiles fly. */
export function flyingOf(ship, sim) {
  let n = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === ship.id) n++; });
  return n;
}

/**
 * Its roll a step on, turned over at its own pace, no two within ROLL.rest: owed as its second phase comes (made unless
 * the side to you is then the fresher), and else whenever the side to you should change (see sideToShow). Whether it is turning.
 */
function stepRoll(ship, sim, dt, facing) {
  const { roll, doors } = ship.ai, phase = stageOf(ship);
  roll.rest = Math.max(0, roll.rest - dt);
  if (phase === 2 && roll.phase === 1) roll.owed = true;
  roll.phase = phase;
  if (roll.left === 0) {
    if (roll.rest > 0) return false;
    const stand = (side) => doors.frames.filter((f, i) => !f.gone && sideOf(i) === side).length;
    const fresh = roll.owed && stand(-facing) > 0 && stand(-facing) >= stand(facing);
    roll.owed = false;
    if (!fresh && sideToShow(doors, facing) === facing) return false;
    roll.left = Math.PI;
  }
  const turn = Math.min(roll.left, (Math.PI / ROLL.time) * dt);
  ship.flight.quaternion.multiply(_q.setFromAxisAngle(ROLL_AXIS, turn)).normalize();
  roll.left -= turn;
  if (roll.left === 0) {
    roll.up = -roll.up;
    roll.rest = ROLL.rest;
  }
  return true;
}

/** This share of its waves go for a wingman, fewer than of any other attack (bossquarry.js SHARE): with one open at a time, theirs cannot all come on top of yours. */
const WAVE_SHARE = 0.12;

/** A test of a ship's flight: near enough to `ship` for a missile at `speed` for `life` seconds to get there. */
const within = (ship, { speed, life }) => (f) => f.position.distanceTo(ship.flight.position) <= speed * life;

/**
 * Its doors a step on (launchdoors.js), each wave for one ship from its klaxon to its last missile, and each missile of
 * the jammed doors (`jammed`, a mark of its own: they owe nothing for the waves before) for one: you, or a wingman (see
 * bossquarry.js). It keeps `facing` you whomever a wave is for.
 */
function stepWaves(ship, sim, dt, facing, seen) {
  const { doors } = ship.ai, stuck = jammed(doors), under = !stuck && waving(doors);
  if (!under && ship.ai.marks?.doors?.held) spend(ship, 'doors');
  markFor(ship, sim, stuck ? 'jammed' : 'doors', { seen, may: within(ship, MISSILE), held: under, share: stuck ? SHARE : WAVE_SHARE });
  stepDoors(doors, dt, { phase: stageOf(ship), facing, flying: flyingOf(ship, sim) });
  for (const { type, frames } of doors.did) {
    if (type === 'klaxon') {
      const every = frames.length > 0 ? EVERY[doors.phase] : RELOAD.every;
      doors.next += beatAfter(ship, 'doors', every, sim.time, frames.length > 0 ? SHUT : RELOAD.shut) - every; // no two waves at once
      holdMark(ship, 'doors', sim.time);
    } else if (type === 'launch' && jammed(doors)) doors.jam += beatAfter(ship, 'jammed', JAM_EVERY, sim.time, 0, 0) - JAM_EVERY; // the world sends it at its mark, and spends it
  }
}

/** Its torpedo hatches a step on: one leaves the hatch whose turn it is as it falls due, if it has it still and the cap has room. */
function stepTorpedoes(ship, sim, dt, seen) {
  const { torpedo, did } = ship.ai;
  torpedo.since += dt;
  if (stageOf(ship) < 2) return;
  markFor(ship, sim, 'torpedo', { seen, may: within(ship, TORPEDO), held: torpedo.clock < TORPEDO.tell });
  torpedo.clock -= dt;
  if (torpedo.clock > 0) return;
  const hatch = ship.parts.filter((p) => p.role === 'hatch')[torpedo.hatch];
  if (hatch?.alive) {
    if (flyingOf(ship, sim) >= CAP) return; // it goes as soon as there is room
    did.push({ type: 'torpedo', hatch });
    torpedo.since = 0;
  }
  torpedo.hatch = 1 - torpedo.hatch;
  torpedo.clock += hatch?.alive ? beatAfter(ship, 'torpedo', TORPEDO.every, sim.time, TORPEDO.tell) : TORPEDO.every; // the world sends it at its mark, and spends it
}

/** How far hatch `i` of its two stands open, 0 to 1: up before its torpedo leaves, and a moment after. */
export function hatchOpen(ship, i) {
  const { torpedo } = ship.ai;
  if (torpedo.since < 2.3 && i !== torpedo.hatch) return Math.min(1, (2.3 - torpedo.since) / 0.8); // shutting
  return stageOf(ship) >= 2 && i === torpedo.hatch ? Math.max(0, Math.min(1, 1 - torpedo.clock / TORPEDO.tell)) : 0;
}

/** Its rocket boxes that stand. */
const boxes = (ship) => ship.parts.filter((p) => p.role === 'rockets' && p.alive);

/** Its rocket lane a step on: laid at you or a wingman off its bow (see bossquarry.js), shown, then its rockets down it one after another. */
function stepLane(ship, sim, dt, seen, attackAim) {
  const { lane, did, roll } = ship.ai;
  lane.clock -= dt;
  if (!lane.firing && lane.tell <= 0 && lane.clock > 0) return;
  const left = boxes(ship);
  if (left.length === 0) {
    lane.tell = 0;
    lane.firing = false;
    return;
  }
  if (lane.firing) {
    const count = (ROCKETS.count / 2) * left.length;
    lane.wait -= dt;
    while (lane.wait <= 0 && lane.sent < count) {
      did.push({ type: 'rocket', n: lane.sent++ });
      lane.wait += ROCKETS.over / count;
    }
    if (lane.sent >= count) lane.firing = false;
    return;
  }
  if (lane.tell > 0) {
    lane.tell -= dt;
    if (lane.tell <= 0) Object.assign(lane, { firing: true, sent: 0, wait: 0 });
    return;
  }
  if (roll.left > 0) return;
  forwardOf(ship.flight.quaternion, _fwd);
  const mark = markFor(ship, sim, 'lane', { seen, may: (f) => _v.copy(f.position).sub(ship.flight.position).length() <= ROCKETS.reach && _fwd.angleTo(_v) <= ROCKETS.cone });
  if (!mark) return;
  const t = attackAim(ship, sim, 'lane').position;
  lane.from.copy(ship.flight.position).addScaledVector(_fwd, BOW);
  lane.dir.copy(t).sub(lane.from).normalize();
  lane.far = lane.from.distanceTo(t);
  lane.tell = ROCKETS.tell;
  lane.clock = restAfter(ship, 'lane', ROCKETS.every, sim.time, ROCKETS.tell + ROCKETS.over);
  showsTill(ship, 'lane', sim.time + ROCKETS.tell + ROCKETS.over);
  did.push({ type: 'lane' });
}

/** Its controls this step: its course, held on its back once it has rolled over, with `act: 'doors'` when its doors, hatches or rocket boxes do something (see the world's ACTS). */
export function arsenal(ship, sim, dt, { attackAim, flyCourse, target, visible }) {
  const { doors, roll, did } = ship.ai, facing = sideTo(ship, target(sim).position), seen = visible(sim, ship);
  did.length = 0;
  stepWaves(ship, sim, dt, facing, seen);
  const rolling = stepRoll(ship, sim, dt, facing);
  stepTorpedoes(ship, sim, dt, seen);
  stepLane(ship, sim, dt, seen, attackAim);
  const c = flyCourse(ship, sim, dt);
  // The helm rights a ship it steers: rolling it is left alone, and belly up it is held so.
  const held = rolling ? { ...c, roll: 0 } : roll.up < 0 ? { ...c, roll: clamp1(-rightOf(ship.flight.quaternion, _right).y * 3) } : c;
  return doors.did.length > 0 || did.length > 0 ? { ...held, act: 'doors' } : held;
}

/** The gun of its doors that door `cell` of frame `frame` is (null: the reload hatch's; see gen/warships/arsenal.js arsenalPlan). */
const doorGun = (frame, cell) => (frame ?? FRAMES) * DOORS + cell;

/** Whom a missile or torpedo (`attack`) goes after: its wingman, null once they are down (it flies on straight), else `prey`. */
function sentAt(ship, attack, prey) {
  const mate = mateOf(ship, attack);
  return mate ? (mate.alive ? mate : null) : prey;
}

/** A torpedo out of `hatch`, up off its deck (whichever way up that is now), and after its mark. */
function sendTorpedo(ship, sim, hatch, { emit, forMate, prey: you, scale, kind, side }) {
  const prey = sentAt(ship, 'torpedo', you);
  const up = hatch.mount.normal.clone().applyQuaternion(ship.flight.quaternion), pos = hatch.flight.position.clone().addScaledVector(up, 8);
  const spawned = sim.ordnance.spawn({
    kind: 'missile', torpedo: true, size: TORPEDO.size, pos, vel: up.clone().multiplyScalar(TORPEDO.speed), damage: TORPEDO.damage * scale, blast: MISSILE.blast, life: TORPEDO.life,
    turnRate: TORPEDO.turn, speed: TORPEDO.speed, target: prey, targetId: prey?.id ?? -1, owner: 'enemy', source: ship.id, damageKind: kind, side,
  });
  if (spawned) emit({ type: 'missile', pos, mouths: [pos], count: 1, homing: prey !== null, owner: 'enemy', friendly: false, torpedo: true, ...forMate('torpedo') });
  spend(ship, 'torpedo');
}

/** Rocket `n` of a lane: from a place of its own at the lane's start, straight down it, as the lane showed it. */
function sendRocket(ship, sim, n, { scale, kind, side }) {
  const { lane } = ship.ai;
  _across.crossVectors(lane.dir, _up).normalize();
  _v.crossVectors(_across, lane.dir);
  const turn = n * 2.4, off = (ROCKETS.width * (n % 3)) / 5; // some down the middle of it, none past half its width
  const pos = lane.from.clone().addScaledVector(_across, Math.cos(turn) * off).addScaledVector(_v, Math.sin(turn) * off);
  sim.projectiles.spawn({ pos, vel: lane.dir.clone().multiplyScalar(ROCKETS.speed), damage: ROCKETS.damage * scale, owner: 'enemy', side, life: ROCKETS.life, radius: 1.5, kind: 'rocket', damageKind: kind, source: ship.id });
}

/**
 * What its doors, hatches and rocket boxes did this step, in the world: a missile out of each mouth its doors sent one
 * from and a torpedo out of a hatch, each at the wingman it is for (see bossquarry.js) or at `prey` (null: they fly on
 * straight), rockets down its lane, each doing its damage `scale`d, of `kind`, for `side`; and what is seen and heard of
 * it (`emit`; `forMate(attack)`: whose it is, for an event).
 */
export function fireArsenal(ship, sim, to) {
  const { emit, forMate, scale, kind, side } = to, by = jammed(ship.ai.doors) ? 'jammed' : 'doors', prey = sentAt(ship, by, to.prey), mouths = [];
  for (const ev of ship.ai.did) {
    if (ev.type === 'torpedo') sendTorpedo(ship, sim, ev.hatch, to);
    else if (ev.type === 'rocket') sendRocket(ship, sim, ev.n, to);
    else {
      const { from, dir, far } = ship.ai.lane;
      emit({ type: 'rocketLane', id: ship.id, pos: from.clone(), dir: dir.clone(), length: far + 120, width: ROCKETS.width, tell: ROCKETS.tell, life: ROCKETS.tell + ROCKETS.over, ...forMate('lane') });
      spend(ship, 'lane');
    }
  }
  for (const ev of ship.ai.doors.did) {
    if (ev.type !== 'launch') {
      const at = ev.frames.length > 0 ? ship.parts.find((p) => p.mount.door === ev.frames[0]) : null;
      const type = ev.type === 'klaxon' ? 'klaxon' : 'doorsJammed';
      emit({ type, id: ship.id, frames: [...ev.frames], pos: (at ?? ship).flight.position.clone(), ...(type === 'klaxon' && !ship.ai.called && { first: true }), ...(type === 'klaxon' && forMate('doors')) });
      ship.ai.called ||= type === 'klaxon';
      continue;
    }
    const g = doorGun(ev.frame, ev.cell), mouth = gunPoint(ship, g, new Vector3());
    barrel(ship, pivotOf(ship.plan, g), _way);
    if (ev.over) _way.addScaledVector(_up, OVER).normalize();
    const spawned = sim.ordnance.spawn({
      kind: 'missile', ribbon: true, pos: mouth, vel: _way.multiplyScalar(MISSILE.speed), damage: MISSILE.damage * scale, blast: MISSILE.blast, life: MISSILE.life,
      turnRate: ev.turn, speed: MISSILE.speed, target: prey, targetId: prey?.id ?? -1, owner: 'enemy', source: ship.id, damageKind: kind, side,
    });
    if (spawned) mouths.push(mouth);
  }
  if (by === 'jammed' && mouths.length > 0) spend(ship, by); // each of the jammed doors' takes its own mark
  if (mouths.length > 0) emit({ type: 'missile', pos: ship.flight.position.clone(), mouths, count: mouths.length, homing: prey !== null, owner: 'enemy', friendly: false });
}

/**
 * Frame `part` of `ship` is blown up: the share of its whole hull that tears off. With its missiles in it, the ship is
 * knocked and they are seen going off harmless.
 */
export function blowFrame(ship, part, emit) {
  const rounds = ship.ai.doors.frames[part.mount.door].rounds;
  const { full, tears } = loseFrame(ship.ai.doors, part.mount.door);
  ship.flight.velocity.addScaledVector(part.mount.up, -(full ? KNOCK.full : KNOCK.empty));
  emit({ type: 'frameBlow', id: ship.id, full, rounds, pos: part.flight.position.clone(), out: part.mount.up.clone() });
  return tears;
}

/** The share of its whole hull torpedo `o` of `ship`'s tears off, shot down where it is: beside its hull it does, farther off none. */
export function torpedoTears(ship, o) {
  _v.copy(o.pos).sub(ship.flight.position).applyQuaternion(_inv.copy(ship.flight.quaternion).invert());
  const gap = Math.hypot(...HULL_BOX.map((half, i) => Math.max(0, Math.abs(_v.getComponent(i)) - half)));
  return gap <= TORPEDO.near ? TORPEDO.tears : 0;
}

/**
 * Deck gun `gun`'s controls, `aimed` those it would fire by on its own (a turret's): it fires in its turn among those
 * that bear on you, and with all of them in the lull after a wave (launchdoors.js).
 */
export function deckGun(gun, aimed) {
  const { host } = gun.mount;
  gun.ai.bears = aimed.fire;
  if (!aimed.fire) return aimed;
  let place = 0, bearing = 0;
  for (const p of host.parts) {
    if (p.role !== 'turret' || !p.alive || p.stun > 0 || !p.ai.bears) continue; // a stunned one has no turn
    if (p === gun) place = bearing;
    bearing++;
  }
  return gunSpeaks(host.ai.doors, place, bearing) ? aimed : { ...aimed, fire: false };
}

/** How many times as often deck gun or any ship `e` fires now: HEAVY for an Arsenal's while its guns fire together. */
export const deckPace = (e) => (e.mount?.host.ai?.doors && gunsTogether(e.mount.host.ai.doors) ? HEAVY : 1);
