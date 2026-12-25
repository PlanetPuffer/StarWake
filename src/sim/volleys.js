// Arrangements of shots (the four bosses' design §1 and §6): each a list of shots [across, up, delay], across and up in
// units of its `gap` round an aim point, `across` along your path; a shape with more than one way is drawn with one,
// never the last again. Data and the draw only: whoever fires them decides what flies.
import { Vector3 } from 'three';

const way = (shots, column = null) => ({ shots, column });
const COLUMNS = [-1.5, -0.5, 0.5, 1.5], ROWS = [-1, 0, 1];
/** A 4 by 3 grid less a 2 by 2 door: at its left, middle or right, its top or bottom. */
const curtains = [0, 1, 2].flatMap((column) => [ROWS[0], ROWS[1]].map((low) => way(
  COLUMNS.flatMap((a, i) => ROWS.filter((u) => !((i === column || i === column + 1) && (u === low || u === low + 1))).map((u) => [a, u, 0])), column)));

/** The Ovarch's shapes; `from` is the first phase each is open in. */
export const ARRANGEMENTS = Object.freeze({
  single: { from: 1, gap: 0, ways: [way([[0, 0, 0]])] },
  fan: { from: 1, gap: 30, ways: [way([-2, -1, 0, 1, 2].map((a) => [a, 0, 0]))] },
  string: { from: 1, gap: 0, led: true, ways: [way([0, 1, 2, 3, 4, 5].map((i) => [0, 0, 0.22 * i]))] }, // each led afresh
  ring: { from: 2, gap: 45, ways: [way(Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4), 0]))] },
  curtain: { from: 3, gap: 30, ways: curtains },
});

/** One of the names in `open`, never `last` while there is another. */
export function drawArrangement(open, rng, last) {
  const others = open.filter((n) => n !== last);
  return rng.pick(others.length ? others : open);
}

/** One of `arrangement`'s ways: not `last`, nor in its column. */
export function drawWay(arrangement, rng, last) {
  const others = arrangement.ways.filter((w) => w !== last && (w.column === null || w.column !== last?.column));
  return rng.pick(others.length ? others : arrangement.ways);
}

const _line = new Vector3(), _across = new Vector3(), _up = new Vector3();

/**
 * Where shot [across, up] of a shape of `gap` goes, into `out`: round `aim`, in the plane square to the line from `from`,
 * across along `path` (a velocity) as it shows in that plane, up toward +y.
 */
export function placeShot(aim, from, path, [across, up], gap, out) {
  _line.copy(aim).sub(from).normalize();
  _across.copy(path).addScaledVector(_line, -path.dot(_line));
  if (_across.lengthSq() < 1e-6) { // no path across: any way square to the line, from an axis that cannot lie along it
    if (Math.abs(_line.x) < 0.9) _across.set(1, 0, 0).addScaledVector(_line, -_line.x);
    else _across.set(0, 0, 1).addScaledVector(_line, -_line.z);
  }
  _across.normalize();
  _up.crossVectors(_across, _line);
  if (_up.y < 0) _up.negate();
  return out.copy(aim).addScaledVector(_across, across * gap).addScaledVector(_up, up * gap);
}
