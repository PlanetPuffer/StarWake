// The smoke gun: two short wide mouths on one yoke, one low and ahead, one high and back (side by side they made a face), turned toward you, and a horseshoe of round smoke bombs round its
// back that feeds them. Drawn as defences.js draws: two of the world's units to one of a drawing's, -z ahead.
import { TAU, block, footing, loft, ngon, pipe, plate, stack, stand } from '../ground-look/parts.js';
import { beam } from './grow.js';
import { cut } from './carriers.js';
import { ease, hoop, oct, slab } from './defences.js';

const AXLE = [0, 3.7, -0.35], RACE = 4.75, BOMB = 0.95, N = 9, STEP = 0.44;
/** Where the two barrels lie in the yoke. */
export const MOUTHS = [[-1.72, -0.95, -0.7], [1.72, 0.95, 0.5]], LIP = -3.35;
const seat = (i) => { const a = Math.PI + (i - (N - 1) / 2) * STEP; return [Math.sin(a) * RACE, 1.98, -Math.cos(a) * RACE]; };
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
  for (const s of [1, -1]) {
    // The cheeks the yoke hangs between, each a thick wedge up from the turntable to a round boss.
    slab(k, [[-2.6, 1.0], [2.7, 1.0], [1.3, 3.9], [0.5, 4.35], [-1.2, 4.35], [-1.9, 3.6]], s * 3.72, s * 4.42, { ends: ['patch', 'patch'] });
    pipe(k, [s * 3.5, AXLE[1], AXLE[2]], [s * 4.72, AXLE[1], AXLE[2]], 0.86, { n: 10, paint: 'metal', cap: 'accent' });
  }
  // A low box to one side ahead, and what it sees by.
  block(k, [2.4, 1.15, 1.5], [2.1, 1.0, -2.95], { paint: 'body', top: [0.8, 0.55], cut: 0.14 });
  block(k, [1.5, 0.36, 0.2], [2.1, 1.34, -3.64], { paint: 'dark' }); block(k, [0.9, 0.08, 0.1], [2.1, 1.48, -3.74], { paint: 'lamp' });
  // The race: two rails round the back on six brackets that grow out of the turntable, a cup under each bomb.
  for (const r of [RACE - 0.62, RACE + 0.62]) beam(k, Array.from({ length: 15 }, (_, i) => { const a = Math.PI + (i - 7) * 0.275; return [Math.sin(a) * r, 1.42, -Math.cos(a) * r]; }), Array.from({ length: 15 }, () => [0.26, 0.4]), { paint: 'metal', side: [0, 1, 0] });
  for (const a of [-1.75, -1.05, -0.35, 0.35, 1.05, 1.75].map((q) => Math.PI + q)) beam(k, [[Math.sin(a) * 3.0, 0.98, -Math.cos(a) * 3.0], [Math.sin(a) * 4.3, 1.05, -Math.cos(a) * 4.3], [Math.sin(a) * 5.55, 1.2, -Math.cos(a) * 5.55]], [[1.1, 0.5], [0.9, 0.44], [0.6, 0.36]], { side: [Math.cos(a), 0, Math.sin(a)], paint: 'body' });
  for (let i = 0; i < N; i++) { const [x, , z] = seat(i), o = (r) => ngon(8, r).map(([a, b]) => [a + x, b + z]); stack(k, [[1.12, o(0.5)], [1.4, o(0.72)]], { paint: 'dark', ends: [null, 'dark'] }); }
}
/** The yoke and its two barrels: short, flared, six-sided at the lips and black round them. */
function yoke(k) {
  pipe(k, [-3.55, 0, 0], [3.55, 0, 0], 0.7, { n: 10, paint: 'metal', ends: [false, false] });
  for (const [n, [x, y, z]] of MOUTHS.entries()) stand(k, [x, y, z], [0, 0, 0], () => {
    const o = (r) => oct(0, 0, r, 6), b = loft(k, [[2.2, o(0.95)], [1.5, o(1.6)], [-0.2, o(1.66)], [-0.75, o(1.3)], [-1.5, o(1.34)], [-2.5, o(1.78)], [-3.15, o(2.02)], [LIP, o(2.02)]], { paint: (i) => ['dark', 'body', 'body', 'dark', 'metal', 'soot', 'soot'][i], ends: ['dark', null] });
    loft(k, [[LIP, o(2.02)], [LIP, o(1.72)], [-2.9, o(1.55)], [-1.7, o(1.2)]], { paint: (i) => (i === 1 ? 'fire' : 'soot'), ends: [null, 'soot'] });
    for (let j = 0; j < 6; j++) { plate(k, b.face(1, j), [0.08, 0.92], [0.1, 0.9], { paint: j % 3 === n ? 'accent' : 'patch', rise: 0.08 }); if (j !== 3) plate(k, b.face(4, j), [0.14, 0.86], [0.3 + 0.1 * (j % 3), 1], { paint: 'soot', rise: 0.02 }); } // soot licked back from the mouth
    loft(k, [[-0.64, o(1.54)], [-0.36, o(1.54)]], { paint: 'accent', ends: ['dark', 'dark'] });
    loft(k, [[-0.1, cut(2.0, 1.5, 0.3, -x * 0.45, -y * 0.5)], [1.4, cut(2.0, 1.5, 0.3, -x * 0.45, -y * 0.5)]], { paint: 'dark', ends: ['dark', 'dark'] }); // what holds it to the yoke
  });
}
export const smokegun = {
  name: 'Smoke gun', wide: 13,
  pieces: {
    base: { draw: base }, turn: { draw: turn }, yoke: { draw: yoke, on: 'turn', at: AXLE, own: true },
    race: { draw: (k) => { for (let i = 0; i < N; i++) stand(k, seat(i), [0, 0, 0], () => bomb(k)); }, on: 'turn' },
    ...Object.fromEntries([0, 1].map((i) => [`load${i}`, { draw: (k) => bomb(k, 1.0), on: 'yoke', at: MOUTHS[i], stood: [i ? 0.5 : -0.4, 0, i ? 1.0 : -0.7], own: true }])),
  },
  /** `load` [0 to 1, 0 to 1] how far up each mouth its bomb is; `charge` the lips lighting before it fires; `kick` the yoke's recoil. */
  pose({ yaw = 0, pitch = 0.62, load = [1, 1], charge = 0, kick = 0, time = 0 }, p) {
    p.turn.rotation.y = yaw; p.yoke.rotation.x = pitch; p.yoke.position.z = 0.5 * ease(kick);
    const own = { yoke: { fire: 0.05 + 4 * charge, glow: 0.4 } };
    for (const i of [0, 1]) { p[`load${i}`].visible = load[i] > 0.02; p[`load${i}`].parent.position.z = MOUTHS[i][2] + 0.6 - 3.3 * ease(load[i]); own[`load${i}`] = { fire: 0.4 + 2.4 * charge * (0.5 + 0.5 * Math.sin(time * 24)), glow: 0.4 }; }
    return { fire: 0.25, lamp: 0.8, glow: 0.6, own };
  },
};
/** The bomb alone, in the air. */
export const smokebomb = { name: 'Smoke bomb', wide: 2, pieces: { ball: { draw: (k) => bomb(k, 1.0), own: true } }, pose: ({ blink = 0 }) => ({ fire: 0.3, lamp: 1, glow: 0.5, own: { ball: { fire: 0.6 + 4 * blink, glow: 0.4 } } }) };
