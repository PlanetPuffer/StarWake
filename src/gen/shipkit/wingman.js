// The wingman drone: a flat craft of two guns, nose -z, and the cradle it stands in on your ship. 2 units are one of the game's.
import { block, plate } from './groundparts.js';
import { engine } from './raiderparts.js';

/** A gun along -z: a dark breech in the hull, a sleeve, a barrel one can see and its muzzle. */
function gun(k, [x, y], z0, z1, r) {
  const both = x > 0;
  k.drum([x, y], [[z1, 0.001, 0.001, 'soot'], [z1, r * 1.35, r * 1.35, 'metal'], [z1 + r * 2.6, r * 1.35, r * 1.35, 'metal'], [z1 + r * 2.6, r * 0.9, r * 0.9, 'metal'], [z0 - r * 6, r * 0.9, r * 0.9, 'metal'], [z0 - r * 6, r * 1.9, r * 1.9, 'dark'], [z0, r * 2.1, r * 2.1, 'dark'], [z0, 0.001, 0.001, 'dark']], { seg: 10, both });
}
/** A flat gun craft: a gun in each wing's root, wings that drop and then level, their tips turned up. */
export function drawWingman(k) {
  const h = k.hull([[-1.9, 0.2, 0.07, 0.07, 0, -0.03], [-1.35, 0.38, 0.17, 0.13, 0, 0], [-0.3, 0.56, 0.3, 0.2, 0, 0], [0.8, 0.58, 0.3, 0.22, 0, 0], [1.4, 0.46, 0.22, 0.2, 0, 0]], { section: 'facet', ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'body') });
  k.plate(h, [-1.64, -1.55], [-2, 2], { rise: 0.03, paint: 'lamp' });
  k.plate(h, [-1.2, -0.45], [-1.2, 1.2], { rise: 0.04, paint: 'accent' }); k.plate(h, [-0.35, 0.3], [-1.6, 1.6], { rise: 0.05, paint: 'patch' }); k.plate(h, [0.4, 1.0], [-1.6, 1.6], { rise: 0.04, paint: 'accent' });
  k.hull([[-0.7, 0.09, 0.05, 0.05, 0, 0.3], [-0.45, 0.14, 0.12, 0.1, 0, 0.3], [0.9, 0.1, 0.1, 0.1, 0, 0.3], [1.3, 0.05, 0.04, 0.06, 0, 0.26]], { section: 'block', ends: ['soot', 'dark'], paint: 'body' }); // its spine, an intake at the front
  k.wing([[0.45, 0.02, -0.45, 1.0, 0.18], [1.05, -0.16, 0.0, 1.02, 0.14], [1.72, -0.16, 0.5, 1.15, 0.08]], { paint: (i, c, up) => (c < 0.14 ? (i === 1 ? 'lamp' : 'patch') : c > 0.8 ? 'accent' : up ? 'body' : 'dark') });
  k.fin([[0, 0], [0.4, 0.3], [0.4, 0.6], [0, 0.66]], 0.06, [1.72, -0.18, 0.5], 0.3, { paint: 'body' }); k.box([0.06, 0.05, 0.2], [1.78, -0.14, 0.52], { paint: 'lamp' });
  k.box([0.26, 0.24, 1.2], [0.72, -0.07, 0.05], { paint: 'patch', nose: [0.75, 0.75], tail: [0.6, 0.6], cut: 0.05 }); gun(k, [0.72, -0.07], -0.4, -1.6, 0.05);
  engine(k, [0.25, 0, 1.85], 0.19, 0.17, 1.0);
}

const LONG = 3.9; // the craft from its nose to its engines
/** The cradle on your ship, in its own units about the middle of its plate's top: a post under the hull and an arm under each wing; `craft` puts down what stands in it, its engines out. */
export function drawCradle(k, craft) {
  const still = { ...k, get fine() { return k.fine; }, bell: ([x, y, z], w, h) => k.drum([x, y], [[z - 0.4, w * 0.8, h * 0.8, 'metal'], [z, w, h, 'metal'], [z, w * 0.8, h * 0.8, 'soot'], [z - 0.25, 0.001, 0.001, 'soot']], { seg: 14, both: x > 0 }) };
  const up = 0.7; // the craft's middle over the plate
  k.box([0.3, 0.5, 0.5], [0, up - 0.5, 0.35], { paint: 'dark' });
  k.box([0.14, 0.72, 0.34], [0.72, up - 0.42, 0.5], { paint: 'dark' });
  craft(() => k.place([0, up, 0], 1, () => drawWingman(still)));
}
/** One of the cradle's units on a plate `long`: the craft is a little shorter than its plate. */
export const cradleUnit = (long) => (long * 0.92) / LONG;
