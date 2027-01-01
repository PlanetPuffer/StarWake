// The Compact's destroyer as it fights (the destroyers' design, §5; what both navies' share: destroyer.js, destroyerflight.js): its eight missiles. Four pairs
// of hatches lift, eight missiles go straight up, and come round at their marks: most at whom it is after, never more than three at you while your squad is in
// reach. Its dish steers them; that gone, or the ship, they fly straight on a second later. They fly in the pool of every missile (ordnance.js). Nothing is made a step.
import { Vector3 } from 'three';
import { DESTROYERS, TURN_GAP, inOrder, stepTurn } from './destroyer.js';
import { flyDestroyer } from './destroyerflight.js';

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
const EIGHT = SALVO.hatches.length, OVER = 1e-9;
const _from = new Vector3(), _via = new Vector3(), _vel = new Vector3(), _back = new Vector3(), marks = [], shares = [];

/** One ship's: seconds to its next warning, the attack it is at and the last it made, and its salvo: `phase` null, 'lifts' (`t` seconds left) or 'out', while one still comes at someone. */
export const createAttacks = () => ({ rest: TURN_GAP, now: null, last: null, salvo: { phase: null, t: 0 } });
/** Whether its dish still stands. */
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

const ATTACKS = inOrder({
  salvo: Object.freeze({
    fits: (ship, mark, io) => ship.flight.position.distanceTo(mark.position) <= SALVO.range && !io.stops(ship.flight.position, mark.position, _back, ship),
    starts(ship, mark, io) {
      Object.assign(ship.attacks.salvo, { phase: 'lifts', t: SALVO.warns });
      io.lifts(ship, _from.set(0, 8.3, 20).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), SALVO.warns);
    },
    step(ship, mark, dt, io) {
      const { salvo } = ship.attacks;
      if (salvo.phase === 'lifts') {
        salvo.t -= dt;
        if (salvo.t > OVER) return false;
        salvo.phase = launch(ship, io) ? 'out' : null;
      } else if (!io.comes(ship)) salvo.phase = null;
      return salvo.phase === null;
    },
  }),
});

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

/** `ship`'s attacks over `dt` at `mark` (a flight, or null), `able` false while it can start none: see destroyer.js stepTurn. */
export const stepAttacks = (ship, mark, dt, io, able) => stepTurn(ship, ATTACKS, mark, dt, io, able);
/** What it was at ends, as it is gone. */
export function dropAttacks({ attacks }) { attacks.now = attacks.salvo.phase = null; }

/** Its controls for this step, its `mark` a flight: nearer in once its dish is gone. */
export const flyCompact = (ship, sim, helm, mark) => flyDestroyer(ship, sim, helm, mark, dishStands(ship) ? DESTROYERS.compact.hold : DESTROYERS.compact.blind);
