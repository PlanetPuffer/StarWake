// The Axe's front, from station -22 forward: the castle's own slopes brought down to the bow in three steps, blunt and full
// width, over a deep chin that runs back into the keel. `guns`: its forward batteries as axe.js lists them; `node`: its fire
// control's place and way; `point`: its upper small guns; `keel`: where the keel starts; `draw`. In the ship kit's units.
import { SIDES, hash } from '../shapes.js';
import { pipes } from '../parts.js';
import { frames, number, slabs, trench } from './works.js';

const pair = (name, [x, y, z], [a, b, c], u, foot) => SIDES.map((s) => [`${name}-${s > 0 ? 'r' : 'l'}`, [s * x, y, z], [s * a, b, c], u, 0, foot]);

const STEP = [[0, 1], [0.66, 1], [1, 0.34], [1, -0.5], [0.8, -1], [0, -1]];
export const bow = {
  guns: [['fore-1', [0, 10.0, -23.4], [0, 1, 0], 1.8, 0, 1.4], ...pair('prong', [6.9, 6.7, -32.0], [0, 1, 0], 1.45, 1.2)],
  node: [[0, 3.1, -39.4], [0, 1, -0.5]], point: [10.4, 6.6, -23.6], keel: -26,
  * draw(k) {
    const paint = (b) => (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 4 || (z < b && Math.abs(s) > 3) ? 'patch' : 'dark');
    const A = k.hull([[-44.6, 9.0, 0.3, 1.7, 0, -2.5], [-41.0, 12.6, 3.6, 4.8, 0, -1.4], [-34, 15.0, 3.8, 5.8, 0, -1.4], [-21.9, 18.2, 4.0, 6.2, 0, -1.4]], { section: STEP, paint: paint(-41), ends: ['body', 'dark'] });
    const B = k.hull([[-37.6, 8.4, 0.2, 1.4, 0, 2.6], [-34.4, 11.4, 3.2, 1.4, 0, 2.6], [-21.9, 14.0, 3.4, 1.4, 0, 2.6]], { section: STEP, paint: paint(-34.4), ends: ['body', 'dark'] });
    const C = k.hull([[-29.4, 5.2, 0.6, 1.2, 0, 5.8], [-26.8, 7.6, 2.9, 1.2, 0, 5.8], [-21.9, 9.0, 3.1, 1.2, 0, 5.8]], { section: STEP, paint: paint(-26.8), ends: ['body', 'dark'] });
    for (const [h, a, b, z1, salt] of [[A, -44.4, -41.1, -22.2, 1], [B, -37.4, -34.6, -22.2, 5], [C, -29.2, -26.9, -22.2, 9]]) {
      // The step's face in upright slabs, side by side, then its terrace and its flank.
      for (const [s0, s1] of [[0.02, 0.23], [0.27, 0.48], [0.52, 0.73], [0.77, 0.98], [1.06, 1.48], [1.54, 1.94], [2.07, 2.93]]) { k.plate(h, [a, b], [s0, s1], { rise: 0.42, both: true, paint: hash(s0 * 9, salt) < 0.3 ? 'patch' : 'body' }); }
      frames(k, h, [b + 0.05], [0, 1.96], { wide: 0.6, rise: 0.56, paint: 'patch' });
      const n = Math.round((z1 - b) / 5);
      slabs(k, h, [b + 0.2, z1], n, [1.06, 1.94], { rise: 0.42, salt }); slabs(k, h, [b + 0.2, z1], n + 1, [2.06, 2.94], { rise: 0.4, salt: salt + 1 }); slabs(k, h, [b + 0.2, z1], n + 1, [0.1, 0.94], { rise: 0.18, salt: salt + 2, dress: false, lugs: false });
    }
    slabs(k, A, [-40.8, -22.2], 4, [3.06, 3.94], { rise: 0.36, salt: 21, dress: false, paint: 'patch' }); number(k, A, [4, 1], -39.0, [2.2, 2.56], 1.05, 0.64); trench(k, A, [-40, -22.4], 2.0, { salt: 3, big: 0.4 });
    k.plate(B, [-35.0, -34.6], [0.06, 1.96], { rise: 0.62, both: true, paint: 'accent' });
    yield;
    // The chin: as deep as the keel it runs back into, faced with three great plates, its cheeks buttressed.
    const D = k.hull([[-43.4, 7.2, 1.4, 0.6, 0, -5.0], [-40.6, 9.0, 1.4, 6.6, 0, -5.0], [-36, 9.6, 1.4, 10.0, 0, -5.0], [-27, 8.6, 1.4, 10.4, 0, -5.0], [-18, 4.4, 1.4, 9.0, 0, -5.2], [-12, 3.0, 1.4, 8.6, 0, -5.2]], { section: [[0, 1], [1, 1], [1, -0.42], [0.62, -1], [0, -1]], paint: (z, s) => (z > -40.6 && Math.abs(s) > 3 ? 'patch' : 'dark'), ends: ['body', 'dark'] });
    for (const [a, b, paint] of [[2.06, 2.94, 'body'], [3.08, 3.36, 'patch'], [3.41, 3.64, 'body'], [3.69, 3.94, 'body']]) k.plate(D, [-43.2, -40.8], [a, b], { rise: 0.44, both: true, paint }); // great plates on its face
    slabs(k, D, [-40.4, -36.2], 1, [1.4, 1.98], { rise: 0.4, salt: 2, dress: false }); slabs(k, D, [-35.8, -12.4], 4, [1.4, 1.98], { rise: 0.44, salt: 4 });
    slabs(k, D, [-40.4, -36.2], 1, [2.06, 2.94], { rise: 0.4, salt: 6, dress: false, paint: 'patch' }); slabs(k, D, [-35.8, -12.4], 4, [2.06, 2.94], { rise: 0.4, salt: 8, paint: 'patch' }); slabs(k, D, [-40.4, -12.4], 5, [3.1, 3.94], { rise: 0.24, salt: 9, dress: false, lugs: false });
    frames(k, D, [-36, -29.9, -24.1], [1.3, 3.96], { wide: 0.9, rise: 0.85, paint: 'body' });
    pipes(k, D, -40, -18, [1.28], { r: 0.24 });
    yield;
  },
};
