// The Organ's fight (docs/superpowers/specs/2026-12-25-organ-design.md): how it holds its ground with its bank of horns on
// you, and comes after you when you leave it; when its horns and its docked satellites sound, and at whom (bossquarry.js); how its
// satellites leave and what each sings by itself; and whose turn it is of its turrets. What it sounds is organfront.js's; the bay in its keel and its guards are organwave.js's. What
// any ship flies and aims by is ai.js's, which hands it in (its HELM): that file imports this one. The world calls `stepSound`
// for what is in the air already, which a stun does not stop.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { BERTHS, HORNS, STATIONS, UNIT } from '../gen/warships/organlayout.js';
import { phaseOf, stageOf } from './boss.js';
import { beatAfter, markFor, spend } from './bossquarry.js';
import { forwardOf } from './flight.js';
import { GREAT, LONE_REACH, LONE_SPEED, SMALL, SPEED, createFront, stepFront, wideAt } from './organfront.js';
import { createBay, ringOut, stepBay } from './organwave.js';

/** Farther off than its phase's range it comes after you at `near`; farther than `far`, at `faster` times your ship's own cruising top speed, so no ship that is not boosting leaves it behind. */
export const COMES = Object.freeze({ near: 12, far: 900, faster: 1.1 });

/**
 * Its horns' sound, a chord while its satellites are docked: a shudder of `tell`, one every `every` by phase, for a ship within `reach` of the great horn's mouth and `arc` (radians) of its nose, both as the shudder starts; the great
 * horns are silent for one nearer than `near`, and two at once for one farther than `pair`. A chord's satellites fly up to `fastest` to be there with it.
 * No two for one ship are due within `apart` of each other; one it cannot meet within `ahead` seconds is held.
 */
export const SOUND = Object.freeze({ first: 3, tell: 1, every: [5, 9, 8], near: 250, reach: 1100, arc: (75 * Math.PI) / 180, pair: 600, fastest: 330, apart: 0.8, ahead: 10 });
/** Its satellites leave at this stage, or so long after it has arrived, whichever is first; each flies `flight` seconds from its berth to its station, straight out of its berth at first (so far `out`), and once clear turns its board to whom it is on, so fast (radians a second). */
export const LEAVES = Object.freeze({ stage: 2, after: 50, flight: 3, out: 90, clear: 0.3, turns: 1.6 });
/**
 * What they sing out there, one at a time in turn: one every `every` seconds with all six fit to, the slower the fewer are; at a ship from `near` to `reach`
 * off that satellite, on any side of it. It takes its spot `aims` into its shudder of SOUND.tell, or `soon` into it at one nearer than `close`, for whom there is less time to get clear.
 */
export const LONE = Object.freeze({ every: 5, speed: LONE_SPEED, near: 120, reach: 800, aims: 0.5, soon: 0.1, close: 200 });
/** Whose turn follows whose: from one side of it, then the other. */
const ROUND = [0, 3, 1, 4, 2, 5];
/** Its turrets fire a bolt in turn, one every so often, or every `near` at a ship nearer the great horn's mouth than SOUND.near. */
export const TURNS = Object.freeze({ every: 2.2, near: 0.8 });

const UP = new Vector3(0, 1, 0);
/** The great horn's mouth, in its own frame. */
const MOUTH = new Vector3(...HORNS[0].at).multiplyScalar(UNIT);
/** Each berth's place in a chord: which side of the great front (+1 to its +x), and how high round it (radians), low, level and high by the height it stands at. */
export const PLACES = BERTHS.map(({ at }) => {
  const side = Math.sign(at[0]), under = BERTHS.filter((b) => Math.sign(b.at[0]) === side && b.at[1] < at[1]).length;
  return Object.freeze({ side, up: ((under - 1) * Math.PI) / 4 });
});

export const createOrgan = () => ({
  drift: new Vector3(),
  read: new Map(),    // how you and each wingman turn, by id: as ai.js readTurn keeps it
  wait: SOUND.first,  // seconds till its next shudder
  song: null,         // the horns' shudder: { t: 0 as it sounds, who, from: the mouth, spot, second: where they are, of two at once, great, many: a chord, due: when it is there }
  sats: null,         // its six satellites, in the berths' order, once asked for
  age: 0, left: false, // seconds since it arrived; whether its satellites have left their berths
  rest: 0, next: 0,   // seconds till the next of them shudders by itself; whose turn it is
  late: 0, behind: 0, // seconds the horns', and a satellite's, next has been held for another sound (SOUND.apart): made up in the wait after it
  solo: null,         // that shudder: { t, who, sat, spot: null till it has aimed, due }
  fronts: [],         // see organfront.js
  ringing: new Map(), // whose hull still rings from one of them, by id: { deep: how many bites it took, serial: which, left: seconds more } (organfront.js RINGING)
  serial: 0,          // …and which of them it is, for how it looks
  sounded: -Infinity, loud: false, // when it last did, and whether with its great horns: then the fort gives, and its jets catch it
  since: 0, turn: 0,  // seconds since a turret last fired; which is next
  bay: createBay(),   // the bay in its keel, and its guards (organwave.js)
  told: new Set(),    // what it has done to you once already (the comms say what each is for, once)
  did: [],            // what it did since the world last asked: { what, pos, who, great }; a loose satellite's `fill`, `aim` and `sing`, by the `sat` that did; `leave`
});

/** What a satellite does: how far `out` it is, 0 in its berth to 1 at its station; when it last `sounded` by itself; where it was a step ago, and how fast it goes. */
export const createSat = () => ({ out: 0, sounded: -Infinity, was: null });

const _way = new Vector3(), _go = new Vector3(), _mouth = new Vector3(), _nose = new Vector3();

/** The great horn's mouth in the world, into `out`. */
export const mouthOf = (ship, out) => out.copy(MOUTH).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
const satsOf = (ship) => (ship.ai.sats ??= ship.parts.filter((p) => p.role === 'organsat'));
const fit = (s) => s.alive && !(s.stun > 0);
/** Its satellites in their berths that stand and are not stunned. */
const singers = (ship) => satsOf(ship).filter((s) => fit(s) && s.ai.out === 0);
/** Whether a sound for `who` that is there at `due` would be within SOUND.apart of another of its for them, but for `own`, that sound itself. */
const crowds = ({ fronts, song, solo }, who, due, own = null) => [...fronts, song, solo].some((s) => s !== own && s?.who === who && Math.abs(s.due - due) < SOUND.apart);

/**
 * When sound at SPEED leaving `from` in `tell` seconds meets whoever is at `ahead(t, out)` then: seconds from now, `out` where, or null
 * within SOUND.ahead: by a scan and halving, as ai.js leadCurve.
 */
function meets(from, ahead, out, tell = SOUND.tell, speed = SPEED) {
  const short = (t) => ahead(t, out).distanceTo(from) - speed * (t - tell);
  let lo = tell, hi = lo;
  while (short(hi) > 0) {
    if (hi >= SOUND.ahead) return null;
    lo = hi;
    hi += 0.25;
  }
  for (let k = 0; k < 16; k++) {
    const mid = (lo + hi) / 2;
    if (short(mid) > 0) lo = mid;
    else hi = mid;
  }
  ahead(hi, out);
  return hi;
}

/** Its next shudder begun, if there is anyone it may go for and a spot to meet them at: the spot is chosen now, and it keeps to both. `aheadOf(who)`: where they will be, as `meets` asks. */
function begin(ship, sim, dt, seen, aheadOf) {
  const { ai } = ship, sats = singers(ship), mouth = mouthOf(ship, _mouth), nose = forwardOf(ship.flight.quaternion, _nose);
  const may = (f) => {
    const d = _way.copy(f.position).sub(mouth).length();
    return d <= SOUND.reach && (d >= SOUND.near || sats.length > 0) && _way.dot(nose) >= d * Math.cos(SOUND.arc);
  };
  const who = markFor(ship, sim, 'blast', { seen, may });
  if (!who) return;
  const at = who.flight.position, off = at.distanceTo(mouth), great = off >= SOUND.near;
  const nearest = great ? null : sats.reduce((a, b) => (a.flight.position.distanceToSquared(at) <= b.flight.position.distanceToSquared(at) ? a : b));
  const from = (great ? mouth : nearest.flight.position).clone(), spot = new Vector3();
  const t = meets(_go.copy(from).addScaledVector(ship.flight.velocity, SOUND.tell), aheadOf(who), spot); // from where its mouth will be
  if (t === null) return; // held
  if (crowds(ai, who, sim.time + t)) {
    ai.late += dt;
    return;
  }
  ai.song = { t: -SOUND.tell, who, from, spot, second: off > SOUND.pair ? at.clone() : null, great, many: sats.length > 0, due: sim.time + t, serial: ++ai.serial };
  ai.did.push({ what: 'shudder', pos: from, who, great, many: sats.length > 0 });
  ai.wait = beatAfter(ship, 'blast', SOUND.every[stageOf(ship) - 1], sim.time, SOUND.tell) - Math.min(ai.late, SOUND.tell);
  ai.late = 0;
  spend(ship, 'blast');
}

/** It sounds: a great front at the spot, and one from every satellite that sings at its own place edge to edge round that; or theirs alone, at the spot. */
function sound(ship, sim) {
  const { ai } = ship, { who, spot, second, great, serial } = ai.song, time = sim.time, mouth = mouthOf(ship, new Vector3());
  const sats = singers(ship), bites = new Map(), many = sats.length > 0, throwAt = (o) => ai.fronts.push(createFront({ who, time, serial, bites, many, great, ...o }));
  let due = Infinity; // seconds till they are there
  if (great) {
    throwAt({ kind: GREAT, from: mouth, spot });
    if (second) throwAt({ kind: GREAT, from: mouth, spot: second, bites: new Map(), many: false });
    due = spot.distanceTo(mouth) / SPEED;
  } else for (const s of sats) due = Math.min(due, spot.distanceTo(s.flight.position) / SPEED);
  const line = _way.copy(spot).sub(mouth), far = line.length();
  line.divideScalar(far);
  const right = _go.set(1, 0, 0).applyQuaternion(ship.flight.quaternion).addScaledVector(line, -_go.dot(line)).normalize(), up = _nose.crossVectors(line, right).negate();
  const berths = satsOf(ship);
  for (const s of sats) {
    const place = PLACES[berths.indexOf(s)], from = s.flight.position, to = spot.clone();
    if (great) {
      const out = wideAt(GREAT, far) + wideAt(SMALL, spot.distanceTo(from));
      to.addScaledVector(right, place.side * Math.cos(place.up) * out).addScaledVector(up, Math.sin(place.up) * out);
    }
    throwAt({ kind: SMALL, from, spot: to, speed: Math.min(SOUND.fastest, Math.max(SPEED, to.distanceTo(from) / due)) });
  }
  if (great || many) {
    ai.did.push({ what: 'sound', pos: great ? mouth : sats[0].flight.position.clone(), who, great });
    Object.assign(ai, { sounded: time, loud: great });
  }
  ai.song = null;
}

const _turn = new Quaternion(), _stand = new Matrix4(), _none = new Vector3();
/** Satellite `s`, the `i`th, on its way `s.ai.out` out: its mount moved along the curve from berth to station. */
function seat(s, i) {
  const { mount, ai } = s, k = ai.out * ai.out * (3 - 2 * ai.out), berth = s.ai.berth;
  _go.copy(berth.at).addScaledVector(berth.out, LEAVES.out);
  mount.offset.copy(berth.at).multiplyScalar((1 - k) ** 2).addScaledVector(_go, 2 * k * (1 - k)).addScaledVector(_way.fromArray(STATIONS[i]).multiplyScalar(UNIT), k * k);
}
/** Its board turned toward `at`, upright as the fort is, unless that is straight over or under it. */
function face(s, host, at, dt) {
  const { mount } = s;
  _way.copy(at).sub(s.flight.position).normalize().applyQuaternion(_turn.copy(host.flight.quaternion).invert());
  if (Math.abs(_way.y) > 0.98) return;
  _turn.setFromRotationMatrix(_stand.lookAt(_none, _way, UP));
  mount.rest.rotateTowards(_turn, LEAVES.turns * dt);
  mount.normal.set(0, 0, -1).applyQuaternion(mount.rest);
}

/** Its satellites leave when it is time, and those that have are flown to their stations and turned, each to whom it sings at, else to you. A stunned one hangs where it is. */
function flySats(ship, sim, dt, flightOf) {
  const { ai } = ship, sats = satsOf(ship);
  if (!ai.left && (stageOf(ship) >= LEAVES.stage || ai.age >= LEAVES.after)) {
    ai.left = true;
    if (sats.some((s) => s.alive)) ai.did.push({ what: 'leave', pos: ship.flight.position.clone(), who: sim.player });
  }
  sats.forEach((s, i) => {
    s.ai.was ??= s.flight.position.clone();
    (s.mount.vel ??= new Vector3()).copy(s.flight.position).sub(s.ai.was).divideScalar(dt);
    s.ai.was.copy(s.flight.position);
    if (!ai.left || !fit(s)) return;
    if (s.ai.out < 1) {
      s.ai.berth ??= { at: s.mount.offset.clone(), out: s.mount.normal.clone() };
      s.ai.out = Math.min(1, s.ai.out + dt / LEAVES.flight);
      seat(s, i);
      if (s.ai.out < LEAVES.clear) return;
    }
    face(s, ship, flightOf(ai.solo?.sat === s ? ai.solo.who : sim.player).position, dt);
  });
}

/** The next loose satellite whose turn it is starts to shudder, if there is anyone it may go for: one that may not leaves its turn to the one after it. */
function startLone(ship, sim, dt, seen, aheadOf) {
  const { ai } = ship, sats = satsOf(ship), able = sats.filter((s) => fit(s) && s.ai.out === 1).length;
  for (let n = 0; n < ROUND.length; n++) {
    const s = sats[ROUND[(ai.next + n) % ROUND.length]];
    if (!fit(s) || s.ai.out < 1) continue;
    const from = s.flight.position, may = (f) => { const d = f.position.distanceTo(from); return d >= LONE.near && d <= LONE.reach; };
    const who = markFor(ship, sim, 'lone', { seen, may });
    if (!who) continue;
    const t = meets(_go.copy(from).addScaledVector(s.flight.velocity, SOUND.tell), aheadOf(who), _way, SOUND.tell, LONE.speed);
    if (t === null) continue;
    if (crowds(ai, who, sim.time + t)) { // it waits, and keeps its turn
      ai.behind += dt;
      return;
    }
    ai.solo = { t: -SOUND.tell, who, sat: s, spot: null, due: sim.time + t, serial: ++ai.serial };
    ai.next = (ai.next + n + 1) % ROUND.length;
    ai.did.push({ what: 'fill', pos: from.clone(), who, sat: s.id, aims: from.distanceTo(who.flight.position) < LONE.close ? LONE.soon : LONE.aims });
    ai.rest = beatAfter(ship, 'lone', (LONE.every * ROUND.length) / able, sim.time, SOUND.tell) - Math.min(ai.behind, SOUND.tell);
    ai.behind = 0;
    spend(ship, 'lone');
    return;
  }
}
/** Its shudder a step on: it takes its spot, then sounds at it; dropped as it is shot down or stunned. */
function stepLone(ship, sim, dt, aheadOf) {
  const { ai } = ship, { solo } = ai, { sat, who } = solo, from = sat.flight.position;
  if (!fit(sat)) {
    ai.solo = null;
    return;
  }
  solo.t += dt;
  if (!solo.spot && solo.t >= (from.distanceTo(who.flight.position) < LONE.close ? LONE.soon : LONE.aims) - SOUND.tell) {
    const spot = new Vector3(), t = meets(_go.copy(from).addScaledVector(sat.flight.velocity, -solo.t), aheadOf(who), spot, -solo.t, LONE.speed);
    if (t === null) { // they outrun it by now
      ai.solo = null;
      return;
    }
    if (crowds(ai, who, sim.time + t, solo)) { // you have moved since: it holds its shudder till its sound is clear of the other
      solo.t -= dt;
      return;
    }
    Object.assign(solo, { spot, due: sim.time + t });
    ai.did.push({ what: 'aim', pos: from.clone(), who, sat: sat.id, left: -solo.t });
  }
  if (solo.t < 0) return;
  ai.fronts.push(createFront({ kind: SMALL, from, spot: solo.spot, speed: LONE.speed, reach: LONE_REACH, who, time: sim.time, serial: solo.serial }));
  ai.did.push({ what: 'sing', pos: from.clone(), who, sat: sat.id });
  sat.ai.sounded = sim.time;
  ai.solo = null;
}

/** The turret whose turn it is fires at its mark: the next in line that is on it, with the fort itself out of its way. */
function takeTurns(ship, sim, dt, clearOf) {
  const { ai } = ship, guns = ship.parts;
  ai.since += dt;
  if (ai.since < TURNS.near) return;
  const mouth = mouthOf(ship, _mouth);
  for (let n = 0; n < guns.length; n++) {
    const i = (ai.turn + n) % guns.length, g = guns[i];
    if (g.role !== 'organgun' || !g.alive || g.stun > 0 || !g.ai.on) continue;
    if (ai.since < TURNS.every && (g.ai.quarry ?? sim.player).flight.position.distanceTo(mouth) >= SOUND.near) continue;
    if (!clearOf(g, ship)) continue;
    Object.assign(ai, { turn: (i + 1) % guns.length, since: 0 });
    g.ai.fires = true;
    return;
  }
}

/** Its controls this step: its face brought round to you, always, and its place kept while you are in its range; its horns sounded in their time, and its turrets given their turns. */
export function organ(ship, sim, dt, { HOLD, ROLE_STATS, clearOf, curveAhead, readTurn, slide, target, uprightHelm, visible }) {
  const params = ROLE_STATS.organ.flight, { ai } = ship, you = target(sim);
  const flightOf = (who) => (who === sim.player ? you : who.flight); // as it sees them
  const read = (who) => {
    if (!who.alive) return;
    if (!ai.read.has(who.id)) ai.read.set(who.id, { seen: null, turn: new Vector3() });
    readTurn(ai.read.get(who.id), flightOf(who), dt);
  };
  read(sim.player);
  for (const w of sim.wing) read(w);

  const aheadOf = (who) => (t, out) => curveAhead(flightOf(who).position, flightOf(who).velocity, ai.read.get(who.id)?.turn ?? sim.zero, t, out);
  ai.age += dt;
  flySats(ship, sim, dt, flightOf);
  if (ai.song) {
    if ((ai.song.t += dt) >= 0) sound(ship, sim);
  }
  ai.wait -= dt;
  if (!ai.song && ai.wait <= 0) begin(ship, sim, dt, visible(sim, ship), aheadOf);
  if (ai.solo) stepLone(ship, sim, dt, aheadOf);
  ai.rest -= dt;
  if (!ai.solo && ai.rest <= 0) startLone(ship, sim, dt, visible(sim, ship), aheadOf);
  takeTurns(ship, sim, dt, clearOf);

  _way.copy(you.position).sub(ship.flight.position);
  const off = _way.length();
  if (off < 1) return HOLD;
  _go.copy(_way).setLength(off > COMES.far ? COMES.faster * sim.player.params.maxSpeed : off > phaseOf(ship).range ? COMES.near : 0);
  const turn = uprightHelm(ship, sim, _way.divideScalar(off), params, 0);
  return { ...HOLD, ...slide(ship, sim, _go, params), ...turn };
}

/**
 * What it has in the air, a step on, in the world, for as long as it lives. `io`: `each(fn)`, you and every wingman it may
 * hit; `radius(ship)`, how near is a hit; `bite(ship, amount, front, by, first, deep)`, off its hull past its shield, so many bites `deep`, and whether it took anything; `emit(what, pos, who, more)`; and what organwave.js stepBay asks.
 */
export function stepSound(ship, dt, io) {
  const { ai } = ship;
  for (const { what, pos, who, ...more } of ai.did) io.emit(what, pos, who, more);
  ai.did.length = 0;
  for (const r of ai.ringing.values()) r.left -= dt;
  for (let i = ai.fronts.length - 1; i >= 0; i--) {
    const f = ai.fronts[i], { flown } = f;
    stepFront(f, ship, dt, io);
    ringOut(ship, f, flown, dt, io);
    if (f.flown >= f.reach) ai.fronts.splice(i, 1);
  }
  stepBay(ship, dt, io);
}
