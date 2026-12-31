// A yard's reactor on the Breaking Shore (sim/yards.js): the heart of some great ship, dragged out over the sand on the sledge it still
// lies on and set running again to feed the guns on her back. Its shielding is off in the middle, where its light shows between
// the ribs; two of its old pipes have been led to the box its cable goes up from. Drawn with the ground's own tools; it lies along x.
import { block, hatch, ngon, pipe, plate, run, stack, stand } from './groundparts.js';

const R = 1.75, Y = 2.55; // how thick it is, and how high its middle lies
/** `draw()` with what stands up in it lying along x, about the reactor's middle. */
const lying = (k, draw) => stand(k, [0, Y, 0], [0, 0, -Math.PI / 2], draw);
const ring = (k, x, r, wide, paint = 'metal') => stack(k, [[x - wide, ngon(12, r - 0.14)], [x - wide * 0.6, ngon(12, r)], [x + wide * 0.6, ngon(12, r)], [x + wide, ngon(12, r - 0.14)]], { paint, ends: ['dark', 'dark'] });

function sledge(k) {
  for (const s of [-1, 1]) {
    block(k, [8.6, 0.55, 0.62], [0, -0.35, s * 1.55], { paint: 'dark' });
    for (const e of [-1, 1]) pipe(k, [e * 4.1, -0.08, s * 1.55], [e * 5.1, 0.55, s * 1.55], 0.27, { r1: 0.2, paint: 'dark' }); // its runners' upturned ends
    for (const x of [-2.75, 2.75]) { // the saddles it lies in
      block(k, [0.7, 1.5, 0.5], [x, 0.1, s * 1.5], { paint: 'accent', top: [0.8, 0.7] });
      pipe(k, [x, 0.3, s * 1.5], [x, 1.5, s * 0.5], 0.22, { paint: 'dark' });
    }
  }
  for (const x of [-3.8, -1.3, 1.3, 3.8]) block(k, [0.42, 0.36, 3.6], [x, -0.18, 0], { paint: 'metal' });
}

function vessel(k) {
  lying(k, () => {
    stack(k, [[-1.15, ngon(12, 1.18)], [1.15, ngon(12, 1.18)]], { paint: 'vein', ends: [null, null] }); // what burns in it
    for (const s of [-1, 1]) {
      const at = (y) => s * y, shell = stack(k, (s > 0 ? [[1.05, R], [2.9, R], [3.45, R * 0.86], [3.95, R * 0.55], [4.1, R * 0.3]] : [[-4.1, R * 0.3], [-3.95, R * 0.55], [-3.45, R * 0.86], [-2.9, R], [-1.05, R]]).map(([y, r]) => [y, ngon(12, r)]), { paint: (b) => ((s > 0 ? b === 0 : b === 3) ? 'body' : 'patch'), ends: ['dark', 'dark'] });
      for (const j of [1, 2, 4, 7, 9, 10]) plate(k, shell.face(s > 0 ? 0 : 3, j), [0.1, 0.9], [0.14, 0.86], { paint: j % 3 === 1 ? 'accent' : 'patch', rise: 0.07 });
      ring(k, at(1.12), R + 0.2, 0.2, 'dark');
      ring(k, at(2.9), R + 0.12, 0.14);
    }
    for (let i = 0; i < 6; i++) { // the ribs over the open middle
      const a = ((i + 0.5) / 6) * Math.PI * 2, x = Math.sin(a) * (R + 0.02), z = -Math.cos(a) * (R + 0.02);
      pipe(k, [x, -1.2, z], [x, 1.2, z], 0.17, { n: 6, paint: 'metal' });
    }
  });
}

function works(k) {
  for (const x of [-2.1, 2.1]) hatch(k, [x, Y + R - 0.05, 0], 0.42);
  // Its old pipes, two led round to the box its cable leaves by, two cut short and stopped.
  block(k, [1.7, 1.5, 1], [0, 0.05, -2.75], { paint: 'body', cut: 0.16, cap: 'patch' });
  block(k, [1.1, 0.7, 0.08], [0, 0.5, -3.28], { paint: 'dark' });
  for (const s of [-1, 1]) {
    run(k, [[s * 2, Y + 0.3, -1.55], [s * 2, Y + 0.1, -2.5], [s * 1.7, 1, -2.75], [s * 0.7, 0.95, -2.75]], 0.24, { paint: 'metal', n: 6 });
    block(k, [0.3, 0.12, 0.05], [s * 0.45, 1.15, -3.27], { paint: 'lamp' });
    pipe(k, [s * 1.9, Y + 1.2, 1], [s * 1.9, Y + 1.75, 1.75], 0.3, { paint: 'metal', cap: 'dark' });
  }
  pipe(k, [0, 1.4, -2.75], [0, 3.55, -2.75], 0.17, { paint: 'dark' }); // the post its cable goes up from
  block(k, [0.7, 0.35, 0.5], [0, 3.1, -2.75], { paint: 'accent', cut: 0.08 });
}

/** As the rest of the ground's things are told (ground.js GROUND). */
export const REACTOR = Object.freeze({ foot: 1.8, reach: 5.2, rest: 0, guns: [], draw(k) { sledge(k); vessel(k); works(k); } });
