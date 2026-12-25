// The smoke gun: one long fat mortar barrel, off to one side, that lobs round smoke bombs; they roll down an open chute
// on its other side and in through the hinge. A thin tube low behind it sends the marker, the spark that shows where the
// smoke will open. One mouth, dark and empty: two of them, or a ball in a ring, made a face.
// Drawn as defences.js draws: two of the world's units to one of a drawing's, -z ahead.
import { TAU, block, footing, loft, ngon, pipe, plate, stack, stand } from '../ground-look/parts.js';
import { beam } from './grow.js';
import { ease, hoop, oct, slab } from './defences.js';

const AXLE = [0, 3.5, -0.2], BOMB = 1.15, N = 3, DOWN = [-0.5, -0.72, -0.48], FOOT = [3.55, 4.5, 0.1];
/** The barrel's mouth and the marker's, on the yoke. */
export const MOUTHS = [[-1.15, 0, -7.1], [-3.9, -0.75, -0.6]];
/** Where the chute's bomb `i` lies, 0 at its foot. */
const seat = (i) => FOOT.map((v, m) => v - DOWN[m] * i * 2.36);
/** A smoke bomb about the origin: a dark ball, an orange belt, a light that blinks. */
export function bomb(k, r = BOMB) {
  const rows = [-1, -0.72, -0.2, 0.2, 0.72, 1].map((y) => [y * r, ngon(9, r * Math.sqrt(Math.max(0.05, 1 - y * y * 0.97)))]);
  const g = stack(k, rows, { paint: (b) => (b === 2 ? 'accent' : b % 4 ? 'dark' : 'metal'), ends: ['fire', 'fire'] });
  for (const j of [0, 3, 6]) plate(k, g.face(2, j), [0.3, 0.7], [0.2, 0.8], { paint: 'fire', rise: 0.05 });
}
function base(k) {
  footing(k, 12, 6.0, 0.4, { deep: 1.6 });
  hoop(k, 16, 4.7, 4.1, 0.4, 0.62);
  for (const a of [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * TAU + TAU / 12)) stand(k, [0, 0, 0], [0, -a, 0], () => { block(k, [3.6, 0.95, 0.85], [0, -0.2, -5.75], { paint: 'body', top: [0.92, 0.5], cut: 0.12 }); block(k, [1.5, 0.12, 0.42], [0, 0.72, -5.75], { paint: 'accent', top: [0.9, 0.8] }); });
}
function turn(k) {
  stack(k, [[0.6, ngon(12, 4.35)], [1.0, ngon(12, 4.2)], [1.35, ngon(12, 3.4)]], { paint: (b) => (b ? 'body' : 'dark'), ends: [null, 'metal'] });
  // What the barrel hangs between: a plain wedge on its left, on its right the big housing the bombs roll into.
  slab(k, [[-2.3, 1.0], [2.5, 1.0], [1.2, 3.7], [0.5, 4.2], [-1.0, 4.2], [-1.6, 3.4]], -3.62, -3.1, { ends: ['patch', 'patch'] });
  pipe(k, [-3.7, AXLE[1], AXLE[2]], [-2.9, AXLE[1], AXLE[2]], 0.6, { n: 8, paint: 'metal', cap: 'accent' });
  slab(k, [[-2.5, 1.0], [2.9, 1.0], [2.5, 3.6], [1.5, 4.7], [-1.3, 4.7], [-2.2, 3.4]], 0.95, 2.75, { ends: ['body', 'body'] });
  block(k, [1.3, 0.1, 1.7], [1.85, 4.68, 0.1], { paint: 'accent' }); block(k, [0.14, 1.5, 2.0], [2.74, 2.1, 0.1], { paint: 'patch' });
  // A low box ahead, and what it sees by.
  block(k, [2.0, 0.95, 1.3], [2.3, 1.0, -3.0], { paint: 'body', top: [0.8, 0.55], cut: 0.14 });
  block(k, [1.2, 0.3, 0.2], [2.3, 1.3, -3.6], { paint: 'dark' }); block(k, [0.7, 0.08, 0.1], [2.3, 1.42, -3.7], { paint: 'lamp' });
  // The chute: two rails under the bombs and one behind them, on a leg up from the turntable.
  const out = (i, x, y, z) => { const [a, b, c] = seat(i); return [a + x, b + y, c + z]; };
  for (const [x, y, z] of [[0.15, -0.75, 1.0], [1.05, -0.75, 0.1], [0.5, 0.75, 0.95]]) beam(k, [out(-0.42, x, y, z), out(1, x, y, z), out(2.45, x, y, z)], [[0.3, 0.3]], { paint: 'metal' });
  for (const i of [0.5, 1.5, 2.35]) beam(k, [out(i, 1.15, -0.95, 0.0), out(i, 0.75, -0.6, 0.95), out(i, 0.5, 0.9, 1.05)], [[0.34, 0.34]], { paint: 'body' });
  beam(k, [[4.0, 0.9, 2.2], out(1.4, 0.75, -0.8, 0.8)], [[1.0, 0.9], [0.5, 0.5]], { paint: 'body' });
  block(k, [1.5, 0.35, 1.5], [3.0, 4.15, 0.1], { paint: 'dark' });
}
/** The barrel: one long fat eight-sided tube, thick at the breech, its lip dark and notched, two rams under it; and the marker's tube. */
function yoke(k) {
  const [x] = MOUTHS[0], o = (r) => oct(x, 0, r, 8);
  pipe(k, [-3.0, 0, 0], [1.2, 0, 0], 0.62, { n: 8, paint: 'metal', ends: [false, false] });
  const b = loft(k, [[2.5, o(1.1)], [1.9, o(1.75)], [-1.2, o(1.8)], [-1.5, o(1.5)], [-5.6, o(1.36)], [-5.8, o(1.62)], [-7.1, o(1.62)]], { paint: (q) => ['dark', 'body', 'metal', 'body', 'dark', 'dark'][q], ends: ['dark', null] });
  loft(k, [[-7.1, o(1.62)], [-7.1, o(1.3)], [-5.0, o(1.24)], [-3.2, o(1.2)]], { paint: (q) => (q === 2 ? 'fire' : 'soot'), ends: [null, 'soot'] }); pipe(k, [x, 0, -2.8], [x, 0, -3.1], 1.22, { n: 8, paint: 'soot', cap: 'soot' }); // black, and warm deep down before it fires
  for (let q = 0; q < 8; q++) { if (q % 2) plate(k, b.face(5, q), [0.2, 0.8], [0.25, 0.85], { paint: 'soot', rise: 0.05 }); plate(k, b.face(1, q), [0.08, 0.92], [0.1, 0.9], { paint: q % 3 ? 'patch' : 'accent', rise: 0.09 }); if (q % 4 !== 1) plate(k, b.face(3, q), [0.16, 0.84], [0.5 + 0.12 * (q % 3), 1], { paint: 'soot', rise: 0.02 }); }
  for (const z of [-2.6, -3.9]) loft(k, [[z, o(1.62)], [z - 0.34, o(1.6)]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (const d of [-0.62, 0.62]) { pipe(k, [x + d, -1.72, 0.9], [x + d, -1.66, -2.4], 0.34, { n: 6, paint: 'dark' }); pipe(k, [x + d, -1.66, -2.3], [x + d, -1.6, -4.1], 0.18, { n: 6, paint: 'metal' }); }
  const [mx, my, mz] = MOUTHS[1];
  pipe(k, [mx, my, 1.6], [mx, my, mz], 0.2, { n: 6, paint: 'metal', cap: 'dark' }); block(k, [0.7, 0.7, 1.3], [mx, my - 0.35, 1.1], { paint: 'patch', cut: 0.1 });
}
export const smokegun = {
  name: 'Smoke gun', wide: 13,
  pieces: {
    base: { draw: base }, turn: { draw: turn }, yoke: { draw: yoke, on: 'turn', at: AXLE, own: true },
    race: { draw: (k) => { for (let i = 0; i < N; i++) stand(k, seat(i), [0.5 * i, 0, -0.5 + 0.7 * i], () => bomb(k)); }, on: 'turn', own: true },
  },
  /** `load` 0 to 1, how far the next bomb has rolled down the chute; `charge` the barrel warming before it fires; `kick` the yoke's recoil. */
  pose({ yaw = 0, pitch = 0.82, load = 1, charge = 0, kick = 0, time = 0 }, p) {
    p.turn.rotation.y = yaw; p.yoke.rotation.x = pitch; p.yoke.position.z = 0.5 * ease(kick);
    const own = { yoke: { fire: 0.02 + 1.2 * charge, glow: 0.4 } };
    p.race.position.set(...DOWN.map((v) => -v * 2.36 * (1 - ease(load)))); own.race = { fire: 0.25, glow: 0.4 };
    return { fire: 0.25, lamp: 0.8, glow: 0.6, own };
  },
};
/** The bomb alone, in the air. */
export const smokebomb = { name: 'Smoke bomb', wide: 2.3, pieces: { ball: { draw: (k) => bomb(k), own: true } }, pose: ({ blink = 0 }) => ({ fire: 0.3, lamp: 1, glow: 0.5, own: { ball: { fire: 0.6 + 4 * blink, glow: 0.4 } } }) };
