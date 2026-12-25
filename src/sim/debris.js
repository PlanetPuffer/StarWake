// Held things: pieces a host holds round its long axis, circling, draws into itself and lets out again, and flings one at
// a time, as data on whoever carries it, its spec: `count` (held at once), `size` ([least, most] radius), `orbit` ([least,
// most] radius from the axis), `along` (how far up and down it from `at` they ride), `at` (the middle of their rounds, in
// the host's frame), `into` (where they are drawn to), `tilt` (the most a round leans off square to the axis), `turn`
// (radians a second round it), `hp`, and the fling: `tell` (a piece glows this long before it leaves), `speed`, `reach`
// (it flings only at a mark this close), `damage` and `life` (seconds a flung piece flies). A preallocated pool holds
// every host's pieces; the world gives each piece its hits: a held piece is a breakable obstacle (a rock), a flung one
// strikes what it reaches (see world.js stepDebrisField).
import { Vector3 } from 'three';

/** A piece drawn wholly in is this much of its size. */
const DRAWN_SIZE = 0.3;

const _local = new Vector3();
const _n = new Vector3();
const _at = new Vector3();

/** A pool of `max` pieces, none alive, and no holds. */
export function createDebris(max) {
  const pieces = Array.from({ length: max }, () => ({
    alive: false, hold: null, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(), radius: 0, base: 0,
    hp: 0, hpMax: 0, mode: 'orbit', mark: null, through: new Set(), angle: 0, orbit: 0, lift: 0, u: new Vector3(), v: new Vector3(), tell: 0, life: 0,
  }));
  return { pieces, holds: [] };
}

/**
 * `host` (a ship: `{ flight: { position, quaternion } }`) holds `spec`'s pieces, drawn from `rng` (kept for its refills):
 * its `count`, on their rounds. Returns its hold, `{ host, spec, rng, draw }` (`draw`: how far they are drawn in, 0 to 1).
 */
export function holdDebris(pool, host, spec, rng) {
  const hold = { host, spec, rng, draw: 0 };
  pool.holds.push(hold);
  refillDebris(pool, hold);
  return hold;
}

/** `hold` made up to its count, as far as the pool has room: what was flung or broken is held again, drawn in as far as the rest. */
export function refillDebris(pool, hold) {
  let held = 0;
  for (const p of pool.pieces) if (p.alive && p.hold === hold && p.mode !== 'flung') held++;
  for (; held < hold.spec.count; held++) if (!addPiece(pool, hold)) break;
}

/**
 * A fresh piece of `hold`'s in a free slot, on a round of its own: a radius in `orbit`, `along` the axis, its plane
 * square to it leant up to `tilt` toward a random way, at a random angle. False with no slot free.
 */
function addPiece(pool, hold) {
  const p = pool.pieces.find((q) => !q.alive);
  if (!p) return false;
  const { spec, rng } = hold;
  const lean = rng.range(0, spec.tilt), toward = rng.range(0, 2 * Math.PI);
  _n.set(Math.sin(lean) * Math.cos(toward), Math.sin(lean) * Math.sin(toward), Math.cos(lean)); // its plane's normal
  p.u.set(-Math.sin(toward), Math.cos(toward), 0); // square to the lean, so in its plane
  p.v.crossVectors(_n, p.u);
  p.alive = true;
  p.hold = hold;
  p.base = rng.range(spec.size[0], spec.size[1]);
  p.hp = p.hpMax = spec.hp;
  p.mode = 'orbit';
  p.orbit = rng.range(spec.orbit[0], spec.orbit[1]);
  p.lift = rng.range(-spec.along, spec.along);
  p.angle = rng.range(0, 2 * Math.PI);
  p.tell = p.life = 0;
  p.vel.set(0, 0, 0);
  place(p);
  p.prev.copy(p.pos);
  return true;
}

/** Whether a held piece is wholly drawn in: nothing is there to meet. */
export const inBall = (p) => p.mode === 'orbit' && p.hold.draw >= 1;

/** Put a held piece where its angle on its round is, as far drawn in as its hold is; one already glowing stays out. */
function place(p) {
  const { spec, host, draw } = p.hold, f = host.flight, d = p.mode === 'tell' ? 0 : draw;
  _local.copy(p.u).multiplyScalar(Math.cos(p.angle)).addScaledVector(p.v, Math.sin(p.angle)).multiplyScalar(p.orbit);
  _local.z += p.lift;
  _local.add(_at.fromArray(spec.at)).lerp(_at.fromArray(spec.into), d);
  p.radius = p.base * (1 - (1 - DRAWN_SIZE) * d);
  p.pos.copy(_local).applyQuaternion(f.quaternion).add(f.position);
}

/**
 * The pieces a step on: each held one turns `turn` round its host, its tell counting down (a told piece stays on its
 * round for the world to fling, see fling); each flung one flies straight, its life counting down (a spent one stays
 * alive for the world to break).
 */
export function stepDebris(pool, dt) {
  for (const p of pool.pieces) {
    if (!p.alive) continue;
    p.prev.copy(p.pos);
    if (p.mode === 'flung') {
      p.pos.addScaledVector(p.vel, dt);
      p.life -= dt;
      continue;
    }
    p.angle += p.hold.spec.turn * dt;
    if (p.mode === 'tell') p.tell -= dt;
    place(p);
  }
}

/** `hold`'s orbiting piece nearest `at`, now telling its fling for its spec's `tell`, at `mark` (a wingman, or null for you); null with none orbiting. */
export function pickFling(pool, hold, at, mark = null) {
  let best = null, bestD = Infinity;
  for (const p of pool.pieces) {
    if (!p.alive || p.hold !== hold || p.mode !== 'orbit') continue;
    const d = p.pos.distanceToSquared(at);
    if (d < bestD) { best = p; bestD = d; }
  }
  if (best) {
    best.mode = 'tell';
    best.tell = hold.spec.tell;
    best.mark = mark;
    best.through.clear();
  }
  return best;
}

/** Fling `piece` along unit `dir` at `speed` for its spec's `life`. */
export function fling(piece, dir, speed) {
  piece.mode = 'flung';
  piece.vel.copy(dir).multiplyScalar(speed);
  piece.life = piece.hold.spec.life;
  piece.radius = piece.base;
}

/** `hold` let go of (its host gone): its held pieces die, into `out` for the world to break; its flung ones fly on. */
export function dropHold(pool, hold, out = []) {
  for (const p of pool.pieces) {
    if (!p.alive || p.hold !== hold || p.mode === 'flung') continue;
    p.alive = false;
    out.push(p);
  }
  pool.holds.splice(pool.holds.indexOf(hold), 1);
  return out;
}
