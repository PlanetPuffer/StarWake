// The Storm Fort's fight (docs/superpowers/specs/2026-12-25-storm-fort-design.md): how it holds its ground, turning; the
// round it keeps, and whom each thing in it is for (bossquarry.js); and what it throws: a dart on a wire, gas that a bolt
// then runs down, balls of lightning, a chain (stormchain.js), its walls (stormwall.js) and its surge. Each is laid first and strikes after. What any ship flies and aims by is ai.js's,
// which hands it in (its HELM): that file imports this one. The world calls `stepStorm` for what is in the air already,
// which a stun does not stop; the balls are its missiles (ordnance.js).
import { Vector3 } from 'three';
import { COIL_HEAD, CROWN_HEADS, GATE, GATES, SPIRE_HEAD } from '../gen/warships/stormfort.js';
import { phaseOf, stageOf } from './boss.js';
import { beatAfter, fairGame, markFor, mateOf, pointsAt, spend } from './bossquarry.js';
import { segmentSphereHit } from './collision.js';
import { barrel, gunPoint, reaches, turnPivot } from './pivots.js';
import { CHAIN, chainFollows, chainStands, layChain, stepChain } from './stormchain.js';
import { GREAT, THUNDER, beginThunder, inCloud, keepCloud, layStrike, stepThunder } from './stormcloud.js';
import { LIVE, WALL, layWall, letGo, stepWall, wallOver } from './stormwall.js';

export const TURN = 0.05;  // it turns this fast about its upright axis (radians a second): a whole turn in two minutes
const DRIFT = 12;          // farther off than its phase's range it drifts after you this fast (u/s)

/** One round under its cloud: `at` as in ROUNDS, to a great strike laid `great` seconds in; that lands, and the fort is spent, to light again before the next round. */
const stormRound = (great, at) => {
  const spent = great + GREAT.grow + GREAT.hold, long = spent + THUNDER.spent;
  return { long, great, at: [...at, [great, 'great'], [spent, 'spent'], [long - THUNDER.wakes, 'wakes']] };
};
/**
 * Its rounds, each `long` seconds: `[seconds in, what, how many at once]`. The first is its first phase's, over and over, the next its second's; the last
 * phase's are all under its cloud, one to its first great strike and then the last two by turns, all on this one clock. What goes for a wingman in your place is over and above yours
 * (bossquarry.js beatAfter; under the cloud both come at once), but for the cloud's own.
 */
export const ROUNDS = Object.freeze([
  { long: 19.2, at: [[0, 'spear'], [2.4, 'surge'], [6.8, 'spear'], [8.8, 'bolt'], [10.8, 'wall'], [12.6, 'balls'], [14.2, 'bolt'], [16.6, 'bolt']] },
  { long: 19.4, at: [[0, 'chain'], [2.6, 'surge'], [5.6, 'wall'], [7.4, 'spear'], [9.4, 'bolt'], [11.2, 'balls'], [12.6, 'chain'], [14.8, 'spear'], [16.6, 'bolt']] },
  stormRound(5.9, [[0, 'strike'], [0.8, 'balls'], [1.6, 'strike'], [2.2, 'spear'], [3.2, 'strike'], [4.1, 'strike']]),
  stormRound(10.9, [[0, 'wall'], [0.4, 'spear'], [1.3, 'strike'], [2.2, 'chain'], [4.2, 'strike'], [5.2, 'strike'], [5.9, 'bolt', 2], [7.8, 'strike'], [8.2, 'spear', 2], [9, 'strike']]),
  stormRound(10.4, [[0, 'surge'], [1, 'strike'], [3.4, 'balls'], [5.3, 'strike'], [6.2, 'bolt', 2], [8.1, 'strike'], [8.6, 'spear', 2], [9.4, 'strike']]),
]);
const FIRST = 2;     // seconds before its first round…
const CHANGES = 1.2; // …and before a new phase's, but for…
const STORM = 3;     // …its last, all of it under its cloud

/**
 * A dart: its gun swings onto them, for `patience` at most, and glints for `tell` once it is on them; then it flies at
 * `speed` (by phase) on a wire `reach` long. In a ship it does `damage`, then `shock` every `beat` for `time`, unless the wire is
 * pulled past its reach and snaps or the gun is shot away. Of two at once, the other gun's follows `second` later.
 */
export const SPEAR = Object.freeze({ tell: 0.7, patience: 2.4, speed: [300, 370, 420], reach: 370, damage: 8, shock: 2, second: 0.6, beat: 0.5, time: 3, width: 2.5, reload: 4, reel: 0.8 });
/** A bolt: gas follows them for `grow` and holds still for `hold` (by phase); then lightning runs down it, `width` to each side of its end and `jet` of the way there. Of two at once, the other comes `second` after it, from another coil, while there are two. Its coil shot away before it strikes, it does not. */
export const BOLT = Object.freeze({ grow: 0.95, hold: [0.85, 0.7, 0.6], reach: 1100, damage: 17, width: 9, jet: 4, second: 0.9, fades: 0.6 });
/** Balls of lightning: `count` at a time out of a coil, drifting after them; any shot breaks one. */
export const BALL = Object.freeze({ count: 2, speed: 78, turn: 0.9, life: 9, damage: 12, size: 3 });
/**
 * The surge: the ring takes `spin` to run up, its walls let go, then flings gas straight off its rim, `rim` from its middle,
 * at `speed` for `life`, lightning in its front. That is `deep`, and `thick` over and under the ring's middle, which `spreads`
 * by so much a second. It does `damage` to each ship once, and shoves it out by `shove`.
 */
export const SURGE = Object.freeze({ spin: 3, rim: 222, speed: 170, life: 3.2, deep: 14, thick: 14, spreads: 20, damage: 26, shove: 60 });
const SURGE_FAR = Math.hypot(SURGE.rim, SURGE.speed * SURGE.life); // its front gets this far from its middle: with nobody nearer, its ring stays as it is, and bolts come instead
const RUN = 3; // so many bolts, one after another, for whoever keeps past its phase's range, or as many less one after a chain
/**
 * Its bubble, `radius` across its half: what is fired from outside it does `takes` of its harm to the fort's hull, and evenly
 * more with every great coil lost; with the last it bursts. From inside all of it lands, but for what its cloud takes (stormcloud.js). The farther off, the more it turns
 * aside: past `near` from its middle that share falls, to `far` of it at `most`.
 */
export const BUBBLE = Object.freeze({ radius: 262, takes: 0.75, near: 480, most: 580, far: 0.25 });
/** The lane between its keep and its ring, where its arcs are for whoever flies: this far out at most, and this far up or down. */
const LANE = Object.freeze({ out: 200, up: 60, wall: 158, lip: 45 }); // …where the ring's inner wall is, and how far over or under its middle an arc may meet it
/** An arc: a bolt from a coil round the keep, across the lane through where they will be, to the ring's wall. One every `every`, by phase. */
export const ARC = Object.freeze({ every: [2.4, 2.1, 1.8], grow: 0.5, hold: [0.55, 0.5, 0.45], damage: 11, width: 8, jet: 8, fades: 0.45 });
/** The pulse: with anyone in its bubble for `every`, its furnace swells for `tell` and throws a wave out to the bubble at `speed`: `damage`, and out by `shove`. */
export const PULSE = Object.freeze({ every: 9, tell: 1.6, speed: 700, damage: 12, shove: 150 });
export const PULSE_LASTS = BUBBLE.radius / PULSE.speed;
const DRIFTS = 2; // seconds a wingman is told of balls sent after them
const ON = 0.05;  // a spear gun is on them this near its aim (radians)

const _way = new Vector3(), _at = new Vector3(), _was = new Vector3(), _hit = new Vector3();

/** Its mind as it arrives. */
export const createStormfort = () => ({
  drift: new Vector3(),
  round: 0, next: 0, wait: FIRST, phase: 1, // which of its rounds, what is next in it, and seconds till then
  read: new Map(), // how you and each wingman turn, by id: as ai.js readTurn keeps it
  spears: [],      // { part: its gun, who, mode: 'aim', 'fly', 'in' (them) or 'reel', t, tell, speed, beat, pos, vel }
  bolts: [],       // and its arcs: { of: BOLT or ARC, part: its coil (null: the spire), head: an arc's of the keep's, who, t: 0 as it strikes, hold, from, mark, to: where it struck, serial }
  serial: 0,       // …and which it is, for how it looks (a surge too)
  chains: [],      // see stormchain.js layChain
  walls: [],       // see stormwall.js layWall
  cradles: [0, 0, 0], // seconds till each bastion's cradles are full again
  arcT: 0,         // seconds till its next arc
  brews: 0,        // seconds that someone has been in its bubble
  pulse: null,     // { t: 0 as it goes, met: the ships it has hit, by id, serial }
  burst: null,     // when its bubble burst
  surge: null,     // { t: 0 as it is let go, met: the ships it has hit, by id, serial }
  thunder: null,   // its cloud and the lightning in it (stormcloud.js), from its last phase's start
  spent: 0,        // seconds more that its bubble is down and its coils cold, after a great strike
  told: new Set(), // what it has done to you once already (the comms say what each is for, once)
  did: [],         // what it did since the world last asked: { what, pos, who: whom it is for }
});

/** Whether `what` is done to you for the first time: asked once each time it is. */
export function firstTime({ ai }, what) {
  if (ai.told.has(what)) return false;
  ai.told.add(what);
  return true;
}
/** Its parts of `role` that stand and are not stunned. */
const standing = (ship, role) => ship.parts.filter((p) => p.role === role && p.alive && !(p.stun > 0));
/** Where the lightning of coil `part` leaves it, or with none the spire's (into `out`). */
export const headOf = (ship, part, out) => (part ? out.copy(part.mount.up).multiplyScalar(COIL_HEAD).add(part.flight.position) : out.fromArray(SPIRE_HEAD).applyQuaternion(ship.flight.quaternion).add(ship.flight.position));

/** Whether `p` is in its bubble, or where that was. */
export const inBubble = (ship, p) => p.distanceTo(ship.flight.position) < BUBBLE.radius;
/** Whether `p` is in the lane round its keep, or a gate into it. */
export const inLane = (ship, p) => Math.abs(p.y - ship.flight.position.y) < LANE.up && Math.hypot(p.x - ship.flight.position.x, p.z - ship.flight.position.z) < LANE.out;
/** The share of a hit on its hull that lands, fired from `from` (none: nobody knows where). */
export function bubbleTakes(ship, from) {
  const hazed = ship.ai.thunder && !(ship.ai.spent > 0); // its cloud is in the way
  if (from && inBubble(ship, from)) return hazed ? THUNDER.calm : 1;
  let coils = 0, lost = 0;
  for (const p of ship.parts) if (p.role === 'stormcoil') {
    coils++;
    if (!p.alive) lost++;
  }
  const off = from ? Math.min(1, Math.max(0, (from.distanceTo(ship.flight.position) - BUBBLE.near) / (BUBBLE.most - BUBBLE.near))) : 0, far = 1 + (BUBBLE.far - 1) * off, takes = BUBBLE.takes * far;
  const up = takes + ((1 - takes) * lost) / coils;
  if (ship.ai.spent > 0) return Math.max(far, up); // its bubble is down: only the distance is in the way, and never less than with it up
  return hazed ? up * THUNDER.shade : up;
}
/** Whether `at` (from its middle) is in one of its gates, with a roof over it and a wall on each side. */
function inGate(ship, at) {
  return Math.abs(at.y) < GATE.high && GATES.some((way) => {
    const along = at.dot(_way.fromArray(way).applyQuaternion(ship.flight.quaternion));
    return along > LANE.wall - 25 && at.distanceToSquared(_way.multiplyScalar(along).setY(at.y)) < GATE.half ** 2;
  });
}

/** Where bolt `b` leaves the fort (into `out`). */
const rootOf = (ship, b, out) => (b.of === ARC ? out.fromArray(CROWN_HEADS[b.head]).applyQuaternion(ship.flight.quaternion).add(ship.flight.position) : headOf(ship, b.part, out));
/** Arc `b`'s end, through where its mark will be, at the ring's wall: never far over or under it, though they climb or dive out. */
function acrossLane(ship, b) {
  const from = rootOf(ship, b, _at), way = _way.copy(b.mark).sub(from), x = from.x - ship.flight.position.x, z = from.z - ship.flight.position.z;
  const a = way.x ** 2 + way.z ** 2, half = x * way.x + z * way.z, c = x * x + z * z - LANE.wall ** 2; // where a line crosses a circle
  if (a < 1) return;
  const { y } = ship.flight.position;
  b.mark.copy(from).addScaledVector(way, (-half + Math.sqrt(Math.max(0, half * half - a * c))) / a);
  b.mark.y = Math.max(y - LANE.lip, Math.min(y + LANE.lip, b.mark.y));
}

/** Of its great coils that stand, the one nearest `at` but for `not`, or null. */
function coilFor(ship, at, not = null) {
  let best = null, near = Infinity;
  for (const p of standing(ship, 'stormcoil')) {
    const d = p.flight.position.distanceTo(at);
    if (p !== not && d < near) [best, near] = [p, d];
  }
  return best;
}

/** The loaded gun nearest `f` of those that can bear on it, or null. */
function gunFor(ship, f) {
  let best = null, near = SPEAR.reach;
  for (const g of standing(ship, 'speargun')) {
    const d = g.flight.position.distanceTo(f.position);
    if (d < near && !(g.ai.reload > 0) && !ship.ai.spears.some((s) => s.part === g) && reaches(g, 0, _way.copy(f.position).sub(g.flight.position).normalize())) [best, near] = [g, d];
  }
  return best;
}
/** Whether the ship that flies `f` has a dart in it, or one on its way. */
const speared = (ship, f) => ship.ai.spears.some((s) => s.mode !== 'reel' && s.who.flight === f);

/** Whether the spear gun whose reach `f` is in, the nearest of them, has been shot away. */
function gunLost(ship, f) {
  let near = SPEAR.reach, lost = false;
  for (const g of ship.parts) {
    if (g.role !== 'speargun') continue;
    const d = _at.copy(g.mount.offset).applyQuaternion(ship.flight.quaternion).add(ship.flight.position).distanceTo(f.position);
    if (d < near) [near, lost] = [d, !g.alive];
  }
  return lost;
}

/** What its round has due, `what`, `many` at once, begun at whom it is for: the attack that was, or null with none: nobody it may go for, or a dart whose gun you shot away. */
function begin(ship, sim, what, many, seen, wayOf) {
  const { ai } = ship, pos = new Vector3(), off = (f) => f.position.distanceTo(ship.flight.position);
  if (what === 'surge' && !(seen && off(sim.player.flight) < SURGE_FAR) && !sim.wing.some((w) => fairGame(w, sim) && off(w.flight) < SURGE_FAR)) what = 'bolt';
  if (what === 'surge') {
    ai.walls.forEach(letGo);
    ai.surge = { t: -SURGE.spin, met: new Set(), serial: ++ai.serial };
    ai.did.push({ what: 'spin', who: null, pos: pos.copy(ship.flight.position) });
    return what;
  }
  const within = (reach) => (f) => !inLane(ship, f.position) && off(f) < reach; // in the lane there are its arcs
  const catches = (f) => !speared(ship, f) && gunFor(ship, f) !== null;
  if (what === 'spear' && !(seen && catches(sim.player.flight))) {
    if (gunLost(ship, sim.player.flight)) return null;
    what = 'bolt'; // with you where no wire reaches, or on one, a dart is a bolt
  }
  if (what === 'wall') {
    const who = markFor(ship, sim, 'wall', { seen, may: (f) => !speared(ship, f) && within(WALL.far)(f) }), wall = who && layWall(ship, ...wayOf(who, LIVE + WALL.room), who);
    if (wall) {
      ai.walls.push(wall);
      ai.did.push({ what, who, pos: pos.copy(ship.flight.position) });
      return what;
    }
    what = 'bolt'; // no wall for a ship on a wire, nor where none can stand
  }
  if (what === 'spear') {
    const who = markFor(ship, sim, 'spear', { seen, may: catches });
    for (const late of many > 1 ? [0, SPEAR.second] : [0]) {
      const part = gunFor(ship, who.flight);
      if (part) ai.spears.push({ part, who, mode: 'aim', t: 0, on: 0, tell: SPEAR.tell + late, speed: SPEAR.speed[ai.phase - 1], beat: 0, pos: gunPoint(part, 0, new Vector3()), vel: new Vector3() });
    }
  } else {
    const who = markFor(ship, sim, what, { seen, may: within(what === 'balls' ? BALL.speed * BALL.life : what === 'chain' ? CHAIN.reach : BOLT.reach) });
    if (!who) return null;
    const at = who.flight.position, part = coilFor(ship, at);
    headOf(ship, part, pos);
    const lay = (from, late) => {
      const hold = BOLT.hold[ai.phase - 1], t = BOLT.grow + hold + late;
      ai.bolts.push({ of: BOLT, part: from, who, t: -t, hold, from: headOf(ship, from, new Vector3()), mark: at.clone(), to: null, serial: ++ai.serial });
      pointsAt(sim, from ?? ship, 'laid', who, sim.time + t);
    };
    if (what === 'balls') {
      pointsAt(sim, part ?? ship, 'sent', who, sim.time + DRIFTS);
      ai.did.push({ what, who, pos });
    } else {
      if (what === 'chain') {
        const chain = layChain(part, who, pos.clone(), ai.phase, ++ai.serial);
        ai.chains.push(chain);
        pointsAt(sim, part ?? ship, 'laid', who, sim.time - chain.t);
      } else lay(part, 0);
      const bolts = off(who.flight) > phaseOf(ship).range ? RUN : many;
      const other = bolts > 1 ? coilFor(ship, at, part) : null;
      if (other) for (let k = 1; k < bolts; k++) lay(k % 2 ? other : part, k * BOLT.second);
      ai.did.push({ what: what === 'chain' ? 'feel' : 'gas', who, pos });
    }
  }
  return what;
}

/** Its attacks on whoever is inside, over and above its round: arcs in the lane, and a pulse that throws them all out. */
function keepInside(ship, sim, dt, seen) {
  const { ai } = ship;
  ai.arcT = Math.max(0, ai.arcT - dt);
  if (ai.pulse) return;
  const brewing = (seen && inBubble(ship, sim.player.flight.position)) || sim.wing.some((w) => fairGame(w, sim) && inBubble(ship, w.flight.position));
  ai.brews = brewing ? ai.brews + dt : Math.max(0, ai.brews - dt);
  if (ai.brews >= PULSE.every) {
    Object.assign(ai, { brews: 0, pulse: { t: -PULSE.tell, met: new Set(), serial: ++ai.serial } });
    ai.did.push({ what: 'swell', who: null, pos: ship.flight.position.clone() });
    return;
  }
  if (ai.arcT > 0) return;
  const who = markFor(ship, sim, 'arc', { seen, may: (f) => inLane(ship, f.position) });
  if (!who) return;
  const at = who.flight.position, hold = ARC.hold[ai.phase - 1], t = ARC.grow + hold;
  let head = 0, near = Infinity;
  for (let i = 0; i < CROWN_HEADS.length; i++) {
    const d = rootOf(ship, { of: ARC, head: i }, _at).distanceTo(at);
    if (d < near) [head, near] = [i, d];
  }
  const b = { of: ARC, part: null, head, who, t: -t, hold, from: new Vector3(), mark: at.clone(), to: null, serial: ++ai.serial };
  rootOf(ship, b, b.from);
  acrossLane(ship, b);
  ai.bolts.push(b);
  pointsAt(sim, ship, 'crossed', who, sim.time + t);
  ai.did.push({ what: 'arcs', who, pos: b.from.clone() });
  ai.arcT = beatAfter(ship, 'arc', ARC.every[ai.phase - 1], sim.time);
  spend(ship, 'arc');
}

/** All it has laid, and has yet to strike with, comes to nothing. */
function dropAll({ ai }) {
  ai.walls.forEach(letGo);
  if (ai.surge?.t < 0) ai.surge = null;
  if (ai.pulse?.t < 0) ai.pulse = null;
  ai.bolts = ai.bolts.filter((b) => b.to);
  ai.chains = ai.chains.filter((c) => c.to);
  ai.spears = ai.spears.filter((s) => s.mode !== 'aim');
}

/** Begins its Thunderhead: all it has laid goes up into the cloud. */
function vent(ship) {
  const { ai } = ship;
  dropAll(ship);
  ai.thunder = beginThunder(++ai.serial);
  ai.did.push({ what: 'vent', who: null, pos: ship.flight.position.clone() });
}

/** What the cloud's turn in its round is, `what`, `u` of the way to its great strike: a strike, or the great one, or what comes after it; or for you in the eye, under a spear gun, a dart. Whether it was any of these. */
function stormTurn(ship, sim, what, u, seen, wayOf) {
  const { ai } = ship, did = (now, who, pos = ship.flight.position) => ai.did.push({ what: now, who, pos: pos.clone() });
  if (what === 'spent' || what === 'wakes') {
    if (what === 'spent') {
      dropAll(ship);
      ai.spent = THUNDER.spent;
    }
    if (what === 'spent' || standing(ship, 'stormcoil').length > 0) did(what, null); // no coil left, none lights again
    return true;
  }
  if (what !== 'strike' && what !== 'great') return false;
  const { flight } = sim.player, great = what === 'great';
  if (great) ai.walls.forEach(letGo); // nothing else is in your way out of it
  else if (seen && !inLane(ship, flight.position) && flight.position.distanceTo(ship.flight.position) < THUNDER.eye && !speared(ship, flight) && gunFor(ship, flight)) {
    begin(ship, sim, 'spear', 1, seen, wayOf);
    spend(ship, 'spear'); // whom the next is for is drawn anew
    return true;
  }
  const who = markFor(ship, sim, 'thunder', { seen, may: (f) => inCloud(ship, f.position) });
  spend(ship, 'thunder');
  const laid = layStrike(ship, great, u, { who, near: flight.position, wayTo: (w, t) => wayOf(w, t)[0], coils: ship.parts.filter((p) => p.role === 'stormcoil'), serial: ++ai.serial });
  if (!laid) return true;
  if (who) pointsAt(sim, ship, 'laid', who, sim.time + laid.tell);
  did(great ? 'gather' : 'vein', who, great ? ship.flight.position : laid.at);
  return true;
}

/** Its round a step on; `wayOf(who, t)`: where they will be then, and the way they will be going. */
function keepRound(ship, sim, dt, seen, wayOf) {
  const { ai } = ship, phase = stageOf(ship);
  if (phase !== ai.phase) {
    Object.assign(ai, { phase, round: phase - 1, next: 0, wait: phase === STORM ? THUNDER.vent : CHANGES });
    if (phase === STORM) vent(ship);
  }
  ai.spent = Math.max(0, ai.spent - dt);
  if (ai.thunder) keepCloud(ship, dt, (who, t) => wayOf(who, t)[0]);
  ai.wait -= dt;
  if (ai.wait > 0) return;
  const { long, great, at } = ROUNDS[ai.round], [since, what, many = 1] = at[ai.next], rest = (at[ai.next + 1]?.[0] ?? long) - since;
  const goOn = () => {
    ai.next = (ai.next + 1) % at.length;
    if (ai.next === 0 && ai.thunder) ai.round = ai.round === ROUNDS.length - 1 ? ROUNDS.length - 2 : ai.round + 1;
  };
  if (stormTurn(ship, sim, what, since / great, seen, wayOf)) {
    ai.wait += rest;
    goOn();
    return;
  }
  const began = begin(ship, sim, what, many, seen, wayOf), mate = began !== null && mateOf(ship, began) !== null;
  if (ai.thunder) { // its clock waits for nobody: with one for a wingman in your place, yours comes at once
    const again = mate && ai.marks[began].spared;
    if (began) spend(ship, began);
    if (again) {
      ai.marks[began].wing = false;
      const yours = begin(ship, sim, what, many, seen, wayOf);
      if (yours) spend(ship, yours);
    }
    ai.wait += rest;
    goOn();
    return;
  }
  ai.wait += began ? beatAfter(ship, began, rest, sim.time) : rest;
  if (!mate || !ship.ai.marks[began].spared) goOn(); // one in your place: yours is still to come
  if (began) spend(ship, began);
}

/**
 * Its controls this step: turning always, and drifting level after you while you are out of its range; its round kept,
 * its guns brought onto whom their darts are for (else onto you as you come near), and its gas laid where they will be.
 */
export function stormfort(ship, sim, dt, { HOLD, ROLE_STATS, curveAhead, readTurn, slide, target, visible }) {
  const params = ROLE_STATS.stormfort.flight, { ai } = ship, you = target(sim);
  const flightOf = (who) => (who === sim.player ? you : who.flight); // as it sees them
  const turnOf = (who) => ai.read.get(who.id)?.turn ?? sim.zero;
  const read = (who) => {
    if (!who.alive) return;
    if (!ai.read.has(who.id)) ai.read.set(who.id, { seen: null, turn: new Vector3() });
    readTurn(ai.read.get(who.id), flightOf(who), dt);
  };
  read(sim.player);
  for (const w of sim.wing) read(w);
  const wayOf = (who, t) => {
    const f = flightOf(who), at = curveAhead(f.position, f.velocity, turnOf(who), t, new Vector3());
    return [at, at.clone().sub(curveAhead(f.position, f.velocity, turnOf(who), t - 0.1, _way))];
  };
  ai.cradles.forEach((left, k) => { ai.cradles[k] = Math.max(0, left - dt); });
  const seen = visible(sim, ship);
  keepRound(ship, sim, dt, seen, wayOf);
  if (!(ai.spent > 0)) keepInside(ship, sim, dt, seen);
  for (const p of ship.parts) if (p.role === 'stormcoil' && !p.alive && !p.ai.gone) {
    p.ai.gone = true;
    ai.did.push({ what: 'coil', who: null, pos: p.flight.position.clone() });
  }
  if (!ai.told.has('inside') && ai.burst === null && inBubble(ship, sim.player.flight.position)) ai.did.push({ what: 'inside', who: sim.player, pos: ship.flight.position.clone() });
  if (ai.burst === null && !ship.parts.some((p) => p.role === 'stormcoil' && p.alive)) {
    ai.burst = sim.time;
    ai.did.push({ what: 'burst', who: null, pos: ship.flight.position.clone() });
  }

  for (const g of standing(ship, 'speargun')) {
    g.ai.reload = Math.max(0, (g.ai.reload ?? 0) - dt);
    const s = ai.spears.find((x) => x.part === g);
    if (s && s.mode !== 'aim') continue; // it holds its wire
    const who = s?.who ?? sim.player, f = flightOf(who), from = g.flight.position, long = gunPoint(g, 0, _at).distanceTo(from);
    if (!s && from.distanceTo(f.position) > 1.5 * SPEAR.reach) continue;
    _way.copy(f.position);
    for (let i = 0; i < 3; i++) curveAhead(f.position, f.velocity, turnOf(who), Math.max(0, _way.distanceTo(from) - long) / (s ? s.speed : SPEAR.speed[0]), _way); // from its muzzle
    const off = turnPivot(g, 0, _way.sub(from).normalize(), dt);
    if (!s) continue;
    gunPoint(g, 0, s.pos);
    if (off < ON && s.on === 0) {
      ai.did.push({ what: 'glint', who, pos: s.pos.clone() });
      pointsAt(sim, g, 'dart', who, sim.time + s.tell + SPEAR.reach / s.speed);
    }
    if (off < ON || s.on > 0) s.on += dt;
    s.t += dt;
    if (s.on < s.tell) {
      if (s.on === 0 && s.t > SPEAR.patience) Object.assign(s, { mode: 'reel', t: SPEAR.reel }); // it never came to bear
      continue;
    }
    barrel(g, 0, s.vel).multiplyScalar(s.speed);
    Object.assign(s, { mode: 'fly', t: 0 });
    g.pivots[0].fired = sim.time;
    g.ai.reload = SPEAR.reload;
    ai.did.push({ what: 'dart', who, pos: s.pos.clone() });
  }
  for (const b of ai.bolts) if (b.t < -b.hold && b.who.alive) {
    curveAhead(flightOf(b.who).position, flightOf(b.who).velocity, turnOf(b.who), b.hold, b.mark);
    if (b.of === ARC) acrossLane(ship, b);
  }
  for (const c of ai.chains) if (chainFollows(c) && c.who.alive) curveAhead(flightOf(c.who).position, flightOf(c.who).velocity, turnOf(c.who), c.hold, c.mark);

  _way.copy(you.position).sub(ship.flight.position);
  const off = _way.length();
  _way.setY(0);
  if (off > phaseOf(ship).range && _way.lengthSq() > 1) _way.setLength(DRIFT);
  else _way.set(0, 0, 0);
  return { ...HOLD, ...slide(ship, sim, _way, params), yaw: ai.spent > 0 || ai.thunder?.t < THUNDER.vent ? 0 : TURN / params.yawRate };
}

/** Whether `b`'s coil is gone before its lightning came: its gas comes to nothing. */
const cutOff = (b) => b.part !== null && !b.part.alive && !b.to;

/** Dart `s` a step on: flying, in a ship, or winding in. */
function stepSpear(ship, s, dt, { damage, each, emit, radius, stopped }) {
  const from = gunPoint(s.part, 0, _at);
  s.t += dt;
  if (s.mode === 'fly') {
    _was.copy(s.pos);
    s.pos.addScaledVector(s.vel, dt);
    let met = null, near = 1;
    each((o) => {
      const t = speared(ship, o.flight) && o !== s.who ? null : segmentSphereHit(_was, s.pos, o.flight.position, radius(o) + SPEAR.width);
      if (t !== null && t <= near) [met, near] = [o, t];
    });
    if (met) {
      Object.assign(s, { mode: 'in', t: 0, beat: SPEAR.beat, who: met });
      emit('speared', s.pos.clone(), met);
      damage(met, SPEAR.damage, s.pos.clone(), _was.clone().sub(s.pos).normalize(), ship);
    } else if (s.pos.distanceTo(from) > SPEAR.reach || stopped(_was, s.pos, _hit)) Object.assign(s, { mode: 'reel', t: 0 });
  } else if (s.mode === 'in') {
    s.pos.copy(s.who.flight.position);
    const snaps = s.pos.distanceTo(from) > SPEAR.reach;
    if (snaps || !s.part.alive || !s.who.alive || s.t > SPEAR.time + 1e-6) {
      if (snaps || !s.part.alive) emit('snap', s.pos.clone(), s.who);
      Object.assign(s, { mode: 'reel', t: 0 });
      return;
    }
    s.beat -= dt;
    if (s.beat > 1e-6) return;
    s.beat += SPEAR.beat;
    damage(s.who, SPEAR.shock, null, null, ship); // a shock, not a hit: nothing says where from
  }
}

/** Bolt `b` a step on: its gas hanging, then what its lightning runs through, once. */
function stepBolt(ship, b, dt, { damage, each, emit, radius, stopped }) {
  b.t += dt;
  if (b.t < 0 || b.to) return;
  b.to = stopped(b.from, b.mark, _hit) ? _hit.clone() : b.mark.clone();
  emit(b.of === ARC ? 'arc' : 'bolt', b.from.clone(), null, b.to.clone());
  each((o) => {
    const at = o.flight.position, r = radius(o);
    if (at.distanceTo(b.to) >= b.of.width + r && segmentSphereHit(b.from, b.to, at, b.of.jet + r) === null) return;
    damage(o, b.of.damage, at.clone(), _way.copy(b.from).sub(at).normalize().clone(), ship);
  });
}

/** Its pulse `s` a step on: swelling, then a wave out to its bubble that hits and throws out whoever it comes to: up or down out of the lane, else straight off, but in a gate, where the ring holds them, nowhere. */
function stepPulse(ship, s, dt, { damage, each, emit, radius, shove }) {
  const was = s.t, middle = ship.flight.position;
  s.t += dt;
  if (s.t < 0) return;
  if (was < 0) emit('pulse', middle.clone());
  const front = (t) => Math.max(0, t) * PULSE.speed;
  each((o) => {
    const at = o.flight.position, far = at.distanceTo(middle), r = radius(o);
    if (s.met.has(o.id) || far > BUBBLE.radius || far > front(s.t) + r || far < front(was) - r) return;
    s.met.add(o.id);
    const off = at.clone().sub(middle);
    if (inLane(ship, at)) off.set(0.2 * off.x / far, off.y < 0 ? -1 : 1, 0.2 * off.z / far);
    off.normalize();
    if (!inGate(ship, _at.copy(at).sub(middle))) shove(o, off.clone().multiplyScalar(PULSE.shove)); // before the hurt
    damage(o, PULSE.damage, at.clone(), off.negate(), ship);
  });
}

/** Its surge `s` a step on: running up, then its front over whoever it comes to, once each. */
function stepSurge(ship, s, dt, { damage, each, emit, radius, shove }) {
  const was = s.t, middle = ship.flight.position;
  s.t += dt;
  if (s.t < 0) return;
  if (was < 0) emit('surge', middle.clone());
  const front = (t) => Math.hypot(SURGE.rim, Math.max(0, t) * SURGE.speed), high = SURGE.thick + SURGE.spreads * s.t;
  each((o) => {
    const off = _at.copy(o.flight.position).sub(middle), flat = Math.hypot(off.x, off.z), r = radius(o);
    if (s.met.has(o.id) || Math.abs(off.y) > high + r || flat > front(s.t) + r || flat < front(was) - SURGE.deep - r) return;
    s.met.add(o.id);
    const out = off.setY(0).normalize().clone();
    shove(o, out.clone().multiplyScalar(SURGE.shove)); // before the hurt
    damage(o, SURGE.damage, o.flight.position.clone(), out.negate(), ship);
  });
}

/**
 * What it has in the air, a step on, in the world, for as long as it lives: a hit can end it (a shield's nova). `io`: `each(fn)`, you and every wingman it may hit; `radius(ship)`, how
 * near is a hit; `damage(ship, amount, at, from, by)`, `by` the fort; `stopped(from, to, out)`, whether a rock or a body is in the way, and
 * where; `rocks(at, reach, fn)`, the rocks and wrecks that near; `emit(what, pos, who, to)`; `throwBall(by, from, way, who)`; `shove(ship, way)`; and what a wall needs (stormwall.js stepWall).
 */
export function stepStorm(ship, dt, io) {
  const { ai } = ship;
  ai.bolts = ai.bolts.filter((b) => b.t < b.of.fades && !cutOff(b));
  for (const s of ai.spears) {
    if (!ship.alive) return;
    if (s.mode === 'aim' && !(s.part.alive && s.who.alive)) Object.assign(s, { mode: 'reel', t: SPEAR.reel });
    else if (s.mode !== 'aim') stepSpear(ship, s, dt, io);
  }
  for (const b of ai.bolts) {
    if (!ship.alive) return;
    if (!b.to) rootOf(ship, b, b.from);
    stepBolt(ship, b, dt, io);
  }
  ai.chains = ai.chains.filter(chainStands);
  for (const c of ai.chains) {
    if (!ship.alive) return;
    if (!c.to) headOf(ship, c.part, c.from);
    stepChain(ship, c, dt, io);
  }
  if (!ship.alive) return;
  if (ai.thunder) stepThunder(ship, dt, io);
  for (const w of ai.walls) {
    if (!ship.alive) return;
    stepWall(ship, w, dt, io);
  }
  ai.walls = ai.walls.filter((w) => !wallOver(w));
  if (!ship.alive) return;
  if (ai.surge) stepSurge(ship, ai.surge, dt, io);
  if (ai.surge?.t > SURGE.life) ai.surge = null;
  if (!ship.alive) return;
  if (ai.pulse) stepPulse(ship, ai.pulse, dt, io);
  if (ai.pulse?.t > PULSE_LASTS) ai.pulse = null;
  if (!ship.alive) return;
  for (const d of ai.did) {
    if (d.what === 'balls') for (let n = 0; n < BALL.count; n++) {
      _way.copy(d.pos).sub(ship.flight.position).normalize();
      _way.y += n ? 0.5 : -0.2;
      io.throwBall(ship, d.pos.clone(), _way.normalize(), d.who);
    }
    io.emit(d.what, d.pos, d.who);
  }
  ai.did.length = 0;
  ai.spears = ai.spears.filter((s) => s.mode !== 'reel' || (s.t < SPEAR.reel && s.part.alive));
}
