// Three fronts for the Hegemony's capital, each from station -22 forward. Not a weapon stuck on: the bow of a warship, in the
// same hung plate as the slopes behind it. Each: `guns`, its forward batteries as axe.js lists them; `node`, its fire control's
// place and way; `point`, its upper small guns; `keel`, where the keel starts; `draw`.
import { SIDES, hash, mix, soup } from '../shapes.js';
import { brick, pipes } from '../parts.js';
import { bolts, frames, number, slabs, trench } from './works.js';

const pair = (name, [x, y, z], [a, b, c], u, foot) => SIDES.map((s) => [`${name}-${s > 0 ? 'r' : 'l'}`, [s * x, y, z], [s * a, b, c], u, 0, foot]);

// ---------------------------------------------------------------------------------------------------------------------
// The Ram: shells of plate, each lapping the next, drawn in to one upright forging that runs from the deck down into the keel.

const RAM = [[0, 1], [0.3, 1], [0.88, 0.24], [1, 0.04], [1, -0.62], [0.62, -1], [0, -1]];
const ram = {
  guns: [['fore-1', [0, 9.4, -22.6], [0, 1, 0], 1.8, 0, 1.5], ...pair('prong', [8.6, 6.9, -27.0], [0.3, 1, 0], 1.4, 1.8)],
  node: [[0, 7.5, -32.6], [0, 1, 0]], point: [9.6, 6.2, -21.0], keel: -29,
  * draw(k) {
    const paint = (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 5 ? 'patch' : 'dark');
    k.hull([[-43.4, 0.9, 5.3, 6.6], [-39.4, 3.8, 5.9, 7.0], [-34, 7.6, 6.0, 7.0], [-22, 13.6, 8.0, 7.2]], { section: RAM, paint: (z, s) => (Math.abs(s) < 2 ? 'patch' : 'dark'), ends: ['patch', 'dark'] });
    const [N, M, L] = [[[-41.6, 3.0, 4.9, 6.9], [-35.0, 8.4, 6.0, 7.8]], [[-37.0, 7.4, 5.9, 7.8], [-36.2, 8.8, 6.5, 8.2], [-28.0, 13.6, 7.7, 8.3]], [[-30.0, 13.0, 7.7, 8.2], [-29.2, 14.3, 8.4, 8.5], [-21.9, 17.2, 9.0, 8.0]]].map((keys) => k.hull(keys, { section: RAM, paint, ends: ['dark', 'dark'] }));
    for (const [h, z0, z1, n, salt] of [[N, -40.4, -35.4, 1, 1], [M, -35.9, -28.3, 2, 4], [L, -28.9, -22.2, 2, 8]]) {
      slabs(k, h, [z0, z1], n, [1.06, 1.94], { rise: 0.34, salt }); slabs(k, h, [z0, z1], n, [3.04, 3.96], { rise: 0.4, salt: salt + 1 }); slabs(k, h, [z0, z1], n, [4.06, 4.94], { rise: 0.34, salt: salt + 2, dress: false, lugs: false });
      slabs(k, h, [z0, z1], n + 1, [0.1, 0.9], { rise: 0.2, gap: 0.24, salt: salt + 3, lugs: false, dress: false }); slabs(k, h, [z0, z1], n, [2.08, 2.92], { rise: 0.1, salt: salt + 6, lugs: false, dress: false, paint: 'dark' });
      if (h !== N) { frames(k, h, [z0 - 0.25], [0.1, 5.9], { wide: 0.8, rise: 0.55, paint: 'body' }); bolts(k, h, [z0 - 0.25, 1.05], [z0 - 0.25, 1.95], 7, 0.56, { size: 0.24 }); bolts(k, h, [z0 - 0.25, 3.08], [z0 - 0.25, 3.92], 6, 0.56, { size: 0.24 }); }
    }
    number(k, M, [4, 1], -33.8, [3.25, 3.62], 0.95, 0.56);
    // The forefoot: the keel brought forward full depth and drawn in to the stem.
    const V = k.hull([[-43, 1.2, 0.4, 10.4, 0, -5.4], [-38, 4.0, 0.4, 11.0, 0, -5.4], [-30, 6.2, 0.4, 11.0, 0, -5.4], [-20, 5.0, 0.4, 10.2, 0, -5.4], [-10, 3.2, 0.4, 9.8, 0, -5.4]], { section: [[0, 1], [1, 1], [1, -0.5], [0.4, -1], [0, -1]], paint: (z, s) => (Math.abs(s) > 3 ? 'patch' : 'dark'), ends: ['patch', 'dark'] });
    slabs(k, V, [-39.4, -11], 5, [1.3, 1.98], { rise: 0.4, salt: 31, lap: 0.06 }); slabs(k, V, [-39.4, -11], 5, [2.05, 2.94], { rise: 0.36, salt: 33, paint: 'patch' }); slabs(k, V, [-41, -12], 5, [3.1, 3.9], { rise: 0.24, salt: 35, dress: false, lugs: false, paint: 'patch' });
    frames(k, V, [-35.6, -23.4], [1.25, 3.94], { wide: 0.9, rise: 0.75, paint: 'body' }); pipes(k, V, -41, -11, [1.12], { r: 0.26 });
    yield;
    // The stem: from over the deck to the foot of the keel, proud of all it closes; its foot foremost, its edge bare steel.
    const stem = (off, z) => [[z + 6.0, 0.02 + off, 6.4], [z + 3.2, 0.02 + off, 5.6], [z + 1.0, 0.02 + off, 0], [z, 0.02 + off, -8], [z + 0.8, 0.02 + off, -13.6], [z + 3.6, 0.02 + off, -16.9]];
    const rows = [[0, -45], [1.3, -44.0], [3.3, -42.4], [5.1, -40.2]].map(([w, z]) => stem(w, z).map(([a, b, c], i) => [b, c, i === 0 ? Math.max(a, z + 6) : a])), q = soup(), n = rows[0].length;
    for (const s of SIDES) for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const P = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]].map(([x, y, z]) => [s * x, y, z]); q.facing([s, 0, -0.4], ...P, i === 0 ? 'patch' : 'body'); }
    for (const j of [0, n - 1]) for (let i = 0; i < rows.length - 1; i++) { const [a, b] = [rows[i][j], rows[i + 1][j]]; q.facing([0, j ? -1 : 1, -0.5], a, b, [-b[0], b[1], b[2]], [-a[0], a[1], a[2]], 'patch'); }
    for (let j = 0; j < n - 1; j++) { const [a, b] = [rows[3][j], rows[3][j + 1]]; q.facing([0, 0, 1], a, b, [-b[0], b[1], b[2]], [-a[0], a[1], a[2]], 'dark'); }
    // Its cheeks: a row of plates down each, bolted, no two of a length.
    for (const s of SIDES) for (const [u0, u1] of [[0.03, 0.2], [0.23, 0.34], [0.37, 0.58], [0.61, 0.72], [0.75, 0.97]]) {
      const on = (r, u) => { const f = u * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i; return [0, 1, 2].map((c) => mix(rows[r][i][c], rows[r][i + 1][c], t)); };
      const at = (v, u) => { const a = on(1, u), b = on(2, u), c = on(3, u), p = v < 0.5 ? a.map((w, i) => mix(w, b[i], v * 2)) : b.map((w, i) => mix(w, c[i], v * 2 - 1)); return [s * (p[0] + 0.3), p[1], p[2]]; };
      const own = hash(u0 * 31, 3) < 0.35 ? 'patch' : 'body';
      for (const [v0, v1] of [[0.12, 0.5], [0.5, 0.96]]) q.facing([s, 0, -0.3], at(v0, u0), at(v0, u1), at(v1, u1), at(v1, u0), own);
      const low = (p) => [p[0] - s * 0.34, p[1], p[2]];
      for (const [a, b, way] of [[at(0.12, u0), at(0.12, u1), [0, 0, -1]], [at(0.12, u0), at(0.5, u0), [0, 1, 0]], [at(0.5, u0), at(0.96, u0), [0, 1, 0]], [at(0.12, u1), at(0.5, u1), [0, -1, 0]], [at(0.5, u1), at(0.96, u1), [0, -1, 0]]]) q.facing(way, a, b, low(b), low(a), own);
      for (const v of [0.24, 0.84]) for (const u of [mix(u0, u1, 0.2), mix(u0, u1, 0.8)]) brick(k, [0.24, 0.3, 0.3], at(v, u), 'dark');
    }
    q.into(k);
    k.plate(M, [-34.9, -34.4], [1.06, 1.94], { rise: 0.62, both: true, paint: 'accent' });
    for (const s of SIDES) { const p = L.at(-25.6, s * 3.5, 0.5); k.box([0.8, 2.6, 3.0], p, { paint: 'dark', both: false, cut: 0.4 }); k.box([0.9, 1.8, 0.7], [p[0] + s * 0.1, p[1] - 0.1, p[2]], { paint: 'patch', both: false, cut: 0.2 }); k.box([0.9, 0.5, 2.0], [p[0] + s * 0.12, p[1] - 0.8, p[2]], { paint: 'patch', both: false, cut: 0.15 }); } // its anchors, home in their wells
    yield;
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// The Gate: a low split bow. Two short thick forks close together, and between them, roofed by nothing, the launch channel.

const FORK = [[0, 1], [0.5, 1], [1, 0.3], [1, -0.55], [0.6, -1], [0, -1]];
const gate = {
  guns: [['fore-1', [0, 9.4, -22.4], [0, 1, 0], 1.8, 0, 1.5], ...pair('prong', [9.2, 5.1, -32.6], [0.1, 1, 0], 1.45, 1.6)],
  node: [[0, -0.6, -30.4], [0, 0, -1]], point: [9.6, 6.2, -21.2], keel: -31,
  * draw(k) {
    const paint = (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 4 ? 'patch' : 'dark');
    const W = k.hull([[-40.6, 5.0, 3.3, 4.8, 8.4, -2.0], [-36, 5.4, 4.6, 5.4, 8.7, -1.8], [-29.6, 6.2, 5.9, 5.9, 9.3, -1.6], [-21.9, 7.4, 7.4, 6.2, 9.9, -1.4]], { section: FORK, both: true, paint, ends: ['body', 'dark'] });
    const own = { twin: true };
    for (const [z0, z1, n, salt] of [[-39.7, -36.2, 1, 1], [-35.6, -29.8, 1, 5], [-29.2, -22.2, 2, 7]]) {
      const lap = 0.12;
      for (const [s0, s1, rise, o] of [[1.06, 1.92, 0.5, {}], [2.08, 2.92, 0.46, {}], [3.06, 3.9, 0.36, { dress: false }], [-0.9, 0.9, 0.24, { dress: false, lugs: false }], [-1.92, -1.06, 0.4, { dress: false }], [-2.92, -2.08, 0.24, { dress: false, lugs: false }]]) slabs(k, W, [z0, z1], n, [s0, s1], { ...own, lap, rise, salt: salt + Math.round(s0 * 3), ...o });
      frames(k, W, [z0 - 0.25], [-3.9, 3.9], { wide: 0.5, rise: 0.34 });
    }
    // Their toes: a blunt chisel of one thick casting each, two great plates bolted to its face.
    const T = k.hull([[-45, 4.0, 0.2, 3.3, 7.9, -2.0], [-44.4, 4.7, 1.3, 4.2, 8.0, -2.0], [-41.0, 5.4, 3.5, 5.2, 8.35, -2.0], [-40.0, 5.4, 3.8, 5.2, 8.4, -2.0]], { section: FORK, both: true, cuts: [-44.5], paint: (z) => (z < -44.5 ? 'patch' : 'dark'), ends: ['dark', 'dark'] });
    for (const [a, b] of [[0.06, 0.34], [0.38, 0.62], [0.66, 0.94], [1.06, 1.94], [2.08, 2.92], [3.08, 3.9]]) for (const e of [1, -1]) k.plate(T, [-44.3, -41.2], e > 0 ? [a, b] : [-b, -a], { rise: 0.3, both: true, paint: a === 0.38 || a > 3 ? 'patch' : 'body' });
    for (const s of SIDES) {
      for (const [x, w, paint] of [[-1.75, 2.9, 'body'], [1.65, 3.3, 'patch']]) k.box([w, 2.7, 0.5], [s * (7.9 + x), -3.5, -44.95], { paint, both: false, cut: 0.16 });
      k.box([1.2, 1.2, 0.5], [s * 9.9, -3.6, -45.1], { paint: 'dark', both: false, cut: 0.3 }); // a hawse, and bolts round the seam
      for (let i = 0; i < 5; i++) for (const y of [-2.3, -4.7]) brick(k, [0.2, 0.2, 0.16], [s * (5.1 + i * 1.3), y, -45.22], 'dark');
    }
    for (const q of [[0.1, 0.97], [1.03, 1.9]]) k.plate(T, [-40.98, -40.42], q, { rise: 0.42, both: true, paint: 'accent' });
    bolts(k, T, [-40.65, 2.1], [-40.65, 2.9], 7, 0.08, { twin: true, size: 0.22 });
    number(k, W, [4, 1], -34.2, [2.22, 2.56], 1.05, 0.7, { twin: true });
    k.plate(T, [-40.9, -40.4], [0.1, 1.9], { rise: 0.2, both: true, paint: 'accent' });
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
export const BOWS = { ram, gate, glacis };
