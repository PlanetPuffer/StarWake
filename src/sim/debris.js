// Orbiting debris: rocks and wreckage a host holds round itself, turning, and flings one at a time, as data on
// whoever carries it, its spec: `count` (held at once), `size` ([least, most] radius), `orbit` ([least, most] radius
// from the host; with `share`, shares of the host's radius), `tilt` (the most a piece's orbit leans off the host's
// middle plane), `turn` (radians a second round it), `hp`, and the fling: `every` (seconds between flings; a phase may
// give its own), `tell` (a piece glows this long before it leaves), `speed`, `reach` (it flings only at a mark this
// close), `damage`, `life` (seconds a flung piece flies), `refill` (seconds after a fling a fresh piece takes its
// place). A preallocated pool holds every host's pieces; the world gives each piece its hits: an orbiting or telling
// piece is a breakable obstacle (a rock), a flung one strikes what it reaches (see world.js stepDebrisField).
import { Vector3 } from 'three';

export const DEBRIS_GROW = 1; // a fresh piece grows to its size over this many seconds

const _local = new Vector3();
const _n = new Vector3();

/** A pool of `max` pieces, none alive, and no holds. */
export function createDebris(max) {
  const pieces = Array.from({ length: max }, () => ({
    alive: false, hold: null, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(), radius: 0, base: 0, grow: 1,
    hp: 0, hpMax: 0, mode: 'orbit', mark: null, through: new Set(), angle: 0, orbit: 0, u: new Vector3(), v: new Vector3(), tell: 0, life: 0,
  }));
  return { pieces, holds: [] };
}

/**
 * `host` (a ship: `{ radius, flight: { position, quaternion } }`) holds `spec`'s debris, drawn from `rng` (kept for its
 * refills): its `count` pieces, full grown, on their orbits; any the pool has no slot for are owed at once, growing
 * in as slots free. Returns its hold, `{ host, spec, rng, due }` (`due`: the seconds to each refill owed).
 */
export function holdDebris(pool, host, spec, rng) {
  const hold = { host, spec, rng, due: [] };
  pool.holds.push(hold);
  for (let i = 0; i < spec.count; i++) if (!addPiece(pool, hold, 1)) hold.due.push(0);
  return hold;
}

/**
 * A fresh piece of `hold`'s in a free slot, `grow` of its size, on an orbit of its own: a radius in `orbit`, its plane
 * the host's middle plane leant up to `tilt` toward a random way, at a random angle round it. False with no slot free.
 */
function addPiece(pool, hold, grow) {
  const p = pool.pieces.find((q) => !q.alive);
  if (!p) return false;
  const { spec, rng, host } = hold, share = spec.share ? host.radius : 1;
  const lean = rng.range(0, spec.tilt), toward = rng.range(0, 2 * Math.PI);
  _n.set(Math.sin(lean) * Math.cos(toward), Math.cos(lean), Math.sin(lean) * Math.sin(toward)); // its plane's normal
  p.u.set(-Math.sin(toward), 0, Math.cos(toward)); // square to the lean, so in its plane
  p.v.crossVectors(_n, p.u);
  p.alive = true;
  p.hold = hold;
  p.base = rng.range(spec.size[0], spec.size[1]);
  p.grow = grow;
  p.radius = p.base * grow;
  p.hp = p.hpMax = spec.hp;
  p.mode = 'orbit';
  p.orbit = rng.range(spec.orbit[0], spec.orbit[1]) * share;
  p.angle = rng.range(0, 2 * Math.PI);
  p.tell = p.life = 0;
  p.vel.set(0, 0, 0);
  place(p);
  p.prev.copy(p.pos);
  return true;
}

/** Put an orbiting (or telling) piece where its angle on its orbit is, in its host's frame. */
function place(p) {
  const f = p.hold.host.flight;
  _local.copy(p.u).multiplyScalar(Math.cos(p.angle)).addScaledVector(p.v, Math.sin(p.angle)).multiplyScalar(p.orbit);
  p.pos.copy(_local).applyQuaternion(f.quaternion).add(f.position);
}

/**
 * The debris a step on: each held piece turns `turn` round its host and grows in, its tell counting down (a told piece
 * stays on its orbit for the world to fling, see fling); each flung piece flies straight, its life counting down (a
 * spent one stays alive for the world to break); and each hold's refills come due, each waiting for a free slot.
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
    p.grow = Math.min(1, p.grow + dt / DEBRIS_GROW);
    p.radius = p.base * p.grow;
    if (p.mode === 'tell') p.tell -= dt;
    place(p);
  }
  for (const hold of pool.holds) {
    for (let i = 0; i < hold.due.length; i++) hold.due[i] -= dt;
    while (hold.due.length && hold.due[0] <= 0 && addPiece(pool, hold, 0)) hold.due.shift();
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

/** Fling `piece` along unit `dir` at `speed` for its spec's `life`; its hold is owed a fresh piece `refill` later. */
export function fling(piece, dir, speed) {
  const { spec, due } = piece.hold;
  piece.mode = 'flung';
  piece.vel.copy(dir).multiplyScalar(speed);
  piece.life = spec.life;
  piece.grow = 1;
  piece.radius = piece.base;
  due.push(spec.refill);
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
