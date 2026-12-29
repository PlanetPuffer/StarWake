// A Ghost's false ghosts (docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §13): out of a dark it comes as three. Two are
// images of it, turned about whom it is after: they fly as it flies, glow and fire as it fires, and look as hurt as it is. What
// they fire flies in a pool of its own (`sim.falseShots`), which nothing in the sim meets: it does no harm, stops at nothing, and
// is no fire to be warned of. A false ghost is a ship like any other to all that aims (its `falseOf` is the Ghost), and is torn by the first thing that
// hurts it. Told from the real one by that; by its shots, which go through rock and ship without a spark; and by a light that runs over its hull now and then (ghostview.js).
import { Quaternion, Vector3 } from 'three';

/**
 * It is warned of for `tell` as the three show themselves, `apart` from each other about whom it is after (radians), on a
 * line leaning up to `lean` from level. Its shield is spent on them, and none comes back while they fly nor for `dry` after. They go out after `most`, or as soon as it leaves the modes they fly `with` it.
 */
export const FALSE = Object.freeze({ tell: 1.8, apart: 0.42, lean: 0.45, most: 5, dry: 5, with: Object.freeze(['strike', 'hunt', 'chase', 'pass']) });
const PLACED = [[-2, -1], [-1, 1], [1, 2]]; // where the two stand from the real one, by turns of `apart`: it is the first of the three, the middle or the last

const _p = new Vector3(), _axis = new Vector3(), _up = new Vector3(), _to = new Vector3();

/** A place of the real one, seen by a false one turned `turn` about `mark`. */
const about = (mark, turn, p, out) => out.copy(p).sub(mark.position).applyQuaternion(turn).add(mark.position);
const wayAbout = (mark, turn, v, out) => out.copy(v).sub(mark.velocity).applyQuaternion(turn).add(mark.velocity);

/** What a Ghost's mind keeps of them: those `out`, whom they stand about (`mark`), since when (`at`), and how often there have been any. */
export const createFalses = () => ({
  out: [], mark: null, at: 0, times: 0,
  /** For the strike's event: that it is three, and where the middle one is, which gives nothing away. */
  told(ship) {
    return this.out.length === 0 ? {} : { three: true, first: this.times === 1, pos: this.middle(ship, new Vector3()) };
  },
  /** The middle of Ghost `ship` and those of them out, into `to`. */
  middle(ship, to) {
    to.copy(ship.flight.position);
    for (const f of this.out) to.add(f.flight.position);
    return to.divideScalar(this.out.length + 1);
  },
});

/** Whether its parts may be marked: not in the dark, nor while false ghosts, which have none, fly beside it. */
export function marksParts({ ai, parts, hidden }) {
  for (const p of parts) p.hidden = hidden === true || ai.falses.out.length > 0;
}

function stands(f, { flight }, mark) {
  about(mark, f.turn, flight.position, f.flight.position);
  wayAbout(mark, f.turn, flight.velocity, f.flight.velocity);
  f.flight.quaternion.copy(f.turn).multiply(flight.quaternion);
  f.flight.throttle = flight.throttle;
  f.flight.boosting = flight.boosting;
}

/** Ghost `ship` shows itself to `mark` (a ship) with a false ghost at each of the two places that is clear. */
export function splits(ship, { mark }, { clear, addFalse }) {
  const { ai, flight } = ship, { falses } = ai, m = mark.flight;
  _to.copy(flight.position).sub(m.position).normalize();
  _up.set(0, 1, 0).applyQuaternion(m.quaternion);
  _axis.copy(_up).addScaledVector(_to, -_up.dot(_to));
  if (_axis.lengthSq() < 0.05) _axis.set(1, 0, 0).applyQuaternion(m.quaternion).addScaledVector(_to, -_to.dot(_p.set(1, 0, 0).applyQuaternion(m.quaternion)));
  _axis.normalize().applyAxisAngle(_to, ai.rng.range(-FALSE.lean, FALSE.lean));
  falses.mark = mark;
  falses.at = 0;
  for (const n of ai.rng.pick(PLACED)) {
    const turn = new Quaternion().setFromAxisAngle(_axis, n * FALSE.apart);
    if (!clear(ship, about(m, turn, flight.position, _p))) continue;
    const f = addFalse(ship, _p.clone());
    f.turn = turn;
    stands(f, ship, m);
    falses.out.push(f);
  }
  if (falses.out.length === 0) return;
  falses.times++;
  Object.assign(ship.dmg, { shield: 0, regenTimer: Math.max(ship.dmg.regenTimer, FALSE.dry) });
  marksParts(ship);
}

/** A step on, once the Ghost has flown: they stand where they stand by it, or go out. `io`: `gone(f, what)`, `f` is there no more, 'torn' or gone out ('goes'). */
export function stepFalses(ship, dt, { gone }) {
  const { ai } = ship, { falses } = ai, { out, mark } = falses;
  if (out.length === 0) return;
  falses.at += dt;
  ship.dmg.regenTimer = Math.max(ship.dmg.regenTimer, FALSE.dry);
  if (!ship.alive || ship.stun > 0 || falses.at > FALSE.most || !FALSE.with.includes(ai.mode) || ai.mark !== mark || !mark.alive) return endFalses(ship, gone);
  if (out.some((f) => !f.alive)) {
    falses.out = out.filter((f) => f.alive);
    marksParts(ship);
  }
  for (const f of falses.out) stands(f, ship, mark.flight);
}

/** Those left go out. */
export function endFalses(ship, gone) {
  const { out } = ship.ai.falses;
  for (const f of out) if (f.alive) gone(f, 'goes');
  out.length = 0;
  marksParts(ship);
}

/** Each false ghost fires as the real one just did: `shot`, as projectiles.js's spawn takes it, for nothing. `each(f, pos, turn)` of those that did. */
export function firesAlike({ ai: { falses } }, shot, pool, each) {
  for (const f of falses.out) {
    if (!f.alive) continue;
    const m = falses.mark.flight, pos = about(m, f.turn, shot.pos, new Vector3());
    if (pool().spawn({ ...shot, pos, vel: wayAbout(m, f.turn, shot.vel, new Vector3()), damage: 0, source: f.id })) each?.(f, pos, f.turn);
  }
}
