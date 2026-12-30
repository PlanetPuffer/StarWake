// A, the raider: long, low and lean, a knife of a bow, three great engines (one a navy's), heavy guns down both flanks.
import { BRONZE, IVORY, RED, STEEL, armoured, beam, box, engine, heavyGun, lights, louvres, panel, pipes, sec, warn } from './parts.js';

/** Its flank guns, from the bow aft: how far along, how far out, how large. */
export const GUNS = [[-29, 5.2, 1.9], [-16.5, 6.8, 2.2], [-3, 8, 2.4]];
export const TRAINED = Math.PI / 2; // how far round they swing to fire abeam
const DECK = 0.9; // the sponsons' height

export function raider(k) {
  // The hull: a blade that lies low at the bow and climbs aft.
  const bow = armoured(k, [[-60, sec(0.3, -1.9, -3.6, { hi: -2.1, lo: -3.2 })], [-49, sec(1.9, 0.3, -5.6, { hi: -0.7, lo: -2.3 })], [-34, sec(3.5, 2.2, -5.8, { hi: -0.1, lo: -1.6 })]], { faces: [0, 1, 2, 3, 5, 6, 7], across: 2, long: 5, salt: 3, of: RED, small: 0.12, rise: 0.14, gone: 0.02 });
  for (const j of [2, 6]) panel(k, bow, j, [-59.4, -35], [0.15, 0.85], { rise: 0.2, paint: 'metal' }); // the edge, ground bare
  const hull = armoured(k, [[-34, sec(3.5, 2.2, -5.8, { hi: -0.1, lo: -1.6 })], [-14, sec(4.4, 2.9, -5.2, { hi: 0.4, lo: -1.4 })], [6, sec(5, 3.6, -4.6, { hi: 0.6, lo: -1.4 })], [36, sec(5, 3.8, -4, { hi: 0.6, lo: -1.4 })], [40, sec(3.8, 3, -3, { hi: 0.6, lo: -1.2 })]], { across: 2, long: 4.6, salt: 9, of: STEEL, small: 0.35 });
  warn(k, hull, 0, [-33.4, -31.4], [0.04, 0.96]);
  for (const j of [3, 5]) for (const z of [-12, -5.5]) louvres(k, hull, j, [z, z + 4.6], [0.2, 0.75], 6, 0.3);
  for (const j of [1, 7]) lights(k, hull, j, 0.45, [-24, 2], { gap: 1.1, wide: 0.55, tall: 0.24, off: 0.24, on: 0.45, salt: j });

  // The gun decks: a stepped shelf along each flank, one gun to a step.
  GUNS.forEach(([z, x, r], i) => {
    for (const s of [1, -1]) {
      const m = (p) => p.map(([a, b]) => [a * s, b]), inner = [2, 2.8, 3.4][i], out = x + r * 1.15, slab = (w, y0, y1) => { const o = [[inner, y1], [w - 0.7, y1], [w, y1 - 0.7], [w, y0 + 1], [w - 1.3, y0], [inner, y0]]; return s > 0 ? o : m(o).toReversed(); };
      const shelf = armoured(k, [[z - r * 2.5, slab(inner + 1.6, -1.4, DECK - 0.4)], [z - r * 1.1, slab(out, -2.2, DECK)], [z + r * 1.6, slab(out, -2.2, DECK)], [z + r * 2.3, slab(out - 2, -1.6, DECK - 0.2)]], { across: 1, long: 3.4, salt: 20 + i * 3 + s, of: STEEL, small: 0.2 });
      warn(k, shelf, s > 0 ? 2 : 2, [z - r * 1.0, z + r * 1.5], [0.1, 0.9], { bar: 0.5 });
      const prize = i === 0 && s < 0; // one is a Hegemony gunboat's
      heavyGun(k, [s * x, DECK + 0.5, z], { r, yaw: -s * 0.12, aim: (q) => -s * (TRAINED - 0.12) * (q.aim ?? 0), of: prize ? BRONZE : i === 1 ? RED : STEEL, trim: prize ? 'dark' : 'accent', square: prize, name: `gun ${i + 1}${s < 0 ? ' left' : ''}`, long: 8 + i * 0.8, bore: 0.34 + i * 0.03 });
    }
  });

  // Two great engines abreast, each fatter than the hull, on pylons one can see between.
  for (const s of [1, -1]) {
    engine(k, [s * 13.2, 0.6], [6, 55], 7, { salt: s > 0 ? 31 : 47, bare: s > 0 ? 0.13 : 0.2 });
    for (const [z, w] of [[17.5, 3.4], [35, 2.8]]) beam(k, [s * 1.5, 2.6, z], [s * 11, 5.4, z], w, 2.4, { of: RED, small: 0.15, salt: z, across: 2 }); // the shoulders they hang from
    pipes(k, [[s * 4.2, 3, 24], [s * 6.4, 5, 24.6], [s * 9, 5.8, 25]], 0.45, 4, { side: [0, 0, 1] });
  }
  // And a third on its back, off a Compact warship, still in its old owner's paint.
  engine(k, [0, 11.4], [14, 52], 5.4, { salt: 71, of: IVORY, hood: IVORY, trim: 'keen', bare: 0.08 });
  for (const z of [21, 38]) { beam(k, [0, 3.2, z - 1], [0, 6.8, z], 2, 3, { up: [0, 0, 1], of: RED, small: 0.1, salt: z }); }
  for (const z of [22, 39]) for (const s of [1, -1]) k.rod([s * 4.4, 1.6, z], [s * 5, 9.4, z], 0.42, { seg: 6, paint: 'accent' }); // the straps that hold it down

  // The bridge: a low slit of a house in the lee of the third engine, set off to one side.
  const house = armoured(k, [[-2.6, sec(1.9, 5, 3, { hi: 4.4, lo: 3.4, d: 0.7, f: 1, x: 1 })], [0.4, sec(2.5, 6.4, 3, { hi: 5.4, lo: 3.4, d: 0.65, f: 1, x: 1 })], [9.5, sec(2.5, 6.4, 3, { hi: 5.4, lo: 3.4, d: 0.65, f: 1, x: 1 })]], { faces: [0, 1, 2, 6, 7], across: 1, long: 3, salt: 5, of: STEEL, small: 0.5 });
  for (const j of [1, 7]) lights(k, house, j, 0.45, [0.6, 9], { gap: 0.8, wide: 0.6, tall: 0.42, off: 0.14, on: 0.85, salt: j });
  box(k, [3.4, 0.5, 0.3], [1, 5.5, -1.35], 'vein', { cut: 0 });
  k.rod([2.4, 6.2, 7], [2.4, 9.8, 7.4], 0.14, { r1: 0.06, seg: 5, paint: 'metal' });
  k.rod([-3, 3.4, 4], [-3, 5.4, 4.2], 0.1, { r1: 0.05, seg: 5, paint: 'metal' });
}
