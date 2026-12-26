// F, Stalkers: they walk. A body slung low between four great legs that bend over it, claws that grip, and its weapons
// carried high on its back.
import { AXES, TAU, bench, belt, dish, ease, turns } from './fittings.js';
import { tracker } from './breakers.js';
import * as THREE from 'three';

const HIP = [1.75, 4.5, 2.1], FOOT = [6.3, 0, 5.4], KNEE = [3.5, 1.75], TOE = 0.55; // a front right leg's, z turned about; its knee as [out, up] from the hip
export const STRIDE = 1.9, STANCE = 0.62; // half a step, and the share of it a foot is down: it walks 2 * STRIDE / STANCE a turn of `walk`

/** One leg of four, `sx` right or left, `sz` ahead (-1) or behind. */
function leg(b, sx, sz, n) {
  const { c, bl, box, move, rod, hull, turned, detail } = b, [hx, hy, hz] = [sx * HIP[0], HIP[1], sz * HIP[2]], out = [sx * (FOOT[0] - HIP[0]), sz * (FOOT[2] - HIP[2])], R = Math.hypot(...out), y0 = Math.atan2(-out[1], out[0]);
  const l1 = Math.hypot(...KNEE), a0 = Math.atan2(KNEE[1], KNEE[0]), drop = TOE - hy, l2 = Math.hypot(R - KNEE[0], drop - KNEE[1]), b0 = Math.atan2(drop - KNEE[1], R - KNEE[0]);
  const side = new THREE.Vector3(Math.sin(y0), 0, Math.cos(y0)), cos = Math.cos(y0), sin = Math.sin(y0);
  /** Where its foot stands in state `s` (`feet`: put there, as round-3 does), and the angles that put it there. */
  const bend = (s) => {
    const p = (((s.walk ?? 0) + [0, 0.5, 0.5, 0][n]) % 1 + 1) % 1, A = STRIDE * (s.stride ?? 0), down = p < STANCE, q = (p - STANCE) / (1 - STANCE), tuck = s.tuck ?? 0, low = (s.low ?? 0) + 1.6 * tuck;
    const dz = down ? A * ((2 * p) / STANCE - 1) : A * (1 - 2 * ease(q)), lift = down || !A ? 0 : Math.sin(Math.PI * q) * 1.5 * (s.stride ?? 0), wide = 1 + 0.1 * (s.low ?? 0) - 0.3 * tuck;
    const f = s.feet?.[n], x = f ? f[0] - hx : out[0] * wide, z = f ? f[2] - hz : out[1] * wide + dz, r = Math.min(Math.hypot(x, z), (l1 + l2) * 0.98), h = f ? f[1] + drop : drop + low + lift, d = Math.min(Math.hypot(r, h), (l1 + l2) * 0.995);
    const a = Math.atan2(h, r) + Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), g = Math.atan2(h - l1 * Math.sin(a), r - l1 * Math.cos(a));
    return { yaw: Math.atan2(-z, x) - y0, a: a - a0, g: g - b0 - (a - a0) };
  };
  const m = { both: false }, wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)), mid = (u) => [KNEE[0] + (R - KNEE[0]) * u, KNEE[1] + (drop - KNEE[1]) * u];
  turned(([px, py, pz]) => [hx + px * cos + pz * sin, hy + py, hz - px * sin + pz * cos], () => {
    move([0, 0, 0], (s) => { const t = bend(s); return { turn: turns([side, t.a], [AXES.Y, wrap(t.yaw)]) }; }, () => {
      rod([0, 0, -0.95], [0, 0, 0.95], 0.72, { ...m, seg: 8, paint: 'dark' }); rod([0, 0, -1.05], [0, 0, 1.05], 0.36, { ...m, seg: 8, paint: 'accent' });
      const at = [KNEE[0] / 2, KNEE[1] / 2, 0];
      box([l1 * 0.92, 1.05, 1.05], at, { ...m, rot: [0, 0, a0], cut: 0.2, paint: c ? 'body' : 'patch' });
      b.stand3([at[0], at[1], 0], a0, () => { box([l1 * 0.62, 0.42, 1.3], [0.1, 0.62, 0], { ...m, cut: 0.14, paint: c ? 'patch' : 'body' }); bl([l1 * 0.2, 0.2, 1.36], [-0.75, 0.74, 0], { ...m, paint: 'accent' }); rod([-l1 * 0.38, -0.72, 0], [l1 * 0.1, -0.72, 0], 0.24, { ...m, seg: 6, paint: 'dark' }); rod([l1 * 0.08, -0.72, 0], [l1 * 0.44, -0.55, 0], 0.14, { ...m, seg: 6, paint: 'metal' }); });
      move([KNEE[0], KNEE[1], 0], (s) => ({ turn: turns([side, wrap(bend(s).g)]) }), () => {
        rod([KNEE[0], KNEE[1], -0.8], [KNEE[0], KNEE[1], 0.8], 0.78, { ...m, seg: 10, paint: 'metal' }); rod([KNEE[0], KNEE[1], -0.88], [KNEE[0], KNEE[1], 0.88], 0.42, { ...m, seg: 8, paint: 'lamp' });
        // The shin, a blade that narrows to the claw.
        const [p, q] = [mid(0.04), mid(0.97)], a = Math.atan2(q[1] - p[1], q[0] - p[0]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), o = mid(0.5);
        b.stand3([o[0], o[1], 0], a, () => {
          b.along(() => hull(c ? [[-L / 2 - 0.3, 0.5, 0.75, 0.55, 0, 0.1], [-L * 0.2, 0.6, 0.95, 0.6, 0, 0.1], [L * 0.25, 0.42, 0.55, 0.42, 0, 0], [L / 2, 0.3, 0.32, 0.32, 0, 0]] : [[-L / 2 - 0.3, 0.55, 0.9, 0.6, 0, 0], [-L * 0.12, 0.62, 0.95, 0.65, 0, 0], [L * 0.02, 0.5, 0.6, 0.5, 0, 0], [L / 2, 0.36, 0.36, 0.36, 0, 0]], { section: c ? 'fold' : 'block', smooth: c, steps: 1, paint: (z) => (z > L * 0.14 ? 'dark' : 'body'), cuts: [L * 0.14], ends: ['dark', 'dark'] }));
          bl([L * 0.34, 0.24, 0.62], [-L * 0.2, 0.98, 0], { ...m, paint: 'accent', cut: 0.06 }); bl([L * 0.2, 0.3, 0.16], [-L * 0.16, 0.12, c ? 0.62 : 0.64], { ...m, paint: 'lamp' });
          detail(() => rod([-L * 0.3, -0.75, 0], [L * 0.36, -0.42, 0], 0.13, { ...m, seg: 5, paint: 'metal' }));
        });
        const [fx, fy] = mid(1);
        move([fx, fy, 0], (s) => { const t = bend(s); return { turn: turns([side, -(t.a + t.g)]) }; }, () => {
          rod([fx, fy, -0.45], [fx, fy, 0.45], 0.46, { ...m, seg: 8, paint: 'metal' });
          for (let i = 0; i < 4; i++) { const w = (i / 4) * TAU + 0.78, d = [Math.cos(w), Math.sin(w)]; b.limb([fx + d[0] * 0.2, fy + 0.12, d[1] * 0.2], [fx + d[0] * 1.35, fy - 0.12, d[1] * 1.35], [fx + d[0] * 1.75, -hy + 0.02, d[1] * 1.75], c ? 'body' : 'patch'); }
        });
      });
    });
  });
}

/** The body all three have, slung between its legs: a face with a lit slit, a furnace under it. */
function bodyF(b) {
  const { c, shell, bl, box, vent, row, rod, hull, plate, drum, hose, detail, fin } = b;
  const h = c ? shell([[-5.6, 0.5, 0.25, 0.4, 0, 4.2], [-3.8, 1.5, 0.8, 0.85, 0, 4.4], [-0.5, 2.0, 1.1, 1.15, 0, 4.5], [2.8, 1.8, 1.1, 1.05, 0, 4.6], [5.0, 0.8, 0.6, 0.5, 0, 4.9]], { steps: 3 }) : shell([[-5.4, 0.9, 0.4, 0.6, 0, 4.1], [-3.8, 1.7, 0.9, 1.0, 0, 4.4], [2.8, 1.95, 1.15, 1.1, 0, 4.5], [4.8, 1.3, 0.8, 0.6, 0, 4.8]], { section: 'block' });
  plate(h, [-3.6, -1.9], [0, 2.4], { rise: 0.1, lift: c ? 0.1 : 0.2, both: true }); plate(h, [-5.1, -3.8], [0, 1.9], { rise: 0.08, both: true, paint: c ? 'accent' : 'patch' });
  bl([1.5, 0.2, 0.2], [0, c ? 4.05 : 3.95, c ? -5.5 : -5.42], { both: false, paint: 'lamp' });
  for (const x of [0.8]) box([0.42, 0.55, 2.0], [x, 3.6, -5.5], { cut: 0.1, nose: [0.4, 0.4], paint: 'accent', rot: [-0.25, 0.2, 0] }); // jaws
  drum([0, 0], [[2.35, 0.001, 0.001, 'fire', 0.7], [2.35, 0.85, 0.85, 'fire', 0.5], [3.1, 1.4, 1.4, 'dark']].reverse(), { seg: 12, both: false, stand: [0, 0.2] });
  drum([0, 0], [[2.25, 0.95, 0.95, 'metal'], [2.35, 1.2, 1.2, 'metal'], [3.6, 1.45, 1.45, 'dark'], [3.6, 0.5, 0.5, 'dark']], { seg: 12, both: false, stand: [0, 0.2] });
  for (const z of [-HIP[2], HIP[2]]) box([1.7, 1.2, 1.5], [1.5, 4.5, z], { cut: 0.24, paint: 'dark' }); // what each leg is hung on
  vent([1.3, 0.7], [c ? 1.98 : 1.98, 4.7, 0], { rot: [0, -Math.PI / 2, 0], slats: 3, frame: c ? 'patch' : 'dark', deep: 0.3 });
  detail(() => hose([[1.1, 3.8, -3.4], [1.5, 3.1, -2.4], [1.2, 3.1, -1.2], [0.9, 3.4, -0.6]], 0.13, { paint: 'metal' }));
  vent([1.1, 0.5], [0, 5.0, c ? 5.05 : 4.86], { rot: [0, Math.PI, 0], slats: 2 });
}
const legs = (b) => [[1, -1], [-1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], n) => leg(b, sx, sz, n));

function tank(b) {
  const { c, shell, bl, box, move, plate, drum, barrel, rod, vent, row, hull, fin, detail } = b, y = 7.9, Z = 0.5;
  bodyF(b); legs(b);
  drum([0, 0], [[5.3, 1.9, 1.9, 'dark'], [5.9, 1.7, 1.7, 'metal'], [6.4, 1.6, 1.6, 'lamp'], [6.6, 1.6, 1.6, 'metal'], [7.4, 1.5, 1.5, 'soot'], [7.4, 0.001, 0.001, 'soot']], { seg: 16, both: false, stand: [0, Z] });
  move([0, 6, Z], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    const h = c ? shell([[-3.6, 0.7, 0.2, 0.4, 0, y - 0.1], [-1.8, 1.7, 0.9, 0.8, 0, y], [1.4, 2.0, 1.3, 0.95, 0, y], [3.8, 1.5, 0.9, 0.7, 0, y + 0.1], [5.0, 0.7, 0.4, 0.3, 0, y + 0.3]], { steps: 3 }) : shell([[-3.4, 1.1, 0.3, 0.6, 0, y - 0.1], [-1.8, 1.8, 1.0, 0.9, 0, y], [2.6, 1.9, 1.3, 0.95, 0, y], [4.4, 1.4, 0.9, 0.5, 0, y + 0.15]], { section: 'block' });
    plate(h, [-1.6, 0.4], [0, 1.6], { rise: 0.1, both: true, paint: 'patch' }); plate(h, [2.0, 3.0], [-2, 2], { rise: 0.1, paint: 'accent' });
    bl([1.6, 0.18, 0.2], [0, y + 0.18, c ? -3.05 : -3.15], { both: false, paint: 'lamp' });
    // A gun on each shoulder, one kicking after the other.
    const X = 2.75;
    move([0, y + 0.1, 0.3], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      rod([1.4, y + 0.1, 0.3], [2.4, y + 0.1, 0.3], 0.7, { both: true, seg: 10, paint: 'metal' });
      box([1.7, 1.9, 4.0], [X, y + 0.1, 0.7], { cut: 0.3, nose: [0.85, 0.8], tail: [0.8, 0.7] }); box([1.2, 0.34, 2.2], [X, y + 0.96, 0.8], { cut: 0.1, paint: c ? 'accent' : 'accent' }); vent([1.7, 0.7], [X + 0.87, y + 0.1, 0.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
      for (const s1 of [1, -1]) move([s1 * X, y + 0.1, -1], (s) => ({ slide: [0, 0, 1.3 * (s1 > 0 ? s.kick : s.kick2 ?? 0)] }), () => {
        barrel([s1 * X, y + 0.1], -8.6, -0.8, [[0, 0.62, 'accent'], [0.05, 0.72, 'accent'], [0.13, 0.72, 'dark'], [0.14, 0.46, 'heat'], [0.2, 0.46, 'heat'], [0.21, 0.44, 'metal'], [0.5, 0.48, 'metal'], [0.52, 0.68, 'body'], [0.66, 0.74, 'body'], [0.67, 0.55, 'vein'], [0.75, 0.55, 'vein'], [0.76, 0.76, 'dark'], [0.83, 0.76, 'dark'], [0.84, 0.55, 'vein'], [0.92, 0.55, 'vein'], [0.93, 0.76, 'dark'], [1, 0.76, 'dark']], 0.36, { ring: c ? 'round' : 'square', seg: 12, deep: 0.9, glow: 'vein', both: false });
      });
    });
    // A rack of missiles on its back that lifts, and the gun that follows ships.
    move([0, y + 1.0, 4.2], (s) => ({ turn: [0.6 * s.act, 0, 0] }), () => {
      box([3.0, 1.0, 2.6], [0, y + 1.45, 3.1], { both: false, cut: 0.16, paint: c ? 'body' : 'patch' }); bl([3.06, 0.24, 0.7], [0, y + 1.88, 3.4], { both: false, paint: 'accent' });
      for (const x of [0.36, 1.08]) for (const q of [0.24, 0.68]) { bl([0.56, 0.36, 0.12], [x, y + 1.0 + q, 1.78], { paint: 'soot' }); bl([0.24, 0.2, 0.2], [x, y + 1.0 + q, 1.74], { paint: 'lamp' }); }
    });
    bl([1.4, 0.8, 0.7], [0, y + 0.75, 4.2], { both: false, paint: 'dark' });
    tracker(b, [0, y + (c ? 1.3 : 1.4), -0.5], 1, 1.05);
    detail(() => rod([1.3, y + 0.8, 3.7], [1.8, y + 3.6, 4.4], 0.05, { both: true, seg: 4, paint: 'metal' }));
  });
}

function siege(b) {
  const { c, bl, box, move, rod, drum, barrel, load, vent, hull, hose, detail, row } = b, H = [0, 6.7, 3.2], y = H[1], z = H[2], ring = c ? 'round' : 'square';
  bodyF(b); legs(b);
  box([1.0, 2.2, 2.6], [1.7, 6.2, 3.2], { cut: 0.24, nose: [0.9, 0.6], tail: [0.9, 0.7], paint: c ? 'body' : 'patch' }); rod([2.1, y, z], [2.5, y, z], 0.7, { both: true, seg: 10, paint: 'accent' }); vent([1.0, 0.4], [2.21, 5.7, 3.3], { rot: [0, -Math.PI / 2, 0], slats: 2 });
  for (const zz of [-3.0, 3.4]) box([1.0, 1.7, 1.0], [0.9, 3.85, zz], { cut: 0.16, paint: 'dark' });
  // Spikes driven down out of its belly.
  for (const zz of [-3.0, 3.4]) move([0.9, 3.5, zz], (s) => ({ slide: [0, -1.3 * ease(s.act, 0.1, 0.36), 0] }), () => { rod([0.9, 4.4, zz], [0.9, 1.9, zz], 0.3, { both: true, seg: 6, paint: 'metal' }); rod([0.9, 2.3, zz], [0.9, 1.3, zz], 0.5, { both: true, seg: 6, r1: 0.04, paint: 'accent' }); });
  const coil = (i, q, r, u = y) => { const o = { ring, seg: 10, both: false }; load(0, i, () => drum([0, u], [[q - 0.3, r - 0.1, r - 0.1, 'vein'], [q - 0.3, r + 0.14, r + 0.14, 'vein'], [q + 0.3, r + 0.14, r + 0.14, 'vein'], [q + 0.3, r - 0.1, r - 0.1, 'vein']], o)); if (b.fine) for (const e of [-0.52, 0.52]) drum([0, u], [[q + e - 0.2, r - 0.2, r - 0.2, 'body'], [q + e - 0.2, r + 0.28, r + 0.28, 'body'], [q + e + 0.2, r + 0.28, r + 0.28, 'body'], [q + e + 0.2, r - 0.2, r - 0.2, 'body']], o); };
  // The gun is carried folded double on its back: the front half swings over and locks, and its mouth opens like a claw.
  const M = -5.4; // where it folds
  move(H, (s) => ({ turn: [0.12 + 0.66 * ease(s.act, 0.5, 0.85), 0, 0], slide: [0, 0, 1.2 * s.kick] }), () => {
    box([2.3, 2.3, 3.6], [0, y, z + 0.5], { both: false, cut: 0.32, tail: [0.75, 0.75] }); bl([1.6, 0.24, 2.0], [0, y + 1.24, z + 0.4], { both: false, paint: 'accent' }); vent([1.2, 1.0], [0, y, z + 2.34], { rot: [0, Math.PI, 0], slats: 4 });
    barrel([0, y], M, z - 1.0, [[0, 0.8, 'metal'], [1, 0.95, 'metal']], 0.5, { ring, seg: 12, deep: 0.6 });
    for (let i = 0; i < 4; i++) coil(i, 0.9 - i * 1.65, 0.95);
    rod([0.85, y - 0.95, 1.8], [0.85, y - 0.95, -4.8], 0.22, { both: true, seg: 6, paint: 'dark' });
    for (const x of [0.72]) box([0.4, 1.2, 1.3], [x, y + 0.85, M + 0.3], { cut: 0.1, paint: 'dark' });
    move([0, y + 1.15, M], (s) => ({ turn: [Math.PI * (1 - ease(s.act, 0.1, 0.55)), 0, 0] }), () => {
      rod([-1.1, y + 1.15, M], [1.1, y + 1.15, M], 0.42, { seg: 10, paint: 'accent' }); box([0.7, 1.2, 1.3], [0, y + 0.8, M - 0.5], { both: false, cut: 0.1, paint: 'dark' });
      barrel([0, y], -12.6, M - 0.04, [[0, 0.62, 'metal'], [0.5, 0.7, 'metal'], [0.8, 0.8, 'dark'], [1, 0.85, 'dark']], 0.44, { ring, seg: 12, deep: 1.2, glow: 'vein' });
      for (let i = 0; i < 4; i++) coil(4 + i, M - 1.6 - i * 1.6, 0.84);
      // The claw of its mouth.
      const open = (s) => 0.5 * ease(s.act, 0.82, 1) + 0.1 * s.kick;
      const jaw = (at, turn, rot) => move(at, (s) => ({ turn: turn(open(s)) }), () => { hull([[-15.4, 0.08, 0.06, 0.1, at[0] * 0.55, y + (at[1] - y) * 0.55], [-13.8, 0.34, 0.28, 0.28, at[0] * 1.05, y + (at[1] - y) * 1.05], [-12.0, 0.4, 0.34, 0.34, at[0], at[1]]], { section: 'block', both: at[0] > 0, cuts: [-14.2], paint: (q) => (q < -14.2 ? 'accent' : 'body') }); });
      jaw([0.82, y, -12.2], (a) => [0, -a, 0]); jaw([0, y + 0.82, -12.2], (a) => [a, 0, 0]); jaw([0, y - 0.82, -12.2], (a) => [-a, 0, 0]);
    });
  });
  for (const x of [0]) { rod([x, 5.7, -2.8], [x, 5.7, -1.2], 0.42, { seg: 8, paint: 'dark' }); }
  detail(() => hose([[1.6, 5.3, 4.2], [2.3, 5.9, 4.9], [1.7, 6.6, 3.9]], 0.13, { paint: 'metal' }));
  row([0.5, c ? 5.24 : 5.38, -3.2], [0.95, c ? 5.12 : 5.38, -3.2], 2, [0.36, 0.14, 0.24], 'lamp');
}

function flak(b) {
  const { c, shell, bl, box, move, plate, drum, barrel, rod, vent, row, hull, detail, stick } = b, y = 8.2, Z = 0.6;
  bodyF(b); legs(b);
  drum([0, 0], [[5.3, 1.8, 1.8, 'dark'], [5.8, 1.6, 1.6, 'metal'], [6.0, 1.65, 1.65, 'lamp'], [6.25, 1.65, 1.65, 'metal'], [7.1, 1.4, 1.4, 'soot'], [7.1, 0.001, 0.001, 'soot']], { seg: 16, both: false, stand: [0, Z] });
  // The bulb of shells behind, open so they show, going round into the guns.
  move([0, 6, Z], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    const h = shell([[-1.7, 0.6, 0.6, 0.7, 0, y - 0.3], [-0.6, 1.3, 1.3, 1.3, 0, y - 0.2], [2.0, 1.3, 1.4, 1.3, 0, y - 0.2], [2.8, 1.0, 1.0, 1.0, 0, y - 0.2]], { steps: 3, ...(c ? {} : { section: 'block' }) });
    plate(h, [-0.5, 0.7], [0, 2.2], { rise: 0.1, both: true, paint: 'patch' }); bl([1.0, 0.2, 0.16], [0, y - 0.1, c ? -1.62 : -1.72], { both: false, paint: 'lamp' });
    for (const q of [2.75, 5.05]) drum([0, y], [[q, 0.5, 0.5, 'body'], [q, 1.95, 1.95, 'body'], [q + 0.4, 1.95, 1.95, 'accent'], [q + 0.4, 0.5, 0.5, 'dark']], { seg: 14, both: false });
    rod([0, y, 2.6], [0, y, 5.8], 0.8, { seg: 10, paint: 'dark' }); rod([0, y, 5.7], [0, y, 6.1], 0.8, { seg: 10, r1: 0.4, paint: 'lamp' });
    move([0, y, 4], (s) => ({ turn: [0, 0, (TAU / 10) * ((s.feed ?? 0) % 1)] }), () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, p = [Math.sin(a) * 1.45, y + Math.cos(a) * 1.45]; stick([p[0], p[1], 5.1], [p[0], p[1], 3.7], 0.3, 'accent'); stick([p[0], p[1], 3.7], [p[0], p[1], 3.12], 0.3, 'lamp', 0.1); } }, {});
    // Four arms, each with a pair of barrels, raised like claws.
    for (const [i, e] of [1, -1].entries()) {
      const x0 = 0.8, y0 = y + 0.55 * e, x1 = 3.3, y1 = y + (e > 0 ? 1.75 : -0.75);
      b.limb3([x0, y0, 0.6], [x1, y1, 0.9], 0.52, c ? 'body' : 'patch');
      move([x1, y1, 0.9], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
        rod([x1 - 0.7, y1, 0.9], [x1 + 0.7, y1, 0.9], 0.6, { both: true, seg: 10, paint: 'metal' }); rod([x1 + 0.66, y1, 0.9], [x1 + 0.84, y1, 0.9], 0.36, { both: true, seg: 8, paint: 'lamp' });
        box([1.25, 1.0, 2.9], [x1, y1 + 0.1, 0.5], { cut: 0.22, nose: [0.9, 0.7], tail: [0.8, 0.8] }); bl([0.9, 0.2, 1.5], [x1, y1 + 0.66, 0.6], { paint: 'accent' });
        move([x1, y1, -1], (s) => ({ slide: [0, 0, 0.9 * (s.jab?.[i] ?? 0)] }), () => { for (const q of [-0.32, 0.32]) barrel([x1 + q, y1 + 0.08], -6.0, -0.6, [[0, 0.3, 'accent'], [0.12, 0.3, 'accent'], [0.14, 0.18, 'heat'], [0.3, 0.18, 'metal'], [0.6, 0.2, 'metal'], [0.62, 0.3, 'dark'], [1, 0.3, 'dark']], 0.14, { seg: 7, deep: 0.5, both: true }); bl([1.0, 0.36, 0.3], [x1, y1 + 0.08, -4.2], { paint: 'dark' }); }, {});
      });
    }
    dish(b, [0, y + 2.6, 1.0], 1.15, 1.6);
  });
}

export function stalker(k, side, kind) { const b = bench(k, side); ({ tank, siege, flak })[kind](b); }
