// The arena's edge as you meet it: a soft wall. It never turns you: nearing the edge, only how fast you go outward falls,
// smoothly, from all of it to nothing over SOFT_EDGE. Along it and back in you fly as anywhere. Enemies, wingmen and
// bosses are turned home at the edge instead (see world.js keepInside), so it ends just past it: sitting out against it
// is as dangerous as anywhere (at 50 past, half as much hurt you; at 140, a third).
import { Vector3 } from 'three';

/** How thick the wall is, and how far past the edge the way out ends. Nothing carries you farther: that is come near, never reached. */
export const SOFT_EDGE = 150, EDGE_END = 20;

const BEGINS = EDGE_END - SOFT_EDGE; // where it begins, past the edge (so, inside it)

/** What is left of a speed outward `deep` in the wall: none of it taken where it begins, so that nobody feels where that is. */
const shareLeft = (deep) => 1 - Math.min(1, Math.max(0, deep) / SOFT_EDGE) ** 2;

/**
 * Where a move outward ends, by how deep in the wall it is, that began at `from` and would have ended at `to`, slowed by
 * shareLeft all the way, however long. From the wall's end or beyond (put there by no move of its own) it goes nowhere.
 */
function reached(from, to) {
  if (from >= SOFT_EDGE) return from;
  const start = Math.max(0, from) / SOFT_EDGE;
  return SOFT_EDGE * Math.tanh(Math.atanh(start) + to / SOFT_EDGE - start);
}

const _n = new Vector3();

/**
 * Your ship's: what the edge has taken of its speed is given back before it flies (`free`), so it flies as it would
 * with no edge, and taken again after (`sphere`, `square`), so its velocity is at all times the one it truly has.
 */
export function createSoftEdge(position) {
  const at = position.clone(), taken = new Vector3(); // where the edge last left it or its step began, and the speed held back there

  /** Along the way out `n`, the ship was `from` past the edge (less than 0: inside it) and now is `to`. Whether it is past it, slowed. */
  function slow(f, n, from, to) {
    let deep = to - BEGINS;
    if (!(deep > 0)) return false;
    if (to > from) {
      deep = reached(from - BEGINS, deep);
      f.position.addScaledVector(n, deep + BEGINS - to);
    }
    const held = f.velocity.dot(n) * (1 - shareLeft(deep));
    if (held > 0) {
      f.velocity.addScaledVector(n, -held);
      taken.addScaledVector(n, held);
    }
    return deep + BEGINS > 0;
  }

  return {
    /** A step begins: only what moves the ship from here on is a move outward. Put elsewhere since the last, it has no speed held back. */
    begin(f) {
      if (!at.equals(f.position)) this.leave(f.position);
      this.free(f);
    },
    free(f) {
      f.velocity.add(taken);
      taken.set(0, 0, 0);
    },
    /** A sphere's edge, `radius` from the middle. Whether the ship is past it. */
    sphere(f, radius) {
      const now = f.position.length(), past = slow(f, _n.copy(f.position).divideScalar(now || 1), at.length() - radius, now - radius);
      at.copy(f.position);
      return past;
    },
    /** A square's four sides, `half` from the middle, and its `ceiling` (Infinity: none). Whether the ship is past any. */
    square(f, half, ceiling) {
      const p = f.position, x = Math.sign(p.x), z = Math.sign(p.z);
      const pastX = slow(f, _n.set(x, 0, 0), at.x * x - half, p.x * x - half);
      const pastZ = slow(f, _n.set(0, 0, z), at.z * z - half, p.z * z - half);
      const over = slow(f, _n.set(0, 1, 0), at.y - ceiling, p.y - ceiling);
      at.copy(p);
      return pastX || pastZ || over;
    },
    /** The ship is at `position` by another's hand (a landing, a road with no end): nothing is held back. */
    leave(position) {
      at.copy(position);
      taken.set(0, 0, 0);
    },
  };
}
