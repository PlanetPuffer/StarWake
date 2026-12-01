// Shots against the ships they can hurt, a broad phase first. A foe list is cut, in its order, into chunks of a few
// ships tested as one sphere (each a sphere itself: a hull's solids are its own, and it is tested alone), so a shot
// whose path does not reach a chunk's sphere passes over its ships without testing them. A fleet battle's foe list is
// about a hundred ships, nearly all of them the two capitals' parts, which lie together in the list as they lie
// together on their hull: most shots pass far from most of them. What is met, and in what order, is exactly what
// testing every ship finds.
import { Vector3 } from 'three';
import { segmentSphereHit } from './collision.js';
import { shipHit } from './boss.js';
import { work } from './work.js';

/** The most ships to a chunk. */
export const CHUNK_MOST = 8;

/**
 * A foe list (`ships`, as foesOf gives it, kept in its order) indexed for shots: its chunks, each `{ start, end, at,
 * far, big }` over `ships[start]` to `ships[end - 1]`, every one tested as a sphere (none with a hull), `at` the middle
 * of their positions' box, `far` the most any of them lies from it and `big` the largest radius among them. A ship
 * with a hull is in no chunk. Taken as the ships stand: they must not move while it is used (the world builds one a
 * step, once every ship has flown and its parts are pinned, for the bolts and the ordnance).
 */
export function foeIndex(ships) {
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
  return { ships, chunks };
}

/** A chunk's sphere is grown by this in a test, so rounding never passes over a ship its own sphere would reach. */
const SLACK = 1e-6;

/**
 * Each live ship of `index` (see foeIndex) the segment p0 → p1 comes within `pad` of (see boss.js shipHit, `scale` a
 * sphere's radius), in the list's order, with where along it (0–1): `met(ship, t)`, which stops the search by
 * returning true. A chunk whose sphere the segment does not reach is passed over whole.
 */
export function eachMet(index, p0, p1, pad, scale, met) {
  const { ships, chunks } = index;
  let c = 0;
  for (let i = 0; i < ships.length; i++) {
    if (c < chunks.length && chunks[c].start === i) {
      const chunk = chunks[c++];
      if (segmentSphereHit(p0, p1, chunk.at, chunk.far + chunk.big * scale + pad + SLACK) === null) {
        i = chunk.end - 1;
        continue;
      }
    }
    const ship = ships[i];
    if (!ship.alive) continue;
    work.ships++;
    const t = shipHit(ship, p0, p1, pad, scale);
    if (t !== null && met(ship, t)) return;
  }
}
