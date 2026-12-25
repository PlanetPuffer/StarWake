// THE ORGAN: a broad fortress whose front is a bank of deep angular horns in thick armour, six satellites in berths on
// its shoulders and flanks, a lopsided command block on top and the guard bay under it.
import { antenna, tank } from './common.js';
import { mass, oct, slab, berth, bay, turret, casemate, horn, wing } from './parts.js';

export const BERTHS = [
  { at: [25.6, 4.6, -5.0], yaw: -0.22 }, { at: [25.0, -5.0, -5.0], yaw: -0.22 }, { at: [33.6, 0.6, 3.6], yaw: -Math.PI / 2 },
  { at: [-24.6, 4.6, -5.0], yaw: 0.22 }, { at: [-23.8, -5.0, -5.0], yaw: 0.22 }, { at: [-32.4, -2.6, 3.6], yaw: Math.PI / 2 },
];

export function organ(k, { out = false, open = false } = {}) {
  // The body behind the horns: broad, deep, its corners cut.
  mass(k, [oct(1.0, -21, 21, -12.5, 12.5, 4), oct(9, -23, 22, -13.5, 13.5, 5), oct(17, -15, 17, -9, 10, 4)], { salt: 1, stripe: (j, i) => i === 0 && j % 4 === 0 });
  // The horns: one great mouth left of the middle and the others packed round it.
  for (const [x, y, w, h, deep, z, yaw] of [
    [5.5, 0.4, 17, 18, 11, -10, 0], [-8.4, 5.4, 10, 9.6, 8, -7.4, 0.04], [-8.0, -5.2, 10.6, 10.6, 8.6, -8.4, 0.04],
    [-17.8, 1.8, 8, 13, 6.4, -5.2, 0.1], [17.6, 5.4, 6.6, 8, 5.6, -4.6, -0.12], [17.8, -4.2, 6.8, 10, 5.6, -5.6, -0.12],
    [5.5, 12.6, 7.6, 5.6, 5, -4.2, 0], [13.6, 12.0, 6, 4.6, 4, -2.6, 0], [-1.6, -12.4, 7, 4.8, 4.6, -4.4, 0],
  ]) horn(k, [x, y, z], w, h, deep, yaw, Math.round(x + y));
  // The shoulders that carry the berths: two heavy sponsons, the left the longer.
  mass(k, [oct(-3.6, 20.4, 30.4, -10, 9.6, 2), oct(9, 20, 33, -11.5, 10.5, 3), oct(15, 14, 26, -7, 7, 2)], { salt: 11 });
  mass(k, [oct(-3.6, -29.2, -19.8, -10, 9.6, 2), oct(9, -31.8, -19, -11, 10, 3), oct(14, -24, -14, -6, 6, 2)], { salt: 21 });
  BERTHS.forEach((b, i) => berth(k, b.at, b.yaw, out ? (i === 1 || i === 3 ? 'open' : 'shut') : 'docked'));
  // Under the belly, either side of the bay: two keel blocks and the beam between them.
  mass(k, [slab(-12.6, -20, -10, 2, 15), slab(-15.4, -19, -11, 3, 13), slab(-17, -17, -13, 5, 10)], { salt: 25 });
  mass(k, [slab(-12.6, 12, 21, 1.6, 14), slab(-15, 13, 20, 3, 12)], { salt: 27 });
  for (const x of [-4, 4.5]) mass(k, [slab(-12.6, x - 1.2, x + 1.2, 11.4, 17), slab(-14.6, x - 0.8, x + 0.8, 12, 15)], { salt: 29 });
  // On top: the command block to one side, a lower deck house, aerials and tanks.
  mass(k, [slab(12.8, -16, -4, -1, 12), slab(17, -15, -5, 0.5, 10), slab(19.6, -13, -8, 2, 7)], { salt: 31 });
  for (let n = 0; n < 6; n++) k.box([0.9, 0.7, 0.3], [-13.4 + n * 1.4, 16, -0.5], { paint: 'vein', both: false, cut: 0 });
  mass(k, [slab(12.8, 2, 15, 5, 14), slab(15.4, 4, 13, 6, 12)], { salt: 33 });
  antenna(k, [-11, 19.4, 5], [-12.4, 27.5, 6], { r: 0.28, wide: 2 });
  antenna(k, [-7, 16.8, 8], [-6, 23, 9], { r: 0.2, wide: 1.2 });
  for (const x of [16.5, 19.3]) tank(k, [x, 11.6, 1], [x, 11.6, 11], 1.4);
  // Its wings, behind: one long, one short.
  wing(k, [20, 3, 14], [30, 5, 18], [1, 0, 0], 11, 7, 3);
  wing(k, [-18, -5, 13], [-25, -7, 17], [-1, 0, 0], 7, 5, 5);
  bay(k, [1, -13.4, 6], 17, 9.6, open);
  // Guns: over, under, on each flank and astern.
  turret(k, [-19, 13.4, 4], [-0.3, 1, -0.15], 0.5, 0.25, 1.2);
  turret(k, [19.5, 13.0, 6], [0.3, 1, -0.15], -0.5, 0.45, 1.2);
  turret(k, [8, 15.8, 9], [0, 1, 0], -0.2, 0.9, 1.1);
  turret(k, [-13, -13.6, 3], [-0.2, -1, 0], 0.3, 0.3, 1.2);
  turret(k, [15, -13.6, 3], [0.2, -1, 0], -0.4, 0.2, 1.2);
  turret(k, [33, -8.4, 7], [1, -0.2, 0], 0.9, 0.25, 1.0);
  turret(k, [-31.8, 6.4, 6], [-1, 0.2, 0], -0.8, 0.35, 1.0);
  turret(k, [-4, 4, 17.6], [0, 0, 1], 0.4, 0.3, 1.3);
  turret(k, [9, -4, 17.6], [0, 0, 1], -0.4, 0.3, 1.3);
  for (const [p, d] of [[[24, -11.2, -1.4], [0, -0.1, -1]], [[28.6, -11.0, -1.4], [0, -0.1, -1]], [[-23, 9.8, -1.4], [0, 0.05, -1]], [[-27.4, -10.4, -1.4], [0, -0.1, -1]]]) casemate(k, p, d, 0.85);
}
