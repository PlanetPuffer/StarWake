// The fort's sound satellite: an angular hull with a diamond sounding board before it and two panels, laid back along
// it while it sits in its berth and swung out on booms when it flies.
import { loft, plating, truss, solar, antenna } from './common.js';
import { board } from './board.js';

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
