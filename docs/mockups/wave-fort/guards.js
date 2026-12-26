// The Organ's two guards, each its child: its armour, its green edges, its diamond. THE FORK is light and quick, a tall
// dart with two tuning-fork prongs; THE ANVIL is heavy and slow, low and flat under, a turret under its belly. Drawn
// about twelve units big. `RING` are the edges that shimmer when a blast of sound passes over one.
import { skinned, slabOn, crystal, v3 } from './common.js';
import { board } from './board.js';

const { add, sub, mul, cross, unit } = v3;
const mid = (l) => mul(l.reduce(add, [0, 0, 0]), 1 / l.length);

/**
 * A faceted solid through `loops` with a raised plate on every face, inset from its edges so a dark seam runs round it;
 * on some a hatch, vent slats or a lit port. `trim(edge, row)`: a green bead along that edge.
 */
function shell(k, loops, { salt = 0, rise = 0.1, trim = () => false } = {}) {
  skinned(k, loops, () => 'dark', ['patch', 'patch']);
  const inside = mid(loops.flat()), n = loops[0].length;
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < n; j++) {
    let q = [loops[i][j], loops[i][(j + 1) % n], loops[i + 1][(j + 1) % n], loops[i + 1][j]];
    if (trim(j, i)) k.rod(q[0], q[3], 0.13, { seg: 4, paint: 'accent' });
    if (cross(sub(q[2], q[0]), sub(q[3], q[1])).reduce((s, x, a) => s + x * (mid(q)[a] - inside[a]), 0) < 0) q = [q[1], q[0], q[3], q[2]];
    const wide = Math.hypot(...sub(mid([q[1], q[2]]), mid([q[0], q[3]]))), high = Math.hypot(...sub(mid([q[2], q[3]]), mid([q[0], q[1]])));
    if (wide < 0.45 || high < 0.45) continue;
    const gu = 0.07 / wide, gv = 0.07 / high, h = (salt + i * 5 + j * 3) % 7;
    slabOn(k, q, [gu, 1 - gu], [gv, 1 - gv], (salt + i + j * 2) % 5 === 0 ? 'patch' : 'body', rise, 0.02);
    if (wide < 1 || high < 1) continue;
    if (h === 1) { slabOn(k, q, [0.22, 0.6], [0.3, 0.68], 'dark', rise + 0.05); slabOn(k, q, [0.26, 0.56], [0.35, 0.63], 'patch', rise + 0.09); }
    else if (h === 3) for (let s = 0; s < 3; s++) slabOn(k, q, [0.2, 0.8], [0.26 + s * 0.18, 0.35 + s * 0.18], 'soot', rise + 0.03);
    else if (h === 5) for (let s = 0; s < 3; s++) slabOn(k, q, [0.25 + s * 0.2, 0.37 + s * 0.2], [0.6, 0.72], 'vein', rise + 0.03);
    else if (h === 6) { const a = unit(sub(q[3], q[0])); k.rod(add(mid([q[0], q[1]]), mul(a, 0.15)), sub(mid([q[2], q[3]]), mul(a, 0.15)), 0.09, { seg: 4, paint: 'metal' }); }
  }
}

/** A nozzle from `at` aft along +z, lit inside. */
function nozzle(k, [x, y, z], r) {
  k.rod([x, y, z], [x, y, z + r * 1.6], r * 0.7, { r1: r, seg: 8, paint: 'dark' });
  k.rod([x, y, z + r * 1.45], [x, y, z + r * 2], r * 0.55, { seg: 8, paint: 'lamp' });
  k.rod([x, y, z + r * 0.8], [x, y, z + r * 1.05], r * 1.05, { seg: 8, paint: 'metal' });
}

/** A six-cornered section of the Fork's spindle at height y: its half width, how far its ridge stands before and behind. */
const spindle = (y, w, f, b, z = 0) => [[0, y, z - f], [w, y, z - f * 0.3], [w * 0.8, y, z + b * 0.6], [0, y, z + b], [-w * 0.8, y, z + b * 0.6], [-w, y, z - f * 0.3]];

/** THE FORK: a slim upright spindle drawn to a point below, two long prongs raked forward above it, swept fins aft. */
export function fork(k) {
  shell(k, [spindle(-6.4, 0.06, 0.06, 0.06, -0.5), spindle(-3.6, 0.7, 1.0, 0.7, -0.15), spindle(-1.2, 1.35, 1.75, 1.15), spindle(0.5, 1.5, 1.45, 1.25), spindle(1.6, 0.85, 0.8, 0.8)], { salt: 2, trim: (j) => j === 0 });
  for (const s of [-1, 1]) {
    // A prong: a blade that leaves the shoulder, stands out, and runs up and a little forward to a point.
    const blade = (y, x, w, d, z) => [[s * (x - w), y, z], [s * (x - w * 0.2), y, z - d], [s * (x + w), y, z - d * 0.3], [s * (x + w * 0.4), y, z + d * 0.9], [s * (x - w * 0.6), y, z + d * 0.5]];
    shell(k, [blade(0.1, 0.9, 0.55, 0.9, 0.2), blade(1.9, 1.75, 0.5, 0.85, 0), blade(4.4, 1.65, 0.36, 0.62, -0.35), blade(6.8, 1.45, 0.26, 0.46, -0.8), blade(8.4, 1.15, 0.03, 0.05, -1.3)], { salt: 4 + s, rise: 0.07, trim: (j) => j === 0 || j === 2 });
    // The reeds on a prong's inner face.
    for (const y of [2.8, 3.7, 4.6, 5.5]) k.rod([s * 1.25, y, -0.9 - y * 0.06], [s * 1.25, y, 0.3], 0.09, { seg: 4, paint: 'flesh' });
    // Swept fins, up and aft, and down and aft: the dart.
    for (const [y0, y1, y2, x, z2] of [[0.2, -1.1, 2.5, 3.1, 4.2], [-1.3, -2.4, -4.4, 2.3, 3.4]]) {
      skinned(k, [-0.09, 0.09].map((t) => [[s * 1.05, y0, 0.2 + t], [s * x, y2, z2 + t], [s * x * 0.93, y2 - (y2 > y1 ? 0.6 : -0.6), z2 + 0.2 + t], [s * 0.95, y1, 1.0 + t]]), (j) => (j === 0 ? 'accent' : 'patch'), ['body', 'body']);
      k.rod([s * 1.0, y0, 0.2], [s * x, y2, z2], 0.11, { seg: 4, paint: 'accent' });
    }
    k.box([0.55, 1.5, 0.8], [s * 1.2, -0.6, 0.9], { paint: 'dark', both: false });
    nozzle(k, [s * 1.2, -0.1, 1.2], 0.36);
    nozzle(k, [s * 1.2, -1.05, 1.2], 0.36);
  }
  // The emitter between the prongs: a long diamond on a stalk in a light frame.
  k.rod([0, 1.4, 0], [0, 3.1, -0.3], 0.22, { seg: 6, paint: 'metal' });
  crystal(k, [0, 3.7, -0.5], 0.8, 0.95, 'lamp');
  for (const s of [-1, 1]) for (const [a, b] of [[[0, 2.5, -0.2], [s * 1.05, 3.7, -0.45]], [[s * 1.05, 3.7, -0.45], [0, 5.0, -0.65]]]) k.rod(a, b, 0.1, { seg: 4, paint: 'accent' });
  for (const s of [-1, 1]) k.rod([s * 1.05, 3.7, -0.45], [s * 1.4, 3.7, -0.4], 0.12, { seg: 4, paint: 'metal' });
  // The eye, and the gun low down under the chin.
  skinned(k, [[[-0.5, 0.55, -1.62], [0.5, 0.55, -1.62], [0.3, 0.1, -1.95], [-0.3, 0.1, -1.95]], [[-0.45, 0.5, -1.2], [0.45, 0.5, -1.2], [0.3, 0.1, -1.3], [-0.3, 0.1, -1.3]]], () => 'dark', ['glass', 'dark']);
  k.rod([-0.3, 0.3, -1.88], [0.3, 0.3, -1.88], 0.09, { seg: 4, paint: 'vein' });
  shell(k, [[[-0.45, -2.4, -1.0], [0.45, -2.4, -1.0], [0.45, -3.2, -1.0], [-0.45, -3.2, -1.0]], [[-0.3, -2.55, -2.3], [0.3, -2.55, -2.3], [0.3, -3.05, -2.3], [-0.3, -3.05, -2.3]]], { salt: 1, rise: 0.05 });
  k.rod([0, -2.8, -0.2], [0, -2.8, -1.1], 0.4, { seg: 6, paint: 'metal' });
  for (const x of [-0.17, 0.17]) { k.rod([x, -2.8, -2.2], [x, -2.8, -4.2], 0.1, { seg: 6, paint: 'metal' }); k.rod([x, -2.8, -4.0], [x, -2.8, -4.35], 0.15, { seg: 6, paint: 'dark' }); }
}

/** A section of the Anvil at z: flat under (`w` its half width there), chamfered up to a narrower deck `top` high. */
const wedge = (z, w, top, deck = 0.45) => [[-w * 0.82, -1.1, z], [w * 0.82, -1.1, z], [w, -0.35, z], [w * deck, top, z], [-w * deck, top, z], [-w, -0.35, z]];
/** Its hull, nose to stern: a blunt chisel forward, rising and broadening aft to the engines. */
const HULL = [wedge(-8.4, 0.75, -0.25), wedge(-5.2, 1.75, 0.55), wedge(-1, 2.9, 1.35), wedge(3, 3.7, 2.0), wedge(5.4, 3.5, 1.85, 0.5)];
/** Its flank nozzles: they fire as it brakes and slides. */
export const ANVIL_JETS = [-1, 1].flatMap((s) => [{ at: [s * 2.85, -0.2, -2.6], dir: [s * 0.8, 0, -0.6], size: 0.6 }, { at: [s * 4.95, -0.2, 2.2], dir: [s, 0, 0], size: 0.65 }]);

/** THE ANVIL: a long, thick, flat-bottomed wedge: chisel nose with the Fork's two tines, engines aft, a raked sound fin. */
export function anvil(k) {
  shell(k, HULL, { salt: 1, rise: 0.13, trim: (j, i) => (j === 2 || j === 5) && i < 4 });
  for (const s of [-1, 1]) {
    // A tine forward off the nose, the Fork's prong laid flat.
    shell(k, [[[s * 0.75, -0.8, -6.4], [s * 1.7, -0.7, -5.4], [s * 1.55, 0.05, -5.4], [s * 0.75, 0.0, -6.4]], [[s * 1.05, -0.65, -9.3], [s * 1.3, -0.62, -9.2], [s * 1.28, -0.3, -9.2], [s * 1.05, -0.28, -9.3]]], { salt: 5, rise: 0.05 });
    k.rod([s * 0.9, -0.05, -6.3], [s * 1.16, -0.3, -9.25], 0.11, { seg: 4, paint: 'accent' });
    // A sponson along the after half: a long slab of armour, pointed forward, squared to the stern.
    const slab = (z, x0, x1, y0, y1) => [[s * x0, y0, z], [s * x1, y0 * 0.6, z], [s * x1, y1 * 0.6, z], [s * x0, y1, z]];
    shell(k, [slab(-1.6, 2.5, 2.9, -0.7, 0.3), slab(0.8, 3.0, 4.7, -0.9, 0.8), slab(5.8, 3.0, 4.9, -0.9, 0.8)], { salt: 3, rise: 0.11, trim: (j) => j === 2 });
    // The flank nozzles' housings.
    k.box([0.7, 0.8, 0.9], [s * 2.55, -0.2, -2.4], { paint: 'dark', both: false, cut: 0.1 });
    k.box([0.6, 0.8, 1.0], [s * 4.6, -0.2, 2.2], { paint: 'dark', both: false, cut: 0.1 });
    k.rod([s * 2.5, -0.2, -2.4], [s * 2.85, -0.2, -2.65], 0.3, { r1: 0.4, seg: 8, paint: 'metal' });
    k.rod([s * 4.6, -0.2, 2.2], [s * 5.0, -0.2, 2.2], 0.3, { r1: 0.42, seg: 8, paint: 'metal' });
    nozzle(k, [s * 1.85, 0.25, 5.2], 0.72);
    k.rod([s * 2.3, 1.55, 0.6], [s * 2.5, 1.9, 4.6], 0.3, { seg: 6, paint: 'flesh' });
  }
  nozzle(k, [0, 0.55, 5.3], 0.9);
  // The eye slit across the nose.
  k.box([1.3, 0.3, 0.3], [0, -0.15, -7.35], { paint: 'dark', both: false, cut: 0 });
  k.box([1.0, 0.14, 0.14], [0, -0.1, -7.52], { paint: 'vein', both: false, cut: 0 });
  // The sound fin: thick and raked aft, the diamond on its front.
  const fin = (x) => [[x, 1.3, -0.4], [x * 0.5, 3.6, 2.9], [x * 0.5, 3.7, 4.4], [x, 1.6, 3.8]];
  shell(k, [fin(-0.45), fin(0.45)], { salt: 2, rise: 0.06 });
  k.rod([0, 1.3, -0.4], [0, 3.6, 2.9], 0.2, { seg: 4, paint: 'accent' });
  k.rod([0, 3.6, 2.9], [0, 3.7, 4.4], 0.2, { seg: 4, paint: 'accent' });
  board(k, [0, 2.45, 0.7], 0.4);
  // The ring its belly turret turns in.
  k.rod([0, -1.0, -0.5], [0, -1.45, -0.5], 1.85, { seg: 10, paint: 'metal' });
}

/** The Anvil's belly turret, turning about its own middle: a faceted house and two long heavy barrels toward -z. */
export function anvilGun(k) {
  const ring = (y, r) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, y, Math.sin((i * Math.PI) / 3) * r]);
  shell(k, [ring(0, 1.75), ring(-0.7, 1.7), ring(-1.5, 0.85)], { salt: 3, rise: 0.08, trim: (j, i) => i === 0 });
  for (const x of [-0.72, 0.72]) {
    k.box([0.75, 0.75, 1.0], [x, -0.72, -1.55], { paint: 'dark', both: false });
    k.rod([x, -0.72, -1.9], [x, -0.72, -3.3], 0.34, { seg: 8, paint: 'body' });
    k.rod([x, -0.72, -3.2], [x, -0.72, -5.9], 0.22, { seg: 8, paint: 'metal' });
    k.rod([x, -0.72, -5.6], [x, -0.72, -6.1], 0.34, { seg: 8, paint: 'dark' });
  }
  crystal(k, [0, -0.7, -1.75], 0.28, 0.5);
}

const prong = (s) => [[[s * 1.45, 1.9, -0.85], [s * 2.25, 1.9, -0.25]], [[s * 2.25, 1.9, -0.25], [s * 2.0, 4.4, -0.55]], [[s * 2.0, 4.4, -0.55], [s * 1.18, 8.4, -1.3]], [[s * 1.3, 4.4, -0.95], [s * 1.18, 8.4, -1.3]]];
export const RING = {
  fork: [prong(-1), prong(1)],
  anvil: [[[[0, 1.3, -0.4], [0, 3.6, 2.9]], [[0, 3.6, 2.9], [0, 3.7, 4.4]]], [-1, 1].flatMap((s) => [[HULL[0][s < 0 ? 5 : 2], HULL[2][s < 0 ? 5 : 2]], [[s * 4.7, 0.5, 0.8], [s * 4.9, 0.5, 5.8]]])],
};
