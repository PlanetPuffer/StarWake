// Three fronts for the Hegemony's capital, each from station -22 forward. Not a weapon stuck on: the bow of a warship, in the
// same hung plate as the slopes behind it. Each: `guns`, its forward batteries as axe.js lists them; `node`, its fire control's
// place and way; `point`, its upper small guns; `keel`, where the keel starts; `draw`.
import { SIDES, clamp, hash, mix, soup } from '../shapes.js';
import { brick, pipes } from '../parts.js';
import { bolts, frames, slabs, trench } from './works.js';

const pair = (name, [x, y, z], [a, b, c], u, foot) => SIDES.map((s) => [`${name}-${s > 0 ? 'r' : 'l'}`, [s * x, y, z], [s * a, b, c], u, 0, foot]);

// ---------------------------------------------------------------------------------------------------------------------
// The Ram: three shells of plate, each lapping the next, drawn in to a hard upright stem.

const RAM = [[0, 1], [0.3, 1], [0.88, 0.24], [1, 0.04], [1, -0.62], [0.62, -1], [0, -1]];
const lean = ([x, y, z]) => [x, y, z + clamp((-27 - z) / 14) * 0.2 * (y + 6)]; // the stem rakes back as it rises, its foot foremost
const ram = {
  guns: [['fore-1', [0, 9.4, -22.6], [0, 1, 0], 1.8, 0, 1.5], ...pair('prong', [8.3, 7.0, -27.6], [0.25, 1, 0], 1.4, 1.6)],
  node: [[0, 7.7, -33.4], [0, 1, 0]], point: [9.6, 6.2, -21.2], keel: -34,
  * draw(k) {
    k.turned(lean, () => {
      const paint = (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 5 ? 'patch' : 'dark');
      k.hull([[-42, 1.4, 4.2, 6.4], [-34, 8.4, 5.6, 7.0], [-22, 13.6, 8.0, 7.2]], { section: RAM, paint: 'soot', ends: ['soot', 'soot'] });
      const shells = [[[-45, 0.35, 4.3, 7.0], [-43.8, 1.5, 4.5, 7.2], [-35.6, 8.3, 6.0, 7.7]], [[-37.4, 7.5, 6.2, 7.9], [-36.8, 8.4, 6.6, 8.2], [-28.4, 12.9, 7.8, 8.3]], [[-30.4, 12.4, 7.9, 8.2], [-29.8, 13.2, 8.4, 8.5], [-21.9, 15.2, 9.0, 8.0]]]
        .map((keys) => k.hull(keys, { section: RAM, paint, ends: ['dark', 'dark'] }));
      const [N, M, L] = shells;
      for (const [h, z0, z1, n, salt] of [[N, -43.6, -36, 2, 1], [M, -36.4, -28.8, 2, 4], [L, -29.4, -22.2, 2, 8]]) {
        slabs(k, h, [z0, z1], n, [1.06, 1.94], { rise: 0.34, salt }); slabs(k, h, [z0, z1], n, [3.04, 3.96], { rise: 0.4, salt: salt + 1 }); slabs(k, h, [z0, z1], n, [4.06, 4.94], { rise: 0.34, salt: salt + 2, dress: false });
        slabs(k, h, [z0, z1], n, [0.1, 0.9], { rise: 0.2, gap: 0.24, salt: salt + 3, lugs: false, dress: false });
        trench(k, h, [z0, z1], 2.5, { salt, big: 0.4 }); frames(k, h, [z0 + 0.1], [0.1, 5.9], { wide: 0.7, rise: 0.5, paint: 'body' }); bolts(k, h, [z0 + 0.1, 1.05], [z0 + 0.1, 1.95], 5, 0.52); bolts(k, h, [z0 + 0.1, 3.08], [z0 + 0.1, 3.92], 4, 0.52);
      }
      // The stem: one forging, proud of the plates it closes, a lip of bare steel down its edge.
      const S = k.hull([[-45.6, 0.14, 4.9, 7.8], [-43.4, 2.2, 5.3, 8.1], [-41.8, 3.5, 5.4, 8.1]], { section: [[0, 1], [0.5, 1], [1, 0.7], [1, -0.72], [0.5, -1], [0, -1]], paint: (z) => (z < -44.6 ? 'metal' : 'body'), cuts: [-44.6], ends: ['metal', 'dark'] });
      for (const s of [2.12, 2.42, 2.72]) k.plate(S, [-43.2, -42.0], [s, s + 0.16], { rise: 0.18, both: true, paint: 'dark' });
      k.plate(M, [-35.4, -34.8], [1.06, 1.94], { rise: 0.62, both: true, paint: 'accent' });
      for (const s of SIDES) { const p = L.at(-26, s * 3.5, 0.5); k.box([0.8, 2.6, 3.0], p, { paint: 'dark', both: false, cut: 0.4 }); k.box([0.9, 1.8, 0.7], [p[0] + s * 0.1, p[1] - 0.1, p[2]], { paint: 'metal', both: false, cut: 0.2 }); k.box([0.9, 0.5, 2.0], [p[0] + s * 0.12, p[1] - 0.8, p[2]], { paint: 'metal', both: false, cut: 0.15 }); } // its anchors, home in their wells
    });
    yield;
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// The Gate: a low split bow. Two short thick forks close together, and between them, roofed by nothing, the launch channel.

const FORK = [[0, 1], [0.5, 1], [1, 0.3], [1, -0.55], [0.6, -1], [0, -1]];
const gate = {
  guns: [['fore-1', [0, 9.4, -22.4], [0, 1, 0], 1.8, 0, 1.5], ...pair('prong', [8.7, 5.0, -33.0], [0.1, 1, 0], 1.45, 1.5)],
  node: [[0, -0.6, -30.4], [0, 0, -1]], point: [9.6, 6.2, -21.2], keel: -31,
  * draw(k) {
    const paint = (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 4 ? 'patch' : 'dark');
    const W = k.hull([[-45, 3.0, 1.2, 2.0, 7.4, -2.0], [-43.4, 4.3, 3.2, 3.8, 7.7, -2.0], [-36, 5.0, 4.9, 5.0, 8.2, -1.8], [-29.6, 5.6, 6.0, 5.6, 8.7, -1.6], [-21.9, 6.3, 7.4, 6.0, 8.9, -1.4]], { section: FORK, both: true, paint, ends: ['body', 'dark'] });
    const own = { twin: true };
    for (const [z0, z1, n, salt] of [[-43.2, -36.2, 2, 1], [-35.6, -29.8, 1, 5], [-29.2, -22.2, 2, 7]]) {
      const lap = 0.12;
      for (const [s0, s1, rise, o] of [[1.06, 1.92, 0.5, {}], [2.08, 2.92, 0.46, {}], [3.06, 3.9, 0.36, { dress: false }], [-0.9, 0.9, 0.24, { dress: false, lugs: false }], [-1.92, -1.06, 0.4, { dress: false }], [-2.92, -2.08, 0.24, { dress: false, lugs: false }]]) slabs(k, W, [z0, z1], n, [s0, s1], { ...own, lap, rise, salt: salt + Math.round(s0 * 3), ...o });
      frames(k, W, [z0 - 0.25], [-3.9, 3.9], { wide: 0.5, rise: 0.34 });
    }
    // Their toes: a cap of one thick casting, bare steel where it meets things.
    const T = k.hull([[-45, 2.5, 0.9, 1.7, 7.4, -2.0], [-44.7, 3.5, 2.0, 2.8, 7.4, -2.0], [-42.6, 4.9, 4.0, 4.5, 7.7, -2.0], [-41.6, 4.9, 4.1, 4.6, 7.75, -2.0]], { section: FORK, both: true, paint: (z) => (z < -44.7 ? 'metal' : 'body'), ends: ['metal', 'dark'] });
    k.plate(T, [-42.3, -41.9], [0.1, 2.9], { rise: 0.12, both: true, paint: 'accent' });
    yield;
    // The channel: floor, rails, ribbed walls with a low light, a bulkhead at its end under a sloped brow.
    k.hull([[-40.6, 3.4, 0.4, 0.5, 0, -5.4], [-39, 4.2, 0.7, 1.0, 0, -5.4], [-22, 4.6, 0.7, 1.6, 0, -5.4]], { section: 'block', paint: (z, s) => (Math.abs(s) < 1 ? 'soot' : 'patch'), ends: ['body', 'dark'] });
    for (const s of SIDES) { k.box([0.4, 0.5, 14], [s * 1.5, -4.5, -33.4], { paint: 'metal', both: false, cut: 0 }); for (let i = 0; i < 6; i++) { const z = -39.6 + i * 1.75; k.box([0.7, 6.4, 0.5], [s * (3.35 - 0.02 * i), -1.6, z], { paint: 'patch', both: false, cut: 0.08 }); if (i % 2) brick(k, [0.16, 0.16, 1.0], [s * 3.1, 0.2, z + 0.9], 'vein'); } pipesIn(k, s); }
    for (let i = 0; i < 7; i++) k.box([3.6, 0.16, 0.5], [0, -4.6, -39 + i * 1.5], { paint: i % 2 ? 'dark' : 'patch', both: false, cut: 0 });
    k.box([2.0, 0.8, 1.5], [0, -4.0, -33], { paint: 'dark', both: false, nose: [0.7, 0.5], cut: 0.15 }); // the shuttle on its rails
    k.box([7.6, 9.4, 1.6], [0, -1.0, -29.0], { paint: 'dark', both: false, cut: 0.3 });
    const G = k.hull([[-30.2, 3.6, 0.3, 0.8, 0, 4.2], [-28.8, 4.0, 1.7, 1.2, 0, 4.2], [-21.9, 5.0, 4.3, 1.4, 0, 4.4]], { section: [[0, 1], [0.7, 1], [1, 0.2], [1, -1], [0, -1]], paint: 'dark', ends: ['body', 'dark'] });
    slabs(k, G, [-28.7, -24.4], 1, [0.08, 0.92], { rise: 0.24, salt: 3, dress: false }); slabs(k, G, [-28.7, -22.1], 2, [1.08, 1.92], { rise: 0.28, salt: 5, dress: false });
    // Two beams tie the forks over it, buffers at their ends.
    for (const z of [-37.4]) { k.box([8.4, 0.9, 1.1], [0, 1.5, z], { paint: 'body', both: false, cut: 0.2 }); for (const s of SIDES) k.rod([s * 2.2, 1.5, z], [s * 4.6, 1.5, z], 0.75, { seg: 8, paint: 'dark' }); }
    yield;
  },
};
const pipesIn = (k, s) => { for (const [y, r] of [[-3.2, 0.24], [1.0, 0.18]]) k.rod([s * 3.15, y, -40], [s * 3.0, y, -29.6], r, { seg: 6, paint: 'metal' }); };

// ---------------------------------------------------------------------------------------------------------------------
// The Bastion front: the castle's own slopes brought down to the bow in steps, blunt and full width, over a deep underslung chin.

const STEP = [[0, 1], [0.66, 1], [1, 0.34], [1, -0.5], [0.8, -1], [0, -1]];
const glacis = {
  guns: [['fore-1', [0, 10.0, -23.4], [0, 1, 0], 1.8, 0, 1.4], ...pair('prong', [6.9, 6.7, -32.0], [0, 1, 0], 1.45, 1.2)],
  node: [[0, 3.1, -39.4], [0, 1, -0.5]], point: [10.4, 6.6, -23.6], keel: -26,
  * draw(k) {
    const paint = (z, s) => (Math.abs(s) < 1 ? 'patch' : Math.abs(s) > 4 ? 'patch' : 'dark');
    const A = k.hull([[-44.2, 8.0, -0.6, 3.0, 0, -1.4], [-41.2, 11.2, 3.6, 4.6, 0, -1.4], [-34, 13.0, 3.8, 5.6, 0, -1.4], [-21.9, 15.0, 4.0, 6.2, 0, -1.4]], { section: STEP, paint, ends: ['body', 'dark'] });
    const B = k.hull([[-37.6, 7.8, 0.6, 1.4, 0, 2.6], [-34.8, 10.6, 3.2, 1.4, 0, 2.6], [-21.9, 12.6, 3.4, 1.4, 0, 2.6]], { section: STEP, paint, ends: ['body', 'dark'] });
    const C = k.hull([[-29.4, 5.2, 0.6, 1.2, 0, 5.8], [-26.8, 7.6, 2.9, 1.2, 0, 5.8], [-21.9, 9.0, 3.1, 1.2, 0, 5.8]], { section: STEP, paint, ends: ['body', 'dark'] });
    for (const [h, a, b, z1, salt] of [[A, -44, -41.3, -22.2, 1], [B, -37.4, -34.9, -22.2, 5], [C, -29.2, -26.9, -22.2, 9]]) {
      // The step's face in upright slabs, side by side, then its terrace and its flank.
      for (const [s0, s1] of [[0.06, 0.32], [0.36, 0.64], [0.68, 0.98], [1.05, 1.95]]) { k.plate(h, [a, b], [s0, s1], { rise: 0.42, both: true, paint: hash(s0 * 9, salt) < 0.3 ? 'patch' : 'body' }); }
      const n = Math.round((z1 - b) / 5);
      slabs(k, h, [b + 0.2, z1], n, [1.06, 1.94], { rise: 0.42, salt }); slabs(k, h, [b + 0.2, z1], n + 1, [2.06, 2.94], { rise: 0.4, salt: salt + 1 }); slabs(k, h, [b + 0.2, z1], n + 1, [0.1, 0.94], { rise: 0.18, salt: salt + 2, dress: false, lugs: false });
    }
    slabs(k, A, [-43.6, -22.2], 4, [3.06, 3.94], { rise: 0.36, salt: 21, dress: false }); trench(k, A, [-40, -22.4], 2.0, { salt: 3, big: 0.4 });
    k.plate(B, [-35.3, -34.9], [0.06, 1.96], { rise: 0.62, both: true, paint: 'accent' });
    yield;
    // The chin: as deep as the keel it runs back into, faced with three great plates, its cheeks buttressed.
    const D = k.hull([[-42.6, 4.6, 1.4, 1.6, 0, -5.2], [-40.4, 6.6, 1.4, 6.4, 0, -5.2], [-36, 7.6, 1.4, 9.4, 0, -5.2], [-27, 7.2, 1.4, 9.8, 0, -5.2], [-18, 4.4, 1.4, 9.0, 0, -5.2], [-12, 3.0, 1.4, 8.6, 0, -5.2]], { section: [[0, 1], [1, 1], [1, -0.42], [0.62, -1], [0, -1]], paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'dark'), ends: ['body', 'dark'] });
    slabs(k, D, [-42.2, -36.2], 1, [1.4, 1.98], { rise: 0.4, salt: 2, dress: false }); slabs(k, D, [-35.8, -18.4], 3, [1.4, 1.98], { rise: 0.44, salt: 4 });
    slabs(k, D, [-41.8, -36.2], 1, [2.06, 2.94], { rise: 0.4, salt: 6, dress: false }); slabs(k, D, [-35.8, -18.4], 3, [2.06, 2.94], { rise: 0.4, salt: 8 }); slabs(k, D, [-41.4, -18.4], 4, [3.1, 3.94], { rise: 0.24, salt: 9, dress: false, lugs: false });
    frames(k, D, [-36, -29.9, -24.1], [1.3, 3.96], { wide: 0.9, rise: 0.85, paint: 'body' });
    pipes(k, D, -40, -18, [1.28], { r: 0.24 });
    yield;
  },
};
export const BOWS = { ram, gate, glacis };
void mix; void soup;
