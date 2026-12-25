// The smoke gun, drawn into the kit (kit.js) from the approved drawing
// (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md), for ground.js's table: one long fat mortar barrel, off
// to one side, that lobs round smoke bombs; they roll down an open chute on its other side and in through the hinge. A
// thin tube low behind it sends the marker. One mouth, dark and empty: two of them, or a ball in a ring, made a face.
// Units are the drawing's: +y up from the ground, -z ahead.
import { ONE, TAU, beam, block, eased, footing, gun, hoop, into, loft, ngon, oct, part, pipe, plate, slab, stack, stand, yawing } from './groundparts.js';

const DEG = Math.PI / 180;
const PROUD = 0.35; // how far it stands up out of the ground, so a site's paving lies under its footing and not over it
const AXLE = [0, 3.5, -0.2];
/** Its barrel's mouth and its marker tube's, from the axle, level. */
const MOUTHS = [[-1.15, 0, -7.1], [-3.9, -0.75, -0.6]];
/** The one angle its barrel stands at (radians up). */
export const SMOKE_PITCH = 47 * DEG;
const BOMB = 1.15, BOMBS = 3, DOWN = [-0.5, -0.72, -0.48], FOOT = [3.55, 4.5, 0.1], APART = 2.36;
/** Where the chute's bomb `i` lies, 0 at its foot. */
const seat = (i) => FOOT.map((v, m) => v - DOWN[m] * i * APART);

/** A smoke bomb about the origin: a dark ball, an orange belt, lights on it. */
function bomb(k) {
  const g = stack(k, [-1, -0.72, -0.2, 0.2, 0.72, 1].map((y) => [y * BOMB, ngon(9, BOMB * Math.sqrt(Math.max(0.05, 1 - y * y * 0.97)))]), { paint: (b) => (b === 2 ? 'accent' : b % 4 ? 'dark' : 'metal'), ends: ['vein', 'vein'] });
  for (const j of [0, 3, 6]) plate(k, g.face(2, j), [0.3, 0.7], [0.2, 0.8], { paint: 'vein', rise: 0.05 });
}

function base(k) {
  footing(k, 12, 6.0, 0.4, { deep: 1.6 });
  hoop(k, 16, 4.7, 4.1, 0.4, 0.62);
  for (let i = 0; i < 6; i++) {
    stand(k, [0, 0, 0], [0, -(i + 0.5) * (TAU / 6), 0], () => {
      block(k, [3.6, 0.95, 0.85], [0, -0.2, -5.75], { top: [0.92, 0.5], cut: 0.12 });
      block(k, [1.5, 0.12, 0.42], [0, 0.72, -5.75], { paint: 'accent', top: [0.9, 0.8] });
    });
  }
}

function turntable(k) {
  stack(k, [[0.6, ngon(12, 4.35)], [1.0, ngon(12, 4.2)], [1.35, ngon(12, 3.4)]], { paint: (b) => (b ? 'body' : 'dark'), ends: [null, 'metal'] });
  // What the barrel hangs between: a plain wedge on its left, on its right the big housing the bombs roll into.
  slab(k, [[-2.3, 1.0], [2.5, 1.0], [1.2, 3.7], [0.5, 4.2], [-1.0, 4.2], [-1.6, 3.4]], -3.62, -3.1, { ends: ['patch', 'patch'] });
  pipe(k, [-3.7, AXLE[1], AXLE[2]], [-2.9, AXLE[1], AXLE[2]], 0.6, { n: 8, paint: 'metal', cap: 'accent' });
  slab(k, [[-2.5, 1.0], [2.9, 1.0], [2.5, 3.6], [1.5, 4.7], [-1.3, 4.7], [-2.2, 3.4]], 0.95, 2.75);
  block(k, [1.3, 0.1, 1.7], [1.85, 4.68, 0.1], { paint: 'accent' });
  block(k, [0.14, 1.5, 2.0], [2.74, 2.1, 0.1], { paint: 'patch' });
  // A low box ahead, and what it sees by.
  block(k, [2.0, 0.95, 1.3], [2.3, 1.0, -3.0], { top: [0.8, 0.55], cut: 0.14 });
  block(k, [1.2, 0.3, 0.2], [2.3, 1.3, -3.6], { paint: 'dark' });
  block(k, [0.7, 0.08, 0.1], [2.3, 1.42, -3.7], { paint: 'lamp' });
  // The chute: two rails under the bombs and one behind them, on a leg up from the turntable.
  const by = (i, x, y, z) => { const [a, b, c] = seat(i); return [a + x, b + y, c + z]; };
  for (const [x, y, z] of [[0.15, -0.75, 1.0], [1.05, -0.75, 0.1], [0.5, 0.75, 0.95]]) beam(k, [by(-0.42, x, y, z), by(1, x, y, z), by(2.45, x, y, z)], [[0.3, 0.3]], { paint: 'metal' });
  for (const i of [0.5, 1.5, 2.35]) beam(k, [by(i, 1.15, -0.95, 0), by(i, 0.75, -0.6, 0.95), by(i, 0.5, 0.9, 1.05)], [[0.34, 0.34]]);
  beam(k, [[4.0, 0.9, 2.2], by(1.4, 0.75, -0.8, 0.8)], [[1.0, 0.9], [0.5, 0.5]]);
  block(k, [1.5, 0.35, 1.5], [3.0, 4.15, 0.1], { paint: 'dark' });
}

/** The barrel: one long fat eight-sided tube, thick at the breech, its lip dark and notched, two rams under it; and the marker's tube. */
function barrel(k) {
  const [x] = MOUTHS[0], o = (r) => oct(x, 0, r, 8);
  pipe(k, [-3.0, 0, 0], [1.2, 0, 0], 0.62, { n: 8, paint: 'metal', ends: [false, false] });
  const b = loft(k, [[2.5, o(1.1)], [1.9, o(1.75)], [-1.2, o(1.8)], [-1.5, o(1.5)], [-5.6, o(1.36)], [-5.8, o(1.62)], [-7.1, o(1.62)]], { paint: (q) => ['dark', 'body', 'metal', 'body', 'dark', 'dark'][q], ends: ['dark', null] });
  // Black inside, and warm deep down before it fires.
  loft(k, [[-7.1, o(1.62)], [-7.1, o(1.3)], [-5.0, o(1.24)], [-3.2, o(1.2)]], { paint: 'soot', ends: [null, 'soot'], bore: [1, 2] });
  k.load(0, 0, () => loft(k, [[-4.6, o(1.22)], [-3.22, o(1.17)]], { paint: 'fire', ends: [null, 'fire'], bore: [0] }));
  for (let q = 0; q < 8; q++) {
    if (q % 2) plate(k, b.face(5, q), [0.2, 0.8], [0.25, 0.85], { paint: 'soot', rise: 0.05 });
    plate(k, b.face(1, q), [0.08, 0.92], [0.1, 0.9], { paint: q % 3 ? 'patch' : 'accent', rise: 0.09 });
    if (q % 4 !== 1) plate(k, b.face(3, q), [0.16, 0.84], [0.5 + 0.12 * (q % 3), 1], { paint: 'soot', rise: 0.02 });
  }
  for (const z of [-2.6, -3.9]) loft(k, [[z, o(1.62)], [z - 0.34, o(1.6)]], { paint: z === -2.6 ? 'accent' : 'dark', ends: ['dark', 'dark'] });
  for (const d of [-0.62, 0.62]) {
    pipe(k, [x + d, -1.72, 0.9], [x + d, -1.66, -2.4], 0.34, { n: 6, paint: 'dark' });
    pipe(k, [x + d, -1.66, -2.3], [x + d, -1.6, -4.1], 0.18, { n: 6, paint: 'metal' });
  }
  const [mx, my, mz] = MOUTHS[1];
  pipe(k, [mx, my, 1.6], [mx, my, mz], 0.2, { n: 6, paint: 'metal', cap: 'dark' });
  block(k, [0.7, 0.7, 1.3], [mx, my - 0.35, 1.1], { paint: 'patch', cut: 0.1 });
}

/** `act`: how far the next bomb has rolled down its chute, 1 at the hinge. Its one `plate`: the barrel warm inside. */
export const SMOKE_GUN = Object.freeze({
  foot: 3.4 + PROUD, reach: 6.4, rest: SMOKE_PITCH, hinge: [0, AXLE[1] + PROUD, AXLE[2]], plates: 1,
  guns: MOUTHS.map(([x, y, z]) => [x, AXLE[1] + PROUD + y, AXLE[2] + z]),
  draw: (k) => into(k, [0, PROUD, 0], ONE, () => {
    base(k);
    part(k, yawing, () => {
      turntable(k);
      part(k, (s) => ({ slide: DOWN.map((v) => -v * APART * (1 - eased(s.act))) }), () => { for (let i = 0; i < BOMBS; i++) stand(k, seat(i), [0.5 * i, 0, -0.5 + 0.7 * i], () => bomb(k)); });
      into(k, AXLE, ONE, () => part(k, (s) => ({ turn: [gun(s).pitch, 0, 0], slide: [0, 0, 0.5 * eased(gun(s).kick)] }), () => barrel(k)));
    });
  }),
});
