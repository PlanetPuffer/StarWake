// The Meridian drawn (see gen/talonplan.js), as platedship.js draws a navy's ship.
import { MERIDIAN, PIECES, fromTear, hullAt, pieceAt } from '../gen/talonplan.js';
import { add, dot, lerp, mirror, sub } from '../gen/capitals/armour.js';
import { shutters, talon } from '../gen/capitals/talon.js';
import { LEAVES, OVER, leavesOf } from '../gen/capitals/talonhull.js';
import { platedShip } from './platedship.js';

const SHELLS = PIECES.slice(3), LIDS = OVER.map(leavesOf);
/** The leaf of a shutter tagged `tag` (talon.js shutters), and whether it is the port one. */
const leafOf = (tag) => { const n = (tag - 1) >> 1; return [LIDS[Math.floor(n / LEAVES.count)][n % LEAVES.count], (tag - 1) % 2 === 1]; };
/** Where point `p` of the leaf tagged `tag`, as it lies shut, is when its corners are at its `way`'s: as far along it, across it and off it. */
function moved(way, tag, p) {
  const [leaf, port] = leafOf(tag), side = port ? mirror : (q) => q, { shut, n } = leaf, to = leaf[way], up = way === 'open' ? leaf.up : n;
  const from = sub(side(p), shut[0]), [a, b] = [sub(shut[1], shut[0]), sub(shut[3], shut[0])], [aa, ab, bb, pa, pb] = [dot(a, a), dot(a, b), dot(b, b), dot(from, a), dot(from, b)], d = aa * bb - ab * ab;
  const u = (pa * bb - pb * ab) / d, v = (pb * aa - pa * ab) / d;
  return side(add(lerp(lerp(to[0], to[1], u), lerp(to[3], to[2], u), v), up, dot(from, n)));
}

export const MERIDIAN_DETAIL = platedShip({
  plan: MERIDIAN, draw: talon, pieces: PIECES, pieceAt, fromTear,
  charred: [0.35, 0.68], // black where it tore, its ivory still ivory further in
  tags: SHELLS, bare: hullAt, lids: { draw: shutters, piece: (tag) => SHELLS[Math.floor((tag - 1) / (2 * LEAVES.count))], raised: (tag, p) => moved('raised', tag, p), open: (tag, p) => moved('open', tag, p) },
  soot: [{ at: [81, 0, -138], r: 24, along: [0, 0, 1], long: 80, dark: 0.3 }, { at: [81, 0, 137], r: 24, along: [0, 0, 1], long: 80, dark: 0.3 }], // aft of its bays
  lit: { vein: 0.36, lamp: 0.5, heat: 0.42 }, // its ports, the light in the steps of its shells, its engines' throats
  lamps: [[0, 30, -451], [0, -38, -450], [-119, 36, -44], [119, 36, -44], [-150, 36, 146], [150, 36, 146], [-187, 36, 364], [187, 36, 364], [0, 226, 232]], // at its stem, its shells' after corners and its mast's top
});
