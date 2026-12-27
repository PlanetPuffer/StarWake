// The diving warship's hull (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving warship"): a predator's,
// a ram for a bow, one hard edge from the ram to the stern over a dark belly, armour lapped along the flank above it. Drawn
// into the ship kit in the ship's own frame (../diverplan.js), UNIT of the world's to one of its lengths: y 0 is its waterline.
import { beam, block, faces, loft, pipe, run, solid, stack, stand } from '../shipkit/groundparts.js';
import { armour, clutter, hash, windows } from '../warships/fittings.js';
import { number } from '../capitals/works.js';
import { DIVER } from '../diverplan.js';
import { SIDES, lame, plate, rail, units } from '../walkers/shared.js';

/** Half of it seen from ahead: a narrow deck, a shoulder, a long slope out to the edge, and the belly drawn in under it. */
const SECTION = [[0, 1], [0.46, 1], [0.64, 0.86], [1, 0.13], [1, -0.07], [0.74, -0.7], [0.3, -1], [0, -1]];
const DECK = 1.17; // its deck's height amidships
/** Its stations: [z, half width, height over its edge, depth under it, 0, how high the edge lies]. */
const KEYS = [
  [-11.2, 0.24, 0.24, 0.5, 0, 0.06], [-10.6, 0.62, 0.5, 0.85, 0, 0.2], [-10.3, 0.8, 0.76, 0.95, 0, 0.3], [-8.4, 1.14, 0.75, 1.3, 0, 0.42],
  [-6.2, 1.38, 0.83, 1.6, 0, 0.34], [-3, 1.5, 0.95, 1.63, 0, 0.22], [4.6, 1.5, 0.97, 1.6, 0, 0.2], [7.4, 1.27, 0.86, 1.45, 0, 0.32],
  [9.4, 0.86, 0.67, 1.2, 0, 0.5], [11.0, 0.42, 0.32, 0.8, 0, 0.64], [11.75, 0.12, 0.12, 0.4, 0, 0.7],
];

/** Where salt has dried on hull `h` over its edge, and rust has run down from what is bolted to it. */
function weather(k, h, look) {
  k.detail(() => {
    const run = (side, z, s0, s1, w) => { const p = [[z - w, s0], [z + w, s0], [z + w * 0.3, s1], [z - w * 0.5, s1]].map(([a, b]) => h.at(a, side * b, 0.012)); return side > 0 ? p : [p[1], p[0], p[3], p[2]]; };
    const salt = [], rust = [];
    for (const side of SIDES) for (let i = 0; i < 74; i++) {
      const z = -10 + (i + hash(i, side)) * 0.275, tall = 0.1 + 0.42 * hash(i, side + 3) ** 2;
      salt.push(run(side, z, 3.02, 3.02 - tall, 0.1 + 0.1 * hash(i, 5)));
      if (hash(i, side + 9) < look.rust) rust.push(run(side, z, 2.02 + 0.3 * hash(i, 8), 2.5 + 0.5 * hash(i, side + 7), 0.025 + 0.05 * hash(i, 4)));
    }
    faces(k, salt, 'bar');
    faces(k, rust, 'flesh');
  });
}

/** The ram: an axe that stands proud of the bow and runs up over its brow, teeth down its edge. */
function ram(k, look) {
  const row = (z, top, bottom, w, mid) => [z, [[0, top], [w, mid], [w * 0.8, bottom + 0.12], [0, bottom], [-w * 0.8, bottom + 0.12], [-w, mid]]];
  loft(k, [row(-11.75, 0.16, -0.02, 0.035, 0.08), row(-11.35, 0.5, -0.5, 0.13, 0.08), row(-10.75, 0.9, -0.92, 0.34, 0.1), row(-10.3, 1.12, -0.95, 0.55, 0.16), row(-9.95, 1.13, -0.9, 0.62, 0.18)], { paint: (b) => (b < 2 ? 'metal' : 'dark'), ends: ['metal', 'dark'] });
  for (const s of SIDES) {
    solid(k, [[[s * 0.2, 0.3, -11.25], [s * 0.24, 0.02, -11.2], [s * 0.2, 0.0, -11.1]], [[s * 0.62, 0.72, -10.25], [s * 0.76, 0.12, -10.2], [s * 0.6, 0.02, -10.1]]], { paint: 'accent', ends: ['dark', 'dark'] }); // its cheeks
    k.detail(() => { for (let i = 0; i < 3; i++) pipe(k, [s * (0.24 + i * 0.13), 0.1, -11.05 + i * 0.3], [s * (0.3 + i * 0.13), 0.1, -11.05 + i * 0.3], 0.05, { n: 6, paint: 'metal' }); });
  }
  look.ram?.(k);
}

/** The hull, and all that never moves on it. */
export function hull(k, look) {
  const h = k.hull(KEYS, { section: SECTION, cuts: [-9.2, -8.95, 8.35, 8.6], ends: ['dark', 'dark'], paint: (z, s) => { const a = Math.abs(s); return a > 4 ? 'dark' : a > 3 ? 'accent' : (z > -9.2 && z < -8.95) || (z > 8.35 && z < 8.6) ? 'accent' : a < 1 ? 'patch' : 'body'; } });
  ram(k, look);
  // Its flank: two courses, the lower long and lapped like a tail's, the upper short, some a shade darker.
  const from = [-8.8, -7.05, -5.5, -3.95, -2.4, -0.85, 0.7, 2.25, 3.8, 5.35, 6.85, 8.3];
  for (let i = 0; i < from.length - 1; i++) {
    lame(k, h, [from[i] + 0.06, from[i + 1] - 0.05], [2.46, 2.97], { rise: 0.07, lift: 0.14, slant: 0.12, both: true, paint: i % 4 === 2 ? 'patch' : 'body' });
    lame(k, h, [from[i] + 0.2, from[i + 1] - 0.18], [1.96, 2.4], { rise: 0.06, slant: 0.1, both: true, paint: look.quilt(i) });
  }
  armour(k, h, [-9.9, 9.2], 9, [4.3, 5.1], { rise: 0.05, gap: 0.09, paint: 'dark' });
  // Its edge: a rubbing strake, lit where the crew would look for it.
  for (const s of SIDES) k.detail(() => { for (let z = -8.2, i = 0; z < 8; z += 1.35, i++) { const p = h.at(z, s * 3.5, 0.02); block(k, [0.07, 0.05, 0.34], [p[0], p[1] - 0.02, p[2]], { paint: i % 3 === 1 ? 'vein' : 'dark' }); } });
  // Gills abaft the ram, and grilles over its engines.
  for (const s of SIDES) for (const [z, n] of [[-8.15, 4], [6.15, 6]]) for (let i = 0; i < n; i++) {
    const a = h.at(z + i * 0.24, s * 2.52, 0.13), b = h.at(z + i * 0.24 + 0.2, s * 2.92, 0.17);
    beam(k, [a, b], [[0.1, 0.09]], { paint: 'soot', side: [0, 0, 1] });
  }
  number(k, h, look.number, -5.0, [2.02, 2.86], 0.42, 0.16);
  windows(k, h, -2.3, 0.4, 2.2, { tall: 0.07, gap: 0.24, on: 0.45, salt: 3, off: 0.075 });
  weather(k, h, look);

  // The forecastle its missiles stand in, a step up from the bow, and the lift under the last of them astern.
  const f = solid(k, [[[-0.66, 0.84, -10.36], [0.66, 0.84, -10.36], [0.58, 1.16, -10.24], [-0.58, 1.16, -10.24]], [[-0.98, 0.84, -9.85], [0.98, 0.84, -9.85], [0.88, 1.2, -9.85], [-0.88, 1.2, -9.85]], [[-1.02, 0.9, -8.5], [1.02, 0.9, -8.5], [0.88, 1.2, -8.55], [-0.88, 1.2, -8.55]], [[-0.8, 0.9, -8.0], [0.8, 0.9, -8.0], [0.66, 1.14, -8.2], [-0.66, 1.14, -8.2]]], { paint: (b) => (b === 1 ? 'body' : 'patch'), ends: ['dark', 'dark'] });
  for (const j of [1, 3]) plate(k, f.face(1, j), [0.06, 0.94], [0.14, 0.86], { paint: 'accent', rise: 0.04 });
  stack(k, [[0.95, [[-0.5, 8.9], [0.5, 8.9], [0.5, 9.95], [-0.5, 9.95]]], [1.19, [[-0.44, 9.05], [0.44, 9.05], [0.44, 9.95], [-0.44, 9.95]]]], { paint: 'patch', ends: [null, 'patch'] });
  // The casing: a raised spine that carries the houses, the tower and the vents in one line.
  const spine = (z0, z1, w, y) => stack(k, [[0.98, [[-w, z0], [w, z0], [w, z1], [-w, z1]]], [y, [[-w * 0.88, z0 + 0.18], [w * 0.88, z0 + 0.18], [w * 0.88, z1 - 0.18], [-w * 0.88, z1 - 0.18]]]], { paint: 'dark', ends: [null, 'patch'] });
  spine(-7.9, -3.2, 0.92, 1.24); spine(4.2, 8.7, 0.92, 1.24);
  clutter(k, [0.3, 0.6], 1.25, [-4.6, -3.7], 5, 6, 0.1);
  for (const s of SIDES) { // walkways
    rail(k, [[s * 0.66, DECK, -4.8], [s * 0.7, DECK, -4.1]], 0.2);
    rail(k, [[s * 0.4, 1.2, 9.05], [s * 0.4, 1.2, 9.9]], 0.18);
    k.detail(() => run(k, [[s * 0.8, 1.2, -7.6], [s * 0.84, 1.2, -5.2], [s * 0.78, 1.2, -4.0]], 0.045, { paint: 'metal' }));
  }
  // A sponson under each of its small guns.
  for (const { at } of DIVER.small) {
    const [x, y, z] = units(at), s = Math.sign(x), a = (px, py, d) => [[px, py, z - d], [px, py, z + d]];
    solid(k, [[...a(s * 1.0, 0.5, 0.85), ...a(s * 0.75, 1.1, 0.7).reverse()], [...a(s * 1.46, 0.46, 0.5), ...a(s * 1.5, y - 0.06, 0.46).reverse()]], { paint: 'patch', ends: [null, 'body'] });
    stack(k, [[y - 0.16, ring(0.4, x, z)], [y, ring(0.36, x, z)]], { paint: (b) => (b ? 'dark' : 'accent'), ends: ['dark', 'metal'] });
  }
  stern(k, look);
}
const ring = (r, x, z, n = 9) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, z - Math.cos(a) * r]; });

/** Its fin, raked aft, its planes and the two ducts that drive it; and the planes at its bow. */
function stern(k, look) {
  const fin = (x) => [[x, 0.55, 9.75], [x, 2.6, 10.75], [x * 0.7, 3.12, 11.15], [x * 0.7, 3.12, 11.6], [x, 1.9, 11.55], [x, 0.4, 11.3]];
  solid(k, [fin(-0.1), fin(0.1)], { ends: ['body', 'body'], paint: (b, j) => (j === 0 || j === 1 ? 'metal' : 'dark') });
  for (const s of SIDES) {
    solid(k, [[[s * 0.08, 1.7, 10.42], [s * 0.08, 2.52, 10.82], [s * 0.08, 2.98, 11.16], [s * 0.08, 2.98, 11.5], [s * 0.08, 1.8, 11.45]], [[s * 0.15, 1.78, 10.55], [s * 0.15, 2.46, 10.9], [s * 0.13, 2.9, 11.2], [s * 0.13, 2.9, 11.44], [s * 0.15, 1.88, 11.38]]], { paint: 'accent', ends: [null, 'accent'] });
    solid(k, [[[s * 0.08, 0.75, 10.0], [s * 0.08, 1.55, 10.4], [s * 0.08, 1.62, 11.42], [s * 0.08, 0.7, 11.2]], [[s * 0.15, 0.85, 10.12], [s * 0.15, 1.45, 10.46], [s * 0.15, 1.5, 11.34], [s * 0.15, 0.8, 11.12]]], { paint: 'body', ends: [null, 'patch'] });
    beam(k, [[s * 0.4, 0.55, 9.3], [s * 0.3, 0.75, 10.2], [s * 0.1, 1.2, 10.7]], [[0.5, 0.2], [0.3, 0.12]], { paint: 'body', side: [0, 0, 1] }); // its root
  }
  block(k, [0.09, 0.09, 0.2], [0, 3.1, 11.3], { paint: 'vein' });
  k.wing([[0.45, 0.2, 9.6, 11.1, 0.16], [1.1, 0.16, 10.15, 11.2, 0.12], [1.5, 0.12, 10.7, 11.3, 0.06]], { paint: (i, back) => (back > 0.75 ? 'dark' : i ? 'accent' : 'body') });
  k.wing([[0.6, 0.22, -9.1, -7.6, 0.2], [1.25, 0.12, -8.5, -7.65, 0.14], [1.66, 0.04, -8.05, -7.6, 0.06]], { paint: (i, back) => (back > 0.72 ? 'dark' : i ? 'accent' : 'body') });
  for (const s of SIDES) { // ducts
    stand(k, [s * 0.72, -0.42, 10.2], [0, 0, 0], () => {
      k.drum([0, 0], [[-1.1, 0.12, 0.12, 'dark'], [-0.7, 0.36, 0.36, 'body'], [0.35, 0.42, 0.42, 'accent'], [0.55, 0.36, 0.36, 'dark'], [0.55, 0.3, 0.3, 'soot'], [-0.1, 0.26, 0.26, 'vein'], [-0.1, 0.01, 0.01, 'vein']], { seg: 14, both: false });
      for (let i = 0; i < 5; i++) stand(k, [0, 0, 0.2], [0, 0, i * 1.257], () => block(k, [0.05, 0.31, 0.24], [0, 0.0, 0], { paint: 'metal' }));
    });
    beam(k, [[s * 0.3, 0.0, 9.7], [s * 0.7, -0.3, 9.9]], [[0.7, 0.16]], { paint: 'dark', side: [0, 0, 1] });
  }
  look.stern?.(k);
}

/** Where water runs off it, for the picture (render/diverwater.js): strips of rows of points from its deck's edge down each flank to the sea, and down its tower. */
export const FLANKS = Object.freeze((() => {
  const zs = [-10.2, -9.4, -8.4, -7.3, -6.2, -4.6, -3, -1, 1, 3, 4.6, 6, 7.4, 8.4, 9.4, 10.2], at = (z, i) => { const b = Math.max(1, KEYS.findIndex((k) => k[0] >= z)), [p, q] = [KEYS[b - 1], KEYS[b]], t = (z - p[0]) / (q[0] - p[0]); return p[i] + (q[i] - p[i]) * t; };
  const flank = (s) => [[0.5, 1, 0.05], [0.68, 0.84, 0.12], [1, 0.13, 0.2], [1.03, null, 0.24]].map(([w, up, off]) => zs.map((z) => [s * (at(z, 1) * w + off), up === null ? -0.3 : at(z, 5) + at(z, 2) * up + 0.04, z]));
  const side = (s) => [[0.63, 2.74], [0.72, 1.46], [1.0, 1.2]].map(([x, y], i) => [-2.0, -1.4, -0.8, -0.2].map((z) => [s * x, y, z - 0.25 + (i ? 0 : 0.2)]));
  return SIDES.flatMap((s) => [flank(s), side(s)]);
})());
