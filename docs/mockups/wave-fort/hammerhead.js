// THE HAMMERHEAD: a long thick armoured body lying level, a wide uneven head at one end that carries the emitters,
// solar wings on short stout trusses, three berths with doors in each flank and the guard bay under its middle.
import { antenna, tank } from './common.js';
import { mass, slab, berth, bay, turret, casemate, horn, wing } from './parts.js';

export const BERTHS = [
  ...[-17, -7.4, 2.2].map((x) => ({ at: [x, 0.2, -9.6], yaw: 0 })),
  ...[-17, -7.4, 2.2].map((x) => ({ at: [x, 0.2, 9.6], yaw: Math.PI })),
];

/** An eight-cornered section across the long axis, at x. */
const sect = (x, y0, y1, z, c) => [[x, y0, -z + c], [x, y0, z - c], [x, y0 + c, z], [x, y1 - c, z], [x, y1, z - c], [x, y1, -z + c], [x, y1 - c, -z], [x, y0 + c, -z]];

export function hammerhead(k, { out = false, open = false } = {}) {
  // The long body: a stern block, the berth deck, a thick neck into the head.
  mass(k, [sect(-31, -5, 5, 5, 2), sect(-26, -8.4, 8, 8.4, 3), sect(-23, -8.4, 8, 8.4, 3), sect(8, -8.4, 8, 8.4, 3), sect(12, -10.4, 9.6, 9, 3)], { salt: 2, stripe: (j) => j === 4 });
  // The head: wide, high on one side, deeper below, leaning.
  mass(k, [sect(9, -12, 11, 10, 3), sect(14, -16, 17.5, 11.5, 4), sect(23, -13.6, 18.5, 11, 4), sect(28, -8, 12, 7.6, 3)], { salt: 12, stripe: (j, i) => i === 1 && (j === 6 || j === 2) });
  // Its emitters: a great horn forward off the end, two on its cheek, one aft.
  horn(k, [34, 3, 0], 12.6, 15, 8, -Math.PI / 2, 4);
  horn(k, [18.6, 7.4, -15], 10, 10, 6, 0, 8);
  horn(k, [21.5, -5.2, -14], 7.4, 7.4, 5, 0, 9);
  horn(k, [19, 2, 15], 9, 9, 6, Math.PI, 7);
  BERTHS.forEach((b, i) => berth(k, b.at, b.yaw, out ? (i === 1 || i === 4 ? 'open' : 'shut') : 'docked'));
  // Buttresses between the berths, fore and aft.
  for (const s of [-1, 1]) for (const x of [-22.4, -12.2, -2.6, 7.2]) mass(k, [slab(-7.6, x - 0.8, x + 0.8, s * 10.6, s * 6), slab(3, x - 0.8, x + 0.8, s * 10, s * 6), slab(7, x - 0.6, x + 0.6, s * 8, s * 6)], { salt: Math.round(x), cell: 2.6 });
  // On its back: deck houses of different heights, the bridge on the head, aerials, tanks.
  mass(k, [slab(7.4, -22, -12, -5, 6), slab(11.6, -20.5, -13.5, -3.5, 4)], { salt: 31 });
  mass(k, [slab(7.4, -5, 6, -4, 4), slab(10, -3, 4, -3, 3)], { salt: 33 });
  mass(k, [slab(16.8, 14, 22, -5, 4), slab(20.4, 15, 20, -3.6, 2), slab(22, 16.5, 19, -2.4, 0.6)], { salt: 35 });
  for (let n = 0; n < 4; n++) k.box([0.9, 0.7, 0.3], [15.6 + n * 1.3, 19, -4.5], { paint: 'vein', both: false, cut: 0 });
  antenna(k, [17.6, 21.6, -1], [19, 30, -1.4], { r: 0.28, wide: 2 });
  antenna(k, [-17, 11.2, 1], [-19, 17, 2], { r: 0.2, wide: 1.2 });
  for (const z of [-2.6, 2.6]) tank(k, [-11, 9.2, z], [-6, 9.2, z], 1.7);
  // Engines at the stern.
  for (const [y, z, r] of [[1.6, -2.6, 2.1], [1.6, 2.8, 2.1], [-2.6, 0, 1.6]]) {
    k.rod([-30.6, y, z], [-33, y, z], r * 0.8, { r1: r, seg: 8, paint: 'dark' });
    k.rod([-33, y, z], [-33.3, y, z], r * 0.7, { seg: 8, paint: 'lamp' });
  }
  // Wings on short stout trusses, off the stern: one up and aft, one low and before.
  wing(k, [-26, 5, 5], [-30, 9, 11], [-1, 0, 0], 11, 6, 3);
  wing(k, [-27, -4, -5], [-31, -5, -10], [-1, 0, 0], 8, 5, 5);
  bay(k, [-6, -8.2, 0], 19, 10, open);
  // Guns: over, under, fore and aft of the head, at the stern.
  turret(k, [-24, 9, -2], [-0.2, 1, -0.2], 1.4, 0.3, 1.3);
  turret(k, [0, 10.4, 0], [0, 1, 0], -1.5, 0.35, 1.25);
  turret(k, [11, 14.6, 4], [-0.3, 1, 0.3], -1.0, 0.7, 1.2);
  turret(k, [23, 17.4, -4], [0.3, 1, -0.3], 0.8, 0.3, 1.2);
  turret(k, [-22, -9, 0], [0, -1, 0], 1.4, 0.25, 1.3);
  turret(k, [7, -11, -3], [0, -1, -0.2], 0.2, 0.3, 1.2);
  turret(k, [19, -15.4, 2], [0, -1, 0], -1.0, 0.4, 1.3);
  turret(k, [12, -3, -11.6], [0, 0, -1], 0.5, 0.2, 1.1);
  turret(k, [13, -5, 11.6], [0, 0, 1], -0.5, 0.25, 1.1);
  turret(k, [-28.6, 0, -6.6], [-0.5, 0, -1], 0.4, 0.2, 1.0);
  turret(k, [-28.6, 0, 6.6], [-0.5, 0, 1], -0.4, 0.2, 1.0);
  casemate(k, [27.6, -5.4, -3.4], [1, -0.1, 0], 1.0);
  casemate(k, [27.6, -5.4, 3.4], [1, -0.1, 0], 1.0);
  casemate(k, [27.4, 10.4, 0], [1, 0.15, 0], 0.8);
}
