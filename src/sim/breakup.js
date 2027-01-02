// How a great warship dies (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §7): small blasts run along its
// hull for FALLS seconds, it breaks at the places its design has for it (`plan.breaks`, one for each piece: its `center`
// and the `spheres` that stand for it; the way it goes, `out`, for one that does not break along its length), a larger
// blast at each, and its pieces drift apart, turning. Where a piece is comes from the time alone, so the sim's hulks and what the view draws (render/warshipview.js) are one. Nothing of it
// hurts anyone: its fight is over at the first moment.
import { Quaternion, Vector3 } from 'three';
import { hullPoint } from './boss.js';
import { HULK_DRAG, HULK_LIFE, HULK_MOMENTUM, createHulk } from './wreck.js';

export const FALLS = 2.5;  // it holds together this long (a piece with a `from` goes then)…
const SMALL = [[0.2, -0.5, 9], [0.9, 0.55, 10], [1.5, -0.15, 11], [2.1, 0.3, 12]]; // …blasts running along it: when, where (a share of its reach, aft) and how big…
// …an Arsenal's are its magazines, going up one after another from bow to stern.
const MAGAZINES = [[0.1, -0.7, 8], [0.4, -0.45, 9], [0.7, -0.2, 10], [1.0, 0, 9], [1.3, 0.2, 10], [1.6, 0.4, 9], [1.9, 0.6, 8]];
const LARGE = 30;          // …and one this big at each break (its plan's `falls` instead: its small ones' places, `runs`, and its large ones', `at`, and how big, `large`)
const APART = 9;           // its pieces drift apart at this speed (u/s)…
const SPIN = [0.05, 0.11]; // …turning this fast (radians a second)…
const GOING = 1.2;         // …both over about this long as they part

const _q = new Quaternion(), _way = new Vector3();

/** `run`, one of the blasts of a plan's `falls`, as `ship` stands: one with a part it is for (its mount's number, last) is where that part rides, and none if it is gone. */
const ridden = (ship, run) => {
  const part = run.length > 3 ? ship.parts[run[3]] : null;
  return !part ? [run] : part.alive ? [[run[0], part.mount.offset.toArray(), run[2]]] : [];
};
/** The fall of warship `ship` at `time`, its pieces' ways apart drawn from `rng`; `parts`: how long it is whole. */
export function createFall(ship, time, rng) {
  const f = ship.flight, { breaks, falls } = ship.plan, middle = (breaks.length - 1) / 2;
  const pieces = breaks.map((b, n) => {
    const center = new Vector3(...b.center), way = b.out ?? [0, 0, (n - middle) / (middle || 1)];
    const out = new Vector3(rng.range(-0.35, 0.35), rng.range(-0.3, 0.3), 0).add(_way.fromArray(way)).applyQuaternion(f.quaternion).multiplyScalar(APART);
    const axis = new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-0.4, 0.4)).normalize();
    return { center, out, axis, spin: rng.range(...SPIN), from: b.from ?? FALLS };
  });
  return { time, parts: Math.min(...pieces.map((p) => p.from)), pos: f.position.clone(), quaternion: f.quaternion.clone(), vel: f.velocity.clone().multiplyScalar(HULK_MOMENTUM), pieces, blasts: 0, along: falls ? falls.runs.flatMap((run) => ridden(ship, run)) : (ship.role === 'arsenal' ? MAGAZINES : SMALL) };
}

/** Where piece `n` of `fall` is at `time`, its centre into `pos` and its turn into `quaternion`. */
export function piecePose(fall, n, time, pos, quaternion) {
  const { center, out, axis, spin, from } = fall.pieces[n], since = Math.max(0, time - fall.time), apart = Math.max(0, since - from);
  const going = apart - GOING * (1 - Math.exp(-apart / GOING)); // it gathers way
  pos.copy(center).applyQuaternion(fall.quaternion).add(fall.pos).addScaledVector(fall.vel, (1 - Math.exp(-HULK_DRAG * since)) / HULK_DRAG).addScaledVector(out, going);
  quaternion.copy(fall.quaternion).premultiply(_q.setFromAxisAngle(axis, spin * going));
}

/** The hulks that stand for the pieces of `ship`'s `fall`, solid where `clear(pos, radius)` finds no ship in the way: each rides its piece (`piece`: its fall, which, and where on it). */
export function fallHulks(ship, fall, clear) {
  const hulks = [];
  ship.plan.breaks.forEach(({ center, spheres }, n) => {
    for (const [x, y, z, radius] of spheres) {
      const at = new Vector3(x, y, z), pos = hullPoint(ship, at, new Vector3());
      if (!clear(pos, radius)) continue;
      hulks.push(Object.assign(createHulk({ pos, vel: new Vector3(), radius, life: HULK_LIFE.big, side: ship.side }), { piece: { fall, n, at: at.sub(new Vector3(...center)) } }));
    }
  });
  return hulks;
}

const _pos = new Vector3(), _turn = new Quaternion(), _was = new Vector3();
/** Hulk `h` of a warship's piece carried to `time`, `dt` after it was last. */
export function rideHulk(h, time, dt) {
  const { fall, n, at } = h.piece;
  piecePose(fall, n, time, _pos, _turn);
  _was.copy(h.pos);
  h.pos.copy(at).applyQuaternion(_turn).add(_pos);
  if (dt > 0) h.vel.copy(h.pos).sub(_was).divideScalar(dt);
}

/** `ship`'s blasts due by `time` in its `fall`, each given to `blast(pos, size)`; whether more are to come. */
export function stepFall(ship, fall, time, blast) {
  const since = time - fall.time, { breaks, radius: reach, falls } = ship.plan, turn = new Quaternion();
  /** Point `p` of it, on the piece whose middle is nearest. */
  const point = (p) => {
    const at = new Vector3(), off = breaks.map(({ center: [x, y, z] }) => (falls ? Math.hypot(x - p[0], y - p[1], z - p[2]) : Math.abs(z - p[2]))), n = off.indexOf(Math.min(...off)), [x, y, z] = breaks[n].center;
    piecePose(fall, n, time, at, turn);
    return (falls ? new Vector3(p[0] - x, p[1] - y, p[2] - z) : new Vector3(0, 0, p[2] - z)).applyQuaternion(turn).add(at);
  };
  for (; fall.blasts < fall.along.length && since >= fall.along[fall.blasts][0]; fall.blasts++) {
    const [, where, size] = fall.along[fall.blasts];
    blast(point(falls ? where : [0, 0, where * reach]), size);
  }
  if (since < FALLS) return true;
  const last = falls?.at ?? breaks.slice(1).map((b, n) => [0, 0, (breaks[n].center[2] + b.center[2]) / 2]);
  for (const at of last) blast(point(at), falls?.large ?? LARGE, true);
  return false;
}
