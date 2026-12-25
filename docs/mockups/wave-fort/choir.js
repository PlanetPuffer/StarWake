// THE CHOIR: a broad many-sided fort on a docking spine, three notched bays in its rim, and in each a small satellite.
import { TAU, DEG, loft, stood, upright, armoured, truss, solar, tank, antenna, dishlet, collar, gunBlock, skinned, poly } from './common.js';

const CRADLES = [90, 210, 330].map((d) => d * DEG);
const about = (a, r, y = 0) => [Math.cos(a) * r, y, -Math.sin(a) * r];
/** The deck's plan, notched where each satellite lies: [x, y] of loft-space (y is aft-to-fore). */
const notched = (r) => CRADLES.flatMap((a) => [[-52, 1], [-24, 1], [-17, 0.76], [17, 0.76], [24, 1], [52, 1]].map(([d, s]) => [Math.cos(a + d * DEG) * r * s, Math.sin(a + d * DEG) * r * s]));
const round = (n) => (r) => poly(n, r);

/** A satellite, `s` units, looking -z: a hexagonal body, an eight-petal dish with its horn, two panels, a motor. */
export function satellite(k) {
  armoured(k, [[-0.3, 0.7, 'dark'], [0, 1.25, 'patch'], [1.7, 1.25, 'dark'], [2.3, 0.75]], { outline: round(6), long: 0.9, plate: 0.07 });
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8), R = [Math.cos(a), Math.sin(a)], T = [-Math.sin(a), Math.cos(a)];
    const at = (r, t, n) => [R[0] * r + T[0] * t, R[1] * r + T[1] * t, -(0.085 * r * r) + 0.1 - n];
    const rows = [[0.75, 0.24], [1.7, 0.6], [2.7, 0.95], [3.35, 0.72]];
    skinned(k, rows.map(([r, w]) => [at(r, -w, 0.1), at(r, w, 0.1), at(r, w, -0.16), at(r, -w, -0.16)]), (j) => ['patch', 'dark', 'body', 'dark'][j]);
    skinned(k, [[2.95, 0.8], [3.25, 0.66]].map(([r, w]) => [at(r, -w * 0.8, 0.2), at(r, w * 0.8, 0.2), at(r, w * 0.8, 0.06), at(r, -w * 0.8, 0.06)]), () => 'accent', ['accent', 'accent']);
    skinned(k, [[1.7, 0.45], [1.95, 0.52]].map(([r, w]) => [at(r, -w, 0.22), at(r, w, 0.22), at(r, w, 0.05), at(r, -w, 0.05)]), () => 'flesh', ['flesh', 'flesh']);
  }
  k.drum([0, 0], [[-1.9, 0.01, 0.01, 'soot'], [-1.8, 0.3, 0.3, 'body'], [-1.45, 0.42, 0.42, 'accent'], [-1.2, 0.3, 0.3, 'dark'], [-0.9, 0.62, 0.62, 'body'], [-0.7, 0.62, 0.62, 'lamp'], [-0.68, 0.01, 0.01, 'lamp']], { seg: 10, both: false });
  k.rod([0, 0, -1.3], [0, 0, 0], 0.13, { seg: 6, paint: 'metal' });
  for (let i = 0; i < 3; i++) { const a = i * (TAU / 3) + Math.PI / 2; k.rod([Math.cos(a) * 1.9, Math.sin(a) * 1.9, -0.25], [Math.cos(a) * 0.3, Math.sin(a) * 0.3, -1.5], 0.09, { seg: 5, paint: 'metal' }); }
  for (const x of [1, -1]) {
    truss(k, [x * 1.0, 0, 1.35], [x * 3.7, 0, 1.35], 0.42, { r: 0.08 });
    solar(k, [x > 0 ? 3.75 : -6.55, -1.9, 1.35], [1, 0, 0], [0, 1, 0], 2.8, 3.8, 2, 3, { salt: x });
    k.rod([x * 3.6, 0, 1.35], [x * 3.85, 0, 1.35], 0.26, { seg: 6, paint: 'dark' });
  }
  k.bell([0, 0, 3.15], 0.72, 0.72, { seg: 12, still: true, both: false });
  antenna(k, [0, 1.0, 1.5], [0, 3.1, 2.0], { r: 0.07, wide: 0.45, bars: 2 });
}

/** A cradle at angle `a` of the rim: a boom out of the bay, a saddle and two arms that hold a satellite by its body; `full`: one lies in it. */
function cradle(k, a, full) {
  const R = [Math.cos(a), 0, -Math.sin(a)], T = [-Math.sin(a), 0, -Math.cos(a)];
  const at = (r, t, y) => [R[0] * r + T[0] * t, y, R[2] * r + T[2] * t];
  truss(k, at(9.5, 0, -0.4), at(16.6, 0, -0.4), 1.5, { r: 0.17 });
  // The saddle under it, and an arm up each side of its body.
  stood(k, at(17.2, 0, -0.35), [0, 1, 0], R, 1, () => {
    k.box([3.6, 0.7, 2.6], [0, 0, 0], { paint: 'patch', both: false });
    k.box([2.2, 0.25, 1.8], [0, 0.45, 0], { paint: 'accent', both: false });
  });
  for (const s of [1, -1]) {
    const bend = full ? [1.95, 1.55] : [2.5, 2.3], tip = full ? [1.4, 3.05] : [2.4, 3.9];
    const p0 = at(17.2, s * 1.55, -0.2), p1 = at(17.2, s * bend[0], bend[1]), p2 = at(17.2, s * tip[0], tip[1]);
    k.rod(p0, p1, 0.36, { r1: 0.26, seg: 7, paint: 'body' });
    k.rod(p1, p2, 0.25, { r1: 0.18, seg: 7, paint: 'patch' });
    for (const [p, r] of [[p0, 0.45], [p1, 0.36]]) k.rod(p.map((v, i) => v - R[i] * 0.4), p.map((v, i) => v + R[i] * 0.4), r, { seg: 8, paint: 'dark' });
    k.box([0.55, 0.32, 1.1], p2, { rot: [0, a - Math.PI / 2, 0], paint: 'dark', both: false, cut: 0.05 });
    k.rod(at(13.2, s * 0.8, 0.5), at(17.0, s * bend[0] * 0.95, bend[1] * 0.75), 0.15, { seg: 5, paint: 'metal' });
  }
  if (full) stood(k, at(17.2, 0, 1.75), [0, 1, 0], R, 1, () => satellite(k));
}

/** The deck: stacked tiers over and under, its bays, its citadel. */
function deck(k) {
  upright(k, () => {
    const S = armoured(k, [[-3.0, 9.4, 'dark'], [-2.4, 13.4, 'patch'], [-0.9, 14.8, 'dark'], [-0.45, 13.6, 'soot'], [0.2, 14.8, 'dark'], [0.6, 14.8, 'patch'], [2.0, 14.0, 'dark'], [2.3, 12.2]], { outline: notched, across: 1, long: 2.0, plate: 0.12, salt: 4 });
    armoured(k, [[2.2, 10.6, 'dark'], [2.5, 10.6, 'patch'], [3.4, 9.6, 'dark'], [3.7, 8.2]], { outline: round(12), long: 1.4, salt: 9 });
    armoured(k, [[3.6, 6.0, 'dark'], [3.9, 6.3, 'patch'], [5.4, 5.6, 'dark'], [5.7, 4.2, 'soot'], [6.3, 4.2, 'patch'], [6.6, 4.4, 'body'], [7.9, 3.4, 'dark'], [8.2, 2.6]], { outline: round(8), long: 1.2, salt: 13 });
    armoured(k, [[-5.0, 3.6, 'dark'], [-4.6, 7.0, 'patch'], [-3.5, 7.8, 'dark'], [-2.9, 7.8]], { outline: round(8), long: 1.3, salt: 17 });
  });
  // Buttresses on the corners between the bays, a gun block on each and lit ports along the walls.
  for (const c of CRADLES) {
    const a = c + 60 * DEG;
    for (const d of [-13, 13]) {
      gunBlock(k, about(a + d * DEG, 12.0, 2.45), [0, 1, 0], about(a + d * DEG, 1), 1.2);
      for (let j = 0; j < 3; j++) k.box([0.24, 0.12, 0.1], about(a + (d + (j - 1) * 3.4) * DEG, 14.25, 1.3), { paint: 'vein', both: false, cut: 0, rot: [0, a + d * DEG - Math.PI / 2, 0] });
    }
    k.box([3.0, 4.6, 1.3], about(a, 13.9, -0.4), { paint: 'patch', rot: [0, a - Math.PI / 2, 0], both: false, cut: 0.5 });
    collar(k, about(a, 14.4, -0.4), about(a, 1), 1.4, [0, 1, 0]);
    // A solar paddle under, on its boom.
    truss(k, about(a, 6.0, -3.9), about(a, 17.4, -3.9), 0.75, { r: 0.12 });
    const R = about(a, 1), T = [-Math.sin(a), 0, -Math.cos(a)];
    for (const s of [1, -1]) {
      const near = about(a, 15.0, -3.9).map((v, i) => v + T[i] * s * 0.7);
      solar(k, near, s > 0 ? T : R, s > 0 ? R : T, s > 0 ? 3.0 : 7.0, s > 0 ? 7.0 : 3.0, s > 0 ? 2 : 4, s > 0 ? 4 : 2, { salt: a * 3 + s });
      k.rod(about(a, 17.2, -3.9), about(a, 17.2, -3.9).map((v, i) => v + T[i] * s * 0.9), 0.14, { seg: 5, paint: 'dark' });
    }
    // Tanks on the upper tier and radiator slats.
    for (const d of [-9, 9]) tank(k, about(a + d * DEG, 6.3, 4.45), about(a + d * DEG, 10.0, 3.9), 0.72, d > 0 ? 'flesh' : 'body');
  }
  for (const c of CRADLES) for (const d of [-7, 0, 7]) k.box([0.45, 0.5, 2.8], about(c + d * DEG, 8.4, 3.75), { paint: d ? 'patch' : 'accent', rot: [0, c + d * DEG - Math.PI / 2, 0], both: false, cut: 0.08 });
}

/** The spine that goes through it: collars to dock at over and under, tanks slung round it below, aerials and dishes above. */
function spine(k) {
  upright(k, () => k.drum([0, 0], [[-12.9, 0.9, 0.9, 'patch'], [-10.6, 0.9, 0.9, 'dark'], [-10.6, 1.35, 1.35, 'body'], [-10.0, 1.35, 1.35, 'dark'], [-10.0, 0.9, 0.9, 'patch'], [-7.0, 0.9, 0.9, 'dark'], [-7.0, 1.4, 1.4, 'metal'], [-6.6, 1.4, 1.4, 'dark'], [-6.6, 1.0, 1.0, 'patch'], [-4.8, 1.0, 1.0, 'patch'], [8.0, 1.6, 1.6, 'body'], [10.4, 1.6, 1.6, 'accent'], [10.9, 0.9, 0.9, 'dark'], [12.7, 0.9, 0.9, 'patch']], { seg: 12, both: false }));
  for (let i = 0; i < 6; i++) {
    const a = i * (TAU / 6);
    tank(k, about(a, 2.75, -9.8), about(a, 2.75, -4.7), 1.15, i % 2 ? 'flesh' : 'body');
    k.rod(about(a, 0.7, -8.6), about(a, 2.0, -8.6), 0.3, { seg: 6, paint: 'dark' });
    k.rod(about(a, 2.75, -9.8), about(a, 1.1, -11.2), 0.13, { seg: 5, paint: 'metal' });
  }
  collar(k, [0, -12.5, 0], [0, -1, 0], 2.2);
  collar(k, [0, 12.2, 0], [0, 1, 0], 2.0);
  for (const [a, h, y] of [[30, 6.6, 8.0], [150, 8.2, 8.0], [270, 5.4, 8.0]]) {
    k.rod(about(a * DEG, 1.2, y - 0.6), about(a * DEG, 3.4, y), 0.3, { seg: 6, paint: 'dark' });
    antenna(k, about(a * DEG, 3.4, y - 0.1), about(a * DEG, 3.9, y + h), { r: 0.13, wide: 0.9, bars: 3 });
  }
  for (const [a, r] of [[90, 1.7], [210, 1.25], [330, 1.25]]) dishlet(k, about(a * DEG, 4.3, 6.4), [Math.cos(a * DEG) * 0.7, 1, -Math.sin(a * DEG) * 0.7], r);
}

export function choir(k, full) {
  deck(k);
  spine(k);
  for (const a of CRADLES) cradle(k, a, full);
}
