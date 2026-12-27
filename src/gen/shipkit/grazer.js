// The grazer (see raiders.js for how the raiders are drawn, and sim/grazer.js for how it flies): the raider met only over
// a planet. Low and broad: a long nose, a lift fan let into the root of each wing, the tips bent down to the ground, and
// its engine up on a tall tail, out of the dust. A gun stands on each cheek, on one cradle that tips up at who flies over it.
// `state.act`: its tips rise and its guns run out as it pops up; `state.spin`: its fans; `state.turrets[0]`: its cradle.
import { accentBand, engine, hoop, spar, truss, wanted } from './raiderparts.js';

/** Where its cradle hinges, and how far out each gun stands: the sim's pivot and mouths are read off these (raiders.js). */
export const CRADLE = Object.freeze({ at: [0, -0.1, -1.05], out: 0.72, long: 1.95 });
const FAN = [1.32, 0.3]; // the middle of each lift fan, [x, z]

/** A gun on a cheek, `s` its side: what stands still of it is drawn by its ship. */
const gun = (k, s, draw) => {
  const [, y, z] = CRADLE.at, x = s * CRADLE.out;
  k.move([x, y, z], ({ turrets: [t] }) => ({ turn: [t.pitch, t.yaw, 0] }), () => draw(x, y, z), { far: true, name: s > 0 ? 'gun' : 'gun-left' });
};
/** What the fans turn: a boss and its blades, on the bar across their duct. */
function fan(k, s, r, { blades = 7, y = 0, both = false } = {}) {
  const x = s * FAN[0], z = FAN[1];
  k.box([2 * r + 0.06, 0.07, 0.12], [x, y - 0.13, z], { paint: 'dark', both, cut: 0 });
  k.move([x, y, z], (t) => ({ turn: [0, s * t.spin, 0] }), () => {
    k.drum([x, 0], [[-0.12, 0.02, 0.02, 'metal'], [-0.12, 0.17, 0.17, 'metal'], [0.06, 0.15, 0.15, 'accent'], [0.13, 0.03, 0.03]], { seg: 10, both, stand: [y, z] });
    for (let i = 0, n = k.fine ? blades : 3; i < n; i++) {
      const a = (i * 2 * Math.PI) / n, l = r - 0.1;
      k.box([l, 0.035, 0.2], [x + Math.cos(a) * (0.08 + l / 2), y, z - Math.sin(a) * (0.08 + l / 2)], { paint: 'metal', both, rot: [0.45, a, 0], cut: 0 });
    }
  }, { far: true });
}

export function grazer(k, side) {
  const [fx, fz] = FAN;
  // Its tips hang to the ground as it runs, and lift as it pops up, or lean into a turn.
  const lifts = (rest) => (s) => ({ turn: [0, 0, rest * (1 - s.act) + 0.16 * s.roll] });
  if (side === 'compact') {
    const h = k.hull([[-3.15, 0.015, 0.015, 0.015, 0, -0.02], [-2.3, 0.19, 0.13, 0.14, 0, 0], [-1.1, 0.43, 0.33, 0.27, 0, 0], [0.2, 0.47, 0.38, 0.29, 0, 0], [1.5, 0.33, 0.32, 0.22, 0, 0.03], [2.35, 0.1, 0.13, 0.1, 0, 0.08]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
    accentBand(k, h, -2.2, 0.12);
    k.plate(h, [-0.75, 0.0], [0.9, 2.2], { rise: 0.022, both: true, paint: 'patch' });
    k.plate(h, [0.1, 0.95], [0.9, 2.2], { rise: 0.022, both: true, paint: 'body' });
    k.hull([[-1.65, 0.03, 0.02, 0.06, 0, 0.2], [-1.2, 0.17, 0.2, 0.08, 0, 0.27], [-0.45, 0.18, 0.2, 0.08, 0, 0.33], [0.4, 0.05, 0.04, 0.06, 0, 0.36]], { section: 'round', smooth: true, steps: 2, paint: (z) => (z < -0.5 ? 'glass' : 'dark'), cuts: [-0.5] });
    k.box([0.1, 0.05, 0.16], [0.14, 0.03, -2.42], { paint: 'lamp', rot: [0.1, -0.12, 0], cut: 0 });
    // The wing: a blade swept back from the cheeks to the tips, let through by the fans.
    k.wing([[0.38, 0.0, -0.95, 1.45, 0.2], [0.62, 0.0, -0.7, 1.42, 0.17], [fx, 0.0, fz - 0.76, 1.32, 0.13], [2.1, 0, 0.3, 1.3, 0.12], [2.45, 0, 0.55, 1.35, 0.1]], { paint: (i, c) => (c < 0.1 ? 'accent' : c > 0.86 ? 'dark' : 'body') });
    k.drum([fx, 0], [[-0.17, 0.62, 0.62, 'dark'], [-0.17, 0.76, 0.76, 'dark'], [-0.05, 0.8, 0.8, 'body'], [0.09, 0.8, 0.8, 'accent'], [0.15, 0.74, 0.74, 'accent'], [0.15, 0.66, 0.66, 'soot'], [0.085, 0.62, 0.62, 'soot'], [0.085, 0.001, 0.001]], { seg: 20, stand: [0, fz] });
    fan(k, 1, 0.62, { y: 0.14, both: true });
    k.move([2.42, 0, 0.9], lifts(-0.62), () => {
      const w = k.wing([[2.38, 0, 0.5, 1.36, 0.11], [2.95, -0.04, 0.92, 1.6, 0.07], [3.2, -0.1, 1.22, 1.78, 0.03]], { paint: (i, c) => (i === 1 ? 'accent' : c < 0.12 ? 'accent' : 'body') });
      k.detail(() => k.box([0.05, 0.04, 0.12], w(2.9, 0.1, 1, 0.01), { paint: 'lamp', cut: 0 }));
    }, { name: 'tip', far: true });
    k.detail(() => {
      for (const z of [-0.2, 0.1, 0.4]) k.box([0.12, 0.02, 0.16], h.at(z + 0.75, 1.3, 0.015), { paint: 'dark', both: true, cut: 0 });
      k.rod([0, -0.02, -3.0], [0, -0.02, -3.5], 0.014, { paint: 'metal', seg: 4, both: false });
    });
    // The tail, and its engine along the top.
    k.fin([[-0.1, -0.1], [1.12, 0.95], [1.12, 1.75], [-0.1, 1.35]], 0.12, [0, 0.3, 0.75], 0, { both: false, paint: 'body', edge: 'accent' });
    k.hull([[1.25, 0.03, 0.03, 0.03, 0, 1.52], [1.45, 0.21, 0.21, 0.21, 0, 1.52], [2.0, 0.29, 0.29, 0.29, 0, 1.52], [2.55, 0.26, 0.26, 0.26, 0, 1.52]], { section: 'round', smooth: true, steps: 2, ends: ['soot', 'dark'] });
    hoop(k, [0, 1.52], 1.56, 1.72, 0.2, 0.33, 'accent', { both: false });
    k.wing([[0.22, 1.52, 1.95, 2.5, 0.07], [1.0, 1.58, 2.45, 2.75, 0.03]], { paint: (i, c) => (c > 0.6 ? 'accent' : 'body') });
    engine(k, [0, 1.52, 2.95], 0.25, 0.25, 2.3, { long: 1.25 });
    k.drum([0.61, -0.08], [[-1.45, 0.04, 0.04, 'dark'], [-1.42, 0.09, 0.09, 'dark'], [-1.15, 0.13, 0.14, 'dark'], [-0.5, 0.11, 0.12, 'dark'], [-0.1, 0.03, 0.03]], { seg: 12 });
    for (const s of [1, -1]) gun(k, s, (x, y, z) => {
      k.drum([x, y], [[z - 0.5, 0.04, 0.04, 'body'], [z - 0.47, 0.07, 0.075, 'body'], [z - 0.2, 0.1, 0.12, 'body'], [z + 0.3, 0.09, 0.1, 'body'], [z + 0.45, 0.02, 0.02]], { seg: 12, both: false });
      k.move([x, y, z], (t) => ({ slide: [0, 0, 0.35 * (1 - t.act) + 0.3 * (t.turrets[0].kick ?? 0)] }), () => {
        k.rod([x, y, z - 0.2], [x, y, z - 1.6], 0.045, { paint: 'metal', seg: 8, both: false });
        k.drum([x, y], [[z - CRADLE.long, 0.03, 0.03, 'soot'], [z - CRADLE.long, 0.075, 0.075, 'dark'], [z - 1.55, 0.075, 0.075, 'dark'], [z - 1.55, 0.03, 0.03]], { seg: 8, both: false });
      }, { far: true });
    });
  } else if (side === 'hegemony') {
    const h = k.hull([[-2.75, 0.3, 0.06, 0.14, 0, -0.04], [-2.2, 0.4, 0.17, 0.22, 0, 0], [-1.0, 0.54, 0.35, 0.3, 0, 0], [1.0, 0.56, 0.38, 0.32, 0, 0], [2.1, 0.42, 0.28, 0.24, 0, 0.04]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    k.box([0.14, 0.18, 0.85], [0.25, -0.04, -2.85], { nose: [0.5, 0.5], paint: 'accent' });
    k.box([0.3, 0.07, 0.06], [0, 0.05, -2.76], { paint: 'lamp', rot: [0.35, 0, 0], both: false, cut: 0 });
    for (const z of [-2.0, -1.25, -0.5, 0.25]) k.plate(h, [z, z + 0.72], [1.2, 3], { rise: 0.035, lift: 0.08, both: true });
    k.box([0.56, 0.22, 1.15], [0, 0.4, -0.55], { nose: [0.7, 0.35], tail: [0.8, 0.7] });
    k.box([0.42, 0.06, 0.06], [0, 0.44, -1.1], { paint: 'glass', rot: [0.5, 0, 0], cut: 0 });
    k.box([0.4, 0.05, 0.7], [0, 0.52, -0.4], { paint: 'accent' });
    // Each wing a slab, its fan in a square house let into the middle of it, the tip a slab hinged below.
    k.box([0.42, 0.34, 1.0], [0.62, 0, -0.75], { cut: 0.09, nose: [0.6, 0.6] });
    const hole = (y0, y1, out, inn, paint) => k.drum([fx + 0.03, 0], [[y0, inn, inn, 'dark'], [y0, out, out, paint], [y1, out, out, paint], [y1, inn, inn, 'soot'], [y1 - 0.08, inn, inn, 'soot'], [y1 - 0.08, 0.001, 0.001]], { seg: 24, ring: 'square', stand: [0, fz] });
    hole(-0.24, 0.17, 0.84, 0.68, 'body');
    k.box([1.7, 0.12, 0.2], [fx + 0.03, 0.15, fz - 0.76], { paint: 'accent', cut: 0.03 });
    k.box([1.5, 0.26, 0.5], [fx, -0.02, fz + 1.0], { cut: 0.07, tail: [0.96, 0.4] });
    k.detail(() => { for (const dx of [-0.45, 0, 0.45]) k.box([0.22, 0.03, 0.3], [fx + dx, 0.115, fz + 0.98], { paint: 'dark', cut: 0 }); });
    fan(k, 1, 0.64, { blades: 6, y: 0.17, both: true });
    k.move([2.16, 0, 0.5], lifts(-0.55), () => {
      k.box([0.78, 0.26, 1.35], [2.5, 0, 0.5], { cut: 0.07, nose: [1, 0.6], tail: [0.9, 0.5] });
      k.box([0.2, 0.36, 1.5], [2.92, 0, 0.55], { paint: 'accent', cut: 0.06, nose: [0.7, 0.6], tail: [0.7, 0.7] });
      k.detail(() => k.box([0.04, 0.06, 0.12], [3.03, 0.06, 0.1], { paint: 'lamp', cut: 0 }));
    }, { name: 'tip', far: true });
    // The tail: a slab of a fin with a shoulder either side, a square engine laid across its head.
    k.box([0.3, 1.35, 1.0], [0, 0.85, 1.5], { nose: [1, 0.82], tail: [0.8, 0.9], cut: 0.08, rot: [-0.24, 0, 0] });
    k.box([0.36, 0.5, 0.7], [0, 0.42, 1.3], { paint: 'dark', cut: 0.06, nose: [0.7, 0.6] });
    k.box([0.66, 0.56, 1.3], [0, 1.5, 1.95], { nose: [0.8, 0.75], tail: [0.86, 0.86], cut: 0.12 });
    k.box([0.72, 0.62, 0.2], [0, 1.5, 1.7], { paint: 'accent', cut: 0.12 });
    k.box([0.4, 0.34, 0.06], [0, 1.5, 1.3], { paint: 'soot' });
    k.box([0.62, 0.13, 0.62], [0.6, 1.5, 2.1], { cut: 0.04, tail: [0.9, 0.5] });
    k.box([0.12, 0.3, 0.66], [0.94, 1.5, 2.12], { paint: 'accent', cut: 0.04 });
    engine(k, [0, 1.5, 2.95], 0.28, 0.24, 2.3, { ring: 'square', long: 1.25 });
    k.box([0.3, 0.32, 0.8], [0.66, -0.08, -1.02], { paint: 'dark', cut: 0.06 });
    for (const s of [1, -1]) gun(k, s, (x, y, z) => {
      k.box([0.26, 0.3, 0.62], [x + s * 0.06, y, z - 0.12], { both: false, cut: 0.06, nose: [0.75, 0.75] });
      k.box([0.3, 0.08, 0.3], [x + s * 0.06, y + 0.14, z - 0.05], { both: false, paint: 'accent' });
      k.move([x, y, z], (t) => ({ slide: [0, 0, 0.35 * (1 - t.act) + 0.3 * (t.turrets[0].kick ?? 0)] }), () => {
        k.box([0.11, 0.13, 1.5], [x, y, z - 1.0], { both: false, paint: 'metal', cut: 0.03 });
        k.box([0.18, 0.2, 0.3], [x, y, z - CRADLE.long + 0.15], { both: false, paint: 'dark', cut: 0.04 });
      }, { far: true });
    });
  } else {
    // A racer's nose on a girder, one good fan and one off something bigger in a cage, a freighter's engine propped on a frame for a tail.
    const h = k.hull([[-2.9, 0.12, 0.05, 0.09, 0, -0.02], [-2.45, 0.3, 0.16, 0.2, 0, 0], [-1.2, 0.42, 0.34, 0.28, 0, 0], [-0.55, 0.36, 0.3, 0.26, 0, 0]], { section: 'block', paint: (z, s) => (s > 3 ? 'dark' : 'patch'), ends: ['dark', 'dark'] });
    k.box([0.32, 0.08, 0.06], [0, 0.09, -2.72], { paint: 'lamp', rot: [0.5, 0, 0], both: false, cut: 0 });
    k.box([0.46, 0.2, 0.5], [0, 0.3, -1.15], { nose: [0.8, 0.3], both: false, paint: 'glass' });
    accentBand(k, h, -2.05, 0.12);
    const b = k.hull([[-0.25, 0.3, 0.26, 0.26], [0.05, 0.4, 0.36, 0.32], [1.35, 0.4, 0.36, 0.32], [1.7, 0.3, 0.28, 0.26]], { section: 'facet', ends: ['dark', 'dark'] });
    truss(k, [0, 0], -0.7, -0.1, 0.25, { bars: 4, t: 0.045, n: 1 });
    wanted(k, b, [[0.2, 0.09], [0.38, 0.09]], 0.68, 0.15);
    // Right: a whole wing, off a fighter.
    k.wing([[0.36, 0, -0.5, 1.4, 0.16], [fx, 0, fz - 0.74, 1.3, 0.13], [2.3, 0, 0.35, 1.35, 0.1]], { both: false, paint: (i, c) => (c < 0.12 ? 'accent' : 'body') });
    k.drum([fx, 0], [[-0.17, 0.62, 0.62, 'dark'], [-0.17, 0.78, 0.78, 'dark'], [0.13, 0.78, 0.78, 'patch'], [0.13, 0.66, 0.66, 'soot'], [0.075, 0.62, 0.62, 'soot'], [0.075, 0.001, 0.001]], { seg: 20, both: false, stand: [0, fz] });
    fan(k, 1, 0.62, { y: 0.13 });
    k.move([2.26, 0, 0.8], lifts(-0.6), () => k.wing([[2.22, 0, 0.32, 1.36, 0.1], [2.9, -0.05, 0.85, 1.6, 0.05], [3.12, -0.09, 1.1, 1.7, 0.03]], { both: false, paint: (i) => (i ? 'dark' : 'patch') }), { name: 'tip', far: true });
    // Left: two spars, a fan in a cage of its own, a plate wired on for a tip.
    for (const z of [fz - 0.62, fz + 0.62]) spar(k, [-0.3, 0, z], [-2.25, 0, z * 0.9 + 0.05], 0.09, 0.04, { n: 6 });
    k.drum([-fx, 0], [[-0.22, 0.66, 0.66, 'dark'], [-0.22, 0.8, 0.8, 'dark'], [-0.1, 0.8, 0.8, 'metal'], [0.1, 0.8, 0.8, 'dark'], [0.17, 0.8, 0.8, 'dark'], [0.17, 0.66, 0.66, 'soot'], [0.1, 0.64, 0.64, 'soot'], [0.1, 0.001, 0.001]], { seg: 14, both: false, ring: 'square', stand: [0, fz] });
    fan(k, -1, 0.64, { blades: 5, y: 0.17 });
    k.detail(() => { for (const a of [0.5, 1.6, 2.7]) k.rod([-fx + Math.cos(a) * 0.78, 0.26, fz + Math.sin(a) * 0.78], [-fx - Math.cos(a) * 0.78, 0.26, fz - Math.sin(a) * 0.78], 0.022, { paint: 'metal', seg: 4, both: false }); });
    k.move([-2.24, 0, 0.4], (s) => ({ turn: [0, 0, 0.5 * (1 - s.act) + 0.16 * s.roll] }), () => {
      k.sheet([[-2.15, -0.35], [-2.95, -0.1], [-2.95, 0.95], [-2.15, 1.05]], 0, 0.07, { paint: 'body', edge: 'dark' });
      k.box([0.12, 0.13, 1.5], [-2.22, 0, 0.35], { both: false, paint: 'dark', cut: 0.02 });
    }, { name: 'tip-left', far: true });
    // The tail.
    for (const s of [1, -1]) k.rod([0.3 * s, 0.2, 0.55], [0.16 * s, 1.35, 1.75], 0.055, { paint: 'metal', seg: 6, both: false });
    for (const s of [1, -1]) k.rod([0.26 * s, 0.15, 1.5], [0.16 * s, 1.35, 2.2], 0.055, { paint: 'metal', seg: 6, both: false });
    k.detail(() => { for (const s of [1, -1]) k.rod([0.24 * s, 0.75, 1.05], [0.2 * s, 0.85, 1.92], 0.035, { paint: 'metal', seg: 4, both: false }); });
    k.fin([[0.1, 0.1], [0.85, 0.75], [0.85, 1.35], [0.1, 1.0]], 0.06, [0, 0.3, 0.7], 0, { both: false, paint: 'patch' });
    const e = k.hull([[1.2, 0.3, 0.3, 0.3, 0, 1.5], [1.4, 0.38, 0.38, 0.38, 0, 1.5], [2.45, 0.36, 0.36, 0.36, 0, 1.5]], { section: 'facet', ends: ['soot', 'dark'] });
    accentBand(k, e, 1.6, 0.1);
    k.box([0.5, 0.1, 0.5], [-0.55, 1.5, 2.0], { both: false, paint: 'patch', cut: 0.03 });
    engine(k, [0, 1.5, 2.9], 0.32, 0.32, 2.2, { long: 1.05 });
    k.box([0.42, 0.28, 0.7], [0.54, -0.08, -0.95], { paint: 'dark', cut: 0.05 });
    for (const s of [1, -1]) gun(k, s, (x, y, z) => {
      if (s > 0) k.box([0.22, 0.26, 0.6], [x, y, z - 0.1], { both: false, paint: 'body', cut: 0.05 });
      else k.drum([x, y], [[z - 0.45, 0.04, 0.04, 'patch'], [z - 0.4, 0.13, 0.13, 'patch'], [z + 0.2, 0.15, 0.15, 'patch'], [z + 0.25, 0.04, 0.04]], { seg: 10, both: false });
      k.move([x, y, z], (t) => ({ slide: [0, 0, 0.35 * (1 - t.act) + 0.3 * (t.turrets[0].kick ?? 0)] }), () => {
        k.rod([x, y, z - 0.2], [x, y, z - CRADLE.long], s > 0 ? 0.05 : 0.065, { paint: 'metal', seg: 7, both: false });
        k.drum([x, y], [[z - 1.75, 0.04, 0.04, 'dark'], [z - 1.75, 0.09, 0.09, 'dark'], [z - 1.5, 0.09, 0.09, 'dark'], [z - 1.5, 0.04, 0.04]], { seg: 7, both: false });
      }, { far: true });
    });
  }
}
