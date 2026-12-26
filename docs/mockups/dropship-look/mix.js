// The Compact's dropship the owner asked for: the Hegemony raft's layout (two heavy hulls, a roof of girders with guns, an open
// deck winched down between them) lifted by the Compact jaws' ringed fans. A: the fans stand outside the hulls on short arms.
// B: the great pair turns in two round openings in the roof's back corners, the small pair in wells through the bows.
import { beam, bench, bigTurret, dials, ease, fan, foot, slab } from './parts.js';
import { DECK, LIFT } from './rafts.js';

const BARGE = [[0, 1], [0.52, 1], [0.84, 0.66], [1, 0.02], [0.92, -0.5], [0.52, -1], [0, -1]]; // a broad shouldered hull with a chine down each flank
const skin = (z, s) => (z < -36.2 ? 'accent' : Math.abs(s) > 4 ? 'dark' : 'body'), LONG = { side: [1, 0, 0] };

/** A length of hull through `keys`, on both sides of the ship. */
const barge = (b, keys, o = {}) => b.hull(keys, { section: BARGE, smooth: true, steps: 3, both: true, paint: skin, cuts: keys[0][0] < -36.2 ? [-36.2] : [], ends: [keys[0][0] < -36.2 ? 'accent' : 'dark', 'dark'], ...o });
/** Armour over a hull from z0 to z1, `n` plates of it, a blue band after each; a lit line under its chine. */
function dress(b, h, z0, z1, n, lit = [z0, z1]) {
  const l = (z1 - z0) / n;
  for (let i = 0; i < n; i++) { const z = z0 + i * l; for (const s of [[0.2, 1.9], [2.1, 2.9]]) b.plate(h, [z + 0.2, z + l - 1.5], s, { rise: 0.24, lift: 0.4, both: true }); b.plate(h, [z + l - 1.3, z + l - 0.1], [-3, 3], { rise: 0.3, paint: 'accent' }); }
  for (const s of [[3.16, 3.4], [-3.4, -3.16]]) b.plate(h, lit, s, { rise: 0.16, paint: 'lamp' });
}
/** Its deck, a clipped slab with a lit edge and flaps before it, hung on cables of light at `lines` ([x, z, where its top is held]). */
function deck(b, half, back, lines) {
  const { box, bl, rod, drum, move, pair, detail } = b, leaf = (d) => [[-half + 3 - d, -13.4 - d], [half - 3 + d, -13.4 - d], [half + d, -10.4 - d], [half + d, back - 2 + d], [half - 2 + d, back + d], [-half + 2 - d, back + d], [-half - d, back - 2 + d], [-half - d, -10.4 - d]];
  move([0, DECK, 0], (s) => ({ slide: [0, LIFT * (1 - ease(dials(s).open, 0, 0.85)), 0] }), () => {
    b.sheet(leaf(0), DECK - 0.6, 1.2, { paint: 'patch', edge: 'body' }); b.sheet(leaf(0.45), DECK - 0.95, 0.4, { paint: 'lamp', edge: 'lamp' }); b.sheet(leaf(0.1), DECK - 1.4, 0.5, { paint: 'dark', edge: 'dark' });
    for (const x of [6.7, half - 0.9]) bl([0.7, 0.6, 19], [x, DECK + 0.25, -1.4], { paint: 'accent' });
    detail(() => { for (const x of [0, 12.6]) for (let z = -10; z < back - 2; z += 3) bl([9, 0.14, 0.6], [x, DECK + 0.05, z], { paint: 'dark' }); });
    for (const [x, z, y] of lines) { rod([x, DECK, z], [x, y + 0.2, z], 0.5, { paint: 'vein', both: true, seg: 6 }); drum([x, 0], [[DECK - 0.2, 1.5, 1.5, 'accent'], [DECK + 1.6, 1, 1, 'dark'], [DECK + 1.6, 0.001, 0.001, 'dark']], { seg: 10, both: true, stand: [0, z] }); }
    move([0, DECK - 0.5, -13.2], (s) => ({ turn: [0.2 * (1 - ease(dials(s).open, 0.8, 1)), 0, 0] }), () => { const flap = (x, w) => { beam(b, [[x, DECK - 0.5, -13.2], [x, 0.2, -19]], [[w, 0.8], [w - 0.8, 0.4]], { paint: 'body', ...LONG }); beam(b, [[x, 0.62, -17.6], [x, 0.36, -18.7]], [[w - 0.8, 0.3], [w - 0.9, 0.3]], { paint: 'lamp', ...LONG }); }; flap(0, 11.4); pair((s) => flap(s * 11.7, 7.6)); });
  });
}
/** A ship's face: a brow of windows over each bow, a great lit grille in the flank at `z`, both at the hull's middle `x`. */
function face(b, x, wide, z) {
  b.pair((s) => { beam(b, [[s * (x - 3.2), 14.6, -33.6], [s * (x + 3.2), 14.6, -33.6]], [[2.2, 1.3], [2.2, 1.3]], { paint: 'dark', side: [0, 0.75, 0.66] }); beam(b, [[s * (x - 2.7), 15, -34.1], [s * (x + 2.7), 15, -34.1]], [[1.3, 1.1], [1.3, 1.1]], { paint: 'lamp', side: [0, 0.75, 0.66], ends: ['lamp', 'lamp'] }); });
  b.box([1.6, 5.6, 9.6], [x + wide - 0.5, 9.6, z], { paint: 'dark', cut: 0.4 }); for (const e of [-2.2, 2.2]) b.vent([3.4, 3.8], [x + wide + 0.4, 9.6, z + e], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.4 });
}
/** A winch: a block over the girder with a drum through it. */
function winch(b, [x, over, z]) {
  b.box([4.6, 3.6, 6.2], [x, over, z], { paint: 'patch', cut: 0.7, both: true }); b.rod([x - 2.8, over + 0.5, z], [x + 2.8, over + 0.5, z], 1.8, { paint: 'dark', both: true, seg: 14 }); b.rod([x - 3, over + 0.5, z], [x + 3, over + 0.5, z], 0.8, { paint: 'accent', both: true, seg: 10 });
}
/** Where the cables of `lines` run up into the roof: a lit collar for each. */
const collars = (b, lines) => { for (const [x, z, y] of lines) b.drum([x, 0], [[y - 1.2, 1.1, 1.1, 'lamp'], [y - 0.4, 1.6, 1.6, 'accent'], [y + 1.8, 1.6, 1.6, 'dark']], { seg: 12, both: true, stand: [0, z] }); };
/** The house along its roof through `keys`, a slit of windows before; gives its hull. */
function house(b, keys, [y, z]) {
  const h = b.shell(keys, { section: BARGE, steps: 3, cuts: [keys[1][0]], paint: (q, s) => (q < keys[1][0] ? 'accent' : Math.abs(s) > 4 ? 'dark' : 'body') });
  b.box([8.4, 1.5, 4.4], [0, y, z], { paint: 'glass', rot: [0.34, 0, 0], nose: [0.6, 0.5] });
  b.detail(() => { b.rod([-2.4, y + 1, z + 12], [-2.4, y + 11, z + 14.4], 0.2, { paint: 'metal', seg: 5 }); b.rod([-1, y + 1, z + 13], [-1, y + 7, z + 14.4], 0.16, { paint: 'metal', seg: 5 }); });
  return h;
}

/** A: two hulls drawn in at the waist where a great ringed fan and a small one stand off each, girders straight across. */
function outside(b) {
  const { wing, fin, plate, pair, row, box } = b;
  const h = barge(b, [[-39, 2, 1.6, 1.4, 25.4, 9], [-36.6, 4.2, 3.8, 3.2, 25.4, 9.4], [-31.6, 5.9, 6.1, 5, 25.5, 10], [-24.6, 6.4, 7, 5.8, 25.6, 10.4], [-17, 6.2, 7, 5.8, 25.5, 10.4], [-8, 5.4, 7, 5.8, 25.2, 10.4], [2, 5.9, 7.2, 5.8, 25.2, 10.4], [10, 5.2, 6.8, 5.4, 24.4, 10.6], [20, 4.5, 6, 4.8, 23, 11.2], [30, 3.8, 4.8, 3.8, 22.4, 12], [35, 3, 3.6, 3, 22.4, 12.4]]);
  dress(b, h, -31, 29, 5, [-15, 26]); pair((s) => slab(b, [[-37.6, 7.4], [-30, 3.2], [-22, 3.2], [-22, 6], [-30, 9], [-36, 9.4]], s * 24.4, s * 26.6, { paint: 'accent', ends: ['accent', 'accent'] }));
  face(b, 25.5, 6.2, -21);
  b.bell([22.4, 12.4, 36.6], 2.7, 2.7, { still: true, both: true });
  fin([[0, 0], [11, 9], [12, 15], [5, 13], [0, 12]], 1.2, [22.6, 15, 22], 0.1, { paint: 'body' }); fin([[7.6, 6.2], [11.6, 9.4], [12.6, 15.6], [7.6, 13.9]], 1.5, [22.6, 15, 22], 0.1, { paint: 'accent' });
  // The fans on their arms.
  wing([[23, 14.6, 7, 27, 4.6], [28, 16, 12, 24, 3.2]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') }); fan(b, [37.7, 16, 18], 9.4, 7.4, 28.1);
  wing([[25, 13.4, -14, -4, 3], [31, 14, -12, -6, 2.2]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') }); fan(b, [36.8, 14, -9], 5.6, 5.4, 31.1, { name: 'fore' });
  // Its roof: two girders, tied fore and aft, the winches in them; a brace between the tails.
  const lines = [-11, -7, 5, 9].map((z) => [17.9, z, 23.4]); // at its edges only: nothing stands in its load's way
  for (const z of [-9, 7]) { pair((s) => { beam(b, [[s * 25, 14, z], [s * 24.6, 21.4, z], [s * 19, 25.4, z], [0, 26.4, z]], [[8.4, 6], [7.6, 5], [6.6, 3.8], [6.6, 3.8]]); beam(b, [[s * 19.4, 27.5, z], [s * 9, 28.2, z]], [[2.6, 0.7], [2.6, 0.7]], { paint: 'accent' }); beam(b, [[s * 21.6, 16.4, z], [s * 14.4, 23.8, z]], [[2, 1.4], [2, 1.4]], { paint: 'dark' }); }); row([10, 25.4, z - 3.4], [20, 24.9, z - 3.4], 5, [1.3, 0.5, 0.3], 'lamp'); }
  pair((s) => { for (const x of [13, 20.4]) beam(b, [[s * x, 25.2, -9], [s * x, 25.2, 7]], [[2.4, 2.4], [2.4, 2.4]], { paint: 'patch', ...LONG }); beam(b, [[s * 13, 25.2, 4], [s * 20.4, 25.2, -6]], [[1.2, 1.2], [1.2, 1.2]], { paint: 'dark', ...LONG }); beam(b, [[s * 21.6, 14, 28], [s * 14, 19, 28], [0, 19.6, 28]], [[6, 4], [5, 3], [5, 3]]); beam(b, [[s * 14, 20.9, 28], [0, 21.5, 28]], [[2, 0.6], [2, 0.6]], { paint: 'accent' }); });
  collars(b, lines); for (const z of [-9, 7]) winch(b, [7, 28.4, z]); winch(b, [17.9, 28, 7]); // the cables run up into these as the deck rises
  const m = house(b, [[-21, 0.8, 0.5, 0.5, 0, 26], [-17.4, 3.8, 2, 1.8, 0, 26.4], [-10, 6.6, 4, 2.6, 0, 27], [6, 6.8, 4.4, 2.6, 0, 27.2], [14, 5.6, 3.4, 2.2, 0, 27.2], [19, 3.4, 2, 1.6, 0, 27.2]], [30, -12.4]); plate(m, [-3, -1.6], [-3, 3], { rise: 0.2, paint: 'accent' }); plate(m, [9, 10.4], [-3, 3], { rise: 0.2, paint: 'accent' }); plate(m, [0, 8], [0.2, 1.8], { rise: 0.24, both: true });
  b.bell([0, 27.2, 20.6], 2.2, 1.6, { still: true });
  box([8, 1.6, 8], [15.6, 27.4, -7.6], { paint: 'patch', cut: 0.5 }); bigTurret(b, [15.6, 29.4, -7.6], 1, 1.2);
  foot(b, [25.4, -23], [6, 9], 6, 3.4); foot(b, [23.6, 16], [6, 9], 7, 3.4);
  deck(b, 18.7, 10.4, lines);
}

/** B: one broad square: the roof runs back past the hulls and stands on two legs of its own, a great ring in each back corner. */
function within(b) {
  const { fin, plate, pair, row, rod, box } = b, X = 26.2, Y = 25.4, cx = 22, cz = 24.4;
  const bow = barge(b, [[-39, 2.2, 1.8, 1.6, X, 9], [-36.6, 4.6, 4, 3.4, X, 9.4], [-31.6, 6.5, 6.3, 5.2, X, 10], [-26, 7, 7, 5.8, X, 10.4], [-24, 7, 7, 5.8, X, 10.4], [-23, 6.4, 6.4, 5.4, X, 10.4]]), h = barge(b, [[-10.4, 6.4, 6.4, 5.4, X, 10.4], [-9.4, 7, 7, 5.8, X, 10.4], [5, 7, 7, 5.8, X, 10.4], [10, 6, 6, 4.8, X, 10.6], [13, 4, 4, 3.2, X, 11]]);
  dress(b, bow, -31, -24, 1, [-31, -24.2]); dress(b, h, -9.2, 5.8, 2, [-10, -5]); face(b, X, 7, 1);
  pair((s) => { for (const [e, f] of [[5.7, 7], [-7, -5.7]]) slab(b, [[-24.4, 5.6], [-24.4, 13.8], [-9, 13.8], [-9, 5.6]], s * X + e, s * X + f, { ends: ['body', 'body'] }); slab(b, [[-24, 9.2], [-24, 10], [-9.4, 10], [-9.4, 9.2]], s * (X + 6.6), s * (X + 7.3), { paint: 'lamp', ends: ['lamp', 'lamp'] }); slab(b, [[-24, 13.2], [-24, 14.6], [-9.4, 14.6], [-9.4, 13.2]], s * (X + 5.8), s * (X + 7.5), { paint: 'accent', ends: ['accent', 'accent'] }); slab(b, [[-38.4, 7], [-31, 3], [-23.4, 3], [-23.4, 6], [-31, 8.6], [-36.6, 9]], s * (X - 1.2), s * (X + 1.2), { paint: 'accent', ends: ['accent', 'accent'] }); });
  rod([X - 6.6, 17.4, -16.7], [X - 5, 17.4, -16.7], 1.1, { paint: 'dark', both: true, seg: 10 }); rod([X + 5, 17.4, -16.7], [X + 6.6, 17.4, -16.7], 1.1, { paint: 'dark', both: true, seg: 10 });
  fan(b, [X, 17.4, -16.7], 5.2, 4.4, X - 5.6, { name: 'fore', back: 0.45 });
  pair((s) => { for (const e of [-6.6, 6.6]) slab(b, [[-20.4, 13], [-18.2, 18.8], [-15.2, 18.8], [-13, 13]], s * X + e - 0.5, s * X + e + 0.5, { paint: 'patch', ends: ['patch', 'patch'] }); });
  // The roof: a front girder, a back one, and a square frame round each great fan.
  pair((s) => {
    const p = (x, y, z) => [s * x, y, z];
    for (const z of [-6.6, 8.6]) { beam(b, [p(X, 14, z), p(X + 0.4, 21, z), p(X - 1.4, Y, z)], [[7.4, 7], [7, 5.6], [7, 4.4]], { ends: ['body', 'body'] }); beam(b, [p(X - 1, Y, z), p(0, Y, z)], [[7, 4.4], [7, 4.4]], { ends: ['body', 'body'] }); beam(b, [p(X - 4, 16.6, z), p(X - 11, Y - 1.6, z)], [[2, 1.4], [2, 1.4]], { paint: 'dark' }); }
    beam(b, [p(X + 1.4, Y, -9), p(X + 2.4, Y, 3), p(35.4, Y, 12)], [[4, 4.4], [4, 4.4], [3.4, 3.4]], { ...LONG, ends: ['accent', 'body'] });
    beam(b, [p(35.4, Y, 11), p(35.4, Y, 34)], [[3.4, 3.4], [3.4, 3.4]], LONG); beam(b, [p(6, Y, 37.8), p(31.6, Y, 37.8)], [[3.4, 3.4], [3.4, 3.4]]); for (const q of [15, 29]) beam(b, [p(35.5, Y, q), p(35.5, Y, q + 4)], [[4, 4.2], [4, 4.2]], { paint: 'patch', ...LONG }); beam(b, [p(35.5, Y, 21.4), p(35.5, Y, 27.4)], [[4.4, 5], [4.4, 5]], { paint: 'accent', ...LONG }); beam(b, [p(8.6, Y, 8), p(8.6, Y, 38)], [[3.2, 4.4], [3.2, 4.4]], LONG); beam(b, [p(24, Y, 10.4), p(35.4, Y, 11.6)], [[3, 4.4], [3, 4.4]]);
    beam(b, [p(35.4, Y, 33), p(30.6, Y, 37.8)], [[4.2, 5], [4.2, 5]], { paint: 'accent', side: [s * 0.7, 0, 0.7] });
    for (const [x0, z0, x1, z1] of [[9.6, 15.6, 13.2, 12], [30.8, 12, 34.4, 15.6], [9.6, 33.2, 13.2, 36.8]]) beam(b, [p(x0, Y, z0), p(x1, Y, z1)], [[2.2, 3.6], [2.2, 3.6]], { paint: 'accent', side: [s, 0, (z1 > z0 ? -1 : 1)] });
    for (const [x0, z0, x1, z1] of [[12, 37.8, 29, 37.8]]) beam(b, [p(x0, Y + 1.8, z0), p(x1, Y + 1.8, z1)], [[0.8, 0.4], [0.8, 0.4]], { paint: 'lamp', side: x0 === x1 ? [1, 0, 0] : [0, 0, 1] });
    beam(b, [p(22.6, Y, -4), p(13, Y, 6)], [[1.4, 1.4], [1.4, 1.4]], { paint: 'dark', ...LONG });
    // The legs at its back corners.
    slab(b, [[32.4, 27], [39.4, 27], [41.4, 15], [39.4, 4.4], [35.4, 4.4], [35.6, 15]], s * 32.4, s * 35, { ends: ['body', 'body'] }); slab(b, [[35.1, 11], [41, 11], [39.7, 4], [35.1, 4]], s * 32, s * 35.4, { paint: 'accent', ends: ['accent', 'accent'] }); slab(b, [[37, 23], [38, 23], [38.4, 12.4], [37.4, 12.4]], s * 35, s * 35.3, { paint: 'lamp', ends: ['lamp', 'lamp'] });
  });
  for (const x of [cx - 11.4, cx + 11.6]) rod([x - 0.6, Y, cz], [x + 1, Y, cz], 1.5, { paint: 'dark', both: true, seg: 12 });
  fan(b, [cx, Y, cz], 10.7, 8.8, cx - 11.5);
  fin([[0, 0], [9, 7], [10, 13], [4, 11], [0, 9.6]], 1.2, [34, 27, 29.4], 0.12, { paint: 'body' }); fin([[6, 4.7], [9.6, 7.4], [10.6, 13.6], [6, 11.9]], 1.5, [34, 27, 29.4], 0.12, { paint: 'accent' });
  const lines = [-8.6, -4.6, 5.4, 9].map((z) => [17.5, z, 23.4]); collars(b, lines); for (const z of [-7.4, 7.4]) { winch(b, [7, 27, z]); winch(b, [17.4, 27.6, z]); }
  row([11, Y, -10.2], [22, Y, -10.2], 5, [1.5, 0.6, 0.3], 'lamp');
  const m = house(b, [[-25, 0.8, 0.5, 0.5, 0, 24.8], [-21, 3.8, 1.8, 1.6, 0, 25], [-13, 7, 3.6, 2.6, 0, 25.6], [8, 7.4, 4.2, 2.8, 0, 25.8], [32, 7.2, 4, 2.8, 0, 25.8], [39, 5.4, 2.8, 2.2, 0, 25.8]], [28.3, -16]);
  for (const z of [1.4, 27]) plate(m, [z, z + 1.4], [-3, 3], { rise: 0.24, paint: 'accent' }); for (const z of [4, 29]) plate(m, [z, z + 7], [0.2, 1.8], { rise: 0.24, both: true });
  b.bell([2.8, 25.8, 40.6], 2.2, 2.2, { still: true, both: true });
  bigTurret(b, [0, 31, -5], 0, 1.15); box([9, 4.4, 11], [0, 31, 19.4], { paint: 'patch', cut: 1, nose: [0.8, 0.8] }); bigTurret(b, [0, 34.6, 19.4], 1, 1.15);
  foot(b, [X, -29], [6, 9], 6, 3.4); foot(b, [33.7, 37.4], [6, 9], 6, 3.4);
  deck(b, 18.3, 10.4, lines);
}
export const mix = (k, how) => (how === 'A' ? outside : within)(bench(k, 'compact'));
