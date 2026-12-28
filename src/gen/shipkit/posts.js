// What stands at a front line's post beside its flak gun (the ground war design, §3 and §7b): the bunker, a low dome of concrete
// round a lit slit with two guns in it, and the mast whose lamp says whose the post is. Numbers are game units; -z is the front.
import { block, door, hoop, lamp, ngon, pipe, round, slab, stack } from './groundparts.js';
import { lifts, yaws } from './vehicleparts.js';

const HINGE = [0, 5, -4.5], OUT = 3.4;
/** The bunker, as vehicles.js has a vehicle: it is in its navy's paint, and its guns turn as a turret's do. */
export const BUNKER = Object.freeze({
  foot: 5, reach: 19, gun: HINGE, abreast: 1, muzzles: [[-OUT, 5.1, -18], [OUT, 5.1, -18]],
  draw(b) {
    stack(b, [[-3, ngon(10, 17, 1.15, 1)], [0.4, ngon(10, 16, 1.15, 1)], [1.8, ngon(10, 13, 1.15, 1)]], { paint: 'patch', ends: ['patch', 'patch'] });
    stack(b, [[1.2, ngon(8, 11, 1.2, 1)], [4.2, ngon(8, 10.6, 1.2, 1)]], { paint: 'body', ends: ['dark', 'dark'] });
    stack(b, [[4.2, ngon(8, 10, 1.2, 0.98)], [5.7, ngon(8, 10, 1.2, 0.98)]], { paint: (_, i) => (i > 4 || i < 3 ? 'lamp' : 'dark'), ends: ['dark', 'dark'] });
    stack(b, [[5.5, ngon(8, 12, 1.2, 1)], [6.8, ngon(8, 12.2, 1.2, 1)], [8.8, ngon(8, 8.4, 1.2, 1)], [9.4, ngon(8, 5, 1.2, 1)]], { paint: (r) => (r === 1 ? 'body' : r ? 'patch' : 'dark'), ends: ['dark', 'body'] });
    round(b, 6, (i) => { if (i) slab(b, [[-14.7, 1], [-11.4, 4.4], [-9.8, 4.4], [-9.8, 1]], -1.2, 1.2, { paint: 'dark', ends: ['dark', 'dark'] }); });
    door(b, [0, 1.2, 10.8], 3.4, Math.PI, { lit: true });
    block(b, [5.1, 0.3, 5.7], [0, 9.3, 0], { paint: 'dark' });
    lamp(b, [4.4, 0.12, 5], [0, 9.6, 0]);
    pipe(b, [0, 1.2, HINGE[2]], [0, 5, HINGE[2]], 1.4, { n: 8, paint: 'dark', ends: [true, true] });
    b.move(HINGE, yaws(0), () => {
      pipe(b, [-OUT - 1, 5, HINGE[2]], [OUT + 1, 5, HINGE[2]], 0.7, { n: 8, paint: 'dark', ends: [true, true] });
      b.move(HINGE, lifts(0, 1.2), () => {
        for (const x of [-OUT, OUT]) {
          pipe(b, [x, 5, -4], [x, 5.1, -17.6], 0.6, { n: 8, paint: 'metal', ends: [true, true] });
          pipe(b, [x, 5.05, -15.4], [x, 5.1, -18], 0.95, { r1: 0.62, n: 8, paint: 'dark', ends: [true, true] });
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
