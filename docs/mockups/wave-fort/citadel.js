// THE CITADEL: a floating fortress like a length of city wall: angular bastions of three heights, gun decks and command
// blocks between, a deep heavy keel hull under them, satellites in berths on the bastions' corners, the bay in the keel.
import { antenna, tank } from './common.js';
import { mass, slab, oct, berth, bay, turret, casemate, horn, wing } from './parts.js';

export const BERTHS = [
  { at: [23.6, 3.4, -12.6], yaw: -0.16 }, { at: [32.0, 3.4, -4.2], yaw: -Math.PI / 2 },
  { at: [-21.6, 0.6, -12.6], yaw: 0.16 }, { at: [-29.8, 0.6, -4.2], yaw: Math.PI / 2 },
  { at: [-21, 1.0, 12.6], yaw: Math.PI }, { at: [23, 3.0, 12.6], yaw: Math.PI },
];

/** A bastion: six-cornered in plan, its point outward, stepped in toward its top, from y0 to y1. */
function bastion(k, x, z, w, d, y0, y1, salt) {
  const s = Math.sign(x), plan = (y, f) => [[x - w * f, y, z - d * f], [x + w * f, y, z - d * f], [x + (w + (s > 0 ? 3 : 0)) * f, y, z], [x + w * f, y, z + d * f], [x - w * f, y, z + d * f], [x - (w + (s < 0 ? 3 : 0)) * f, y, z]];
  mass(k, [plan(y0, 0.86), plan(y0 + 3, 1), plan(y1 - 2.4, 1), plan(y1 - 2.4, 1.08), plan(y1, 1.08), plan(y1, 0.8)], { salt, stripe: (j, i) => i === 3 });
  for (let n = -1; n <= 1; n++) for (const side of [-1, 1]) k.box([2.4, 2.4, 1.5], [x + n * w * 0.66, y1 + 1.1, z + side * d * 0.9], { paint: 'body', both: false });
}

export function citadel(k, { out = false, open = false } = {}) {
  // The keel: a deep heavy hull that steps in under the wall.
  mass(k, [slab(-4, -30, 32, -10, 10), slab(-10, -30, 32, -10, 10), slab(-11.6, -25, 27, -9, 9), slab(-15.6, -23, 25, -8.4, 8.4), slab(-19, -12, 14, -4.6, 4.6)], { salt: 2, cell: 3.4, stripe: (j, i) => i === 0 });
  // Heavy spurs up the keel to the foot of the wall, fore and aft.
  for (const s of [-1, 1]) for (const x of [-13.6, 13.2]) mass(k, [slab(-15, x - 1.1, x + 1.1, s * 9.6, s * 7), slab(-9, x - 1.8, x + 1.8, s * 12.8, s * 8), slab(-4.2, x - 1.4, x + 1.4, s * 11, s * 7)], { salt: 80 + x, cell: 2.6 });
  // The wall itself.
  mass(k, [slab(-4.4, -27, 29, -8, 8), slab(5.4, -26, 28, -7.2, 7.2)], { salt: 8, cell: 3.2 });
  for (let x = -11; x <= 12; x += 3.8) for (const z of [-6.6, 6.6]) k.box([2.3, 2.6, 1.6], [x, 6.4, z], { paint: 'body', both: false });
  // Its bastions: tall on the right, lower on the left.
  bastion(k, 23, -1, 6.4, 10, -6, 12, 41);
  bastion(k, -21.6, -1, 6.4, 10, -7, 8.4, 51);
  // The keep between them, off the middle, with its emitter mouths.
  mass(k, [oct(-9.6, -12, 8, -5, 11, 2.5), oct(-4, -13, 9, -5, 12, 3), oct(6, -11, 7, -3, 11, 3)], { salt: 61 });
  horn(k, [-2, 3, -15], 14, 12.6, 7, 0, 3);
  horn(k, [10.4, 0.4, -10.6], 5.6, 7.4, 4, -0.1, 5);
  horn(k, [-13.8, -0.6, -10.2], 5, 6, 3.6, 0.1, 6);
  BERTHS.forEach((b, i) => berth(k, b.at, b.yaw, out ? (i === 0 || i === 3 ? 'open' : 'shut') : 'docked'));
  // Command blocks on top, each its own height.
  mass(k, [slab(11, -9, 2, -5, 5), slab(16, -8, 1, -4, 4), slab(18.6, -6, -1, -2.6, 2.6)], { salt: 71 });
  for (let n = 0; n < 5; n++) k.box([1, 0.8, 0.3], [-6.8 + n * 1.4, 14.6, -4.6], { paint: 'vein', both: false, cut: 0 });
  mass(k, [slab(5.2, 7, 15, -3, 6), slab(10, 8, 14, -2, 5)], { salt: 73 });
  mass(k, [slab(11.8, 20, 28, -5, 4), slab(16.4, 21.5, 26, -3.6, 2)], { salt: 75 });
  antenna(k, [23.6, 16.2, -1], [25, 24, -1], { r: 0.26, wide: 1.8 });
  antenna(k, [-3, 18.4, 0], [-4, 27, 0.5], { r: 0.28, wide: 2 });
  for (const z of [-1.6, 2.4]) tank(k, [-18, 10.2, z], [-12, 10.2, z], 1.6);
  wing(k, [27, -7, 6], [33, -9, 11], [1, 0, 0], 10, 6, 3);
  wing(k, [-25, -7, 6], [-31, -10, 11], [-1, 0, 0], 7, 5, 5);
  bay(k, [2, -18.6, 0], 16, 8.4, open, 3);
  // Guns on every side.
  turret(k, [18.6, 12.6, -6], [0, 1, -0.1], 0.4, 0.2, 1.4);
  turret(k, [28.4, 12.6, 5], [0.2, 1, 0.2], -1.8, 0.4, 1.1);
  turret(k, [-24.4, 9, -5], [-0.1, 1, -0.1], 0.7, 0.3, 1.35);
  turret(k, [-17.4, 9, 6], [0, 1, 0.1], 2.6, 0.5, 1.1);
  turret(k, [11, 10.4, 1.6], [0, 1, 0], -0.5, 0.95, 1.1);
  turret(k, [-22, -13.6, 0], [-0.5, -1, 0], 1.3, 0.25, 1.35);
  turret(k, [24, -13.6, 0], [0.5, -1, 0], -1.3, 0.25, 1.35);
  turret(k, [-2, -13.4, -9.2], [0, -0.5, -1], 0.3, 0.2, 1.1);
  turret(k, [-4, 1, 8.8], [0, 0, 1], 0.4, 0.3, 1.4);
  turret(k, [10, 1, 8.8], [0, 0, 1], -0.4, 0.3, 1.4);
  turret(k, [32.6, -4, 4], [1, 0, 0], 1.0, 0.25, 1.1);
  turret(k, [-30.4, -4, 4], [-1, 0, 0], -1.0, 0.25, 1.1);
  for (const [x, z] of [[16, -9.4], [11.5, -9.4], [-9.6, -9.6], [-15.6, -9.4]]) casemate(k, [x, -7.2, z], [0, -0.15, -1], 0.85);
}
