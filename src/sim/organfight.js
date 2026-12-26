// The Organ's fight (docs/superpowers/specs/2026-12-25-organ-design.md): how it holds its ground with its bank of horns on
// you, and comes after you when you leave it; when its horns and its docked satellites sound, and at whom (bossquarry.js); and
// whose turn it is of its turrets. What it sounds is organfront.js's. What any ship flies and aims by is ai.js's, which hands
// it in (its HELM): that file imports this one. The world calls `stepSound` for what is in the air already, which a stun does not stop.
import { Vector3 } from 'three';
import { BERTHS, HORNS, UNIT } from '../gen/warships/organlayout.js';
import { phaseOf, stageOf } from './boss.js';
import { beatAfter, markFor, spend } from './bossquarry.js';
import { forwardOf } from './flight.js';
import { GREAT, REACH, SMALL, SPEED, createFront, stepFront, wideAt } from './organfront.js';

/** Farther off than its phase's range it comes after you at `near`; farther than `far`, at `faster` times your ship's own cruising top speed, so no ship that is not boosting leaves it behind. */
export const COMES = Object.freeze({ near: 12, far: 900, faster: 1.1 });

/**
 * Its sound: a shudder of `tell`, one every `every`, for a ship within `reach` of the great horn's mouth and `arc` (radians) of its nose, both as the shudder starts; the great
 * horns are silent for one nearer than `near`, and two at once for one farther than `pair`. A chord's satellites fly up to `fastest` to be there with it.
 * No two for one ship are due within `apart` of each other; one it cannot meet within `ahead` seconds is held.
 */
export const SOUND = Object.freeze({ first: 3, tell: 1, every: 3, near: 250, reach: 1100, arc: (75 * Math.PI) / 180, pair: 600, fastest: 250, apart: 0.8, ahead: 10 });
/** Its turrets fire a bolt in turn, one every so often by phase, or every `near` at a ship nearer the great horn's mouth than SOUND.near. */
export const TURNS = Object.freeze({ every: [2, 1.6, 1.4], near: 0.8 });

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
  song: null,         // the shudder: { t: 0 as it sounds, who, from: the mouth, spot, second: where they are, of two at once, great, many: a chord }
  fronts: [],         // see organfront.js
  serial: 0,          // …and which of them it is, for how it looks
  sounded: -Infinity, loud: false, // when it last did, and whether with its great horns: then the fort gives, and its jets catch it
  since: 0, turn: 0,  // seconds since a turret last fired; which is next
  told: new Set(),    // what it has done to you once already (the comms say what each is for, once)
  did: [],            // what it did since the world last asked: { what, pos, who, great }
});

const _way = new Vector3(), _go = new Vector3(), _mouth = new Vector3(), _nose = new Vector3();

/** The great horn's mouth in the world, into `out`. */
export const mouthOf = (ship, out) => out.copy(MOUTH).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
/** Its satellites that stand and are not stunned. */
const singers = (ship) => ship.parts.filter((p) => p.role === 'organsat' && p.alive && !(p.stun > 0));

/**
 * When sound at SPEED leaving `from` in `SOUND.tell` meets whoever is at `ahead(t, out)` then: seconds from now, `out` where, or null
 * within SOUND.ahead: by a scan and halving, as ai.js leadCurve.
 */
function meets(from, ahead, out) {
  const short = (t) => ahead(t, out).distanceTo(from) - SPEED * (t - SOUND.tell);
  let lo = SOUND.tell, hi = lo;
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
function begin(ship, sim, seen, aheadOf) {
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
  if (t === null || ai.fronts.some((f) => f.who === who && Math.abs(f.due - sim.time - t) < SOUND.apart)) return; // held
  ai.song = { t: -SOUND.tell, who, from, spot, second: off > SOUND.pair ? at.clone() : null, great, many: sats.length > 0, serial: ++ai.serial };
  ai.did.push({ what: 'shudder', pos: from, who, great, many: sats.length > 0 });
  ai.wait = beatAfter(ship, 'blast', SOUND.every, sim.time, SOUND.tell);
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
  const berths = ship.parts.filter((p) => p.role === 'organsat');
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

/** The turret whose turn it is fires at its mark: the next in line that is on it, with the fort itself out of its way. */
function takeTurns(ship, sim, dt, clearOf) {
  const { ai } = ship, guns = ship.parts, every = TURNS.every[stageOf(ship) - 1];
  ai.since += dt;
  if (ai.since < TURNS.near) return;
  const mouth = mouthOf(ship, _mouth);
  for (let n = 0; n < guns.length; n++) {
    const i = (ai.turn + n) % guns.length, g = guns[i];
    if (g.role !== 'organgun' || !g.alive || g.stun > 0 || !g.ai.on) continue;
    if (ai.since < every && (g.ai.quarry ?? sim.player).flight.position.distanceTo(mouth) >= SOUND.near) continue;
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

  if (ai.song) {
    if ((ai.song.t += dt) >= 0) sound(ship, sim);
  }
  ai.wait -= dt;
  if (!ai.song && ai.wait <= 0) begin(ship, sim, visible(sim, ship), (who) => (t, out) => curveAhead(flightOf(who).position, flightOf(who).velocity, ai.read.get(who.id)?.turn ?? sim.zero, t, out));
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
 * hit; `radius(ship)`, how near is a hit; `bite(ship, amount, front, by, first)`, off its hull past its shield; `emit(what, pos, who, more)`.
 */
export function stepSound(ship, dt, io) {
  const { ai } = ship;
  for (const { what, pos, who, ...more } of ai.did) io.emit(what, pos, who, more);
  ai.did.length = 0;
  for (let i = ai.fronts.length - 1; i >= 0; i--) {
    stepFront(ai.fronts[i], ship, dt, io);
    if (ai.fronts[i].flown >= REACH) ai.fronts.splice(i, 1);
  }
}
