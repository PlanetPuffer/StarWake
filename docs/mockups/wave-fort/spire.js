// THE SPIRE: a tall wedge-shaped mast with a sharp prow, six sound satellites on folding arms at six heights and on
// different sides, a heavy foot with one long solar wing, and a command head off centre.
import { loft, plating, panel, lights, upright, lerp, skinned, truss, solar, tank, antenna, gunBlock, slabOn, crystal } from './common.js';
import { board } from './board.js';

export const HEIGHTS = [-12.4, -6.4, -0.4, 5.6, 11.6, 17.6];
const SIDE = [1, -1, -1, 1, -1, 1];
const REACH = [7.2, 6.6, 5.9, 6.5, 5.3, 5.6];
const SAT = 1.22; // how big a satellite is beside the mast

/** A satellite, singing toward -z: `open`, its two panels swung out on their booms; else laid back along its body. */
export function satellite(k, open = true) {
  // The body: an angular hull drawn to a stern.
  const hex = (w, h, z) => [z, [[0, h * 1.15], [w, h * 0.4], [w * 0.8, -h * 0.75], [0, -h], [-w * 0.8, -h * 0.75], [-w, h * 0.4]]];
  const H = loft(k, [hex(0.8, 0.9, 0.35), hex(1.35, 1.35, 1.0), hex(1.2, 1.2, 2.5), hex(0.6, 0.65, 3.7)], { paint: () => 'patch' });
  for (let j = 0; j < 6; j++) plating(k, H, j, [1.05, 3.6], { across: 1, long: 0.95, salt: j, rise: 0.09, paint: j === 0 || j === 5 ? 'accent' : 'body', other: 'flesh', cut: 0.04 });
  board(k, [0, 0, -0.1], 1);
  for (const x of [-0.5, 0.5]) {
    k.box([0.5, 0.5, 0.7], [x, -0.25, 3.8], { paint: 'dark', both: false });
    k.box([0.32, 0.32, 0.2], [x, -0.25, 4.2], { paint: 'lamp', both: false, cut: 0 });
  }
  antenna(k, [0.3, 1.2, 2.2], [0.9, 3.6, 3.4], { r: 0.08, wide: 0.45, bars: 2 });
  k.box([0.6, 0.45, 1.0], [-0.35, 1.45, 1.7], { paint: 'dark', both: false });
  for (const x of [1, -1]) {
    k.box([0.5, 0.9, 0.9], [x * 1.35, 0, 1.9], { paint: 'dark', both: false });
    if (open) {
      truss(k, [x * 1.3, 0, 1.9], [x * 3.5, 0, 2.3], 0.4, { r: 0.08 });
      // Swept back, so a satellite looks like an arrow from above.
      const u = [0.93, 0, x * 0.36], o = x > 0 ? [3.5, -1.55, 2.3] : [-3.5 - 2.9 * u[0], -1.55, 2.3 - 2.9 * u[2]];
      solar(k, o, u, [0, 1, 0], 2.9, 3.1, 3, 2, { salt: x });
    } else {
      solar(k, x > 0 ? [1.68, -1.25, 3.9] : [-1.68, -1.25, 1.0], [0, 0, x > 0 ? -1 : 1], [0, 1, 0], 2.9, 2.5, 3, 2, { salt: x });
      k.rod([x * 1.4, 0, 2.6], [x * 1.7, 0, 2.6], 0.2, { seg: 5, paint: 'metal' });
    }
  }
}

/** The mast's half width, prow and back at height y: tapering, and leaning a little to one side. */
const width = (y) => lerp(3.3, 1.7, (y + 16) / 36), prow = (y) => lerp(3.9, 2.3, (y + 16) / 36), lean = (y) => (y > 2 ? -0.03 * (y - 2) : 0);
/** Its section, as `upright` reads it: y the way of the prow. */
const wedge = (y, s = 1) => { const w = width(y) * s, F = prow(y) * s, o = lean(y); return [[o + 0.25, F], [o + w, F * 0.12], [o + w * 0.62, -2.2 * s], [o - w * 0.7, -2.0 * s], [o - w * 0.9, F * 0.02]]; };

/** One armoured storey of the mast from `a` to `b`, its ends drawn in. */
function storey(k, a, b, i) {
  upright(k, () => {
    const S = loft(k, [[a, wedge(a, 0.7)], [a + 0.7, wedge(a + 0.7)], [b - 0.7, wedge(b - 0.7)], [b, wedge(b, 0.66)]], { paint: () => 'dark' });
    for (let j = 0; j < 5; j++) plating(k, S, j, [a + 0.75, b - 0.75], { across: j === 2 ? 2 : 1, long: 1.7, salt: i * 5 + j, rise: 0.14, paint: 'patch', other: 'body', odd: 0.25, cut: 0.05 });
    // A rib down the prow, and hatches and boxes on the front faces.
    k.rod([lean(a) + 0.25, -prow(a + 0.7) - 0.12, a + 0.7], [lean(b) + 0.25, -prow(b - 0.7) - 0.12, b - 0.7], 0.2, { seg: 4, paint: 'body' });
    for (let y = a + 1.6, n = i; y < b - 2.4; y += 2.3, n++) for (const j of [0, 4]) {
      const u = (n + j) % 3 === 0 ? [0.12, 0.45] : [0.55, 0.86];
      panel(k, S, j, [y, y + 0.9], u, { rise: 0.34, paint: (n + j) % 2 ? 'dark' : 'body', cut: 0.04 });
    }
    for (const j of [0, 4]) panel(k, S, j, [b - 1.25, b - 0.95], [0.05, 0.95], { rise: 0.24, paint: 'accent' });
    lights(k, S, i % 2 ? 0 : 4, 0.5, [a + 1.2, b - 2.0], { gap: 0.42, on: 0.55, salt: i, off: 0.2, tall: 0.12, wide: 0.16 });
  });
}

/** What shows in the gaps: tanks lying across the lattice, braces, and a gun on a sponson. */
function waists(k) {
  for (const [y, x0, x1] of [[-3.8, -3.4, 2.6], [11.4, -2.2, 3.0]]) {
    tank(k, [x0, y, -0.9], [x1, y, -0.9], 0.85, 'flesh');
    for (const x of [x0 + 1, x1 - 1]) k.box([0.45, 1.9, 1.9], [x, y, -0.7], { paint: 'dark', both: false, cut: 0 });
    tank(k, [x1 * 0.7, y - 1.4, 1.5], [x1 * 0.7, y + 1.4, 1.5], 0.6, 'body');
  }
  // Two long stays from the keep to the first length, and from the second to the head.
  k.rod([-4.4, -16.4, 1.6], [-1.6, -5.6, 1.0], 0.2, { seg: 4, paint: 'dark' });
  k.rod([3.6, -16.4, 1.6], [1.6, -8.0, 1.0], 0.2, { seg: 4, paint: 'dark' });
  k.rod([2.8, 11.4, 1.4], [0.4, 21.4, 0.6], 0.18, { seg: 4, paint: 'dark' });
}

/** The arm that carries satellite `i`: a shoulder on the mast, two heavy limbs with their rams, and a claw; `full`: it holds one. */
function arm(k, i, full) {
  const y = HEIGHTS[i], x = SIDE[i], w = width(y) * 0.8, out = REACH[i];
  const shoulder = [lean(y) + x * w, y - 1.6, 0.6], elbow = [x * (out * 0.72), y - 2.3, 3.6];
  const wrist = full ? [x * out, y - 0.1, 2.9] : [x * (out + 0.8), y - 0.6, 0.4];
  k.box([1.3, 1.7, 1.8], shoulder, { paint: 'dark', both: false });
  const limb = (a, b, r) => {
    const at = (t) => a.map((v, j) => lerp(v, b[j], t));
    k.rod(a, b, r, { r1: r * 0.8, seg: 4, paint: 'body' });
    k.rod(at(0.15), at(0.5), r * 1.35, { seg: 4, paint: 'patch' });
    k.rod([a[0], a[1] + 0.75, a[2]], at(0.62), r * 0.35, { seg: 5, paint: 'metal' });
  };
  limb(shoulder, elbow, 0.42);
  limb(elbow, wrist, 0.36);
  for (const [p, q] of [[shoulder, 0.62], [elbow, 0.55], [wrist, 0.45]]) k.rod([p[0], p[1] - q, p[2]], [p[0], p[1] + q, p[2]], q * 0.8, { seg: 6, paint: 'metal' });
  if (!full) for (const s of [1, -1]) {
    const knee = [wrist[0] + x * 0.4, wrist[1] + s * 1.3, wrist[2] - 0.8], tip = [wrist[0] - x * 0.1, wrist[1] + s * 1.0, wrist[2] - 2.0];
    k.rod(wrist, knee, 0.24, { seg: 4, paint: 'accent' });
    k.rod(knee, tip, 0.2, { r1: 0.07, seg: 4, paint: 'accent' });
  }
}

/** The foot: a broad wedge keep, faceted tanks on its back and flanks, gun blocks, the one long wing, and a keel blade under. */
function foot(k) {
  const plan = (w, F, B) => [[0.3, F], [w, F * 0.2], [w * 0.75, -B], [-w * 0.8, -B], [-w * 0.95, F * 0.1]];
  upright(k, () => {
    const S = loft(k, [[-23.2, plan(2.4, 2.6, 1.6)], [-21.6, plan(4.6, 5.0, 3.0)], [-18.6, plan(4.8, 5.2, 3.0)], [-17.4, plan(3.6, 4.2, 2.4)], [-16.0, plan(3.2, 3.6, 2.2)]], { paint: () => 'dark' });
    for (let j = 0; j < 5; j++) { plating(k, S, j, [-21.5, -18.7], { across: 2, long: 1.6, salt: j + 40, rise: 0.17, paint: 'patch', other: 'body', cut: 0.06 }); plating(k, S, j, [-18.45, -17.5], { across: 1, long: 3, salt: j, rise: 0.08, paint: 'body' }); }
    for (const j of [0, 4]) { lights(k, S, j, 0.5, [-21.0, -19.2], { gap: 0.4, on: 0.6, salt: j + 7, off: 0.22, tall: 0.14, wide: 0.18 }); panel(k, S, j, [-17.3, -16.2], [0.1, 0.9], { rise: 0.14, paint: 'accent' }); }
  });
  for (const [x, z] of [[-4.9, 1.6], [-3.3, 3.5], [-1.1, 3.9], [1.1, 3.9], [3.2, 3.3]]) {
    tank(k, [x, -23.0, z], [x, -17.8, z], 0.98, x < -2 ? 'body' : 'flesh');
    for (const y of [-21.6, -19.0]) k.box([0.5, 0.5, 1.6], [x * 0.85, y, z - 1.1], { paint: 'dark', both: false, cut: 0 });
  }
  for (const [x, z] of [[-5.4, -0.6], [-4.7, -2.3]]) tank(k, [x, -22.6, z], [x, -19.4, z], 0.8, 'flesh');
  k.box([2.0, 0.5, 2.6], [-4.5, -21.0, -1.2], { paint: 'dark', both: false, cut: 0 });
  gunBlock(k, [-4.4, -17.6, -0.6], [-1, 0, 0], [0, 0, -1], 1.1);
  gunBlock(k, [1.9, -17.2, -2.6], [0, 1, 0], [0, 0, -1], 0.9);
  gunBlock(k, [-2.0, -22.6, -0.6], [0, -1, 0], [0, 0, -1], 1.0);
  // The wing: one side only.
  truss(k, [4.2, -19.6, 0.6], [11.0, -19.6, 0.6], 1.3, { r: 0.17 });
  truss(k, [11.0, -19.6, 0.6], [25.0, -19.6, 0.6], 0.6, { r: 0.11 });
  k.box([1.4, 2.0, 2.0], [11.0, -19.6, 0.6], { paint: 'patch', both: false });
  for (const [y, h] of [[-18.9, 5.6], [-25.7, 5.4]]) solar(k, [12.0, y, 0.6], [1, 0, 0], [0, 1, 0], 12.6, h, 6, 2, { salt: y });
  for (const x of [12.2, 18.3, 24.6]) k.rod([x, -24.8, 0.6], [x, -14.6, 0.6], 0.14, { seg: 4, paint: 'dark' });
  // The keel: a blade below, and its aerials.
  skinned(k, [[-23.0, 1.4, 2.0], [-26.4, 0.3, 0.6]].map(([y, a, b]) => [[0.3, y, -a], [0.7, y, 0.4], [0.3, y, b], [-0.1, y, 0.4]]), (j) => ['patch', 'dark', 'body', 'dark'][j]);
  antenna(k, [0.3, -26.2, -0.2], [0.6, -29.4, -1.2], { r: 0.1, wide: 0.7, bars: 2 });
  antenna(k, [-2.8, -21.8, -0.8], [-6.4, -25.8, -2.4], { r: 0.1, wide: 0.8, across: [0, 0, 1] });
}

/** The command head, off centre: a jutting wedge with a lit bridge, a sensor vane and aerials. */
function head(k) {
  const o = -1.5;
  const plan = (w, F, B) => [[o, F], [o + w, F * 0.25], [o + w * 0.7, -B], [o - w * 0.7, -B], [o - w, F * 0.15]];
  upright(k, () => {
    const S = loft(k, [[20.0, plan(1.2, 2.0, 1.0)], [21.0, plan(2.5, 4.4, 1.6)], [22.6, plan(2.5, 4.6, 1.6)], [23.6, plan(1.7, 2.4, 1.3)], [24.4, plan(1.0, 1.2, 0.9)]], { paint: () => 'patch' });
    for (let j = 0; j < 5; j++) plating(k, S, j, [21.05, 22.0], { across: 2, long: 2, salt: j + 60, rise: 0.09, paint: 'body', cut: 0.04 });
    for (const j of [0, 4]) { panel(k, S, j, [22.15, 22.55], [0.06, 0.94], { rise: 0.04, paint: 'vein' }); panel(k, S, j, [22.65, 23.1], [0.03, 0.97], { rise: 0.22, paint: 'accent' }); }
  });
  antenna(k, [o - 1.0, 23.6, 0.4], [o - 2.0, 29.6, 0.8], { r: 0.13, wide: 0.9 });
  antenna(k, [o + 0.8, 24.0, 0.2], [o + 1.2, 27.4, 0.2], { r: 0.1, wide: 0.6, bars: 2 });
  // A vane: a tall thin blade to one side.
  skinned(k, [[18.6, 0.6, 2.6], [26.4, 2.0, 2.5]].map(([y, a, b]) => [[o + 2.4, y, a], [o + 2.65, y, (a + b) / 2], [o + 2.4, y, b], [o + 2.15, y, (a + b) / 2]]), (j) => ['body', 'accent', 'patch', 'dark'][j]);
  k.rod([o + 0.8, 21.6, 1.0], [o + 2.4, 21.6, 1.7], 0.28, { seg: 4, paint: 'dark' });
  crystal(k, [o, 21.9, -4.7], 0.25, 0.5);
}

/** A thin armoured fin down its back, stepped, so the back reads apart from the front. */
function fin(k) {
  for (const [a, b, d] of [[-15.6, -7.0, 5.6], [-6.4, 2.4, 4.6], [3.2, 10.0, 3.9]]) {
    skinned(k, [[a, 1.9, d], [b, 1.6, d - 1.3]].map(([y, z0, z1]) => [[lean(y) - 0.22, y, z0], [lean(y) + 0.22, y, z0], [lean(y) + 0.14, y, z1], [lean(y) - 0.14, y, z1]]), (j) => ['dark', 'patch', 'accent', 'patch'][j]);
  }
}

// The mast's three armoured lengths, unequal and cut on the slant, with bare lattice between.
const LENGTHS = [[-15.0, -5.4, 0.22], [-2.2, 9.6, -0.3], [13.0, 19.6, 0.34]];
/** The tower, its satellites docked but those of `away` (all of them: bare). */
export function spire(k, away = []) {
  truss(k, [0, -17, 0], [-0.6, 21, 0], 1.7, { r: 0.2, bays: 24 });
  LENGTHS.forEach(([a, b, slant], i) => k.turned(([x, y, z]) => [x, y + slant * x, z], () => storey(k, a, b, i)));
  waists(k);
  fin(k);
  foot(k);
  head(k);
  HEIGHTS.forEach((y, i) => {
    const full = !away.includes(i);
    arm(k, i, full);
    if (full) k.turned(([px, py, pz]) => [px * SAT + SIDE[i] * REACH[i], py * SAT + y, pz * SAT - 1.4], () => satellite(k, false));
  });
}
