// 3, Rafts: two hulls side by side with an open deck slung between them, the vehicles abreast on it in plain sight. It stands
// over the ground on its two hulls and winches the whole deck down.
import { beam, bench, bigTurret, block, dials, ease, fan, foot, slab } from './parts.js';

export const LIFT = 5.6, DECK = 1.5; // how far its deck is drawn up, and how high its top stands let down
const raised = (s) => LIFT * (1 - ease(dials(s).open, 0, 0.85));

function hegemony(b) {
  const { box, bl, shell, vent, row, plate, rod, move, pair, detail, hose } = b, X = 26.4;
  // Two hulls like armoured barges, blunt before, each with a great engine for its back half.
  const h = shell([[-34, 3.4, 3.6, 3.4, X, 10.4], [-29.6, 5.4, 6.6, 6.0, X, 11], [-24, 5.6, 7.6, 7, X, 11.4], [5.6, 5.6, 7.6, 7, X, 11.4]], { section: 'belt', both: true });
  for (let z = -29; z < 4; z += 8) { plate(h, [z, z + 7.4], [0.3, 2.8], { rise: 0.35, lift: 0.9, both: true }); plate(h, [z + 6, z + 7], [3.02, 3.98], { rise: 0.5, paint: 'accent', both: true }); }
  pair((s) => slab(b, [[-36.6, 7.6], [-30, 3.4], [-22, 3.4], [-22, 7], [-30, 13], [-35.6, 11.4]], s * (X - 1.7), s * (X + 1.7), { paint: 'accent', ends: ['accent', 'accent'] })); // rams
  for (const z of [-23, -12.4]) { box([1, 7.4, 8.6], [X + 5.5, 9.6, z + 1], { paint: 'dark', cut: 0.4 }); for (const e of [-2, 2]) vent([3.2, 5], [X + 6.1, 9.6, z + 1 + e], { rot: [0, -Math.PI / 2, 0], slats: 5, deep: 0.4 }); } box([1.6, 1.4, 34], [X + 5.4, 14.8, -13], { paint: 'accent', cut: 0.3 });
  vent([1.6, 2.6], [X + 4.1, 12.4, -31.6], { rot: [0, -0.5, 0], slats: 3 });
  box([8, 11, 6], [X, 11.6, 8], { paint: 'dark', cut: 1 });
  block(b, [X, 13.4, 20], [12, 14, 23], X, [[0, 3.2, 4.2, 2.6], [0, -3.2, 4.2, 2.6]]);
  pair((s) => { for (const e of [-1, 1]) slab(b, [[4, 8], [4, 17], [17.6, 17], [22.4, 15], [22.4, 11.6], [17.6, 9.6]], s * X + e * 6.5, s * X + e * 7.7, { paint: 'patch', ends: ['patch', 'patch'] }); }); // the fork that carries it
  rod([X + 6, 13.4, 20], [X + 8.6, 13.4, 20], 2, { paint: 'accent', both: true, seg: 8 }); rod([X - 8.6, 13.4, 20], [X - 6, 13.4, 20], 2, { paint: 'accent', both: true, seg: 8 });
  // Two girders over the deck, on posts, with the winches on them.
  for (const [z, y] of [[-10, 22.6], [6, 22.6]]) {
    pair((s) => { beam(b, [[s * X, 17, z], [s * (X - 1.4), y + 1.6, z], [s * 14, y + 2.6, z], [0, y + 2.6, z]], [[7, 6.4], [6.4, 4.4], [5.4, 3.4], [5.4, 3.4]], { paint: 'body' }); beam(b, [[s * 21, 24.9, z], [s * 6, 27.1, z]], [[3, 0.7], [3, 0.7]], { paint: 'accent' }); beam(b, [[s * (X - 5), 16, z], [s * 14.6, 23.4, z]], [[2, 1.4], [2, 1.4]], { paint: 'dark' }); });
    for (const x of [6.8, 19]) { box([4.6, 5, 7.4], [x, 24.6 + (x < 10 ? 2 : 0.4), z], { paint: 'patch', cut: 0.6 }); rod([x - 3, 25 + (x < 10 ? 2 : 0.4), z], [x + 3, 25 + (x < 10 ? 2 : 0.4), z], 2.2, { paint: 'dark', both: true, seg: 10 }); }
  }
  // The house between the girders: a block with a slit of windows, a gun on it.
  box([14, 6.4, 22], [0, 25.4, -2], { cut: 1, nose: [0.85, 0.7] }); box([15, 1.4, 12], [0, 27.4, 0], { paint: 'patch', cut: 0.4 }); box([10.6, 1.2, 0.8], [0, 25.6, -13.1], { paint: 'lamp', cut: 0 }); box([9, 1.6, 4], [0, 28.4, -10.4], { paint: 'accent', cut: 0.4 });
  vent([8, 3], [0, 25, 9.4], { rot: [0, Math.PI, 0], slats: 4, deep: 0.8 }); detail(() => { rod([-5, 28, 6], [-5, 38, 8], 0.2, { paint: 'metal', seg: 5 }); rod([-3.4, 28, 7], [-3.4, 34, 8], 0.16, { paint: 'metal', seg: 5 }); });
  bigTurret(b, [0, 30, -1], 1, 1.1); bigTurret(b, [X, 19.8, -20], 0, 1.05);
  foot(b, [X, -25], [9, 8], 6, 3.2); foot(b, [X, 1], [9, 8], 6, 3.2);
  // The deck: a slab with stripes, kerbs, flaps before it, on eight chains.
  move([0, DECK, 0], (s) => ({ slide: [0, raised(s), 0] }), () => {
    box([40.6, 1.4, 23], [0, DECK - 0.7, -1.4], { paint: 'dark', cut: 0.3 }); for (const x of [6.7, 20]) bl([0.7, 0.7, 20], [x, DECK + 0.3, -1.4], { paint: 'accent' });
    for (const z of [-12.7, 9.9]) box([40.6, 0.6, 0.8], [0, DECK - 0.2, z], { paint: 'lamp', cut: 0 }); detail(() => { for (const x of [0, 13.4]) for (let z = -10; z < 8; z += 3) bl([9.6, 0.14, 0.7], [x, DECK + 0.05, z], { paint: 'metal' }); });
    for (const z of [-10, 6]) for (const x of [6.8, 19]) { b.rod([x, DECK, z], [x, 24.4, z], 0.42, { paint: 'metal', both: true, seg: 5 }); box([1.8, 2.4, 1.8], [x, DECK + 1, z], { paint: 'patch' }); }
    move([0, DECK - 0.4, -12.8], (s) => ({ turn: [0.2 * (1 - ease(dials(s).open, 0.8, 1)), 0, 0] }), () => { for (const x of [0, 13.4]) { const put = (q) => beam(b, [[q, DECK - 0.4, -12.8], [q, 0.2, -19]], [[11.6, 0.8], [11, 0.4]], { paint: 'patch', side: [1, 0, 0] }); if (x) pair((s) => put(s * x)); else put(0); } });
  });
}

function compact(b) {
  const { box, bl, shell, hull, plate, row, wing, fin, move, pair, detail } = b, X = 26.5;
  // Two slim hulls with long blue points, like the sleds they carry.
  const h = hull([[-39, 0.2, 0.2, 0.2, X, 9.6], [-32, 2.6, 2.2, 1.8, X, 9], [-16, 4.2, 4, 3.6, X, 8.8], [8, 4.4, 4.4, 3.8, X, 9], [26, 2.6, 2.6, 2.2, X, 10.4]], { section: 'fold', smooth: true, steps: 4, both: true, paint: (z, s) => (z < -33 ? 'accent' : s > 4 ? 'dark' : 'body'), cuts: [-33] });
  for (const z of [-28, -14.6, 9.4]) plate(h, [z, z + 1.3], [-3, 3], { rise: 0.14, paint: 'accent', both: true }); for (const z of [-26, -12.6]) plate(h, [z, z + 10], [0.8, 2.8], { rise: 0.18, both: true });
  b.bell([X, 10.4, 29], 2.2, 2.2, { still: true, both: true }); fin([[0, 0], [12, 12], [12.6, 17], [6, 15.4], [0, 14]], 1, [X, 12, 13], 0.12, { paint: 'body' }); fin([[8.8, 8.8], [12.4, 12.4], [13, 17.6], [8.8, 16.2]], 1.3, [X, 12, 13], 0.12, { paint: 'accent' });
  // One great wing arched over the deck from hull to hull, swept, a body on its crown.
  wing([[0, 24.4, -20, 14, 5.6], [9, 24, -15, 13, 4.8], [18, 20.6, -8, 13, 4], [23.6, 15.6, -4.6, 12.6, 3.6], [26.4, 10.6, -3, 12, 3.4]], { paint: (i, c) => (c < 0.12 ? 'accent' : c > 0.86 ? 'patch' : 'body') });
  const m = shell([[-37, 0.3, 0.3, 0.3, 0, 22.6], [-28, 3.4, 2.6, 2.2, 0, 23.6], [-12, 5.2, 4.6, 3.2, 0, 25], [12, 4.4, 4.2, 3, 0, 25.4], [33, 1.6, 1.8, 1.4, 0, 26]], { steps: 4, paint: (z, s) => (z < -32 ? 'accent' : s > 4 ? 'dark' : 'body'), cuts: [-32] });
  box([4.2, 1.5, 6], [0, 27.4, -21], { paint: 'glass', rot: [0.28, 0, 0], nose: [0.4, 0.5] }); plate(m, [-10, -8.6], [-3, 3], { rise: 0.14, paint: 'accent' }); plate(m, [13, 14.2], [-3, 3], { rise: 0.14, paint: 'accent' });
  b.bell([0, 26, 36], 2.4, 2.4, { still: true }); fin([[0, 0], [9, 8], [9.6, 13], [0, 12]], 0.9, [0, 28.6, 17], 0, { both: false, paint: 'accent' });
  // Two great fans between the body and the hulls.
  beam(b, [[-6, 25, 21], [6, 25, 21]], [[5, 2.4], [5, 2.4]], { paint: 'dark' }); fan(b, [14.4, 25, 21], 9.6, 7.6, 5); 
  bigTurret(b, [0, 30.6, 2], 1, 0.95); bigTurret(b, [X, 14.2, -17], 0, 0.85);
  foot(b, [X, -20], [5, 9], 6, 3.4); foot(b, [X, 14], [5, 9], 6, 3.4);
  row([X + 3.9, 9.6, -12], [X + 4.2, 9.6, 6], 6, [0.4, 0.5, 1.5], 'lamp');
  // The deck: a thin leaf with a lit edge, hung on four beams of light and their cables.
  move([0, DECK, 0], (s) => ({ slide: [0, raised(s), 0] }), () => {
    const leaf = (d) => [[0, -17 - d], [9, -15.6 - d], [21 + d, -11 - d], [21 + d, 9 + d], [9, 11 + d], [0, 11 + d], [-9, 11 + d], [-21 - d, 9 + d], [-21 - d, -11 - d], [-9, -15.6 - d]];
    b.sheet(leaf(0), DECK - 0.5, 1.0, { paint: 'patch', edge: 'body' }); b.sheet(leaf(0.5), DECK - 0.75, 0.4, { paint: 'lamp', edge: 'lamp' });
    for (const x of [7.2]) bl([0.5, 0.4, 20], [x, DECK + 0.2, -1.6], { paint: 'accent' });
    for (const [x, z] of [[7.6, -9], [7.6, 9], [19.6, -5], [19.6, 8.4]]) { const y = x < 10 ? 21.4 : 17; b.rod([x, DECK, z], [x, y, z], 0.5, { paint: 'vein', both: true, seg: 6 }); b.drum([x, 0], [[DECK - 0.2, 1.4, 1.4, 'accent'], [DECK + 1.4, 0.9, 0.9, 'dark'], [DECK + 1.4, 0.001, 0.001, 'dark']], { seg: 10, both: true, stand: [0, z] }); }
  });
  for (const [x, z, y] of [[7.6, -9, 22.4], [7.6, 9, 22.4], [19.6, -5, 18.6], [19.6, 8.4, 18.6]]) b.drum([x, 0], [[y - 2.4, 1.3, 1.3, 'accent'], [y - 0.8, 2, 2, 'body'], [y + 1.6, 1.4, 1.4, 'dark']], { seg: 10, both: true, stand: [0, z] });
}
export const raft = (k, side) => { const b = bench(k, side); (b.c ? compact : hegemony)(b); };
