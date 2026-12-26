// The Compact's own stalker, three ways: G a tall one on three legs with a lance slung under it, H a wide low one on four
// blades with the split gun along its spine, J a runner on two legs with a beam gun at each shoulder. All leap on jets.
// All in the make of its lances (round-2/lances.js): slim pale hulls, blue points, swept fins, coils that light one by one.
// `leaper`: the Hegemony's own (round-2/stalkers.js) with jet packs hung on it.
import { bench } from '../round-2/fittings.js';
import { rail } from '../round-2/lances.js';
import { stalker } from '../round-2/stalkers.js';
import { RIGS, drawLeg } from './legs.js';

const m = { both: false };
/** A blade of a bone in a leg's plane from `p` to `q`: `keys` [share of its length, half thick, over, under, bowed out by]; blue from `blue` on. Gives what draws more on it, x along it. */
function blade(b, p, q, a, keys, { blue = 2, dark = -1 } = {}) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), at = (t) => (t - 0.5) * L, on = (draw) => b.stand3([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], a, () => draw(L));
  on(() => b.along(() => b.hull(keys.map(([t, w, u, d, bow]) => [at(t), w, u, d, 0, bow]), { section: 'fold', smooth: true, steps: 2, cuts: [at(blue), at(dark)].filter((z) => Math.abs(z) < L), paint: (z) => (z > at(blue) ? 'accent' : z < at(dark) ? 'dark' : 'body'), ends: ['dark', 'dark'] })));
  return on;
}
/** A joint: a drum across the leg, a lit ring in its face. */
const joint = (b, [x, y], r, w) => { b.rod([x, y, -w], [x, y, w], r, { ...m, seg: 12, paint: 'dark' }); b.rod([x, y, -w - 0.1], [x, y, w + 0.1], r * 0.62, { ...m, seg: 10, paint: 'lamp' }); b.rod([x, y, -w - 0.16], [x, y, w + 0.16], r * 0.36, { ...m, seg: 8, paint: 'accent' }); };
/** Coil `i` of a gun about [x, y], at z = `q`, `r` round: dark, with a ring that lights as it is charged. */
const coil = (b, i, [x, y], q, r) => {
  const ring = (z0, z1, r0, r1, paint) => b.drum([x, y], [[z0, r0, r0, paint], [z0, r1, r1, paint], [z1, r1, r1, paint], [z1, r0, r0, paint]], { ...m, seg: 14 });
  ring(q - 0.46, q - 0.2, r - 0.56, r + 0.06, 'dark'); ring(q + 0.2, q + 0.46, r - 0.56, r + 0.06, 'dark');
  b.load(0, i, () => ring(q - 0.17, q + 0.17, r - 0.56, r + 0.2, 'vein'));
};
/** Two rails about [0, y] from the tip `tip` back to `z`, `gap` off the middle, that draw apart as the charge between them grows; the charge itself. */
function split(b, y, tip, z, gap, w, h) {
  b.move([gap, y, z], (s) => ({ turn: [0, -0.03 * (s.charge ?? 0), 0] }), () => rail(b, gap, y, tip, z, w, h));
  b.bl([gap * 1.1, h * 0.5, z - tip - 2.6], [0, y, (z + tip) / 2 + 1.0], { paint: 'vein', top: [0.7, 1], both: false });
}
/** A jet: a round bell `r` across the half, its mouth down at [x, y, z], hung on a ball so it leans with `gimbal`; one each side if it stands off the middle. */
function jet(b, mark, [x, y, z], r) {
  b.move([x, y + 1.9 * r, z], (s) => ({ turn: [s.gimbal ?? 0, 0, 0] }), (id) => {
    b.drum([x, 0], [[y + 0.95 * r, 0.001, 0.001, 'fire', 0.9], [y + 0.95 * r, 0.6 * r, 0.6 * r, 'fire', 0.5], [y, 0.9 * r, 0.9 * r, 'soot'], [y, 1.04 * r, 1.04 * r, 'accent'], [y + 0.24 * r, 1.04 * r, 1.04 * r, 'metal'], [y + 1.0 * r, 0.84 * r, 0.84 * r, 'dark'], [y + 1.2 * r, 0.9 * r, 0.9 * r, 'lamp'], [y + 1.32 * r, 0.9 * r, 0.9 * r, 'dark'], [y + 1.9 * r, 0.6 * r, 0.6 * r, 'dark'], [y + 1.95 * r, 0.001, 0.001, 'dark']], { seg: 18, both: x > 0, stand: [0, z] });
    for (const s of x ? [1, -1] : [1]) mark('jets', id, [s * x, y, z], r, s < 0);
  });
}

/** G: a carapace high on three long legs; a head that swings; under it, in a ring, a lance as long as it is tall; a jet under each horn and one under its tail. */
function tripod(b, mark) {
  const { shell, plate, bl, box, drum, rod, fin, wing, vent, move, turned, detail, hose } = b, rig = RIGS.G;
  const h = shell([[-6.4, 0.6, 0.4, 0.45, 0, 14.6], [-3.8, 2.6, 1.5, 1.2, 0, 14.7], [0.4, 3.6, 2.3, 1.5, 0, 14.9], [4.4, 2.8, 1.8, 1.3, 0, 15.0], [8.8, 0.6, 0.5, 0.4, 0, 16.2]], { steps: 3 });
  plate(h, [-3.0, -0.6], [0, 2.6], { rise: 0.12, lift: 0.24, both: true, slant: 0.5 }); plate(h, [-0.3, 1.4], [0, 2.6], { rise: 0.12, lift: 0.2, both: true, slant: 0.5, paint: 'accent' }); plate(h, [1.7, 4.4], [0, 2.6], { rise: 0.1, lift: 0.22, both: true, slant: 0.5, paint: 'patch' });
  // Two great swept horns off its shoulders, and a spine between them.
  wing([[2.0, 15.6, -1.2, 5.2, 1.7], [5.6, 16.8, 1.6, 7.2, 1.25], [8.2, 19.8, 7.8, 10.6, 0.6], [9.0, 23.0, 13.0, 13.6, 0.1]], { paint: (i) => (i > 1 ? 'accent' : 'body') });
  bl([0.22, 0.2, 3.0], [4.0, 17.05, 3.4], { paint: 'lamp', rot: [0, 0.62, 0.36] });
  fin([[0, -2.4], [1.9, 0.6], [4.8, 5.2], [4.4, 6.4], [0, 3.0]], 0.4, [0, 16.5, 2.8], 0, { ...m, paint: 'body', edge: 'accent' });
  vent([1.5, 0.6], [3.36, 14.9, 1.4], { rot: [0, -Math.PI / 2, 0], slats: 4, frame: 'patch' });
  // Its jets: a big one under each horn, a third on its tail.
  jet(b, mark, [5.6, 12.4, 4.6], 1.85); rod([5.6, 15.6, 4.6], [5.6, 17.2, 4.6], 1.25, { both: true, seg: 12, paint: 'patch' }); jet(b, mark, [0, 13.4, 8.4], 1.1); box([1.4, 1.2, 3.4], [0, 15.8, 7.6], { ...m, paint: 'patch', cut: 0.24 });
  // The head, on a neck, looking about.
  rod([0, 14.6, -5.2], [0, 14.6, -8.0], 0.75, { ...m, seg: 10, paint: 'dark' });
  turned(([x, y, z]) => [x * 1.3, (y - 14.2) * 1.3 + 14.6, (z + 6.6) * 1.3 - 7.4], () => move([0, 14.2, -6.6], (s) => ({ turn: [s.nod ?? 0, s.head ?? 0.5 * Math.sin(s.time * 0.8), 0] }), () => {
    const f = shell([[-12.2, 0.08, 0.1, 0.14, 0, 13.3], [-10.4, 0.8, 0.42, 0.5, 0, 13.7], [-8.2, 1.45, 0.85, 0.75, 0, 14.1], [-6.4, 1.0, 0.7, 0.6, 0, 14.4], [-5.6, 0.5, 0.4, 0.4, 0, 14.5]], { cuts: [-11.2], paint: (z) => (z < -11.2 ? 'accent' : 'body') });
    plate(f, [-9.6, -7.4], [0, 2.2], { rise: 0.1, both: true, slant: 0.4, paint: 'patch' });
    bl([1.0, 0.26, 0.2], [0.78, 13.92, -9.75], { paint: 'lamp', rot: [0, -0.62, -0.18] }); bl([0.34, 0.34, 0.24], [0, 13.75, -10.95], { ...m, paint: 'vein' });
    fin([[0, -1.0], [1.4, 1.2], [2.6, 4.0], [1.2, 2.6], [0, 1.2]], 0.24, [0.95, 14.6, -7.6], 0.75, { paint: 'accent' });
  }));
  // What the lance hangs in: a lit ring under the belly, two cheeks down from it.
  drum([0, 0], [[12.2, 0.001, 0.001, 'dark'], [12.2, 1.7, 1.7, 'metal'], [12.5, 1.9, 1.9, 'lamp'], [12.8, 1.9, 1.9, 'metal'], [13.9, 2.1, 2.1, 'dark']], { seg: 18, ...m, stand: [0, 0.6] });
  move([0, 12.2, 0.6], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    box([0.55, 2.7, 2.2], [1.5, 11.1, 0.6], { cut: 0.2, nose: [1, 0.7], tail: [1, 0.7], paint: 'body' }); rod([1.6, 10.2, 0.6], [1.98, 10.2, 0.6], 0.72, { both: true, seg: 12, paint: 'accent' }); bl([3.0, 0.4, 1.6], [0, 12.2, 0.6], { ...m, paint: 'dark' });
    move([0, 10.2, 0.6], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      rod([-1.4, 10.2, 0.6], [1.4, 10.2, 0.6], 0.6, { ...m, seg: 10, paint: 'dark' });
      box([1.9, 1.7, 5.4], [0, 10.2, 2.2], { ...m, cut: 0.3, nose: [0.9, 0.85], tail: [0.5, 0.5] }); bl([1.1, 0.5, 2.6], [0, 10.86, 1.8], { ...m, paint: 'accent' }); vent([0.8, 0.7], [0, 10.2, 4.96], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' });
      fin([[0, 0], [1.4, 2.0], [1.4, 3.2], [0, 2.2]], 0.2, [0.55, 10.3, 2.4], 1.7, { paint: 'accent' });
      move([0, 10.2, -1], (s) => ({ slide: [0, 0, 1.5 * s.kick] }), (id) => {
        rod([0, 10.2, 1.0], [0, 10.2, -9.0], 0.62, { ...m, seg: 12, paint: 'metal' });
        for (let i = 0; i < 5; i++) coil(b, i, [0, 10.2], -2.0 - i * 1.55, 1.12 - i * 0.05);
        box([1.9, 1.3, 1.0], [0, 10.2, -9.4], { ...m, paint: 'patch', cut: 0.2 });
        split(b, 10.2, -18.4, -9.0, 0.52, 0.5, 1.0);
        mark('guns', id, [0, 10.2, -18]);
      });
    });
  });
  detail(() => { hose([[1.2, 13.2, 3.0], [1.9, 12.0, 3.6], [1.2, 11.0, 3.4]], 0.13, { paint: 'metal' }); });
  for (const { hip: [x, y, z] } of rig.legs) if (x >= 0) box(x ? [2.2, 1.9, 2.4] : [2.2, 1.9, 2.6], [x * 0.84, y, z - (x ? 0 : 0.6)], { paint: 'dark', cut: 0.3 });
  rig.legs.forEach((_, n) => drawLeg(b, rig, n, { bone: (i, p, q, a) => {
    if (!i) {
      joint(b, p, 1.0, 0.95);
      blade(b, p, q, a, [[0.04, 0.46, 0.6, 0.6, 0], [0.25, 0.68, 1.05, 0.8, 0.15], [0.7, 0.6, 0.9, 0.7, 0.15], [0.98, 0.42, 0.6, 0.55, 0]])((L) => { bl([L * 0.4, 0.2, 0.9], [0.2, 1.08, 0], { ...m, paint: 'accent' }); rod([-L * 0.36, -0.82, 0], [L * 0.3, -0.7, 0], 0.22, { ...m, seg: 6, paint: 'metal' }); });
      return;
    }
    joint(b, p, 0.98, 0.86);
    blade(b, p, q, a, [[-0.17, 0.05, 0.12, 0.1, -0.3], [0, 0.66, 1.05, 0.85, 0.1], [0.14, 0.8, 1.45, 0.85, 0.5], [0.45, 0.64, 1.05, 0.65, 0.85], [0.74, 0.46, 0.7, 0.48, 0.55], [0.9, 0.3, 0.46, 0.34, 0.22], [1, 0.05, 0.07, 0.07, 0]], { blue: 0.72 })((L) => { for (const s of [1, -1]) bl([L * 0.3, 0.36, 0.2], [-L * 0.16, 0.55, s * 0.7], { ...m, paint: 'lamp' }); rod([-L * 0.4, -0.55, 0], [L * 0.2, 0.18, 0], 0.22, { ...m, seg: 6, paint: 'metal' }); });
    b.limb([q[0] - 0.1, q[1] + 2.9, 0], [q[0] - 1.7, q[1] + 1.5, 0], [q[0] - 2.1, q[1] + 0.03, 0], 'accent'); // a spur that grips behind its point
  } }));
}

/** H: a flat blade of a body slung between four knees that stand over it; the split gun lies along its spine; a great round jet in a pod at each flank. */
function strider(b, mark) {
  const { shell, plate, bl, box, drum, rod, fin, wing, vent, move, row, detail, hose, hull } = b, rig = RIGS.H;
  const h = shell([[-9.8, 0.06, 0.1, 0.14, 0, 5.7], [-7.4, 1.1, 0.5, 0.5, 0, 6.0], [-3.2, 2.5, 0.95, 0.9, 0, 6.4], [2.0, 2.8, 1.1, 1.0, 0, 6.5], [6.6, 1.8, 0.85, 0.7, 0, 6.7], [9.0, 0.7, 0.4, 0.35, 0, 7.0]], { steps: 3, cuts: [-8.6], paint: (z, s) => (z < -8.6 ? 'accent' : s > 3.4 ? 'dark' : 'body') });
  plate(h, [-7.0, -4.6], [0, 2.5], { rise: 0.1, lift: 0.16, both: true, slant: 0.6 }); plate(h, [-4.3, -2.2], [0, 2.5], { rise: 0.1, lift: 0.16, both: true, slant: 0.6, paint: 'patch' }); plate(h, [3.6, 6.2], [0, 2.5], { rise: 0.1, lift: 0.16, both: true, slant: 0.6 });
  // Jaws: two long blue-tipped blades ahead of its eyes.
  hull([[-14.0, 0.05, 0.1, 0.14, 1.5, 5.2], [-11.6, 0.34, 0.4, 0.36, 2.0, 5.5], [-7.6, 0.46, 0.55, 0.45, 2.3, 5.9], [-4.6, 0.3, 0.4, 0.3, 2.0, 6.1]], { section: 'fold', smooth: true, both: true, cuts: [-11.6], paint: (z) => (z < -11.6 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  bl([0.9, 0.24, 0.2], [0.72, 6.3, -7.72], { paint: 'lamp', rot: [0, -0.7, -0.2] });
  // A jet in a round pod at each flank, between its legs.
  jet(b, mark, [5.0, 3.9, 0.2], 1.75); rod([5.0, 6.7, 0.2], [5.0, 8.4, 0.2], 1.7, { both: true, seg: 16, r1: 1.35, paint: 'body' }); rod([5.0, 8.4, 0.2], [5.0, 8.6, 0.2], 1.15, { both: true, seg: 14, paint: 'soot' }); rod([5.0, 8.3, 0.2], [5.0, 8.75, 0.2], 0.45, { both: true, seg: 8, paint: 'accent' });
  wing([[1.8, 7.0, -1.4, 1.8, 0.9], [4.2, 7.4, -1.0, 1.4, 0.7]], { paint: 'patch' });
  // Fins swept back past its stern, two high and two low.
  fin([[0, -2.4], [2.6, 1.0], [6.0, 6.2], [5.6, 7.4], [2.0, 4.2], [0, 2.6]], 0.36, [1.5, 7.0, 4.6], 0.62, { paint: 'body', edge: 'accent' });
  wing([[1.4, 6.7, 3.4, 7.6, 0.9], [4.8, 6.5, 6.8, 9.4, 0.55], [7.4, 6.0, 11.2, 12.0, 0.12]], { paint: (i) => (i > 0 ? 'accent' : 'body') });
  vent([2.0, 0.5], [0, 6.9, 8.35], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' });
  for (const z of [-3.4, 3.8]) box([1.8, 1.5, 2.2], [2.1, 6.4, z], { cut: 0.3, paint: 'dark' });
  drum([0, 0], [[7.0, 1.9, 1.9, 'dark'], [7.75, 1.7, 1.7, 'metal'], [7.8, 1.55, 1.55, 'lamp'], [7.95, 1.55, 1.55, 'lamp'], [7.95, 0.001, 0.001, 'soot']], { seg: 18, ...m, stand: [0, 2.4] });
  move([0, 7.8, 2.4], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    drum([0, 0], [[7.9, 0.001, 0.001, 'dark'], [7.9, 1.5, 1.5, 'dark'], [8.5, 1.3, 1.3, 'dark'], [8.5, 0.001, 0.001, 'dark']], { seg: 14, ...m, stand: [0, 2.4] });
    box([0.55, 2.0, 2.8], [1.32, 9.2, 2.8], { cut: 0.24, nose: [1, 0.6], tail: [1, 0.7] }); rod([1.4, 9.6, 2.9], [1.78, 9.6, 2.9], 0.66, { both: true, seg: 12, paint: 'accent' });
    move([0, 9.6, 2.9], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      const g = shell([[-1.2, 0.95, 0.7, 0.6, 0, 9.6], [2.6, 1.05, 0.95, 0.75, 0, 9.6], [6.4, 0.7, 0.6, 0.5, 0, 9.7], [8.2, 0.2, 0.2, 0.15, 0, 9.9]]); plate(g, [0.2, 3.4], [0, 2.0], { rise: 0.1, both: true, paint: 'accent' });
      fin([[0, 0], [1.5, 2.0], [2.2, 4.0], [0, 2.6]], 0.2, [0.5, 10.1, 4.2], 0.6, { paint: 'accent' });
      move([0, 9.6, -1], (s) => ({ slide: [0, 0, 1.6 * s.kick] }), (id) => {
        rod([0, 9.6, 0], [0, 9.6, -7.2], 0.5, { ...m, seg: 10, paint: 'metal' });
        for (let i = 0; i < 4; i++) coil(b, i, [0, 9.6], -1.9 - i * 1.4, 1.02);
        for (const q of [-7.6, -10.6, -13.4]) { box([2.5, 1.3, 0.75], [0, 9.6, q], { ...m, paint: 'dark', cut: 0.22 }); bl([0.9, 0.18, 0.46], [0, 10.32, q], { ...m, paint: 'accent' }); }
        split(b, 9.6, -19.6, -7.2, 0.72, 0.5, 0.96);
        mark('guns', id, [0, 9.6, -19.2]);
      });
    });
  });
  detail(() => { row([1.3, 7.36, -1.4], [1.7, 7.3, 1.0], 4, [0.32, 0.1, 0.3], 'lamp'); hose([[1.4, 7.3, 4.6], [1.9, 8.0, 5.0], [0.9, 9.0, 4.8]], 0.12, { paint: 'metal' }); });
  rig.legs.forEach((_, n) => drawLeg(b, rig, n, { bone: (i, p, q, a) => {
    if (!i) {
      joint(b, p, 0.86, 1.0);
      blade(b, p, q, a, [[0.03, 0.42, 0.55, 0.55, 0], [0.3, 0.64, 0.95, 0.8, -0.2], [0.75, 0.56, 0.85, 0.65, -0.1], [0.98, 0.38, 0.55, 0.5, 0]])((L) => { bl([L * 0.42, 0.2, 0.84], [0.4, 0.74, 0], { ...m, paint: 'accent' }); rod([-L * 0.36, -1.02, 0], [L * 0.32, -0.76, 0], 0.19, { ...m, seg: 6, paint: 'metal' }); });
      return;
    }
    joint(b, p, 0.9, 0.76);
    // One long sickle, its heel swept up and back over the knee.
    blade(b, p, q, a, [[-0.28, 0.05, 0.08, 0.08, -1.5], [-0.11, 0.32, 0.66, 0.55, -0.5], [0.02, 0.6, 1.15, 0.85, 0.15], [0.2, 0.68, 1.35, 0.8, 0.8], [0.5, 0.56, 1.05, 0.65, 1.2], [0.78, 0.38, 0.66, 0.46, 0.85], [0.92, 0.22, 0.38, 0.3, 0.35], [1, 0.04, 0.06, 0.06, 0]], { blue: 0.66 })((L) => { for (const s of [1, -1]) bl([L * 0.34, 0.32, 0.16], [-L * 0.14, 1.0, s * 0.62], { ...m, paint: 'lamp', rot: [0, 0, 0.06] }); });
  } }));
}

/** J: a lean hull tipped forward on two legs that bend back, a tail to balance it, a beam gun at each shoulder, two jets on its back. */
function runner(b, mark) {
  const { shell, plate, bl, box, drum, rod, fin, wing, vent, move, turned, detail, hull, hose } = b, rig = RIGS.J;
  rod([-3.0, 14.2, 0.6], [3.0, 14.2, 0.6], 0.9, { ...m, seg: 12, paint: 'dark' }); box([3.6, 2.2, 3.8], [0, 14.4, 0.8], { ...m, cut: 0.5, paint: 'patch' });
  drum([0, 0], [[15.2, 1.7, 1.7, 'metal'], [15.6, 1.6, 1.6, 'lamp'], [15.85, 1.6, 1.6, 'metal'], [15.9, 0.001, 0.001, 'dark']], { seg: 16, ...m, stand: [0, 0.6] });
  // Its tail: two long blades that swing against its stride.
  move([0, 14.6, 2.4], (s) => ({ turn: [0.05 * Math.sin(s.time * 2), s.tail ?? 0, 0] }), () => {
    rod([0, 14.6, 1.6], [0, 14.8, 5.4], 0.7, { ...m, seg: 10, paint: 'dark', r1: 0.5 });
    hull([[3.0, 0.2, 0.4, 0.3, 0.55, 14.8], [5.6, 0.42, 1.0, 0.6, 0.8, 14.7], [9.0, 0.32, 0.8, 0.4, 1.3, 14.8], [14.0, 0.04, 0.08, 0.08, 2.4, 16.0]], { section: 'fold', smooth: true, both: true, cuts: [9.8], paint: (z) => (z > 9.8 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    vent([0.7, 0.5], [0, 14.9, 5.5], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' });
  });
  move([0, 15.8, 0.6], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    const y = 17.0, h = shell([[-6.0, 0.8, 0.6, 0.7, 0, 16.7], [-3.6, 2.2, 1.4, 1.2, 0, 16.9], [0.6, 3.0, 2.0, 1.3, 0, y], [4.2, 2.1, 1.5, 1.0, 0, y + 0.3], [7.4, 0.4, 0.4, 0.4, 0, y + 1.4]], { steps: 3 });
    plate(h, [-3.0, -0.8], [0, 2.4], { rise: 0.11, lift: 0.2, both: true, slant: 0.5, paint: 'patch' }); plate(h, [-0.5, 1.2], [0, 2.4], { rise: 0.11, lift: 0.18, both: true, slant: 0.5, paint: 'accent' }); plate(h, [1.5, 3.4], [0, 2.4], { rise: 0.1, lift: 0.2, both: true, slant: 0.5 });
    fin([[0, -1.6], [1.8, 1.0], [4.4, 5.2], [3.8, 5.8], [0, 2.4]], 0.32, [0.8, y + 1.5, 1.4], 0.36, { paint: 'body', edge: 'accent' });
    // Its jets, one behind each shoulder.
    jet(b, mark, [2.6, 14.8, 5.8], 1.6); rod([2.6, 17.4, 5.8], [2.6, 19.8, 5.3], 1.5, { both: true, seg: 14, r1: 1.0, paint: 'body' }); rod([2.6, 19.7, 5.3], [2.6, 20.4, 5.2], 0.85, { both: true, seg: 10, r1: 0.3, paint: 'accent' }); box([1.5, 1.4, 2.4], [1.8, 17.8, 4.1], { paint: 'dark', cut: 0.3 });
    // Neck and beak.
    rod([0, 17.2, -3.6], [0, 21.0, -6.2], 0.85, { ...m, seg: 10, paint: 'dark' });
    turned(([x, y, z]) => [x * 1.35, (y - 16.3) * 1.35 + 21.0, (z + 6.8) * 1.35 - 6.2], () => move([0, 16.3, -6.8], (s) => ({ turn: [s.nod ?? -0.22, s.head ?? 0.35 * Math.sin(s.time * 1.3), 0] }), () => {
      shell([[-12.6, 0.05, 0.08, 0.2, 0, 14.9], [-10.8, 0.5, 0.4, 0.42, 0, 15.6], [-8.6, 1.05, 0.8, 0.65, 0, 16.2], [-6.8, 0.85, 0.7, 0.55, 0, 16.5], [-5.4, 0.2, 0.2, 0.2, 0, 17.0]], { cuts: [-10.8], paint: (z) => (z < -10.8 ? 'accent' : 'body') });
      bl([0.85, 0.24, 0.18], [0.66, 16.12, -9.5], { paint: 'lamp', rot: [0, -0.95, -0.25] }); fin([[0, -0.6], [1.0, 1.4], [1.5, 3.8], [0, 1.6]], 0.2, [0.5, 16.9, -7.4], 0.5, { paint: 'accent' });
    }));
    // The shoulders: a swept stub each side, a gun hung on its end.
    const X = 5.8, Yg = 17.2;
    wing([[2.2, 17.2, -2.6, 3.0, 1.5], [5.0, 17.3, -0.8, 2.6, 1.0]], { paint: 'body' });
    rod([4.3, Yg, 0.8], [5.1, Yg, 0.8], 0.95, { both: true, seg: 12, paint: 'metal' });
    move([0, Yg, 0.8], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      hull([[-2.4, 0.95, 0.95, 0.85, X, Yg], [0.6, 1.15, 1.25, 1.0, X, Yg], [3.4, 0.9, 0.9, 0.7, X, Yg + 0.1], [5.6, 0.12, 0.2, 0.2, X + 0.2, Yg + 0.8]], { section: 'fold', smooth: true, both: true, ends: ['dark', 'dark'] });
      bl([1.0, 0.24, 2.0], [X, Yg + 1.2, 0.6], { paint: 'accent' }); vent([1.6, 0.6], [X + 1.08, Yg, 0.8], { rot: [0, -Math.PI / 2, 0], slats: 4 });
      fin([[0, -0.8], [1.6, 1.2], [2.8, 3.8], [0, 2.0]], 0.22, [X + 0.7, Yg + 0.5, 1.4], 0.7, { paint: 'accent' });
      for (const s1 of [1, -1]) move([s1 * X, Yg, -1.6], (s) => ({ slide: [0, 0, 1.3 * (s1 > 0 ? s.kick : s.kick2 ?? 0)] }), (id) => {
        rod([s1 * X, Yg, -1.0], [s1 * X, Yg, -6.0], 0.5, { ...m, seg: 10, paint: 'metal' });
        for (let i = 0; i < 3; i++) coil(b, i, [s1 * X, Yg], -2.9 - i * 1.25, 0.95);
        box([1.8, 1.15, 0.8], [s1 * X, Yg, -6.3], { ...m, paint: 'dark', cut: 0.2 });
        for (const e of [0.5, -0.5]) rail(b, s1 * X + e, Yg, -12.6, -6.0, 0.36, 0.8, m);
        bl([0.5, 0.4, 4.4], [s1 * X, Yg, -8.4], { ...m, paint: 'vein' });
        mark('guns', id, [s1 * X, Yg, -12.3]);
      });
    });
  });
  detail(() => { hose([[1.4, 15.0, 2.2], [2.0, 15.6, 2.8], [1.5, 16.6, 2.6]], 0.12, { paint: 'metal' }); });
  rig.legs.forEach((_, n) => drawLeg(b, rig, n, { bone: (i, p, q, a) => {
    if (i === 0) {
      joint(b, p, 1.15, 0.9);
      blade(b, p, q, a, [[-0.12, 0.3, 0.5, 0.5, 0], [0.1, 0.8, 1.4, 1.25, 0], [0.45, 0.82, 1.35, 1.0, 0.1], [0.98, 0.45, 0.6, 0.55, 0]])((L) => { bl([L * 0.4, 0.22, 1.1], [-0.3, 1.36, 0], { ...m, paint: 'accent' }); });
    } else if (i === 1) {
      joint(b, p, 0.9, 0.84);
      blade(b, p, q, a, [[-0.16, 0.05, 0.1, 0.1, 0.5], [0.02, 0.55, 0.85, 0.7, 0.1], [0.3, 0.66, 1.0, 0.8, 0], [0.98, 0.42, 0.52, 0.5, 0]])((L) => { for (const s of [1, -1]) bl([L * 0.36, 0.32, 0.16], [-L * 0.05, 0.05, s * 0.62], { ...m, paint: 'lamp' }); rod([-L * 0.3, -0.85, 0], [L * 0.4, -0.55, 0], 0.2, { ...m, seg: 6, paint: 'metal' }); });
    } else {
      joint(b, p, 0.8, 0.7);
      blade(b, p, q, a, [[-0.36, 0.05, 0.08, 0.08, -0.5], [-0.05, 0.44, 0.65, 0.65, 0], [0.4, 0.5, 0.76, 0.6, 0], [0.93, 0.36, 0.46, 0.44, 0]], { dark: -0.04 });
    }
  }, foot: ([x, y]) => {
    rod([x, y + 0.62, -0.55], [x, y + 0.62, 0.55], 0.6, { ...m, seg: 10, paint: 'dark' });
    for (const [w, l] of [[0.5, 2.9], [0, 3.5], [-0.5, 2.9], [Math.PI, 1.9]]) { const d = [Math.cos(w), Math.sin(w)]; b.limb([x + d[0] * 0.2, y + 0.6, d[1] * 0.2], [x + d[0] * l * 0.6, y + 0.62, d[1] * l * 0.6], [x + d[0] * l, y + 0.03, d[1] * l], 'body'); }
  } }));
}

/** F: the Hegemony's own stalker with a square jet pack bolted to each flank and two more under its stern. */
function leaper(k, mark) {
  stalker(k, 'hegemony', 'tank');
  const b = bench(k, 'hegemony'), { box, bl, vent, rod, drum, hose } = b;
  const nozzle = ([x, y, z], r) => b.move([x, y + 1.6 * r, z], (s) => ({ turn: [s.gimbal ?? 0, 0, 0] }), (id) => {
    drum([x, 0], [[y + 0.9 * r, 0.001, 0.001, 'fire', 0.9], [y + 0.9 * r, 0.6 * r, 0.6 * r, 'fire', 0.5], [y, 0.88 * r, 0.88 * r, 'soot'], [y, 1.06 * r, 1.06 * r, 'accent'], [y + 0.3 * r, 1.06 * r, 1.06 * r, 'metal'], [y + 1.0 * r, 0.8 * r, 0.8 * r, 'dark'], [y + 1.8 * r, 0.7 * r, 0.7 * r, 'dark'], [y + 1.85 * r, 0.001, 0.001, 'dark']], { ring: 'square', seg: 12, both: true, stand: [0, z] });
    for (const s of [1, -1]) mark('jets', id, [s * x, y, z], r, s < 0);
  });
  nozzle([3.5, 2.5, 0], 0.95); box([1.9, 2.5, 2.2], [3.5, 5.1, 0], { cut: 0.3, paint: 'patch' }); box([1.3, 0.5, 1.6], [3.5, 6.4, 0], { cut: 0.14, paint: 'accent' }); vent([1.2, 0.9], [4.47, 5.2, 0], { rot: [0, -Math.PI / 2, 0], slats: 3 }); rod([1.6, 5.0, 0], [2.8, 5.0, 0], 0.5, { both: true, seg: 8, paint: 'dark' });
  nozzle([1.15, 2.7, 5.7], 0.85); box([1.7, 2.1, 1.7], [1.15, 5.0, 5.6], { cut: 0.26, paint: 'patch' }); bl([1.1, 0.3, 0.5], [1.15, 5.5, 6.4], { paint: 'accent' });
  b.detail(() => hose([[2.4, 5.9, 0.8], [2.2, 5.9, 2.6], [1.6, 5.6, 4.6]], 0.16, { paint: 'metal' }));
  for (const [id, s] of [[14, 1], [15, -1]]) mark('guns', id, [s * 2.75, 8.0, -8.6]);
}

export const COILS = { G: 5, H: 4, J: 3, F: 0 };
/** Walker `way` drawn into kit `k`; `mark(what, part, at, size, left)` is told where each gun's and each jet's mouth is. */
export function walker(k, way, mark = () => {}) { if (way === 'F') leaper(k, mark); else ({ G: tripod, H: strider, J: runner })[way](bench(k, 'compact'), mark); }
