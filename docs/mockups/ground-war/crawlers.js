// The Compact's command crawler, drawn anew, for its pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 7c): kin to hull A
// (compact.js), four times a tank's length, low and heavy, its command deck stepped up out of the hull, its sensors flat panels let into that deck's faces,
// its guns on rings sunk in the armour. No mast. Lengths are the game's; -z is the front.
import { VEHICLE_PAINTS } from '../../../src/gen/palettes.js';
import { slab } from '../../../src/gen/shipkit/groundparts.js';
import { bench, lifts, yaws } from '../../../src/gen/shipkit/vehicleparts.js';
import { fan, folded, sternSlot } from './compact.js';
import { flares } from './vehicles.js';

const HOVER = 1.9;
/** Armour in lapped courses over a dark hull `h` that is L long each way about z0: `cuts` across it, between stations s0 and s1. */
const armour = (b, h, L, z0, cuts, s0, s1, first = 0, rise = 0.34) => { for (let i = 0; i < cuts.length - 1; i++) b.plate(h, [z0 + cuts[i] * L, z0 + cuts[i + 1] * L - 0.5], [s0, s1], { rise, lift: rise * 1.7, both: true, paint: (i + first) % 3 === 1 ? 'patch' : 'body' }); };
/** What it rides on: four lit pads a side that hold it `HOVER` clear of the ground, a dark shoe over them, and skirts of armour hung before that. */
function shoe(b, W, L, z0 = 0, bow = 0.42) {
  folded(b, { W: W * 0.9, L: L * 0.97, z0, under: 1.0, top: 4.6, rows: [[-1, bow, 0.8], [-0.7, 0.72, 1], [-0.3, 0.92, 1], [0.8, 1, 1], [1, 0.9, 0.9]], o: { paint: () => 'dark' } });
  for (const [q, w] of [[-0.1, 0.99], [0.2, 1.03], [0.5, 1.03], [0.8, 1.0]]) { b.box([0.9, 4, L * 0.292], [W * w, 3.6, z0 + q * L], { paint: q === 0.2 ? 'patch' : 'body', cut: 0.4, both: true }); b.bl([0.5, 0.5, L * 0.28], [W * w - 0.5, 1.3, z0 + q * L], { paint: 'lamp' }); }
  for (const q of [-0.5, -0.04, 0.42, 0.84]) { b.box([W * 0.5, 1.4, L * 0.26], [W * 0.44, 0.6, z0 + q * L], { paint: 'dark', cut: 0.4, both: true }); b.bl([W * 0.42, 0.5, L * 0.2], [W * 0.44, -0.2, z0 + q * L], { paint: 'vein' }); }
}
/** A twin gun on a ring sunk in the deck at (z, y), `u` big: a low wedge of a house, two broad square rails with the charge between, ends cut square. Turret `n` turns it. */
function great(b, z, y, u, n = 0) {
  const { drum, move, plate, box, bl, rod } = b;
  drum([0, 0], [[y - 1.2, 7.4 * u, 7.4 * u, 'dark'], [y + 0.5 * u, 7.0 * u, 7.0 * u, 'patch'], [y + 0.5 * u, 6.0 * u, 6.0 * u, 'lamp'], [y + 0.3 * u, 5.8 * u, 5.8 * u, 'dark'], [y + 0.3 * u, 0.001, 0.001, 'dark']], { seg: 26, both: false, stand: [0, z] });
  move([0, y, z], yaws(n), () => {
    const h = folded(b, { W: 5.7 * u, L: 7 * u, z0: z + 0.6 * u, under: y + 0.4 * u, top: y + 4.2 * u, rows: [[-1, 0.62, 0.34], [-0.62, 0.86, 0.86], [-0.2, 1, 1], [0.6, 0.96, 1], [1, 0.72, 0.7]] });
    plate(h, [z - 4.2 * u, z - 0.6 * u], [0.08, 1.9], { rise: 0.24 * u, both: true, slant: 0.6 }); plate(h, [z - 0.2 * u, z + 2.6 * u], [0.08, 1.9], { rise: 0.24 * u, both: true, paint: 'patch' }); plate(h, [z + 3.2 * u, z + 4.4 * u], [-2.9, 2.9], { rise: 0.3 * u, paint: 'accent' });
    box([1.4 * u, 1.0 * u, 2 * u], [3 * u, y + 4.5 * u, z + 0.6 * u], { cut: 0.2 * u, paint: 'dark' }); bl([1.0 * u, 0.5 * u, 0.2 * u], [3 * u, y + 4.6 * u, z - 0.5 * u], { paint: 'lamp' });
    move([0, y + 2.3 * u, z - 5 * u], lifts(n, 1.2), () => {
      const Y = y + 2.3 * u; box([8.4 * u, 2.6 * u, 2.2 * u], [0, Y, z - 6 * u], { both: false, paint: 'dark', cut: 0.5 * u });
      for (const x of [1.4, 3.0]) box([0.9 * u, 1.9 * u, 13 * u], [x * u, Y, z - 13 * u], { cut: 0.24 * u, both: true, paint: x > 2 ? 'body' : 'patch' });
      bl([0.8 * u, 0.9 * u, 12 * u], [2.2 * u, Y + 0.1 * u, z - 12.8 * u], { paint: 'vein' }); for (const q of [-9, -13, -17]) box([3.3 * u, 2.4 * u, 1.2 * u], [2.2 * u, Y, z + q * u], { paint: q === -17 ? 'accent' : 'dark', cut: 0.3 * u, both: true });
      rod([2.2 * u, Y, z - 19.8 * u], [2.2 * u, Y, z - 19.4 * u], 0.5 * u, { both: true, seg: 8, paint: 'vein' });
    });
  });
}
/** A quick gun let into its shoulder at (x, y, z): a round house half sunk in the armour, five short barrels in one shroud, laid out and up. */
function quick(b, x, y, z, u, up = 0.4, out = 0.5) {
  const { drum, rod, box } = b, way = [Math.sin(out) * Math.cos(up), Math.sin(up), -Math.cos(out) * Math.cos(up)], from = [x, y + 1.7 * u, z], at = (q, s = 0, t = 0) => [from[0] + way[0] * q + Math.cos(out) * s, from[1] + way[1] * q + t, from[2] + way[2] * q + Math.sin(out) * s];
  drum([x, 0], [[y - 1, 3.4 * u, 3.4 * u, 'dark'], [y + 0.5 * u, 3.2 * u, 3.2 * u, 'accent'], [y + 0.6 * u, 2.7 * u, 2.7 * u, 'dark'], [y + 1.3 * u, 2.6 * u, 2.6 * u, 'body'], [y + 2.7 * u, 1.9 * u, 1.9 * u, 'body'], [y + 3.1 * u, 1.0 * u, 1.0 * u, 'patch'], [y + 3.1 * u, 0.001, 0.001, 'patch']], { seg: 18, both: true, stand: [0, z] });
  rod(at(1.4 * u), at(4.4 * u), 1.35 * u, { both: true, seg: 10, paint: 'patch' }); rod(at(4.3 * u), at(4.9 * u), 1.5 * u, { both: true, seg: 10, paint: 'accent' });
  for (const [s, t] of [[0, 0], [0.7, 0.5], [-0.7, 0.5], [0.7, -0.5], [-0.7, -0.5]]) rod(at(4.6 * u, s * u, t * u), at(8 * u, s * u, t * u), 0.32 * u, { both: true, seg: 7, paint: 'metal' });
  box([1.6 * u, 0.5 * u, 0.9 * u], [x - 0.6 * u, y + 2.9 * u, z + 0.9 * u], { paint: 'lamp', cut: 0.1, both: true });
}
/** One step of its command deck, a folded house: `rows` as compact.js `folded`; a band of glass under a brow round its front, and flat sensors let into its flanks. */
function step(b, { W, L, z0, y, h, glass = 0, panels = [], bow = 0.62 }) {
  const { box, bl, plate } = b, d = folded(b, { W, L, z0, under: y - 1.6, top: y + h, rows: [[-1, bow, 0.3], [-0.72, bow + 0.16, 0.86], [-0.4, 0.94, 1], [0.7, 1, 1], [1, 0.82, 0.8]] });
  plate(d, [z0 - L * 0.36, z0 + L * 0.2], [0.05, 1.9], { rise: 0.24, both: true, slant: 0.6, paint: 'patch' }); plate(d, [z0 + L * 0.28, z0 + L * 0.84], [0.05, 1.9], { rise: 0.24, both: true, slant: 0.6 });
  if (glass) { box([2 * W * (bow + 0.02), glass, 1.2], [0, y + h * 0.42, z0 - L * 0.95], { both: false, paint: 'lamp', cut: 0.2, tail: [1.1, 1] }); box([2 * W * (bow + 0.12), h * 0.3, 2.6], [0, y + h * 0.78, z0 - L * 0.9], { both: false, paint: 'accent', cut: 0.3 }); }
  for (const [q, l] of panels) { const at = [W * 0.93, y + h * 0.52, z0 + q * L], rot = [0, 0, 0.42]; box([0.9, h * 0.74, l + 1], at, { rot, paint: 'dark', cut: 0.2, both: true }); bl([0.5, h * 0.52, l], [at[0] + 0.36, at[1] + 0.16, at[2]], { rot, paint: 'vein' }); for (const e of [-0.25, 0.25]) bl([0.7, h * 0.6, 0.3], [at[0] + 0.4, at[1] + 0.16, at[2] + e * l], { rot, paint: 'dark' }); }
  return d;
}
/** The crown of it: a low broad blade that leans back over the deck, sensors in both faces. */
function blade(b, z, y, l, h, w) { slab(b, [[z - l * 0.2, y], [z + l * 0.24, y + h], [z + l * 0.8, y + h], [z + l, y]], -w, w, { paint: 'body', ends: ['patch', 'patch'] }); b.bl([2 * w + 0.4, h * 0.44, l * 0.4], [0, y + h * 0.5, z + l * 0.5], { paint: 'vein', both: false }); b.bl([2 * w + 0.5, 0.6, l * 0.5], [0, y + h + 0.2, z + l * 0.52], { paint: 'accent', both: false }); }
/** Its bow: a brow over a slit of light, two great flat cheeks. */
const bow = (b, w, y, z) => { b.box([w * 1.7, 1.3, 1.6], [0, y, z], { both: false, paint: 'lamp', cut: 0.3 }); b.box([w * 2.1, 1.5, 4.4], [0, y + 1.6, z + 1.2], { both: false, paint: 'accent', cut: 0.4 }); b.box([w * 2, 1.6, 3], [0, y - 1.7, z + 0.5], { both: false, paint: 'dark', cut: 0.4 }); };

/** A. The long guns: a waisted hull between four great shoulders with a fan in each, its deck climbing in three steps to a bridge far aft; two gun turrets before it, one over the other. */
function longGuns(k) {
  const b = bench(k), W = 17, L = 42, D = 9;
  shoe(b, W * 0.86, L, 0, 0.7);
  const h = folded(b, { W, L, under: 2.6, top: D, rows: [[-1, 0.6, 0.5], [-0.95, 0.7, 0.8], [-0.62, 0.78, 0.95], [-0.24, 0.8, 1], [0.24, 0.84, 1], [0.44, 1, 1], [0.86, 1, 1], [1, 0.84, 0.8]], o: { paint: () => 'dark' } });
  armour(b, h, L, 0, [-0.93, -0.74, -0.5, -0.24, 0.02, 0.3, 0.58, 0.8, 0.97], 0.04, 1.95); armour(b, h, L, 0, [-0.95, -0.64, -0.3, 0.0, 0.34, 0.66, 0.97], 2.04, 2.96, 1); armour(b, h, L, 0, [-0.95, -0.7, -0.4, -0.08, 0.24, 0.6, 0.97], 3.04, 3.94, 2);
  b.plate(h, [-L * 0.74 - 1.4, -L * 0.74 + 1.2], [-2.96, 2.96], { rise: 0.7, paint: 'accent' });
  bow(b, 10, 5.6, -L + 0.4); for (const [x, z, r] of [[15.4, 29, 6.0], [15.4, -27, 5.0]]) { fan(b, x, z, r, D * 0.98, 2.2); b.box([9, 5.4, r * 2], [11, 5.4, z], { cut: 1, paint: 'dark' }); }
  great(b, -20, D, 1.0); step(b, { W: 11, L: 19, z0: 15, y: D, h: 3.8, panels: [[0.3, 7]], bow: 0.6 }); great(b, 1.6, D + 3.6, 0.72);
  step(b, { W: 8.6, L: 11.6, z0: 20, y: D + 3.8, h: 3.8, glass: 1.4, panels: [[-0.1, 7], [0.6, 5]] }); step(b, { W: 6, L: 7, z0: 22, y: D + 7.6, h: 3, glass: 1.2 }); blade(b, 19, D + 10, 10, 2.6, 4.2);
  quick(b, 11.6, D - 0.4, 9.4, 1.05); quick(b, 9.4, D + 3.4, 33.6, 0.9, 0.5, 2.4); flares(b, [15.8, D + 0.4, 17.4], 1.35); sternSlot(b, W * 1.2, 6, L + 0.1, 2.6);
}
/** B. The great gun: two long hulls, one gun as long as they are between them, the command deck low behind it; the same thought as its dropship. */
function keels(k) {
  const b = bench(k), X = 12.4, W = 7.4, L = 41, D = 8.6;
  for (const s of [1, -1]) k.turned(([x, y, z]) => [s * X + x, y, z], () => {
    const c = bench(k); shoe(c, W, L, 0, 0.5);
    const g = folded(c, { W, L, under: 2.6, top: D, rows: [[-1, 0.42, 0.4], [-0.93, 0.62, 0.7], [-0.6, 0.86, 0.95], [-0.2, 1, 1], [0.8, 1, 1], [1, 0.8, 0.8]], o: { paint: () => 'dark' } });
    armour(c, g, L, 0, [-0.92, -0.66, -0.4, -0.1, 0.2, 0.5, 0.76, 0.97], 0.04, 1.95); armour(c, g, L, 0, [-0.95, -0.6, -0.2, 0.2, 0.6, 0.97], 2.04, 2.96, 1); armour(c, g, L, 0, [-0.95, -0.5, 0, 0.5, 0.97], 3.04, 3.94, 2);
    c.plate(g, [-L * 0.68, -L * 0.62], [-2.96, 2.96], { rise: 0.6, paint: 'accent' }); bow(c, 3.4, 5.4, -L + 0.5); great(c, -4, D, 0.56); sternSlot(c, W * 1.3, 5.6, L + 0.1, 2.4);
  });
  const mid = folded(b, { W: 9, L: 26, z0: 12, under: 2, top: D + 1, rows: [[-1, 0.8, 0.5], [-0.8, 1, 0.9], [0.8, 1, 1], [1, 0.8, 0.8]], o: { paint: () => 'dark' } }); armour(b, mid, 26, 12, [-0.9, -0.5, 0, 0.5, 0.95], 0.04, 1.95);
  // The one great gun, as long as the hulls it lies between: four rails about its charge, square collars, its breech under the deck.
  b.box([11, 8.4, 9], [0, 6.4, -14], { both: false, paint: 'patch', cut: 1.6, nose: [0.86, 0.86] });
  for (const y of [4.4, 8.6]) b.box([1.9, 1.9, 34], [2.3, y, -31], { paint: y > 6 ? 'body' : 'patch', cut: 0.4, both: true });
  b.bl([2.2, 2.2, 33], [0, 6.5, -30.6], { paint: 'vein', both: false }); for (const z of [-22, -29, -36, -43]) { b.box([8, 7.6, 2.6], [0, 6.5, z], { both: false, paint: z === -43 ? 'accent' : 'dark', cut: 1.2 }); }
  step(b, { W: 13, L: 17, z0: 14, y: D, h: 3.6, panels: [[-0.2, 7], [0.5, 7]], bow: 0.66 }); step(b, { W: 9.4, L: 11, z0: 15, y: D + 3.6, h: 3.6, glass: 1.5, panels: [[0.2, 8]] }); blade(b, 12, D + 6.8, 10, 2.8, 5.4);
  for (const z of [24]) fan(b, X + 1.6, z + 6, 4.6, D * 0.98, 2); quick(b, 14.6, D, -22, 1.0); flares(b, [18, D + 0.2, 14], 1.35);
}
/** C. The citadel: hull A itself, four fans in its shoulders, the hind ones the greater; a stepped keep on its middle with a great gun before and behind. */
function citadel(k) {
  const b = bench(k), W = 20, L = 37, D = 9.4;
  shoe(b, W, L, 0, 0.5);
  const h = folded(b, { W, L, under: 2.6, top: D, rows: [[-1, 0.4, 0.42], [-0.94, 0.52, 0.7], [-0.56, 0.8, 0.94], [-0.14, 0.98, 1], [0.5, 1, 1], [0.88, 0.9, 0.95], [1, 0.72, 0.7]], o: { paint: () => 'dark' } });
  armour(b, h, L, 0, [-0.92, -0.7, -0.42, -0.14, 0.14, 0.42, 0.7, 0.97], 0.04, 1.95); armour(b, h, L, 0, [-0.95, -0.6, -0.2, 0.2, 0.6, 0.97], 2.04, 2.96, 1); armour(b, h, L, 0, [-0.95, -0.5, 0, 0.5, 0.97], 3.04, 3.94, 2);
  bow(b, 8, 6, -L + 0.4); b.plate(h, [-L * 0.74, -L * 0.68], [-2.96, 2.96], { rise: 0.6, paint: 'accent' });
  for (const [x, z, r] of [[13, 24, 6.2], [12.8, -15.6, 4.4]]) fan(b, x, z, r, D * 0.98, 2.1);
  great(b, -19, D, 0.95); step(b, { W: 15.4, L: 15.4, z0: 5, y: D, h: 5, panels: [[-0.3, 9], [0.42, 9]], bow: 0.8 }); step(b, { W: 11.4, L: 11, z0: 6, y: D + 5, h: 4, glass: 1.5, panels: [[0.1, 8]], bow: 0.7 }); step(b, { W: 8, L: 7, z0: 7, y: D + 9, h: 2.8, glass: 1.1, bow: 0.8 }); blade(b, 4.4, D + 11.2, 9, 2.4, 5.6);
  k.turned(([x, y, z]) => [-x, y, 52 - z], () => great(bench(k), 25, D, 0.7, 1)); quick(b, 9.4, D + 4.6, -6, 1.0); flares(b, [18.6, D + 0.4, 4.4], 1.35); sternSlot(b, W * 1.1, 6, L + 0.1, 2.6);
}
export const CRAWLERS = [['A', longGuns], ['B', keels], ['C', citadel]].map(([id, draw]) => ({ name: `pale crawler ${id}`, draw: (k) => k.turned(([x, y, z]) => [x, y + HOVER, z], () => draw(k)), ground: 0, palette: VEHICLE_PAINTS.compact, paints: { vein: VEHICLE_PAINTS.compact.charge } }));
