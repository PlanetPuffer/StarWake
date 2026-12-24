// Shots against the ships they can hurt, a broad phase first. The enemies are cut, in their order, into chunks of a
// few ships, each chunk tested as one sphere that holds them all (a ship with a hull is no chunk's: its solids are
// its own), so a shot whose path does not reach a chunk's sphere passes over its ships without testing them. A fleet
// battle's enemies are about a hundred ships, nearly all of them the two capitals' parts, which lie together in the
// list as they lie together on their hull: most shots pass far from most of them. What is met, and in what order, is
// exactly what testing every foe in foesOf's list finds.
import { Vector3 } from 'three';
import { reachesSphere } from './collision.js';
import { shipGap, shipHit } from './boss.js';
import { work } from './work.js';

/** The most ships to a chunk. */
export const CHUNK_MOST = 8;

/** A chunk's sphere is grown by this in a test, so rounding never passes over a ship its own sphere would reach. */
const SLACK = 1e-6;
/** A ship passed over on its distance from a segment's middle is this much clear, so rounding never passes over one it meets. */
const SKIP_SLACK = 1e-3;

/**
 * `ships` (the enemies) in chunks for shots, each `{ start, end, at, far, big }` over `ships[start]` to
 * `ships[end - 1]`, none with a hull: `at` the middle of their positions' box, `far` the most any of them lies from it
 * and `big` the largest radius among them. A ship with a hull is in none. Taken as the ships stand: they must not move
 * while it is used (the world makes them once a step, once every ship has flown and its parts are pinned).
 */
export function shotChunks(ships) {
  const chunks = [];
  for (let i = 0; i < ships.length;) {
    if (ships[i].hull) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < ships.length && j - i < CHUNK_MOST && !ships[j].hull) j++;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, big = 0;
    for (let k = i; k < j; k++) {
      const p = ships[k].flight.position;
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); z0 = Math.min(z0, p.z);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); z1 = Math.max(z1, p.z);
      big = Math.max(big, ships[k].radius);
    }
    const at = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    let far = 0;
    for (let k = i; k < j; k++) far = Math.max(far, ships[k].flight.position.distanceTo(at));
    chunks.push({ start: i, end: j, at, far, big });
    i = j;
  }
  return chunks;
}

/**
 * Each live foe of `foes` the segment p0 → p1 comes within `pad` of (see boss.js shipHit, `scale` a sphere's radius),
 * in foesOf's order, with where along it (0–1): `met(ship, t)`, which stops the search by returning true. `foes` is
 * `{ before, ships, chunks, takes, after }`: the foes listed before the enemies, in their order, then the enemies
 * `ships` whose `takes` is true, in theirs (see shotChunks for `chunks`), then the foes listed after them. A chunk
 * whose sphere the segment does not reach is passed over whole.
 */
export function eachMet(foes, p0, p1, pad, scale, met) {
  if (eachListed(foes.before, p0, p1, pad, scale, met)) return;
  const { ships, chunks, takes } = foes;
  // The sphere the segment lies in: a ship whose own does not reach it is passed over on its distance alone.
  const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2, mz = (p0.z + p1.z) / 2, half = p0.distanceTo(p1) / 2 + pad + SKIP_SLACK;
  let c = 0;
  for (let i = 0; i < ships.length; i++) {
    if (c < chunks.length && chunks[c].start === i) {
      const chunk = chunks[c++];
      work.ships++;
      const dx = chunk.at.x - mx, dy = chunk.at.y - my, dz = chunk.at.z - mz, near = chunk.far + chunk.big * scale + half;
      if (dx * dx + dy * dy + dz * dz > near * near || !reachesSphere(p0, p1, chunk.at, chunk.far + chunk.big * scale + pad + SLACK)) {
        i = chunk.end - 1;
        continue;
      }
    }
    if (!takes[i]) continue;
    const ship = ships[i];
    if (!ship.hull) {
      const at = ship.flight.position, dx = at.x - mx, dy = at.y - my, dz = at.z - mz, near = ship.radius * scale + half;
      if (dx * dx + dy * dy + dz * dz > near * near) continue;
    }
    if (!ship.alive) continue;
    work.ships++;
    const t = shipHit(ship, p0, p1, pad, scale);
    if (t !== null && met(ship, t)) return;
  }
  eachListed(foes.after, p0, p1, pad, scale, met);
}

/** eachMet over a plain list of foes, each tested: whether `met` stopped it. */
function eachListed(list, p0, p1, pad, scale, met) {
  for (const ship of list) {
    if (!ship.alive) continue;
    work.ships++;
    const t = shipHit(ship, p0, p1, pad, scale);
    if (t !== null && met(ship, t)) return true;
  }
  return false;
}

// The search nearestFoe runs, kept here so it allocates nothing.
let _at = null, _skip = null, _nearest = null, _most = 0;
function nearer(ship) {
  if (!ship.alive) return;
  work.ships++;
  const d = _at.distanceTo(ship.flight.position);
  if ((d < _most || (_nearest === null && d <= _most)) && !_skip(ship)) { // the cheaper test first
    _nearest = ship;
    _most = d;
  }
}

/**
 * The live foe of `foes` (see eachMet) whose middle is nearest `at`, within `reach`, that `skip` does not pass over,
 * or null: a tie goes to the earlier in foesOf's order. A chunk whose ships are all further off is passed over whole.
 */
export function nearestFoe(foes, at, reach, skip) {
  _at = at;
  _skip = skip;
  _nearest = null;
  _most = reach;
  const { ships, chunks, takes } = foes;
  for (const ship of foes.before) nearer(ship);
  let c = 0;
  for (let i = 0; i < ships.length; i++) {
    if (c < chunks.length && chunks[c].start === i) {
      const chunk = chunks[c++];
      work.ships++;
      if (at.distanceTo(chunk.at) - chunk.far > _most + SLACK) {
        i = chunk.end - 1;
        continue;
      }
    }
    if (takes[i]) nearer(ships[i]);
  }
  for (const ship of foes.after) nearer(ship);
  return _nearest;
}

/**
 * `visit(ship, gap)` for each live foe of `foes` (see eachMet) that lies within `reach` of `at`, in foesOf's order,
 * `gap` how far outside it `at` is (see boss.js shipGap, `scale` a sphere's radius; negative inside), until it returns
 * true: whether it did. A chunk whose ships are all further off is passed over whole.
 */
export function eachNear(foes, at, reach, scale, visit) {
  if (eachListedNear(foes.before, at, reach, scale, visit)) return true;
  const { ships, chunks, takes } = foes;
  let c = 0;
  for (let i = 0; i < ships.length; i++) {
    if (c < chunks.length && chunks[c].start === i) {
      const chunk = chunks[c++];
      work.ships++;
      if (at.distanceTo(chunk.at) - chunk.far - chunk.big * scale > reach + SLACK) {
        i = chunk.end - 1;
        continue;
      }
    }
    if (takes[i] && nearVisit(ships[i], at, reach, scale, visit)) return true;
  }
  return eachListedNear(foes.after, at, reach, scale, visit);
}

/** eachNear over a plain list of foes, each measured. */
function eachListedNear(list, at, reach, scale, visit) {
  for (const ship of list) if (nearVisit(ship, at, reach, scale, visit)) return true;
  return false;
}

function nearVisit(ship, at, reach, scale, visit) {
  if (!ship.alive) return false;
  work.ships++;
  const gap = shipGap(ship, at, scale);
  return gap <= reach && visit(ship, gap) === true;
}
