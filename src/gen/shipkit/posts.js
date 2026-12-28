// What stands at a front line's post beside its flak gun (the ground war design, §3 and §7b): the bunker, a low dome of concrete
// round a lit slit, two guns on a turret on its roof, and the mast whose lamp says whose the post is. Numbers are game units; -z is the front.
import { block, door, hoop, lamp, ngon, pipe, round, slab, stack, stand } from './groundparts.js';
import { lifts, yaws } from './vehicleparts.js';

const HINGE = [0, 11.6, 0], OUT = 5.2; // the guns lie to either side of the turret, and over the roof however they are laid
/** The bunker, as vehicles.js has a vehicle: it is in its navy's paint, and its guns turn as a turret's do. */
export const BUNKER = Object.freeze({
  foot: 5, reach: 19, gun: HINGE, abreast: 1, muzzles: [[-OUT, HINGE[1], -15], [OUT, HINGE[1], -15]],
  draw(b) {
    stack(b, [[-3, ngon(10, 17, 1.15, 1)], [0.4, ngon(10, 16, 1.15, 1)], [1.8, ngon(10, 13, 1.15, 1)]], { paint: 'patch', ends: ['patch', 'patch'] });
    stack(b, [[1.2, ngon(8, 11, 1.2, 1)], [4.2, ngon(8, 10.6, 1.2, 1)]], { paint: 'body', ends: ['dark', 'dark'] });
    stack(b, [[4.2, ngon(8, 10, 1.2, 0.98)], [5.7, ngon(8, 10, 1.2, 0.98)]], { paint: (_, i) => (i > 4 || i < 3 ? 'lamp' : 'dark'), ends: ['dark', 'dark'] });
    stack(b, [[5.5, ngon(8, 12, 1.2, 1)], [6.8, ngon(8, 12.2, 1.2, 1)], [8.8, ngon(8, 8.4, 1.2, 1)], [9.4, ngon(8, 5, 1.2, 1)]], { paint: (r) => (r === 1 ? 'body' : r ? 'patch' : 'dark'), ends: ['dark', 'body'] });
    round(b, 6, (i) => { if (i) slab(b, [[-14.7, 1], [-11.4, 4.4], [-9.8, 4.4], [-9.8, 1]], -1.2, 1.2, { paint: 'dark', ends: ['dark', 'dark'] }); });
    door(b, [0, 1.2, 10.8], 3.4, Math.PI, { lit: true });
    stack(b, [[9.2, ngon(8, 4.7)], [10, ngon(8, 4.7)]], { paint: 'dark', ends: [null, 'dark'] });
    b.move(HINGE, yaws(0), () => {
      stack(b, [[10, ngon(8, 4.2)], [11.9, ngon(8, 4.2)], [13.1, ngon(8, 2.6)]], { paint: 'body', ends: ['dark', 'patch'] });
      lamp(b, [2.6, 0.14, 1.6], [0, 13.05, 0]);
      b.move(HINGE, lifts(0, 1.2), () => {
        pipe(b, [-OUT - 0.4, HINGE[1], 0], [OUT + 0.4, HINGE[1], 0], 0.7, { n: 8, paint: 'dark', ends: [true, true] });
        for (const x of [-OUT, OUT]) {
          block(b, [1.7, 1.8, 5.4], [x, HINGE[1] - 0.9, -1.1], { paint: 'body' });
          pipe(b, [x, HINGE[1], -3.4], [x, HINGE[1], -14.6], 0.6, { n: 8, paint: 'metal', ends: [true, true] });
          pipe(b, [x, HINGE[1], -12.6], [x, HINGE[1], -15], 0.95, { r1: 0.62, n: 8, paint: 'dark', ends: [true, true] });
        }
      });
    });
  },
});

/** The mast's lamp, over its foot. */
export const MAST_LAMP = 26;
/** The mast, drawn once for all of them, its lamp apart (render/groundwar.js). */
export function mast(k) {
  stack(k, [[-2, ngon(6, 5)], [1.4, ngon(6, 4.2)], [2.4, ngon(6, 2.8)]], { paint: 'patch', ends: [null, 'dark'] });
  for (const [x, z] of [[-1, -1], [1, -1], [0, 1.2]]) pipe(k, [x * 2, 1.6, z * 2], [x * 0.6, 24, z * 0.6], 0.36, { paint: 'metal' });
  for (let y = 4; y < 23; y += 3) hoop(k, 6, 2.5 - y * 0.075, 2.1 - y * 0.075, y, y + 0.4);
  stack(k, [[23.2, ngon(8, 1.8)], [24, ngon(8, 2.6)], [24.4, ngon(8, 2.6)]], { paint: 'dark', ends: ['dark', 'dark'] });
}
/** What is left of a bunker or a gun: its footing, cracked, with slabs of its roof down across it. */
export function ruin(k) {
  stack(k, [[-3, ngon(10, 17, 1.15, 1)], [0.4, ngon(10, 15, 1.15, 1)], [1.4, ngon(10, 11, 1.15, 1)]], { paint: 'patch', ends: ['patch', 'dark'] });
  const slabs = [[-6, 1.5, -3, 0.5, 0.4, 0.3, 9], [5, 2, 2, -0.35, 1.3, -0.4, 11], [0, 1.2, 7, 0.7, 2.4, 0.2, 8], [8, 1, -7, 0.9, -0.5, 0.5, 6], [-8, 1, 5, -0.8, 0.9, -0.3, 6]];
  for (const [x, y, z, a, b, c, l] of slabs) stand(k, [x, y, z], [a, b, c], () => block(k, [l * 0.8, 1.4, l], [0, 0, 0], { paint: 'dark' }));
  for (const [x, z, h, r] of [[-3, -9, 6, 0.3], [4, -8, 4.5, -0.4], [9, 3, 5, 0.5], [-9, 0, 4, -0.2]]) stand(k, [x, 0, z], [r, 0, r], () => block(k, [2.2, h, 1.6], [0, 0, 0], { paint: 'patch', top: [0.6, 0.6] }));
}
