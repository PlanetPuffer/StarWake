// 2, Jaws: a heavy hull that is one long lit hold. The Hegemony's opens its nose like a mouth, the lower jaw its ramp; the
// Compact's parts its nose in two halves to the sides and a ramp slides out between them.
import { beam, bench, bigTurret, block, dials, ease, fan, foot, lap, slab, tube } from './parts.js';

export const FLOOR = 4.2; // how high its floor stands over the ground
const scaled = (l, k, ky = k, y = 10, dy = 0) => l.map(([a, b]) => [a * k, y + (b - y) * ky + dy]);

/** The hold inside: ribs and lamps down its walls, its back wall lit. */
function hold(b, z0, z1, high) {
  const { bl, box, vent, detail } = b;
  bl([0.4, 0.7, z1 - z0 - 2], [6.9, FLOOR + 0.4, (z0 + z1) / 2], { paint: 'lamp' }); bl([2, 0.35, z1 - z0 - 2], [4, high - 0.3, (z0 + z1) / 2], { paint: 'lamp' });
  detail(() => { for (let z = z0 + 3; z < z1 - 2; z += 7) bl([0.7, high - FLOOR - 1.4, 1.2], [7.2, (high + FLOOR) / 2, z], { paint: 'lamp' }); });
  box([14, high - FLOOR, 1], [0, (high + FLOOR) / 2, z1 - 0.6], { paint: 'dark', cut: 0 }); vent([9, 5], [0, 10, z1 - 1.4], { slats: 5, deep: 0.6 });
}

/** A tapered lug of armour, [w, h, l] at its root `at`, pointing up (`way` 1) or down (-1). */
const lug = (b, [x, y, z], [w, h, l], way) => beam(b, [[x, y - way * 0.6, z], [x, y + way * h * 0.6, z], [x, y + way * h, z]], [[w, l], [w * 0.8, l * 0.8], [w * 0.4, l * 0.45]], { paint: 'patch', side: [1, 0, 0], ends: ['patch', 'patch'] });

function hegemony(b) {
  const { box, bl, shell, vent, row, rod, move, pair, detail } = b, HIGH = 15.8, Z = -21;
  const O = [[0, 22], [9.4, 22], [14.8, 17], [16, 11.4], [14.6, 5], [11.4, 1.6], [0, 1.6]], I = [[0, HIGH], [6.2, HIGH], [7.4, 14.6], [7.5, 10], [7.5, 6], [7.5, FLOOR], [0, FLOOR]];
  tube(b, [[Z, O, I], [27, O, I]], { paint: (i) => (i > 3 ? 'dark' : 'body') });
  hold(b, Z + 1, 27, HIGH);
  for (let z = Z; z < 24; z += 8) { lap(b, O, [0, 1], z, z + 7.6, 0.6); lap(b, O, [2], z + 0.3, z + 7.2, 0.9, 'patch'); lap(b, O, [3], z, z + 7.6, 0.7); lap(b, O, [2, 3], z + 7.3, z + 8.3, 1.1, 'accent'); }
  // Its mouth's rim, heavy, and the back of the ship.
  lap(b, O, [0, 1, 2, 3, 4], Z - 0.4, Z + 2.6, 1.3, 'accent');
  shell([[27, 15.4, 11, 9.4, 0, 11.4], [33, 14, 10, 8.4, 0, 11.8], [38, 9, 7.6, 6, 0, 12.4]], { section: 'block' });
  // The upper jaw, hinged on the rim: a blunt snout with cheeks, a brow of windows, and lugs that lock into the lower.
  move([0, 18, Z], (s) => ({ turn: [0.84 * dials(s).open, 0, 0] }), () => {
    const snout = [[0, 1], [0.7, 1], [1, 0.55], [1, -1], [0, -1]];
    const h = b.hull([[-41, 9.4, 1.6, 1.8, 0, 12.8], [-38.6, 11.6, 3.2, 3.4, 0, 14], [-30, 14.4, 5.2, 3.8, 0, 17], [Z - 0.6, 15.6, 5.2, 3.6, 0, 18]], { section: snout, ends: ['dark', 'dark'], paint: (z, s) => (s > 3 ? 'dark' : 'body') });
    for (const [z0, z1] of [[-38, -31.4], [-29.6, -22.4]]) b.plate(h, [z0, z1], [0.15, 1.96], { rise: 0.4, lift: 1.0, both: true });
    b.plate(h, [-31.2, -29.8], [-2, 2], { rise: 0.7, paint: 'accent' });
    pair((s) => slab(b, [[Z - 0.8, 15], [Z - 0.8, 9.6], [-27, 9.2], [-39.4, 10], [-40.6, 12.4], [-36, 15]], s * 8.8, s * 13.2, { paint: 'body', ends: ['patch', 'patch'] }));
    box([20, 1.2, 1.2], [0, 16.4, -39.6], { paint: 'lamp', rot: [0.75, 0, 0] });
    box([24, 2.2, 1.6], [0, 11.6, -41], { paint: 'accent', cut: 0.4 }); pair((s) => { for (const x of [3.2, 9]) lug(b, [s * x, 10.6, -40.6], [4, 3.6, 2.2], -1); for (const z of [-36, -30.6, -25.2]) lug(b, [s * 11.2, 9.8, z], [3, 2.6, 3.6], -1); });
    bl([13, 0.5, 1.2], [0, 13.0, -27], { paint: 'lamp', both: false }); bl([1.4, 5, 10], [14.4, 12.4, -28], { paint: 'patch', cut: 0.4 });
    rod([14, 18, Z - 1.6], [16.8, 18, Z - 1.6], 2.6, { paint: 'accent', both: true, seg: 8 });
  });
  // The lower jaw, its ramp: shut, it lifts to meet the upper.
  move([0, FLOOR - 0.4, Z], (s) => ({ turn: [0.62 * (1 - dials(s).open), 0, 0] }), () => {
    beam(b, [[0, FLOOR - 0.9, Z + 0.4], [0, 0.35, -39]], [[14.6, 1.4], [14, 0.6]], { paint: 'dark', side: [1, 0, 0] });
    pair((s) => { slab(b, [[Z, FLOOR + 1.6], [Z, 1.6], [-37.6, 0.1], [-39.6, 0.8], [-38, 3.4], [-30, 5]], s * 7.4, s * 11.8, { paint: 'body', ends: ['patch', 'patch'] }); beam(b, [[s * 6.4, FLOOR, Z], [s * 6.2, 0.95, -38.6]], [[0.7, 0.3], [0.7, 0.3]], { paint: 'lamp', side: [1, 0, 0] }); });
    pair((s) => { for (const [z, y] of [[-33.3, 4.2], [-27.9, 5]]) lug(b, [s * 9.6, y, z], [3, 2.6, 3.4], 1); beam(b, [[s * 11.9, 3.4, Z - 1], [s * 11.9, 2.2, -37.4]], [[1.2, 0.5], [1.2, 0.5]], { paint: 'accent', side: [0, 1, 0] }); });
    detail(() => { for (let i = 1; i < 7; i++) bl([11.6, 0.3, 0.6], [0, FLOOR - 0.1 - i * 0.53, Z - i * 2.5], { paint: 'metal', both: false, rot: [-0.2, 0, 0] }); });
  });
  for (const x of [11, 13]) pair((s) => beam(b, [[s * x, 12, Z - 1.4], [s * x, 5, Z - 1]], [[1, 1], [1, 1]], { paint: 'metal' })); // the rams beside its throat
  // The bridge at its back, stepped, with a mast.
  box([15, 5.4, 17], [0, 24, 19], { nose: [0.9, 0.6], cut: 0.8, drop: [-1, 0] }); box([11, 5.4, 11], [0, 28.8, 21], { paint: 'patch', nose: [0.9, 0.7], cut: 0.7 }); box([13.4, 2.8, 7], [0, 32.4, 21.4], { nose: [0.92, 0.6], cut: 0.5 });
  box([11, 0.9, 0.7], [0, 32.6, 17.9], { paint: 'lamp', cut: 0 }); box([5, 2, 5], [4, 34.4, 23], { paint: 'accent', cut: 0.4 }); rod([-3, 33, 23], [-3, 43, 25], 0.22, { paint: 'metal', seg: 5 }); rod([0.4, 33, 24], [0.4, 39.6, 25.4], 0.16, { paint: 'metal', seg: 5 });
  row([5.6, 28, 15.4], [5.6, 28, 26], 4, [0.4, 0.9, 1.5], 'lamp');
  // Its guns: one on each cheek, one on the back.
  box([8, 5, 11], [18, 11.4, -11], { cut: 1.2, nose: [0.8, 0.7] }); box([8.4, 1, 7], [18, 14.2, -11], { paint: 'dark' });
  bigTurret(b, [19, 15.6, -11], 0, 0.95); bigTurret(b, [0, 24.4, -4], 1, 1.2);
  // Two great engine blocks at its flanks, a pair behind, four feet.
  box([5, 8, 9], [16, 14.6, 17], { paint: 'dark' });
  block(b, [23.4, 15.4, 17], [10.4, 13, 22], 18, [[0, 3, 3.7, 2.4], [0, -3, 3.7, 2.4]]);
  b.bell([4.4, 12.4, 42.4], 3.4, 4.2, { ring: 'square', still: true });
  foot(b, [13.6, -15], [7, 8], 6, 3.4); foot(b, [13.6, 25], [7, 8], 6, 3.4);
  for (const z of [-2, 4, 10]) vent([4.6, 2.6], [16.4, 8.6, z - 1], { rot: [0, -Math.PI / 2, 0], slats: 3, deep: 0.6 });
}

function compact(b) {
  const { box, bl, hull, row, wing, fin, move, pair, detail } = b, HIGH = 15.6, Z = -19;
  const O = [[0, 23], [5, 22.4], [10, 19.8], [13.8, 15], [15, 10.4], [13.4, 5.4], [9, 2.2], [0, 1.6]], I = [[0, HIGH], [3.4, HIGH], [6, HIGH - 0.4], [7.3, 13.4], [7.5, 10.4], [7.5, 6.6], [7.5, FLOOR], [0, FLOOR]];
  const skin = (i) => (i > 4 ? 'dark' : i === 4 ? 'patch' : 'body');
  tube(b, [[Z, O, I], [26, scaled(O, 0.97), I]], { paint: skin });
  hold(b, Z + 1, 26, HIGH);
  lap(b, O, [0, 1, 2, 3, 4], Z, Z + 1.8, 0.5, 'accent');
  for (const z of [-15.6, -3.8, 8]) { lap(b, O, [1, 2], z, z + 11.2, 0.36); lap(b, O, [3], z, z + 11.2, 0.36, 'patch'); }
  // Its tail draws in to a point under two fins.
  tube(b, [[26, scaled(O, 0.97), scaled(O, 0.8)], [34, scaled(O, 0.8, 0.78, 13), scaled(O, 0.6, 0.6, 13)], [44, scaled(O, 0.36, 0.34, 15.4), scaled(O, 0.2, 0.2, 15.4)]], { paint: skin });
  box([8, 6, 1.4], [0, 14.6, 41], { paint: 'dark' }); b.bell([2.5, 14.8, 46], 2.3, 2.3, { still: true });
  fin([[0, 0], [15, 11], [16, 17], [8, 16], [0, 15]], 1.2, [6.4, 19, 24], 0.5, { paint: 'body' }); fin([[11.6, 8.4], [15.8, 11.4], [16.8, 17.6], [11.6, 16.8]], 1.5, [6.4, 19, 24], 0.5, { paint: 'accent' });
  // Its nose in two halves, each on a hinge at its side.
  const inner = (l, k) => l.map(([x, y]) => [Math.max(0, x * k), 10.6 + (y - 10.6) * k]);
  move([14.6, 10, Z], (s) => ({ turn: [0, -2.05 * ease(dials(s).open, 0, 0.7), 0] }), () => {
    const at = [[Z, 1, 0], [-26, 0.93, -0.2], [-33, 0.76, -0.8], [-39, 0.5, -1.6], [-43.4, 0.16, -2.4]].map(([z, k, dy]) => { const o = scaled(O, k, k, 10.6, dy).map(([x, y]) => [x, y]); return [z, o, inner(o, z < -40 ? 0.2 : 0.84)]; });
    tube(b, at, { paint: (i, z) => (z < -39 ? 'accent' : skin(i)) });
    lap(b, scaled(O, 0.97), [1, 2, 3], -24, -20.4, 0.5, 'body', [0, 10], O); lap(b, scaled(O, 0.8, 0.8, 10.6, -0.7), [1, 2], -31.6, -25.4, 0.5, 'body', [0, 10], scaled(O, 0.93, 0.93, 10.6, -0.2));
    pair((s) => { beam(b, [[s * 12.4, 12, -21], [s * 9.4, 11.4, -33]], [[0.5, 1.2], [0.5, 1.0]], { paint: 'lamp' }); beam(b, [[s * 9.4, 17.4, -27], [s * 6.2, 14.4, -36]], [[3.6, 1.2], [2, 0.8]], { paint: 'glass', side: [s * 0.7, 0.7, 0] }); });
  });
  // The ramp, run back under the floor until the nose is open.
  move([0, FLOOR, Z], (s) => { const t = 1 - ease(dials(s).open, 0.45, 1); return { turn: [0.21 * t, 0, 0], slide: [0, 2.7 * t, 17 * t] }; }, () => {
    beam(b, [[0, FLOOR - 0.7, Z + 1], [0, 0.4, -36.6]], [[14.2, 0.9], [12.6, 0.6]], { paint: 'patch', side: [1, 0, 0] });
    pair((s) => beam(b, [[s * 6.4, FLOOR, Z], [s * 5.8, 0.85, -36.4]], [[0.8, 0.4], [0.8, 0.3]], { paint: 'lamp', side: [1, 0, 0] }));
    detail(() => { for (let i = 1; i < 6; i++) bl([10.4, 0.2, 0.5], [0, FLOOR - 0.22 - i * 0.6, Z - i * 2.9], { paint: 'accent', both: false, rot: [-0.2, 0, 0] }); });
  });
  // The bridge along its back, wings, two great fans behind and two small ones before.
  hull([[-16, 0.4, 0.3, 0.6, 0, 22.6], [-8, 3.4, 3.2, 2, 0, 23.2], [10, 4.4, 4.6, 2, 0, 23], [30, 0.8, 1, 1, 0, 21]], { section: 'fold', smooth: true, steps: 3 }); box([4.4, 1.3, 5], [0, 25.8, -4.6], { paint: 'glass', rot: [0.2, 0, 0], nose: [0.5, 0.6] });
  wing([[12, 16.4, 3, 29, 4], [17.4, 17.4, 9, 25, 3.2]], { paint: (i, c) => (c < 0.16 ? 'accent' : 'body') });
  fan(b, [27.6, 17.6, 17], 10.4, 8, 17.4);
  wing([[12.8, 16.6, -14, -2, 2.4], [17.6, 17.4, -12, -4, 1.8]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
  fan(b, [22.8, 17.4, -8], 5.2, 5.6, 17.4, { name: 'fore' });
  bigTurret(b, [0, 28.4, 7], 0, 0.95); bigTurret(b, [11, 21.4, 2.4], 1, 0.8); hull([[-6, 0.4, 0.3, 0.5, 10.6, 19.6], [2.4, 3.4, 2, 3, 10.8, 19.2], [12, 0.6, 0.3, 0.5, 10, 19.8]], { section: 'round', smooth: true, steps: 3, both: true });
  foot(b, [10.4, -13], [5, 8], 5, 3.4); foot(b, [10.4, 22], [5, 8], 5, 3.4);
  row([14.9, 12.6, -14], [14.6, 12.6, 0], 6, [0.5, 0.6, 1.4], 'lamp');
}
export const jaw = (k, side) => { const b = bench(k, side); (b.c ? compact : hegemony)(b); };
