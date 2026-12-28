// Two ways to tell the ground vehicles apart by size, beside the game as it is, for pictures only (section 7 of
// docs/superpowers/specs/2026-12-26-ground-war-design.md). pages.mjs builds the game with one of them in it.
//   A: the game's own drawings, each kind as a whole so many times as large.
//   B: that, and the hull's shape goes with the kind: tracks and fans repeated, hulls and guns stretched.
// Only what is drawn changes: what a shot meets, and the whole battle, go on as they do today, so that a moment is the same moment in all three.
import { onHull } from './colours.js';
import { bench } from '../../../../src/gen/shipkit/vehicleparts.js';

const HEAVY = ['shield', 'greatrockets', 'arcgun'], NAVIES = ['hegemony', 'compact'];
const three = (n) => Object.fromEntries(HEAVY.map((kind) => [kind, n]));
/** So many times as large as today's, each kind; the heavy hull is 1.58 of a tank (the Hegemony's) and 1.52 (the Compact's) already. */
export const SIZES = Object.freeze({
  today: { hegemony: {}, compact: {} },
  A: { hegemony: { flaktank: 0.8, rack: 1.2, siegegun: 1.4, ...three(1.15) }, compact: { flaktank: 0.8, rack: 1.2, siegegun: 1.4, ...three(1.18) } },
  B: { hegemony: { flaktank: 0.72, rack: 1.12, siegegun: 1.18, ...three(1) }, compact: { flaktank: 0.72, rack: 1.12, siegegun: 1.18, ...three(1) } },
});

/** How large the light under each is drawn, where that is not its size: today's is hidden under the heavy hulls. */
const LIGHTS = Object.freeze({ today: {}, A: three(1.6), B: { ...three(1.75), siegegun: 1.45 } });

/** Through `knots` ([from, to], rising), straight between two and by as much as the end one's beyond them. */
const through = (knots) => (v) => {
  const [a, z] = [knots[0], knots.at(-1)];
  if (v <= a[0]) return v + a[1] - a[0];
  if (v >= z[0]) return v + z[1] - z[0];
  const i = knots.findIndex(([from]) => from > v), [p, q] = [knots[i - 1], knots[i]];
  return p[1] + ((v - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
};
const either = (f) => (x) => Math.sign(x) * f(Math.abs(x)), same = (v) => v;
/** `draw` with what it puts down taken through a map for each axis. */
const shaped = ({ x = same, y = same, z = same }, draw) => (k) => k.stretched(([a, b, c]) => [x(a), y(b), z(c)], 1, () => draw(k));
/** `draw` `s` times as large about the ground under its middle, what slides sliding as much further. */
const sized = (s, draw) => (k) => k.stretched((p) => p.map((v) => v * s), s, () => draw({
  ...k, move: (at, pose, inner, o) => k.move(at, (state) => { const p = pose(state); return p?.slide ? { ...p, slide: p.slide.map((v) => v * s) } : p; }, inner, o),
}));
const all = (...draws) => (k) => { for (const draw of draws) draw(k); };

/** Hulls and mounts of B: `parts` is what pages.mjs opens up in breakers.js and lances.js. */
function reshaped({ BREAKERS, LANCES, podless, pods, fanned, LIGHT, HEAVIER }) {
  const { light, heavy } = BREAKERS.hulls, [m, n] = [BREAKERS, LANCES].map(({ mounts }) => Object.fromEntries(Object.entries(mounts).map(([kind, mount]) => [kind, { ...mount, draw: onHull(mount.draw) }]))), on = (o) => (b) => pods(b, o);
  const hull = (of, z, at, x = same, aside = 0) => all(shaped({ x, z }, podless(of.draw)), on(of === light ? { at, X: 3.75 + aside } : { at, X: 5, u: 1.29, raised: 1 }));
  const wide = either(through([[0, 0], [2.6, 3.9]]));
  const long = hull(heavy, through([[-5.05, -8.75], [-3.35, -3.35], [3.75, 3.75], [5.45, 9.15]]), [-12.3, -3.95, 4.4, 12.7]);
  const stretch = (by, from = 0) => (z) => (z < from ? from + (z - from) * by : z);
  const lance = (S, o) => fanned({ ...S, ...o }), longer = lance(HEAVIER, { L: 17, at: [-0.62, -0.18, 0.26, 0.71] });
  const back = (d, f = same) => (z) => f(z) + d;
  // A flak tank's guns keep about the size they have today on a hull a quarter smaller: at that hull's own size nobody saw what they were.
  const guns = (up, ring, d) => ({ x: (x) => x * 1.3, y: (y) => up + (y - up) * 1.3, z: (z) => ring + d + (z - ring) * 1.3 });
  return {
    hegemony: {
      flaktank: all(hull(light, through([[-9.7, -7.7], [-6.5, -5.5], [-1, 0], [1.1, 0.1]]), [-2.75, 2.85]), shaped(guns(3.4, 0.9, -0.6), m.flaktank.draw)),
      rack: all(hull(light, through([[-9.7, -8.3], [-6.5, -5.9], [-1, -0.4], [1.1, 0.5]]), [-3.15, 3.25], wide, 1.3), shaped({ x: (x) => x * 1.4, y: (y) => 3.4 + (y - 3.4) * 0.92 }, m.rack.draw)),
      siegegun: all(hull(light, through([[-1, -4], [1.1, 4.1]]), [-6.75, 0.05, 6.85]), shaped({ z: back(2.6, stretch(1.75, -1)) }, m.siegegun.draw)),
      shield: all(long, m.shield.draw),
      greatrockets: all(long, shaped({ z: (z) => 2.6 + (z - 2.6) * 1.25 }, m.greatrockets.draw)),
      arcgun: all(long, shaped({ z: stretch(1.15) }, m.arcgun.draw)),
    },
    compact: {
      flaktank: all(lance(LIGHT, { L: 6.7, at: [-0.44, 0.62] }), shaped(guns(3.35, 1.4, -0.4), n.flaktank.draw)),
      rack: all(lance(LIGHT, { L: 7.5, W: 7.2, at: [-0.47, 0.68] }), shaped({ x: (x) => x * 1.4, y: (y) => 3.35 + (y - 3.35) * 0.92 }, n.rack.draw)),
      siegegun: all(lance(LIGHT, { L: 11.8, W: 5.3, at: [-0.6, 0.06, 0.74] }), shaped({ z: back(2.8, stretch(1.6)) }, n.siegegun.draw)),
      shield: all(longer, n.shield.draw),
      greatrockets: all(longer, shaped({ z: (z) => 2.6 + (z - 2.6) * 1.2 }, n.greatrockets.draw)),
      arcgun: all(longer, shaped({ z: stretch(1.15) }, n.arcgun.draw)),
    },
  };
}

/** The game's attackers as `choice` has them drawn. */
export function chosen(choice, attackers, parts) {
  const sizes = SIZES[choice], shapes = choice === 'B' ? reshaped(parts) : {}, made = { ...attackers };
  for (const navy of NAVIES) for (const kind of ['tank', 'flaktank', 'rack', 'siegegun', ...HEAVY]) {
    const id = `${navy} ${kind}`, s = sizes[navy][kind] ?? 1, shape = shapes[navy]?.[kind], draw = shape ? (k) => shape(bench(k)) : attackers[id].draw;
    made[id] = Object.freeze({ ...attackers[id], draw: s === 1 ? draw : sized(s, draw) });
  }
  Object.assign(globalThis, { vehicleSizes: sizes, vehicleLights: { hegemony: { ...sizes.hegemony, ...LIGHTS[choice] }, compact: { ...sizes.compact, ...LIGHTS[choice] } } }); // (for a shield's sheet; for the light under each)
  return Object.freeze(made);
}
