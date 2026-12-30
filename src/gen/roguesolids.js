// What is solid of the rogues' litter (see roguespace.js), read off the same hulls it is drawn from (roguehull.js): a
// ring is a hoop of spheres with its middle open, a bow and a keel a chain of them, and each loose thing one box.
import { BELLS, HULLS, TOWERS, TOWER_FOOT, framesOf, girth, ledge, middleOf, onHull } from './roguehull.js';

// A wall's spheres: how big, how far in from the skin, how far apart; and those of bare frames, and of a deck's ledge.
const RING = { wall: { radius: 19, inset: 11, apart: 25 }, frame: { radius: 8, inset: 7, apart: 14 }, ledge: { radius: 10, in: 22, apart: 20 } };
const GREAT = { wall: { radius: 30, inset: 17, apart: 40 }, frame: { radius: 16, inset: 14, apart: 34 }, ledge: { radius: 16, in: 24, apart: 36 } }; // the great wreck's, which is drawn at some 0.6 of its size
const CHAIN = 0.4; // a bow's and a keel's spheres stand this many of their radii apart

/** Spheres [x, y, z, radius] along the outline of hull `h` at `z`, `spec` theirs, where `there(a)`; in world units about the piece's middle. */
function hoop(h, z, { radius, inset, apart }, there, out) {
  const [, my, mz] = middleOf(h), FINE = 240, at = (a) => onHull(h, a, z, inset / h.unit);
  let gone = Infinity, last = at(0);
  for (let i = 0; i < FINE; i++) {
    const a = i / FINE, p = at(a);
    gone += Math.hypot(p[0] - last[0], p[1] - last[1]) * h.unit;
    last = p;
    if (!there(a)) { gone = Infinity; continue; }
    if (gone < apart) continue;
    gone = 0;
    out.push([p[0] * h.unit, (p[1] - my) * h.unit, (p[2] - mz) * h.unit, radius]);
  }
}

/** The solids of a hull that is open inside, from `from` on along it: its plating, its frames where they are bare, and what is left of its decks, `spec` how they are laid. */
function walls(h, spec, { from = h.from, exact = false } = {}) {
  const out = [], long = (h.to - from) * h.long * h.unit, [, my, mz] = middleOf(h);
  const { wall, frame, ledge: deck } = spec, edge = wall.radius - 6, rows = Math.max(1, Math.ceil((long - 2 * edge) / wall.apart)), half = wall.apart / 2 / (h.long * h.unit);
  for (let i = 0; i <= rows; i++) {
    const z = from + (edge + ((long - 2 * edge) * i) / rows) / (h.long * h.unit);
    hoop(h, z, wall, (a) => h.skin(a, z) || (h.skin(a, z - half) && h.skin(a, z + half)), out);
  }
  // A frame is drawn from one fortieth of the way round to the next (shipkit/litter.js `frame`), which `exact` keeps to. The
  // space's own pieces do not yet, and so have a few balls where no frame is: put right, its fights fall out otherwise.
  const beam = (a, z) => (exact ? h.rib(Math.floor(a * 40) / 40, z) && h.rib(Math.ceil(a * 40) / 40, z) : h.rib(a, z));
  for (const z of framesOf(h)) if (z >= from) hoop(h, z, frame, (a) => beam(a, z) && !h.skin(a, z), out);
  const steps = Math.ceil(long / deck.apart);
  for (let i = 0; i < steps; i++) {
    const z = from + ((h.to - from) * (i + 0.5)) / steps;
    for (const share of h.deck(z)) for (const s of [-1, 1]) {
      if (h.gap(s, z)) continue;
      const { reach } = ledge(h, share, z, 0, s);
      out.push([s * (reach * h.unit - deck.in), (h.high * share - my) * h.unit, (z * h.long - mz) * h.unit, deck.radius]);
    }
  }
  return out;
}

/** A chain down the middle of hull `h` as far as `to`, `share` of its height up, as wide and high there as `fill` of it, its two ends within the hull's. */
function chain(h, { share = 0.5, fill = 0.97, to = h.to }) {
  const out = [], [, my, mz] = middleOf(h), size = (z) => { const [gw, gh] = girth(z); return (fill * Math.min((h.wide / 2) * gw, h.high * share * gh)) / h.long; };
  let z = h.from, end = to;
  while (z - size(z) < h.from) z += 0.002;
  while (end + size(end) > to) end -= 0.002;
  for (; ; z += CHAIN * size(z)) {
    const at = Math.min(z, Math.max(end, h.from));
    out.push([0, (h.high * share * girth(at)[1] - my) * h.unit, (at * h.long - mz) * h.unit, size(at) * h.long * h.unit]);
    if (z >= end) return out;
  }
}

const ENGINES = 5; // an engine block's unit
const block = [[-1.3, 0, -3.2, 3.6], [1.3, 0, -3.2, 3.6], [0, 0, -1.6, 3.4]].concat([[-2.4, 1.8], [2.4, 1.8], [-2.4, -1.8], [2.4, -1.8]].flatMap(([x, y]) => [[x, y, 0.6, 1.5], [x, y, 2.4, 1.9], [x, y, 3.4, 2]]));

/** The crane on the great wreck, in world units about its foot: its mast, its jib along -z to the tip the hook hangs from, and the weight behind. Its drawing (shipkit/litter.js) reads these. */
export const CRANE = Object.freeze({ mast: 104, tip: Object.freeze([0, 112, -190]), back: Object.freeze([0, 101, 34]), thick: 3.2 });
/** A line of spheres of radius `r` from `a` to `b`. */
const line = (a, b, r) => { const n = Math.ceil(Math.hypot(...a.map((v, i) => b[i] - v)) / (r * 1.6)); return Array.from({ length: n + 1 }, (_, i) => [...a.map((v, k) => v + ((b[k] - v) * i) / n), r]); };

/** The towers on a whole hull's back. */
function towers(name) {
  const h = HULLS[name], [, my, mz] = middleOf(h);
  return TOWERS[name].flatMap(([z, wide, high]) => [-0.5, 0, 0.45].map((t) => [0, (TOWER_FOOT + high * 0.62 - my) * h.unit, (z + t * wide - mz) * h.unit, wide * 0.42 * h.unit]));
}

/** The bells of the engines at a hull's stern (the half ship, in the space's fights as it stands, goes without). */
function bells(name) {
  const h = HULLS[name], [, my, mz] = middleOf(h);
  return BELLS.map(([x, y]) => [x * h.wide * h.unit, (y * h.high - my) * h.unit, (0.5 * h.long + 1 - mz) * h.unit, 2 * h.unit]);
}

const MAKES = {
  crane: () => [...line([0, 4, 0], [0, CRANE.mast, 0], 5), ...line(CRANE.back, CRANE.tip, 5), [CRANE.back[0], CRANE.back[1] - 3, CRANE.back[2], 9]],
  slice: () => walls(HULLS.slice, RING), cage: () => walls(HULLS.cage, RING), flank: () => walls(HULLS.flank, RING),
  bow: () => [...chain(HULLS.bow, { fill: 0.85, to: -0.28 }), ...walls(HULLS.bow, RING)], // full, but for its sawn end
  half: () => [...chain(HULLS.half, { share: 0.27 }), ...walls(HULLS.half, GREAT)],
  whole: () => [...chain(HULLS.whole, { fill: 0.85 }), ...walls(HULLS.whole, RING, { exact: true }), ...towers('whole'), ...bells('whole')] /* shut at both ends */, ribs: () => walls(HULLS.ribs, RING, { exact: true }), nave: () => walls(HULLS.nave, RING, { exact: true }),
  engines: () => block.map((s) => s.map((v) => v * ENGINES)),
};
const made = new Map();
/** The spheres [x, y, z, radius] of great piece `name` at size 1, about its middle. */
export function pieceSpheres(name) {
  if (!made.has(name)) made.set(name, Object.freeze(MAKES[name]()));
  return made.get(name);
}
/** How long a great piece is, bow to stern, and how far it reaches to a side, at size 1. */
export const PIECES = Object.freeze(Object.fromEntries(Object.keys(MAKES).filter((name) => name !== 'crane').map((name) => {
  const h = HULLS[name];
  return [name, Object.freeze(h ? { long: (h.to - h.from) * h.long * h.unit, wide: (h.wide / 2) * h.unit } : { long: 10.5 * ENGINES, wide: 5.5 * ENGINES })];
})));

/** What drifts loose and can be shot apart, at size 1: its box (its middle and half its sides), and what a tank does as it goes up. */
export const LOOSE = Object.freeze({
  plate: Object.freeze({ mid: [0, 0, 1.2], half: [23.5, 14.5, 4] }),
  girder: Object.freeze({ mid: [0, 2.4, 0.6], half: [35.5, 6.4, 4.4] }),
  tank: Object.freeze({ mid: [0, 0, 0], half: [8.4, 8.4, 20], blast: Object.freeze({ radius: 75, damage: 70 }) }),
});
