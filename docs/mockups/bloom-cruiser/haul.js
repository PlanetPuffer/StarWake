// What a cruiser hauls: a wreck on a line, and the same ship awake as it leaves; and, for each shape, the way in and the
// way out. A shape's `rides(state)` is what the round tool stands round it: `throw` (0 to 1) how far its line is out,
// `haul` how far the first wreck is in, `wake` whether it is awake, `out` how far it has gone; `time` turns them.
import { drawRaider } from '../../../src/gen/shipkit/raiders.js';
import { BLOOM_PAINT, wornPalette } from '../../../src/gen/palettes.js';
import { createRng } from '../../../src/core/rng.js';
import { LOOK, lerp } from './kin.js';

// The biggest a navy's raiders are carried in, 38 long, and the gunboat, 10: most of what it wakes is no bigger.
const BIG = { role: 'dropship', side: 'hegemony' }, SMALL = { role: 'gunboat', side: 'hegemony' }, UNIT = 1.04;
/** Growth over a hull: a few plates of the Bloom's, lit between. */
function grown(k) {
  drawRaider(k, BIG);
  for (const [x, z, r] of [[2.2, -8, 2.6], [-2.8, -2, 3.4], [2.6, 4, 3.0], [-1.8, 9, 2.4]]) {
    k.hull([[z - r, 0.4, 0.3, 1.5, x, 2.6], [z - r * 0.3, r * 0.75, 1.3, 1.8, x, 2.6], [z + r * 0.6, r * 0.8, 1.6, 1.8, x, 2.6], [z + r, r * 0.4, 0.5, 1.5, x, 2.6]], { section: 'facet', paint: 'accent' });
    k.rod([x, 4.0, z - r * 0.3], [x, 4.3, z + r * 0.6], 0.32, { seg: 5, paint: 'vein' });
  }
}
/** Where a line has hold of a wreck: lit bands of growth round it, `rx` by `ry`, at each `z`. */
const held = (k, spec, [rx, ry], zs, r) => { drawRaider(k, spec); for (const z of zs) for (let i = 0; i < 10; i++) { const p = (n) => { const a = (n / 10) * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * ry, z + Math.sin(a * 2) * r * 3]; }; k.rod(p(i), p(i + 1), r, { seg: 5, paint: 'lamp' }); } };
const ASH = { body: 0x7a746a, accent: 0x5e4a3c, patch: 0x5c5750, metal: 0x66625c, dark: 0x171516, glass: 0x08090a, lamp: LOOK.paints.lamp, vein: 0x1a1512, fire: 0x120d0a, mark: 0x3a3632, bar: 0x3a3632 };
export const RIDERS = [
  { name: 'wreck', unit: UNIT, draw: (k) => held(k, BIG, [10.5, 5.2], [-8, 1, 10], 0.5), palette: wornPalette(createRng(3), 'hegemony'), paints: ASH },
  { name: 'woken', unit: UNIT, draw: grown, palette: wornPalette(createRng(3), 'hegemony'), paints: { ...BLOOM_PAINT, accent: LOOK.paints.accent, vein: LOOK.paints.vein } },
  { name: 'small wreck', unit: UNIT, draw: (k) => held(k, SMALL, [3.4, 2.3], [-2, 2], 0.3), palette: wornPalette(createRng(3), 'hegemony'), paints: ASH },
  // A line, ten long down its -z, stretched to what it must span.
  { name: 'line', draw: (k) => k.rod([0, 0, 0], [0, 0, -10], 0.85, { seg: 6, paint: 'lamp' }), paints: { lamp: LOOK.paints.lamp } },
];

/** The point `t` of the way along `path`, by its corners' own shares of its length. */
function along(path, t) {
  const legs = path.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - path[i][k]))), all = legs.reduce((a, b) => a + b);
  let left = Math.max(0, Math.min(1, t)) * all, i = 0;
  while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
  return path[i].map((v, k) => lerp(v, path[i + 1][k], left / legs[i]));
}
/** A line from `a` to `b` (the shape's units, `unit` of the world's to one). */
function line(a, b, unit) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d);
  return { model: 'line', at: a.map((v, i) => v + d[i] / 2), yaw: Math.atan2(-d[0], -d[2]), pitch: Math.asin(d[1] / l), scale: [1, 1, (l * unit) / 10] };
}

/**
 * The rides of a shape: `from` each winch's mouth, `first` the one its wreck is on; `way` in for the first wreck and `out` for it awake, both by their
 * corners; `more` the other wrecks: { winch, way, share: how much of its way it comes meanwhile }.
 */
export const hauling = ({ unit, from, way, out, more = [], leaves = 0, first = 0 }) => (state) => {
  const { haul = 0, wake = 0, time = 0, throw: thrown = 0, others = 1 } = state, gone = state.out ?? 0, list = [];
  if (!thrown) return list;
  const at = gone > 0 ? along(out, gone) : along(way, haul), slow = 1 - haul;
  list.push({ model: wake > 0.5 ? 'woken' : 'wreck', at, yaw: gone > 0 || wake > 0.5 ? leaves : leaves + slow * (0.9 + time * 0.12), pitch: slow * 0.5, state: { burn: wake > 0.5 ? 1.2 + 9 * Math.min(1, gone * 4) : 0, speed: gone > 0 ? 1 : 0 } });
  const reach = Math.min(1, thrown);
  if (haul < 0.97 && !gone) list.push(line(from[first], from[first].map((v, i) => lerp(v, at[i], reach)), unit));
  if (others) for (const [n, m] of more.entries()) {
    const p = along(m.way, (haul + gone * 0.5) * m.share);
    list.push({ model: 'small wreck', at: p, yaw: 1.4 * n + 0.6 + time * 0.06 * (n % 2 ? 1 : -1), pitch: 0.4 - 0.5 * n }, line(from[m.winch], from[m.winch].map((v, i) => lerp(v, p[i], reach)), unit));
  }
  return list;
};
