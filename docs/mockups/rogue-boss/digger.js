// 1. The mine digger: a bucket wheel excavator the gang stole and still runs. A wheel of twelve buckets held in a fork of two
// arms, stays from a tall mast that carry them, a crusher and a furnace in its house, a long tail with a counterweight that has a
// stolen turret on it, crawler tracks to climb round a rock, a slewing boom that throws the slag out, and engines of both navies.
import { figures, tinyGun } from '../../../src/gen/capitals/works.js';
import { mainGun } from '../capital-look/parts.js';
import { PAINTS, TAU, armoured, beam, cabin, cable, crosswise, cutBox, flood, hash, hazard, lampOf, lights, litter, loft, louvres, lump, mix, panel, pipes, pitched, plates, rolled, throat, truss } from './parts.js';

export const HUB = [0, -2, -32], RIM = 11.6, TIP = 16.4, BUCKETS = 12, SLAG = [-7.5, 11.2, -1], SLAG_LONG = 27;
const STEEL = [['body', 0.7], ['patch', 0.2], ['primer', 0.06], ['iron', 0.04]], PLANT = [['accent', 0.8], ['patch', 0.12], ['dark', 0.08]];
const mirrored = (half) => [...half, ...half.toReversed().map(([x, y]) => [-x, y])];
const scaled = (o, w, h = w) => o.map(([x, y]) => [x * w, y * h]);
const HOUSE = mirrored([[6, 9.6], [10.2, 6.4], [11.4, 0], [10.6, -5], [7, -9.6]]);

/** The wheel, about its own axle (x). */
function wheel(k) {
  crosswise(k, () => { // its rim: two plated hoops with a trough between, the gear it is driven by on their inside, and the hub
    for (const s of [-1, 1]) {
      const a = s * 2.7, z = (d) => a + s * d;
      const rows = [[z(-1.1), 9.6], [z(-1.1), RIM], [z(0.9), RIM - 0.3], [z(0.9), 9.4], [z(-1.1), 9.6]].map(([q, r], i) => [q, r, r, ['accent', 'accent', 'patch', 'dark', 'dark'][i]]);
      k.drum([0, 0], s > 0 ? rows : rows.toReversed().map(([q, r, w], i) => [q, r, w, ['dark', 'patch', 'accent', 'accent', 'accent'][i]]), { seg: 48, both: false });
      for (let i = 0; i < 24; i++) { const t = (i / 24) * TAU; k.turned(([x, y, q]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), q], () => { k.box([1.7, 0.9, 0.3], [0, 10.5, z(1.0)], { paint: i % 6 === 0 ? 'mark' : i % 2 ? 'soot' : 'accent', both: false, cut: 0.05 }); k.box([0.5, 0.7, 1.9], [0, 9.3, a], { paint: 'metal', both: false, cut: 0.08 }); }); }
    }
    k.drum([0, 0], [[-2, RIM - 0.9, RIM - 0.9, 'dark'], [2, RIM - 0.9, RIM - 0.9, 'dark']], { seg: 48, both: false });
    k.drum([0, 0], [[2, 9.7, 9.7, 'soot'], [-2, 9.7, 9.7, 'soot']], { seg: 48, both: false });
    k.drum([0, 0], [[-5, 0.01, 0.01, 'dark'], [-5, 2.2, 2.2, 'dark'], [-4.2, 2.6, 2.6, 'body'], [-3, 2.6, 2.6, 'metal'], [-2.6, 4, 4, 'patch'], [2.6, 4, 4, 'metal'], [3, 2.6, 2.6, 'body'], [4.2, 2.6, 2.6, 'dark'], [5, 2.2, 2.2, 'dark'], [5, 0.01, 0.01, 'dark']], { seg: 20, both: false });
  });
  for (let i = 0; i < 8; i++) pitched(k, [0, 0, 0], (i / 8) * TAU + 0.2, () => { for (const s of [-1, 1]) { k.box([1.1, 6.6, 1.9], [s * 2.4, 6.6, 0], { paint: hash(i, s) > 0.75 ? 'primer' : 'body', both: false, nose: [1, 1] }); k.box([0.4, 5.4, 0.7], [s * 3.05, 6.5, 0], { paint: 'accent', both: false }); } });
  for (let i = 0; i < BUCKETS; i++) pitched(k, [0, 0, 0], (i / BUCKETS) * TAU, () => bucket(k, i));
}
/** One bucket, out along y, cutting toward -z. */
function bucket(k, i) {
  const cup = [[1.9, RIM - 0.8], [2.7, 13.4], [1.6, 15.3], [-1.6, 16.1], [-1.75, 15.5], [1.0, 14.6], [1.8, 13.2], [1.0, RIM - 0.6]], other = hash(i, 4) > 0.82 ? 'iron' : hash(i, 4) > 0.62 ? 'primer' : 'body';
  const side = [[1.9, RIM - 0.8], [2.7, 13.4], [1.6, 15.3], [-1.6, 16.1], [-1.3, 14.2], [-0.4, RIM - 0.4]];
  crosswise(k, () => { // (its outline in z and y, its width along x)
    const h = loft(k, [[-3.9, cup], [3.9, cup]], { paint: (j) => (j < 3 ? other : j === 3 ? 'keen' : 'soot'), ends: ['dark', 'dark'] });
    panel(k, h, 1, [-3.5, 3.5], [0.15, 0.8], { rise: 0.14, paint: 'patch', cut: 0.05 });
    for (const x of [-2, 0, 2]) for (const j of [0, 1, 2]) panel(k, h, j, [x - 0.28, x + 0.28], [0.02, 0.98], { rise: 0.32, paint: 'dark', cut: 0.06 });
    for (const x of [-4.1, 3.75]) loft(k, [[x, side], [x + 0.35, side]], { paint: () => 'dark', ends: [other, other] });
  });
  for (let t = 0; t < 5; t++) k.turned(([x, y, z]) => [x + (t - 2) * 1.75, 15.9 + y * 0.94 - z * 0.34, -1.6 + z * 0.94 + y * 0.34], () => { k.box([0.95, 0.75, 1.1], [0, 0, 0.1], { paint: 'dark', both: false }); k.box([0.7, 0.55, 1.5], [0, 0.05, -1.05], { paint: 'keen', both: false, nose: [0.55, 0.1] }); });
}

function house(k) {
  const secs = [[-13, scaled(HOUSE, 0.88, 0.84)], [-8, HOUSE], [10, HOUSE], [18, scaled(HOUSE, 0.8, 0.78)]];
  const h = armoured(k, secs, { faces: [0, 2, 3, 4, 5, 6, 8, 9], across: 3, long: 3.4, of: STEEL, salt: 3, ends: [null, 'dark'], small: 0.8, rise: 0.2 });
  // Its mouth: a lipped throat with two toothed crushers in it and the fire behind them.
  const lip = scaled(HOUSE, 0.88, 0.84), inner = scaled(HOUSE, 0.72, 0.68);
  throat(k, [[-13, lip], [-13.6, scaled(HOUSE, 0.84, 0.8)], [-13.4, inner], [-6, scaled(HOUSE, 0.6, 0.56)]], (i) => (i < 2 ? 'accent' : 'soot'));
  k.box([13.6, 11, 0.6], [0, 0, -5.6], { paint: 'fire', both: false });
  for (const y of [-3.3, 3.3]) crosswise(k, () => k.turned(([a, b, c]) => [a + 10.6, b + y, c], () => {
    k.drum([0, 0], [[-6, 0.01, 0.01, 'dark'], [-6, 2, 2, 'dark'], [6, 2, 2, 'dark'], [6, 0.01, 0.01, 'dark']], { seg: 14, both: false });
    for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU + r * 0.35; k.box([0.7, 0.9, 0.9], [Math.cos(t) * 2.2, Math.sin(t) * 2.2, -5.2 + r * 1.73], { paint: i % 3 ? 'metal' : 'keen', both: false, rot: [0, 0, t] }); }
  }));
  for (const j of [1, 7]) { // the furnace: a row of tall fire doors along each flank, barred
    plates(k, h, j, [-12.6, -8], { across: 2, of: STEEL }); plates(k, h, j, [10, 17.4], { across: 2, of: STEEL, salt: 5 });
    panel(k, h, j, [-7.8, 8.8], [0.02, 0.98], { rise: 0.15, paint: 'dark' });
    for (let i = 0; i < 6; i++) { const z = -7.2 + i * 2.65; panel(k, h, j, [z, z + 2.1], [0.16, 0.86], { rise: 0.24, paint: 'lamp' }); for (let b = 0; b < 4; b++) panel(k, h, j, [z + 0.15 + b * 0.5, z + 0.4 + b * 0.5], [0.12, 0.9], { rise: 0.5, paint: 'soot' }); for (const u of [[0.06, 0.16], [0.86, 0.96]]) panel(k, h, j, [z - 0.15, z + 2.25], u, { rise: 0.6, paint: 'patch', cut: 0.08 }); panel(k, h, j, [z + 2.12, z + 2.55], [0.04, 0.98], { rise: 0.75, paint: 'body', cut: 0.1 }); }
    hazard(k, h, j, [-8.6, -7.9], [0.05, 0.95], { bar: 0.35 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // slag gates low on each flank, their doors dropped open
    const z = -5 + i * 5; k.box([0.6, 3, 3.6], [s * 9.7, -6.6, z], { paint: 'dark', both: false, rot: [0, 0, s * -0.64] }); k.box([0.5, 2.1, 2.7], [s * 9.95, -6.65, z], { paint: 'fire', both: false, rot: [0, 0, s * -0.64] }); k.box([3, 0.35, 3.1], [s * 11, -8.6, z], { paint: hash(i, s) > 0.5 ? 'accent' : 'patch', both: false, rot: [0, 0, s * -0.35] });
  }
  // Two arms that hold the wheel.
  for (const s of [-1, 1]) {
    const at = (x, w, hh, y) => cutBox(w, hh, 0.5, s * x, y);
    const a = armoured(k, [[-36, at(6.6, 1.1, 1.8, -2)], [-28, at(6.6, 1.25, 2.4, -1.9)], [-15, at(7.4, 1.6, 3.3, -0.8)], [-5, at(9.4, 2.6, 4.4, -0.2)]], { faces: [0, 2, 4, 6], across: 3, long: 3, of: PLANT, salt: s * 9, rise: 0.17, small: 0.7, ends: ['dark', 'dark'] });
    hazard(k, a, s > 0 ? 2 : 6, [-35.6, -30.6], [0.08, 0.92], { bar: 0.55, rise: 0.36 });
    crosswise(k, () => k.turned(([x, y, z]) => [x - HUB[2] * 1, y + HUB[1], z], () => k.drum([0, 0], (s > 0 ? [[6, 3, 3, 'dark'], [8.1, 3, 3, 'metal'], [8.4, 2.4, 2.4, 'accent'], [8.9, 2.2, 2.2, 'dark'], [8.9, 1.1, 1.1, 'metal'], [9.3, 0.9, 0.9, 'metal'], [9.3, 0.01, 0.01, 'metal']] : [[-9.3, 0.01, 0.01, 'metal'], [-9.3, 0.9, 0.9, 'metal'], [-8.9, 1.1, 1.1, 'dark'], [-8.9, 2.2, 2.2, 'accent'], [-8.4, 2.4, 2.4, 'metal'], [-8.1, 3, 3, 'dark'], [-6, 3, 3, 'dark']]), { seg: 18, both: false })));
    k.box([2.4, 3, 5.4], [s * 8.9, 0.6, -24.5], { paint: 'body', both: false }); k.box([2, 2.2, 1.2], [s * 9.1, 0.6, -21.4], { paint: 'metal', both: false }); // the motor that drives it
    pipes(k, [[s * 7.4, 3.4, -5], [s * 7, 2.9, -14], [s * 6.6, 1.5, -26]], 0.2, 3);
    flood(k, [s * 6.6, 1, -34.6], [0, -0.3, -1], 0.7); flood(k, [s * 8, 3.8, -12], [s * 0.3, 0.2, -1], 0.6);
  }
  k.box([3, 2.6, 3.4], [9.4, 3.4, -18.4], { paint: 'body', both: false }); k.box([2.7, 1.5, 0.3], [9.4, 3.7, -20.2], { paint: 'vein', both: false }); k.box([0.2, 1.3, 2.7], [10.95, 3.7, -18.5], { paint: 'vein', both: false }); k.box([3.6, 0.3, 4], [9.4, 4.9, -18.5], { paint: 'accent', both: false }); // the man who drives the wheel sits on its arm
}
/** Its mast, the stays that carry the arms and the tail, the tail and what weighs it down. */
function rig(k) {
  const HI = 21.5, DARK = [['body', 0.5], ['accent', 0.28], ['patch', 0.14], ['primer', 0.08]];
  for (const d of [1, -1]) { // a post over it and a post under it, each a frame of four legs: what pushes the wheel into a rock pulls on both
    for (const s of [-1, 1]) {
      for (const [z, salt] of [[-6, 1], [8, 2]]) beam(k, [s * 6.4, d * 8.4, z], [s * 2.6, d * HI, 1], 1, 1.3, { w1: 0.75, h1: 0.9, up: [0, 0, 1], salt: salt + s + d * 9, of: DARK });
      truss(k, [s * 4.9, d * 14, -3.4], [s * 4.9, d * 14, 5.2], 0.8, 0.8, 4, { r: 0.18, paint: 'patch' });
      for (const [x, z, y] of [[2, -32, 1], [2.9, -21, 2.4]]) for (const e of [0, 0.8]) k.rod([s * (x - 0.2 + e * 0.5), d * HI, 0.4], [s * (6.2 + e), d * y - 1.8 + d * 0.6, z], 0.24, { seg: 5, paint: 'dark' });
      for (const e of [0, 0.9]) { k.rod([s * (1.7 + e), d * HI, 1.4], [s * (2.8 + e), 2 + d * 3.4, 41], 0.24, { seg: 5, paint: 'dark' }); k.rod([s * (1.7 + e), d * HI, 1.4], [s * (2.8 + e), 2 + d * 3, 28], 0.2, { seg: 5, paint: 'dark' }); }
    }
    truss(k, [-4.4, d * 14, 6.4], [4.4, d * 14, 6.4], 0.9, 0.9, 5, { r: 0.18, paint: 'patch' });
    const head = armoured(k, [[-1.8, cutBox(4, 1.5, 0.4, 0, d * (HI + 0.6))], [3.2, cutBox(4, 1.5, 0.4, 0, d * (HI + 0.6))]], { faces: [0, 2, 4, 6], of: STEEL, across: 2, long: 2 });
    for (const j of [2, 6]) hazard(k, head, j, [-1.6, 3], [0.1, 0.9], { bar: 0.4 });
    for (const x of [-2.6, -0.9, 0.9, 2.6]) crosswise(k, () => k.turned(([a, b, c]) => [a - 0.6, b + d * (HI + 2.2), c + x], () => k.drum([0, 0], [[-0.4, 0.01, 0.01, 'metal'], [-0.4, 1.6, 1.6, 'metal'], [-0.1, 1.2, 1.2, 'dark'], [0.1, 1.6, 1.6, 'metal'], [0.4, 1.6, 1.6, 'metal'], [0.4, 0.01, 0.01, 'metal']], { seg: 14, both: false })));
  }
  k.rod([0, HI, 1.6], [0, HI + 9, 3], 0.2, { r1: 0.06, seg: 5, paint: 'metal' }); k.box([0.6, 0.6, 0.6], [0, HI + 9, 3], { paint: 'lamp', both: false });
  truss(k, [0, 2, 16], [0, 2, 42], 9, 6.4, 7, { r: 0.5, paint: 'patch' });
  k.box([5.6, 0.5, 26], [0, 0.4, 29], { paint: 'dark', both: false }); // the belt that runs down the tail
  for (let i = 0; i < 14; i++) lump(k, [(hash(i) - 0.5) * 3.4, 1, 18 + i * 1.7], 0.6 + hash(i, 2) * 0.6, i, i < 7 ? 'lamp' : 'patch');
  for (let i = 0; i < 5; i++) { const y = 2 + (i % 2) * 0.12, z = 41 + i * 2, t = [1.05, 1, 1.08, 0.98, 1.02][i]; armoured(k, [[z, cutBox(6.6 * t, 6 * t, 0.9, 0, y)], [z + 1.75, cutBox(6.6 * t, 6 * t, 0.9, 0, y)]], { faces: [0, 2, 4, 6], across: 3, long: 1.7, of: i === 1 ? PLANT : i === 3 ? [['primer', 0.8], ['patch', 0.2]] : STEEL, salt: i * 4, small: 0 }); }
  k.box([10.5, 8.6, 0.5], [0, 2, 51], { paint: 'patch', both: false }); figures(k, [4, 7], [-3.9, 4.7, 51.4], [1, 0, 0], [0, 1, 0], 3.4, 5.4, { paint: 'accent' });
  mainGun(k, [0, 8.4, 46], [0, 1, 0], { r: 3, yaw: 2.6, pitch: 0.2, square: true });
}
/** Crawler tracks on heavy legs, splayed low on each side: they press outward on the walls of the hole it cuts, and walk it through. */
function tracks(k) {
  const Z0 = -11, Z1 = 15, Y = -17, R = 3, W = 2.7, X = 0, flat = Z1 - Z0 - 2 * R, all = 2 * flat + TAU * R, n = 40;
  const loop = (d) => { d = ((d % all) + all) % all; if (d < flat) return [Y + R, Z0 + R + d, 0]; d -= flat; if (d < Math.PI * R) { const a = d / R; return [Y + Math.cos(a) * R, Z1 - R + Math.sin(a) * R, a]; } d -= Math.PI * R; if (d < flat) return [Y - R, Z1 - R - d, Math.PI]; d -= flat; const a = Math.PI + d / R; return [Y + Math.cos(a) * R, Z0 + R + Math.sin(a) * R, a]; };
  for (const s of [-1, 1]) rolled(k, [0, 0, 0], s * 0.95, () => {
    for (let i = 0; i < n; i++) { const [y, z, a] = loop((i / n) * all); pitched(k, [s * X, y, z], a, () => { k.box([W * 2, 0.6, all / n - 0.16], [0, 0, 0], { paint: hash(i, s) > 0.9 ? 'primer' : 'dark', both: false, cut: 0.08 }); k.box([W * 1.9, 0.6, 0.34], [0, 0.5, 0], { paint: 'metal', both: false, cut: 0.06 }); }); }
    crosswise(k, () => { for (let i = 0; i < 7; i++) { const z = Z0 + R + (i * flat) / 6, big = i % 6 === 0; k.turned(([a, b, c]) => [a - z, b + Y - (big ? 0 : 0.7), c + s * X], () => { const r = big ? R - 0.4 : 1.75; k.drum([0, 0], [[-W * 0.9, 0.01, 0.01, 'patch'], [-W * 0.9, r * 0.4, r * 0.4, 'dark'], [-W * 0.75, r * 0.8, r * 0.8, 'body'], [-W * 0.75, r, r, 'metal'], [W * 0.75, r, r, 'metal'], [W * 0.75, r * 0.8, r * 0.8, 'body'], [W * 0.9, r * 0.4, r * 0.4, 'patch'], [W * 0.9, 0.01, 0.01, 'patch']], { seg: 14, both: false }); }); } });
    armoured(k, [[Z0 + 4.4, cutBox(W + 0.5, 1.4, 0.3, s * X, Y + 1.1)], [Z1 - 4.4, cutBox(W + 0.5, 1.4, 0.3, s * X, Y + 1.1)]], { faces: [2, 6], of: PLANT, long: 3.6, across: 1 });
    for (const z of [-4, 8]) { beam(k, [0, -7, z], [0, Y + 1.8, z], 2, 1.7, { w1: 1.5, up: [0, 0, 1], of: STEEL, salt: z }); for (const e of [-1, 1]) k.rod([e * 1.6, -8, z + 2.6], [e * 1.2, Y + 1.8, z + 3.6], 0.45, { seg: 8, paint: 'metal' }); }
    hazard(k, armoured(k, [[Z0 + 1, cutBox(W + 0.7, 0.5, 0.2, 0, Y + R + 1.3)], [Z1 - 1, cutBox(W + 0.7, 0.5, 0.2, 0, Y + R + 1.3)]], { faces: [0, 2, 6], of: STEEL, across: 2, long: 3 }), 0, [Z0 + 1.4, Z0 + 5], [0.05, 0.95], { bar: 0.5 }); // a guard over its back
  });
}
/** What the gang has bolted on: cabins, stacks, guns, engines out of two navies' ships. */
function bolted(k) {
  const deck = 9.8;
  cabin(k, [4.6, 2.6, 6.6], [3.1, deck + 1.3, -7.6], { salt: 1, paint: 'body' }); cabin(k, [3.8, 2.4, 5.4], [3.4, deck + 3.9, -7.8], { salt: 2, paint: 'iron', turn: 0.08 });
  cabin(k, [3.6, 2.4, 6.4], [2.9, deck + 1.2, 0.4], { salt: 3, paint: 'primer' }); cabin(k, [3.4, 2.4, 5], [2.4, deck + 3.6, 1.2], { salt: 5, paint: 'body', turn: -0.12 });
  cabin(k, [3, 2.2, 4.4], [12.4, 3.4, -5], { salt: 8, paint: 'patch' }); cabin(k, [3, 2.2, 4.6], [12.3, 5.7, -4.6], { salt: 9, paint: 'body' });
  for (const [x, z, h, r] of [[-3.6, 8, 11, 1.25], [-1.1, 9.4, 8.6, 1.05], [-5, 11, 7, 0.9]]) { k.drum([x, -z], [[deck - 1, r * 1.5, r * 1.5, 'body'], [deck + 1, r * 1.3, r * 1.3, 'dark'], [deck + 1.2, r, r, 'patch'], [deck + h * 0.5, r * 0.94, r * 0.94, 'accent'], [deck + h * 0.56, r * 0.94, r * 0.94, 'patch'], [deck + h, r * 0.9, r * 0.9, 'dark'], [deck + h, r * 0.7, r * 0.7, 'soot'], [deck + h - 1.4, r * 0.65, r * 0.65, 'fire'], [deck + h - 1.5, 0.01, 0.01, 'fire']], { stand: [0, 0], seg: 14, both: false }); }
  tinyGun(k, [-3.4, deck + 0.4, -11], [0, 1, 0], 0.3, 1.5); tinyGun(k, [8.6, 8.2, 13], [0.4, 1, 0], -0.4, 1.2); tinyGun(k, [-8.6, 8.2, 14], [-0.4, 1, 0], 0.6, 1.2); tinyGun(k, [4.8, 5.6, 34], [0.5, 1, 0], -1.4, 1.2);
  mainGun(k, [-11.6, 1.4, -7.6], [-1, 0.35, 0], { r: 1.7, yaw: 0.1, pitch: 0.12, square: true });
  // Two engines, neither its own: a square Hegemony one to port, a round Compact one to starboard, strapped to a girder.
  const l = armoured(k, [[8, cutBox(2.6, 2.6, 0.8, -15.6, 3)], [11, cutBox(3.8, 3.8, 1, -15.6, 3)], [23, cutBox(3.8, 3.8, 1, -15.6, 3)]], { faces: [0, 2, 4, 6], of: [['primer', 0.55], ['patch', 0.35], ['dark', 0.1]], across: 2, long: 3, salt: 40 });
  louvres(k, l, 6, [13, 19], [0.2, 0.8], 7, 0.3);
  k.bell([-15.6, 3, 27], 3.5, 3.5, { ring: 'square', still: true, both: false, long: 1.3 });
  k.drum([15.6, 3], [[7, 0.01, 0.01, 'dark'], [7, 2.2, 2.2, 'iron'], [10, 3.6, 3.6, 'iron'], [15, 3.9, 3.9, 'accent'], [15.7, 3.9, 3.9, 'iron'], [21, 3.7, 3.7, 'dark'], [23, 3.2, 3.2, 'dark'], [23, 0.01, 0.01, 'dark']], { seg: 24, both: false });
  k.bell([15.6, 3, 27], 3.5, 3.5, { still: true, both: false, long: 1.3 });
  for (const s of [-1, 1]) for (const z of [12.4, 19]) { k.box([8.4, 1.6, 1.5], [s * 11.6, 3, z], { paint: 'accent', both: false }); k.drum([s * 15.6, 3], s < 0 ? [[z - 0.5, 4.5, 4.5, 'dark'], [z + 0.5, 4.5, 4.5, 'dark']] : [[z - 0.5, 4.2, 4.2, 'dark'], [z + 0.5, 4.2, 4.2, 'dark']], { ring: s < 0 ? 'square' : 'round', both: false, seg: 24 }); }
  for (const x of [-7, 7]) for (const y of [-4.6]) { k.drum([x, y], [[14, 3.4, 3.4, 'body'], [20, 3, 3, 'dark'], [20, 0.01, 0.01, 'dark']], { seg: 18, both: false }); k.bell([x, y, 22.6], 2.7, 2.7, { still: true, both: false, long: 1.2 }); }
}
/** The boom that throws the slag, drawn out along -z from its slewing ring. */
function slag(k) {
  k.drum([0, 0], [[-1.6, 3.4, 3.4, 'body'], [0, 3.2, 3.2, 'accent'], [0.5, 2.8, 2.8, 'dark'], [1, 2.6, 2.6, 'dark'], [1, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 18, both: false });
  cabin(k, [3.6, 2.4, 3.4], [0, 2.1, 1.8], { salt: 21, paint: 'body' });
  truss(k, [0, 2.2, -1], [0, 2.2, -SLAG_LONG + 3], 4, 3.2, 8, { w1: 3, h1: 2.4, r: 0.27 });
  k.box([2.7, 0.35, SLAG_LONG - 1], [0, 1.9, -SLAG_LONG / 2], { paint: 'soot', both: false }); k.box([2.1, 0.4, SLAG_LONG - 1], [0, 2.1, -SLAG_LONG / 2], { paint: 'lamp', both: false }); // the belt, and what runs molten on it
  for (let i = 0; i < 9; i++) lump(k, [(hash(i, 8) - 0.5) * 1.2, 2.4, -2.6 - i * 2.6], 0.5 + 0.4 * hash(i, 9), i + 30, 'fire');
  for (const s of [-1, 1]) { k.rod([s * 1.4, 7.6, 1.5], [s * 1.5, 3.6, -SLAG_LONG * 0.55], 0.14, { seg: 4, paint: 'dark' }); k.rod([s * 1.4, 7.6, 1.5], [s * 1.4, 3.2, -SLAG_LONG + 3.4], 0.14, { seg: 4, paint: 'dark' }); k.rod([s * 1.4, 1, 2.6], [s * 1.4, 7.8, 1.4], 0.4, { seg: 4, paint: 'accent' }); }
  const h = armoured(k, [[-SLAG_LONG - 1.6, cutBox(3.2, 1.2, 0.4, 0, 1.6)], [-SLAG_LONG + 3.4, cutBox(2.2, 1.9, 0.5, 0, 2)]], { faces: [0, 2, 4, 6], of: STEEL, across: 2, long: 2, ends: ['dark', 'dark'] }); // its spout, wide and flat
  for (let i = 0; i < 5; i++) k.box([0.85, 1.5, 0.3], [(i - 2) * 1.15, 1.6, -SLAG_LONG - 1.6], { paint: 'lamp', both: false, cut: 0 });
  hazard(k, h, 0, [-SLAG_LONG - 1.2, -SLAG_LONG + 0.6], [0.05, 0.95], { bar: 0.4 });
}

export const DIGGER = {
  name: 'the mine digger', origin: true, unit: 10, radius: 60, paints: PAINTS, travel: { spin: [0, TAU] },
  pieces: {
    body: { draw(k) { house(k); rig(k); tracks(k); bolted(k); } }, wheel: { draw: wheel, at: HUB, on: 'body' }, slag: { draw: slag, at: SLAG, on: 'body' },
    fire: { object: lampOf(0xff7a26, 26, 360, [0, 0, -16]), on: 'body' }, left: { object: lampOf(0xff7a26, 5, 260, [-16.5, -3, 0]), on: 'body' }, right: { object: lampOf(0xff7a26, 5, 260, [16.5, -3, 0]), on: 'body' },
  },
  /** `spin` the wheel's turn, `slew` and `lift` the slag boom's. */
  pose({ spin = 0, slew = 1.05, lift = 0.16 }, p) { p.wheel.rotation.x = spin; p.slag.rotation.set(lift, slew, 0, 'YXZ'); },
};
