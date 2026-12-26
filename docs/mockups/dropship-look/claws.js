// 1, Claws: a high spine with six great arms that hold the vehicles outside beneath it. It lands on its arms: they let go,
// swing out and stand on the ground, and the vehicles drive out from under it.
import { beam, bench, bigTurret, block, dials, ease, fan, mix } from './parts.js';

/**
 * A pair of arms at `z`: shoulder S, elbow E and tip T ([x, y] on the right) as they stand on the ground, the tip at `H` when they
 * hold. `upper` and `fore` draw its two halves, once for each side (`s` 1 right, -1 left).
 */
function arm(b, z, { S, E, T, H }, late, upper, fore) {
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1]], l1 = Math.hypot(...sub(E, S)), l2 = Math.hypot(...sub(T, E)), at = (v) => Math.atan2(v[1], v[0]), a0 = at(sub(E, S)), g0 = at(sub(T, E));
  const bend = (s) => { // where its two halves point for the tip's place now
    const t = ease(dials(s).open, late, late + 0.75), p = [mix(H[0], T[0], t), mix(H[1], T[1], t) + 2.2 * Math.sin(Math.PI * t)], d = sub(p, S), r = Math.min(Math.hypot(...d), (l1 + l2) * 0.995);
    const a = at(d) + Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + r * r - l2 * l2) / (2 * l1 * r))));
    return { a: a - a0, g: Math.atan2(p[1] - S[1] - l1 * Math.sin(a), p[0] - S[0] - l1 * Math.cos(a)) - g0 };
  };
  b.move([...S, z], (s) => ({ turn: [0, 0, bend(s).a] }), () => {
    b.pair(upper);
    b.move([...E, z], (s) => { const { a, g } = bend(s); return { turn: [0, 0, Math.atan2(Math.sin(g - a), Math.cos(g - a))] }; }, () => b.pair(fore));
  });
}
const SPOTS = [-18.5, -1.5, 15.5];

function hegemony(b) {
  const { box, bl, shell, vent, row, plate, rod, pair, detail } = b;
  // The spine, armoured in laps, with a yoke across it at each pair of arms.
  const h = shell([[-28, 4.6, 3.6, 4.0, 0, 19], [-24, 5.8, 4.8, 5.0, 0, 19], [28, 5.8, 4.8, 5.0, 0, 19], [34, 4.4, 3.6, 3.8, 0, 19]], { section: 'block' });
  for (let z = -23; z < 26; z += 8.5) { plate(h, [z, z + 7.8], [0.4, 2.6], { rise: 0.3, lift: 0.8, both: true }); plate(h, [z + 5.6, z + 6.8], [2.62, 3], { rise: 0.6, paint: 'accent', both: true }); }
  for (const z of SPOTS) {
    box([17, 7.4, 6.4], [0, 18.4, z], { paint: 'dark', cut: 1 }); box([11, 1.6, 7.4], [0, 23.6, z], { paint: 'patch', cut: 0.5 });
    box([3, 6.4, 4.2], [4.6, 15.2, z], { paint: 'dark' }); // what hangs a load under it
    rod([7.4, 18.5, z - 3.9], [7.4, 18.5, z + 3.9], 3.0, { paint: 'body', both: true, seg: 8 }); rod([7.4, 18.5, z - 4.2], [7.4, 18.5, z + 4.2], 1.5, { paint: 'accent', both: true, seg: 8 });
    arm(b, z, { S: [7.4, 18.5], E: [18, 21], T: [20.5, 0], H: [4.4, 1.6] }, 0.08 * SPOTS.indexOf(z), (s) => {
      beam(b, [[s * 7.4, 18.5, z], [s * 13, 20.8, z], [s * 18, 21, z]], [[4.6, 5], [5.4, 5.4], [4.6, 4.6]], { paint: 'body' });
      beam(b, [[s * 9.6, 22.2, z], [s * 15.6, 23.9, z]], [[3.4, 1.0], [3.4, 1.4]], { paint: 'accent' });
      for (const q of [-3.1, 3.1]) b.stick([s * 9, 17, z + q], [s * 17.4, 18.6, z + q], 0.62, 'metal');
    }, (s) => {
      b.stick([s * 18, 21, z - 3.6], [s * 18, 21, z + 3.6], 2.7, 'dark', 2.7, 10); b.stick([s * 18, 21, z - 3.9], [s * 18, 21, z + 3.9], 1.3, 'accent', 1.3, 8);
      beam(b, [[s * 18, 21, z], [s * 23.6, 15, z], [s * 24.6, 8.4, z], [s * 20.5, 0, z]], [[5.6, 4.4], [6.4, 5.6], [5.4, 4.6], [2.4, 1.2]], { paint: 'body' });
      beam(b, [[s * 23.2, 18.2, z], [s * 26.6, 13.6, z], [s * 26.8, 8.6, z]], [[4.2, 1.2], [4.6, 1.6], [3.4, 0.9]], { paint: 'patch' });
      beam(b, [[s * 25.2, 7.6, z], [s * 23.4, 2.8, z], [s * 19.6, -0.4, z]], [[4.4, 3.4], [3.8, 3], [1.4, 0.8]], { paint: 'accent' }); // the claw
      for (const q of [-2.2, 2.2]) beam(b, [[s * 22.6, 9.4, z + q], [s * 19.4, 6.6, z + q]], [[1.4, 2.0], [0.4, 0.4]], { paint: 'dark' }); // teeth on its inside
      for (const q of [-3.4, 3.4]) b.stick([s * 20.4, 19.4, z + q], [s * 24.2, 10.6, z + q], 0.6, 'metal');
      bl([0.3, 2.6, 3.0], [s * 27.4, 13.2, z], { paint: 'lamp', both: false, rot: [0, 0, 0] });
    });
  }
  // The head: a blunt face with a wide slit of windows under a brow, two short rams beside it.
  shell([[-41, 6.6, 3.2, 3.6, 0, 17.6], [-38.4, 8.4, 4.8, 4.8, 0, 18], [-30, 9, 6.4, 5, 0, 18.6], [-26, 7, 5, 4, 0, 18.6]], { section: 'block', laps: [[[-37.8, -33.6], [0.3, 2.7], { rise: 0.4, lift: 0.9 }], [[-33.2, -28], [0.3, 2.7], { rise: 0.4, lift: 0.9 }]] });
  box([14, 5.4, 1.6], [0, 17.6, -41.2], { paint: 'dark', cut: 0.6 }); box([11.6, 1.3, 0.8], [0, 18.9, -42], { paint: 'lamp', cut: 0 }); box([16.4, 1.7, 6], [0, 22.0, -40], { paint: 'accent', rot: [0.2, 0, 0], cut: 0.5 });
  vent([7, 2], [0, 15.9, -42.1], { slats: 4, deep: 0.8 }); box([5, 2.6, 6], [4.6, 13.2, -36], { paint: 'dark', cut: 0.5 });
  pair((s) => { beam(b, [[s * 8.4, 17, -31], [s * 11, 15.4, -38], [s * 10, 13.6, -44]], [[3.4, 5.6], [3.4, 5], [2.4, 3]], { paint: 'body', side: [1, 0, 0] }); beam(b, [[s * 10.2, 13.8, -43.4], [s * 7.6, 12, -48.4]], [[2.8, 3.4], [0.5, 0.5]], { paint: 'accent', side: [1, 0, 0] }); });
  // Two huge engines over its shoulders.
  beam(b, [[-14, 27.4, 7], [14, 27.4, 7]], [[7, 4.4], [7, 4.4]], { paint: 'dark' }); box([9, 7, 11], [0, 25, 7], { paint: 'body', cut: 1.2 }); box([9.4, 1, 6], [0, 28.8, 7], { paint: 'accent' });
  block(b, [17.6, 28, 7], [10, 11, 23], 12, [[0, 0, 4, 4.4]]);
  bigTurret(b, [0, 25.6, -17.5], 0, 1.12); bigTurret(b, [0, 25.6, 24], 1, 0.95);
  box([10.5, 9.4, 5], [0, 19, 33], { paint: 'dark' }); b.bell([3, 19, 38.4], 2.6, 3.6, { ring: 'square', still: true });
  row([5.95, 17.2, -11], [5.95, 17.2, 7], 6, [0.24, 0.9, 1.4], 'lamp');
  detail(() => { rod([4, 24, 30], [5, 35, 33], 0.14, { paint: 'metal', both: true, seg: 4 }); });
}

function compact(b) {
  const { shell, hull, plate, box, bl, row, wing, fin } = b;
  const h = shell([[-43, 0.4, 0.4, 0.4, 0, 15.8], [-35, 3.6, 2.5, 2.7, 0, 17.2], [-25, 5.6, 4.2, 3.6, 0, 18.4], [-8, 4.6, 4.2, 3.4, 0, 18.8], [16, 5.0, 4.4, 3.6, 0, 18.8], [36, 2.8, 2.4, 1.8, 0, 20]], { steps: 4, paint: (z, s) => (z < -38.4 ? 'accent' : s > 4 ? 'dark' : 'body'), cuts: [-38.4] });
  box([4.4, 1.5, 5.6], [0, 21.4, -29.6], { paint: 'glass', rot: [0.24, 0, 0], nose: [0.4, 0.5] });
  for (const [z, w] of [[-22.4, 1.6], [-9.4, 1], [9.4, 1], [28, 1.4]]) plate(h, [z, z + w], [-3, 3], { rise: 0.12, paint: 'accent' });
  for (const z of [-20, -7, 12]) plate(h, [z, z + 6], [1.2, 2.8], { rise: 0.14, both: true });
  row([3.6, 16.6, -38], [5.1, 17.4, -28], 5, [0.3, 0.5, 1.2], 'lamp');
  for (const z of SPOTS) {
    hull([[z - 5.2, 0.3, 0.3, 0.3, 5, 18.6], [z, 2.6, 2.8, 2.6, 5.4, 18.4], [z + 6, 0.4, 0.5, 0.5, 5, 18.8]], { section: 'round', smooth: true, steps: 3, both: true }); box([1.8, 5, 3], [3.2, 14.6, z], { paint: 'dark' });
    arm(b, z, { S: [6, 18.4], E: [15.5, 22.6], T: [20, 0], H: [4.2, 1.7] }, 0.1 * SPOTS.indexOf(z), (s) => {
      beam(b, [[s * 6, 18.4, z], [s * 11, 21.6, z], [s * 15.5, 22.6, z]], [[2.4, 2.6], [4.2, 2.6], [2.4, 2.2]], { paint: 'body' });
      b.stick([s * 6, 16.6, z], [s * 14.6, 20.6, z], 0.5, 'metal');
    }, (s) => {
      b.stick([s * 15.5, 22.6, z - 1.9], [s * 15.5, 22.6, z + 1.9], 1.7, 'accent', 1.7, 10);
      // A blade, wide at its middle, thin at its edge, down to a long point.
      beam(b, [[s * 15.5, 22.6, z], [s * 20.6, 18.6, z + 0.6], [s * 23.6, 12, z + 1], [s * 23.4, 6, z + 0.6], [s * 20, 0, z]], [[2.2, 2.2], [5.6, 2.2], [6.2, 1.9], [4, 1.5], [0.5, 0.5]], { paint: 'body' });
      beam(b, [[s * 24, 9, z + 1], [s * 23.6, 4.6, z + 0.5], [s * 19.8, -0.3, z]], [[5.4, 1.7], [3.6, 1.5], [0.5, 0.5]], { paint: 'accent' });
      beam(b, [[s * 20.6, 17.4, z + 0.8], [s * 22.4, 12.6, z + 1.2]], [[2.2, 2.6], [2.2, 2.6]], { paint: 'vein' });
    });
  }
  // Gull wings with a great fan in each, small wings beyond, a split tail.
  wing([[3.6, 21, -7, 25, 3.2], [9, 24.6, -2, 21, 2.6], [14.6, 26.6, 2, 15.5, 2.2]], { paint: (i, c) => (c < 0.14 ? 'accent' : 'body') });
  fan(b, [24.4, 26.6, 8.5], 10, 7.6, 14.4);
  wing([[34, 26.6, 5, 13.4, 1.4], [40.5, 24.4, 12, 17, 0.6]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
  fin([[0, 0], [13, 9], [13, 14], [6, 13], [0, 12]], 0.9, [2.6, 21, 25], 0.62, { paint: 'body' }); fin([[10.4, 7], [13.6, 9.2], [13.6, 14.6], [10.4, 13.8]], 1.1, [2.6, 21, 25], 0.62, { paint: 'accent' });
  bigTurret(b, [0, 23.2, -16], 0, 0.95); bigTurret(b, [0, 23.6, 17], 1, 0.85);
  b.bell([2.4, 19.6, 38.6], 2.2, 2.2, { still: true }); bl([4.6, 3.4, 4], [2.4, 19.6, 34], { paint: 'dark', both: false });
}

/** How far its load hangs over the ground it will stand on: drawn up to the spine, let down as the arms open. */
export const HANG = 2.6;
export const claw = (k, side) => { const b = bench(k, side); (b.c ? compact : hegemony)(b); };
