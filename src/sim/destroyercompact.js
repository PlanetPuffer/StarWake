// The Compact's destroyer as it fights (the destroyers' design, §5; what both navies' share: destroyer.js, destroyerflight.js): its eight missiles, and the
// penetrating one. Four pairs
// of hatches lift, eight missiles go straight up, and come round at their marks: most at whom it is after, never more than three at you while your squad is in
// reach. After each salvo, and alone farther off, the great hatch opens and one goes up that no shield stops. Its dish steers them all; that gone, or the ship, they fly straight on a second later. They fly in the pool of every missile (ordnance.js). Nothing is made a step.
import { Vector3 } from 'three';
import { DESTROYERS, TURN_GAP, inOrder, stepTurn } from './destroyer.js';
import { flyDestroyer } from './destroyerflight.js';
import { createRacks, letsOut } from './deckdrones.js';

/**
 * Its mark within `range`, the hatches lift for `warns` s. Each of the eight: its flight as an ENEMY_MISSILE's with a longer `life`, turning after its mark for `steers` s
 * (`blind` with no dish); `damage` each, those at one mark no more than `most` together; `atOne` at the most at the mark it is after while there are others.
 * `leap`: once on its way, with `at` of it left, it jumps `far` along its line in `takes` s, but never to nearer than `keeps`. In its ship's frame: `up` from its hatch to what it makes for first.
 */
export const SALVO = Object.freeze({
  range: 900, warns: 1.2, speed: 95, turnRate: 1.2, life: 10, steers: 4, blind: 1, damage: 9, most: 27, atOne: 3, up: 60,
  leap: Object.freeze({ at: 0.4, far: 45, takes: 0.2, keeps: 120 }),
  hatches: Object.freeze([[3.3, 16.75], [-3.3, 16.75], [9.7, 16.75], [-9.7, 16.75], [3.3, 23.5], [-3.3, 23.5], [9.7, 23.5], [-9.7, 23.5]].map(([x, z]) => Object.freeze([x, 8.3, z]))), // (as they are drawn: gen/shipkit/destroyers.js MUZZLES)
});
/**
 * Its penetrating missile: its mark within `range`, on any side, the great hatch opens for `warns` s and one leaves it from `hatch`, `up` before it comes round. Its flight and its
 * `life`; `skin`: what a shot, or several, must do to bring it down; `damage`, past the shield; `blind`: s it still turns with no dish.
 */
export const BREACH = Object.freeze({ range: 1600, warns: 1.6, speed: 85, turnRate: 1, skin: 18, life: 19, damage: 18, blind: 1, up: 60, hatch: Object.freeze([0, 13.9, 7.25]) });
/**
 * Yours turned back, `every` s at most, its dish standing: a hostile small ship's missile within `range`, the dish turns to it for `warns` s and it comes about, first for a place `wide` off,
 * out to the side, so that whoever sent it is warned for `warns` s at the least, and flies on at him as an ENEMY_MISSILE: its own harm, `most` at the most. Never begun within `clear` s of another's first coming at you.
 */
export const TURNBACK = Object.freeze({ every: 20, range: 500, warns: 1.2, clear: 1.5, most: 27, wide: 90 });
const EIGHT = SALVO.hatches.length, OVER = 1e-9;
const _from = new Vector3(), _via = new Vector3(), _vel = new Vector3(), _back = new Vector3(), marks = [], shares = [];

/** One ship's: seconds to its next warning, the attack it is at and the last it made, and its salvo and its penetrating missile: `phase` null, 'lifts' (`t` seconds left) or 'out', while one still comes at someone; and its dish's turning: `phase` null or 'lights' (`t` seconds left) at the `missile` of that `serial`, `wait` seconds to the next. */
export const createAttacks = () => ({ rest: TURN_GAP, now: null, last: null, jams: false, salvo: { phase: null, t: 0 }, breach: { phase: null, t: 0 }, turnback: { phase: null, t: 0, wait: 0, missile: null, serial: 0 }, racks: createRacks() });
/** Whether its dish still stands. */
/** Its jamming: your radar is snow while you are so near one of them and its dish stands (world.js `jams`). */
export const SNOW = Object.freeze({ range: 900 });
export const dishStands = (ship) => !ship.pieces.list.some((p) => p.does === 'dish' && p.off);

/** How many of the eight go for each of `n` marks, whom it is after first and you (if you are one) at `you` (-1: you are none), into `out`. */
export function shareOut(n, you, out) {
  out.length = 0;
  for (let i = 0; i < n; i++) out.push(0);
  if (n === 0) return out;
  const most = (i) => (n > 1 && (i === 0 || i === you) ? SALVO.atOne : EIGHT);
  let left = EIGHT;
  while (out[0] < most(0)) { out[0]++; left--; }
  for (let given = 1; left > 0 && given > 0;) { // the others by turns
    given = 0;
    for (let i = 1; i < n && left > 0; i++) if (out[i] < most(i)) { out[i]++; left--; given++; }
  }
  out[0] += left; // (you the only other)
  return out;
}
/** What each of `n` at one mark does to it. */
export const harmOf = (n) => Math.min(SALVO.damage, SALVO.most / n);

/** An attack out of its deck, `name` in its `attacks`, by `figures`: a hatch at `at` lifts, `sends` lets go what was under it (false: nothing), and it is over once none of them comes at anyone. */
const fromDeck = (name, figures, at, sends) => Object.freeze({
  fits: (ship, mark, io) => ship.flight.position.distanceTo(mark.position) <= figures.range && !io.stops(ship.flight.position, mark.position, _back, ship),
  starts(ship, mark, io) {
    Object.assign(ship.attacks[name], { phase: 'lifts', t: figures.warns });
    io.lifts(ship, name, _from.fromArray(at).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), figures.warns);
  },
  step(ship, mark, dt, io) {
    const own = ship.attacks[name];
    if (own.phase === 'lifts') {
      own.t -= dt;
      if (own.t > OVER) return false;
      own.phase = sends(ship, io) ? 'out' : null;
    } else if (!io.comes(ship)) own.phase = null;
    return own.phase === null;
  },
});
const ATTACKS = inOrder({ drones: letsOut, salvo: fromDeck('salvo', SALVO, [0, 8.3, 20], launch), breach: fromDeck('breach', BREACH, BREACH.hatch, launchGreat) });

/** The eight leave `ship`, each for its mark; false if there is nobody to send them at, or no room for them. */
function launch(ship, io) {
  const { position, quaternion } = ship.flight, you = io.marks(ship, SALVO.range, marks); // (whom it is after first)
  shareOut(marks.length, you, shares);
  if (!marks.length || !io.room(EIGHT)) return false;
  const steers = dishStands(ship) ? SALVO.steers : SALVO.blind;
  for (let i = 0, m = 0, sent = 0; i < EIGHT; i++) {
    while (sent === shares[m]) { m++; sent = 0; }
    sent++;
    _from.fromArray(SALVO.hatches[i]).applyQuaternion(quaternion);
    _vel.set(0, SALVO.speed, 0).applyQuaternion(quaternion);
    _from.add(position);
    _via.copy(_from).addScaledVector(_vel, SALVO.up / SALVO.speed);
    io.sends(ship, marks[m], harmOf(shares[m]), steers, _from, _vel, _via);
  }
  marks.length = 0;
  io.sent(ship);
  return true;
}

/** Its penetrating missile leaves `ship` for whom it is after; false if there is nobody, or no room for it. */
function launchGreat(ship, io) {
  const { position, quaternion } = ship.flight;
  _from.fromArray(BREACH.hatch).applyQuaternion(quaternion).add(position);
  _vel.set(0, BREACH.speed, 0).applyQuaternion(quaternion);
  return io.pierces(ship, dishStands(ship) ? Infinity : BREACH.blind, _from, _vel, _via.copy(_from).addScaledVector(_vel, BREACH.up / BREACH.speed));
}

const quits = (own) => { own.phase = own.missile = null; };
/** Its dish's turning of others' missiles over `dt`, beside its attacks; `able` false while it can begin none. One gone before its time is up is a try spent. */
export function stepTurnback(ship, dt, io, able) {
  const own = ship.attacks.turnback;
  own.wait = Math.max(0, own.wait - dt);
  if (!dishStands(ship)) { quits(own); return; }
  if (own.phase === null) {
    const o = able && own.wait === 0 ? io.turnable(ship, TURNBACK.range, TURNBACK.clear) : null;
    if (!o) return;
    own.phase = 'lights'; own.t = TURNBACK.warns; own.missile = o; own.serial = o.serial;
    io.aims(ship, o, TURNBACK.warns);
    return;
  }
  const stays = own.missile.active && own.missile.serial === own.serial;
  own.t -= dt;
  if (stays && own.t > OVER) return;
  if (stays) io.turns(ship, own.missile);
  quits(own);
  own.wait = TURNBACK.every;
}

/** `ship`'s attacks over `dt` at `mark` (a flight, or null), `able` false while it can start none: see destroyer.js stepTurn. */
export const stepAttacks = (ship, mark, dt, io, able) => stepTurn(ship, ATTACKS, mark, dt, io, able);
/** What it was at ends, as it is gone. */
export function dropAttacks({ attacks }) { attacks.now = attacks.salvo.phase = attacks.breach.phase = null; attacks.racks.at = -1; quits(attacks.turnback); }

/** Its controls for this step, its `mark` a flight: nearer in once its dish is gone. */
export const flyCompact = (ship, sim, helm, mark) => flyDestroyer(ship, sim, helm, mark, dishStands(ship) ? DESTROYERS.compact.hold : DESTROYERS.compact.blind);
