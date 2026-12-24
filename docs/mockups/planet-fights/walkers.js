// The walker, three ways: A the keep, B the gantry, C the siege gun. One unit here is ten in the game. Legs are laid by
// where the feet stand on the real ground: a foot is planted, the knee follows, the hull rides on the feet's mean.
import * as THREE from 'three';
import { X_ROD, machinePaint, made, rail, slits } from './parts.js';

export const UNIT = 10;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);

/** A leg's thigh `a` long from the hip at the origin toward -Z, its outer face up; `w` its bulk. */
const thigh = (a, w = 1) => (k) => {
  X_ROD(k, -0.62 * w, 0.62 * w, 0, 0, 0.62 * w, { paint: 'dark' }); // the hip's drum
  X_ROD(k, -0.7 * w, 0.7 * w, 0, 0, 0.4 * w, { paint: 'metal' });
  const h = k.hull([[-a, 0.34 * w, 0.4 * w, 0.34 * w], [-a * 0.8, 0.44 * w, 0.5 * w, 0.42 * w], [-a * 0.28, 0.56 * w, 0.62 * w, 0.5 * w], [-0.1, 0.42 * w, 0.46 * w, 0.4 * w]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
  k.plate(h, [-a * 0.74, -a * 0.3], [0, 1.7], { rise: 0.09 * w, paint: 'body', both: true });
  k.plate(h, [-a * 0.52, -a * 0.44], [0, 1.6], { rise: 0.13 * w, paint: 'accent', both: true });
  k.box([0.2 * w, 0.26 * w, a * 0.4], [0.6 * w, 0.05 * w, -a * 0.5], { paint: 'dark', both: true });
  // Its ram: a fat cylinder and a bright rod, under it.
  k.rod([0, -0.62 * w, -0.5 * w], [0, -0.66 * w, -a * 0.52], 0.2 * w, { seg: 12, paint: 'dark' });
  k.rod([0, -0.66 * w, -a * 0.5], [0, -0.42 * w, -a * 0.93], 0.1 * w, { seg: 10, paint: 'metal' });
  k.detail(() => { for (const s of [-1, 1]) k.rod([s * 0.3 * w, 0.66 * w, -0.3], [s * 0.26 * w, 0.52 * w, -a * 0.86], 0.045 * w, { seg: 6, paint: 'dark' }); });
};
/** Its shin `b` long from the knee: the knee's drum under a cap (what you shoot), a greave that swells, a bare ankle strut. */
const shin = (b, w = 1, { lit = true } = {}) => (k) => {
  X_ROD(k, -0.78 * w, 0.78 * w, 0, 0, 0.72 * w, { paint: 'dark', seg: 22 });
  X_ROD(k, -0.86 * w, 0.86 * w, 0, 0, 0.5 * w, { paint: 'accent', seg: 22 });
  X_ROD(k, -0.9 * w, 0.9 * w, 0, 0, 0.24 * w, { paint: lit ? 'lamp' : 'soot', seg: 16 });
  // The cap, over the outer side of the joint.
  k.hull([[-1.05 * w, 0.42 * w, 0.2 * w, 0.1 * w, 0, 0.62 * w], [-0.5 * w, 0.66 * w, 0.42 * w, 0.2 * w, 0, 0.62 * w], [0.25 * w, 0.62 * w, 0.42 * w, 0.2 * w, 0, 0.6 * w], [0.85 * w, 0.34 * w, 0.14 * w, 0.1 * w, 0, 0.42 * w]], { section: 'fold', paint: (z, s) => (Math.abs(s) < 1.2 ? 'patch' : 'body') });
  const h = k.hull([[-b * 0.74, 0.36 * w, 0.34 * w, 0.32 * w], [-b * 0.6, 0.5 * w, 0.52 * w, 0.4 * w], [-b * 0.26, 0.66 * w, 0.78 * w, 0.5 * w], [-b * 0.1, 0.58 * w, 0.62 * w, 0.44 * w], [-0.2 * w, 0.36 * w, 0.4 * w, 0.34 * w]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
  k.plate(h, [-b * 0.58, -b * 0.16], [0, 1.6], { rise: 0.1 * w, paint: 'body', both: true });
  k.plate(h, [-b * 0.5, -b * 0.44], [0, 1.9], { rise: 0.15 * w, paint: 'accent', both: true });
  k.plate(h, [-b * 0.3, -b * 0.2], [2.4, 3.4], { rise: 0.06 * w, paint: 'dark', both: true });
  k.rod([0, 0, -b * 0.7], [0, 0, -b], 0.27 * w, { r1: 0.24 * w, seg: 14, paint: 'metal' }); // the strut
  k.rod([0, 0, -b * 0.7], [0, 0, -b * 0.8], 0.36 * w, { seg: 14, paint: 'dark' });
  for (const s of [-1, 1]) k.rod([s * 0.42 * w, -0.1 * w, -b * 0.55], [s * 0.34 * w, -0.05 * w, -b * 0.95], 0.08 * w, { seg: 8, paint: 'metal' });
  k.detail(() => {
    k.rod([0.5 * w, 0.4 * w, -b * 0.14], [0.42 * w, 0.46 * w, -b * 0.66], 0.05 * w, { seg: 6, paint: 'dark', both: true });
    for (let i = 0; i < 9; i++) k.box([0.3 * w, 0.025, 0.025], [0, -0.56 * w, -b * (0.2 + i * 0.05)], { paint: 'metal', cut: 0, both: false }); // a ladder up its back
  });
};
/** Its foot at the ankle, upright: a hub and `n` splayed toes with a broad heel; `r` its reach. */
const foot = (r, w = 1, n = 4) => (k) => {
  k.drum([0, 0], [[-0.62 * w, 0.62 * w, 0.62 * w, 'dark'], [-0.5 * w, 0.66 * w, 0.66 * w, 'dark'], [-0.1 * w, 0.42 * w, 0.42 * w, 'metal'], [0.3 * w, 0.34 * w, 0.34 * w, 'metal'], [0.34 * w, 0.01, 0.01, 'metal']], { both: false, seg: 16, stand: [0, 0] });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n, c = Math.cos(a), s = Math.sin(a), mid = r * 0.56;
    k.hull([[-r, 0.26 * w, 0.06 * w, 0.14 * w, 0, -0.52 * w], [-r * 0.8, 0.36 * w, 0.2 * w, 0.16 * w, 0, -0.52 * w], [-r * 0.3, 0.3 * w, 0.42 * w, 0.18 * w, 0, -0.42 * w], [0, 0.22 * w, 0.4 * w, 0.2 * w, 0, -0.3 * w]], { section: 'block', paint: (z) => (z < -r * 0.8 ? 'dark' : 'body'), rot: [0, a, 0], pivot: [0, 0, 0] });
    k.rod([-s * 0.2 * w, 0.12 * w, -c * 0.2 * w], [-s * mid, -0.24 * w, -c * mid], 0.07 * w, { seg: 8, paint: 'metal' });
  }
};

/** A turret with `n` long barrels toward -Z, on a base at the origin. */
const turret = (w, n = 2, long = 1.6) => (k) => {
  k.drum([0, 0], [[-0.1 * w, 0.62 * w, 0.62 * w, 'dark'], [0.06 * w, 0.62 * w, 0.62 * w, 'dark'], [0.06 * w, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, 0] });
  k.hull([[-0.72 * w, 0.34 * w, 0.14 * w, 0.14 * w, 0, 0.28 * w], [-0.3 * w, 0.56 * w, 0.3 * w, 0.22 * w, 0, 0.28 * w], [0.5 * w, 0.5 * w, 0.28 * w, 0.22 * w, 0, 0.28 * w], [0.72 * w, 0.34 * w, 0.16 * w, 0.16 * w, 0, 0.28 * w]], { section: 'block', paint: (z, s) => (z > 0.5 * w ? 'dark' : 'body') });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.36 * w;
    k.rod([x, 0.28 * w, -0.5 * w], [x, 0.28 * w, -0.5 * w - long * w * 0.45], 0.12 * w, { seg: 10, paint: 'dark' });
    k.rod([x, 0.28 * w, -0.5 * w], [x, 0.28 * w, -0.5 * w - long * w], 0.07 * w, { seg: 10, paint: 'metal' });
    k.rod([x, 0.28 * w, -0.5 * w - long * w], [x, 0.28 * w, -0.5 * w - long * w * 1.12], 0.1 * w, { seg: 10, paint: 'dark' });
  }
  k.box([0.1 * w, 0.08 * w, 0.2 * w], [0.3 * w, 0.6 * w, 0.1 * w], { paint: 'lamp', cut: 0, both: false });
};
/** The heart, bared: a glowing drum in a cage of ribs, `r` round and `h` high, standing at the origin. */
const heart = (r, h) => (k) => {
  k.drum([0, 0], [[0, r * 0.6, r * 0.6, 'fire', 0.3], [h * 0.2, r * 0.74, r * 0.74, 'fire', 0.75], [h * 0.8, r * 0.74, r * 0.74, 'fire', 0.75], [h, r * 0.5, r * 0.5, 'fire', 0.3], [h, 0.01, 0.01, 'fire', 0.5]], { both: false, seg: 18, stand: [0, 0] });
  for (const y of [0.04, 0.5, 0.96]) k.drum([0, 0], [[h * y - 0.07, r * 0.8, r * 0.8, 'dark'], [h * y - 0.07, r, r, 'dark'], [h * y + 0.07, r, r, 'dark'], [h * y + 0.07, r * 0.8, r * 0.8, 'dark'], [h * y - 0.07, r * 0.8, r * 0.8, 'dark']], { both: false, seg: 18, stand: [0, 0] });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.rod([Math.cos(a) * r * 0.92, 0, Math.sin(a) * r * 0.92], [Math.cos(a) * r * 0.92, h, Math.sin(a) * r * 0.92], 0.06, { seg: 6, paint: 'metal' }); }
};

const BARREL = 15.5;
/** `n` places round a circle `r` wide, the first pair either side of straight ahead. */
const ring = (n, r, y = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [Math.sin(a) * r, y, -Math.cos(a) * r]; });
const DESIGNS = {
  /** C: one great gun on a round mount, six legs set all round it like a crane's outriggers. No front, no body. */
  siege: {
    label: 'C', stand: 5.9, low: 1.75, a: 4.6, b: 7.2, w: 1.12, toes: 4, reach: 1.9,
    hips: ring(6, 4.1, 0.1), feet: ring(6, 9.6).map(([x, , z]) => [x, z]),
    order: [0, 0.5, 0.17, 0.67, 0.33, 0.83],
    build(kit) {
      const hull = kit((k) => {
        const deck = (tiers) => k.drum([0, 0], tiers.map(([y, r, p]) => [y, r, r, p]), { both: false, seg: 12, stand: [0, 0] });
        deck([[-1.5, 0.01, 'dark'], [-1.5, 1.7, 'dark'], [-1.1, 2.5, 'dark'], [-0.8, 4.2, 'dark'], [-0.35, 4.75, 'body'], [0.35, 4.85, 'accent'], [0.55, 4.85, 'body'], [0.85, 4.5, 'dark'], [0.85, 3.9, 'body'], [1.0, 3.8, 'body'], [1.02, 0.01, 'body']]);
        for (let i = 0; i < 12; i++) { // armour round its rim, a lit slot between
          const a = (i / 12) * Math.PI * 2, at = (r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
          k.hull([[-0.3, 1.0, 0.16, 0.1, 0, 4.72], [0.42, 1.06, 0.16, 0.1, 0, 4.86]], { section: 'block', paint: i % 4 === 1 ? 'patch' : 'body', rot: [-Math.PI / 2, 0, a], pivot: [0, 0, 0] });
          k.box([0.5, 0.12, 0.9], at(3.3, 1.02), { paint: i % 3 ? 'dark' : 'patch', both: false, rot: [0, -a, 0] });
          if (i % 2) for (const d of [-0.16, 0, 0.16]) k.box([0.2, 0.09, 0.12], [Math.sin(a + d) * 5.0, 0.1, -Math.cos(a + d) * 5.0], { paint: 'lamp', cut: 0, both: false, rot: [0, -a - d, 0] });
          else k.box([1.7, 1.25, 1.5], at(4.35, 0.05), { paint: 'dark', both: false, rot: [0, -a, 0], nose: [0.8, 0.8] }); // where a leg hangs
        }
        for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = a + Math.PI / 12, r = 4.45; rail(k, [[Math.sin(a) * r, 0.9, -Math.cos(a) * r], [Math.sin(b) * r, 0.9, -Math.cos(b) * r]]); }
        k.box([2.8, 0.4, 4.0], [0, 1.0, 3.6], { paint: 'dark', both: false }); // the well its house stands over
        k.rod([2.4, 1.0, 3.4], [2.4, 5.0, 3.5], 0.05, { seg: 6, paint: 'metal' });
        k.box([0.1, 0.1, 0.1], [2.4, 5.05, 3.5], { paint: 'lamp', cut: 0, both: false });
        // The trunnion cheeks that hold the gun.
        k.sheet([[-1.8, 0], [1.5, 0], [0.8, 2.1], [-0.6, 2.1]], 1.14, 0.42, { paint: 'body', edge: 'dark', both: true, rot: [Math.PI / 2, 0, Math.PI / 2], pivot: [0, 0, 0] });
      });
      const gun = kit((k) => { // about its trunnion, the muzzle at -Z
        const L = BARREL, step = (z, r, p) => [z, r, r, p];
        k.drum([0, 0], [step(3.0, 0.01, 'dark'), step(3.0, 0.95, 'dark'), step(1.4, 1.05, 'body'), step(-1.6, 1.0, 'dark'), step(-1.6, 0.84, 'body'), step(-L * 0.42, 0.74, 'accent'), step(-L * 0.45, 0.74, 'dark'), step(-L * 0.45, 0.6, 'metal'), step(-L * 0.86, 0.5, 'dark'), step(-L * 0.86, 0.78, 'dark'), step(-L * 0.89, 0.8, 'body'), step(-L * 0.93, 0.8, 'soot'), step(-L * 0.93, 0.52, 'soot'), step(-L * 0.945, 0.52, 'dark'), step(-L * 0.945, 0.8, 'body'), step(-L * 0.985, 0.76, 'dark'), step(-L, 0.7, 'dark'), step(-L, 0.38, 'soot'), step(-L * 0.9, 0.36, 'soot'), step(-L * 0.9, 0.01, 'soot')].reverse().map((r, i, all) => [r[0], r[1], r[2], (all[i + 1] ?? r)[3]]), { both: false, seg: 24 });
        for (const x of [0.62]) { k.rod([x, 0.95, 1.6], [x, 0.9, -L * 0.38], 0.2, { seg: 10, paint: 'dark', both: true }); k.rod([x, 0.9, -L * 0.36], [x * 0.6, 0.62, -L * 0.6], 0.1, { seg: 8, paint: 'metal', both: true }); }
        for (let i = 0; i < 6; i++) { const z = -2.2 - i * 0.66; k.box([0.24, 0.3, 0.3], [0, 0.92 - i * 0.012, z], { paint: 'dark', both: false }); k.box([0.1, 0.06, 0.2], [0, 1.09 - i * 0.012, z], { paint: 'fire', cut: 0, both: false }); } // the charge, lit bank by bank
        X_ROD(k, -1.3, 1.3, 0, 0, 0.5, { paint: 'metal' });
      });
      // The house over its stern is two halves that fall apart over its heart; a lit slot under the brow of each.
      const doors = [-1, 1].map((s) => kit((k) => {
        const c = k.hull([[-2.4, 0.8, 0.9, 0.4, s * 0.75, 0], [-1.7, 0.9, 1.8, 0.5, s * 0.88, 0], [0.9, 0.88, 1.9, 0.5, s * 0.86, 0], [2.3, 0.62, 1.1, 0.5, s * 0.62, 0]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
        k.plate(c, [-1.4, 0.6], [0, 1.4], { rise: 0.1, paint: 'accent', both: false });
        slits(k, [s * 1.77, 1.05, -1.4], [s * 1.75, 1.05, 0.6], 5, { w: 0.24, h: 0.1 });
        for (const z of [0.9, 1.4, 1.9]) k.box([0.8, 0.5, 0.26], [s * 0.6, 1.75 - (z - 0.9) * 0.5, z], { paint: 'dark', both: false });
        k.box([0.12, 1.6, 2.6], [s * 0.05, 0.4, -0.4], { paint: 'dark', both: false });
      }));
      return { hull, gun, doors, heart: kit(heart(1.35, 2.5)), turrets: [kit(turret(0.8)), kit(turret(0.8))] };
    },
    set(m, { pitch = 0.2, traverse = 0, recoil = 0, open = 0 }) {
      m.gun.position.set(0, 2.5, -0.2);
      m.gun.rotation.set(pitch, traverse, 0, 'YXZ');
      m.gun.translateZ(recoil * 1.6);
      m.turrets.forEach((t, i) => { const s = i ? 1 : -1; t.position.set(s * 3.4, 1.0, -0.4); t.rotation.set(0, -s * 0.7, 0); });
      m.heart.position.set(0, 1.2 + 0.5 * open, 3.4); m.heart.visible = open > 0.02;
      m.doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.set(s * 0.95 * open, 1.1 - 0.1 * open, 3.7); d.rotation.set(0, 0, -s * 0.95 * open); });
    },
    muzzle: BARREL,
  },
  /** A: a keep that walks. Five thick legs round a stepped tower; no front, so it never has to turn. */
  keep: {
    label: 'A', stand: 6.1, a: 4.3, b: 6.2, w: 1.55, toes: 4, reach: 2.3,
    hips: Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.3; return [Math.sin(a) * 3.3, 0, -Math.cos(a) * 3.3]; }),
    feet: Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.3; return [Math.sin(a) * 7.4, -Math.cos(a) * 7.4]; }),
    order: [0, 0.4, 0.8, 0.2, 0.6],
    build(kit) {
      const TIERS = [[-1.9, 0.01, 'dark'], [-1.9, 1.9, 'dark'], [-1.2, 3.2, 'dark'], [-0.7, 3.9, 'body'], [0.9, 4.05, 'accent'], [1.2, 4.05, 'body'], [1.9, 3.5, 'dark'], [1.9, 3.0, 'body'], [5.2, 2.35, 'dark'], [5.2, 2.9, 'body'], [5.9, 2.95, 'accent'], [6.1, 2.95, 'body'], [6.6, 2.5, 'dark'], [6.6, 1.95, 'body'], [8.6, 1.7, 'dark'], [8.6, 1.35, 'dark']];
      const hull = kit((k) => {
        k.drum([0, 0], TIERS.map(([y, r, p]) => [y, r, r, p]), { both: false, seg: 10, stand: [0, 0] });
        const round = (n, off, f) => { for (let i = 0; i < n; i++) f(((i + off) / n) * Math.PI * 2, i); };
        round(10, 0.5, (a, i) => k.hull([[1.5, 0.3, 0.42, 0.3, 0, 3.05], [3.0, 0.28, 0.4, 0.3, 0, 2.75], [5.1, 0.24, 0.34, 0.3, 0, 2.5]], { section: 'block', paint: i % 2 ? 'patch' : 'body', rot: [-Math.PI / 2, 0, a], pivot: [0, 0, 0] })); // buttresses up its tower
        round(10, 0.5, (a) => k.hull([[6.5, 0.2, 0.25, 0.3, 0, 1.95], [8.5, 0.16, 0.2, 0.3, 0, 1.72]], { section: 'block', paint: 'dark', rot: [-Math.PI / 2, 0, a], pivot: [0, 0, 0] }));
        round(10, 0, (a, i) => k.hull([[-0.5, 0.95, 0.16, 0.1, 0, 3.98], [0.7, 0.98, 0.16, 0.1, 0, 4.06]], { section: 'block', paint: i % 3 ? 'body' : 'patch', rot: [-Math.PI / 2, 0, a], pivot: [0, 0, 0] })); // armour round its skirt
        const lit = (a, y, r) => k.box([0.2, 0.06, 0.11], [Math.sin(a) * r, y, -Math.cos(a) * r], { paint: 'lamp', cut: 0, both: false, rot: [0, -a, 0] });
        round(20, 0.25, (a, i) => { if (i % 4 !== 1) lit(a, 2.5, 2.92); if (i % 5 !== 2) lit(a, 3.5, 2.7); if (i % 3) lit(a, 4.5, 2.5); if (i % 4) lit(a, 7.4, 1.86); });
        for (const [x, z, h] of [[2.1, 1.2, 3.4], [-2.3, 0.6, 2.4]]) { k.rod([x, 6.5, z], [x, 6.6 + h, z], 0.07, { seg: 6, paint: 'metal' }); k.box([0.13, 0.13, 0.13], [x, 6.65 + h, z], { paint: 'lamp', cut: 0, both: false }); }
        round(20, 0, (a, i) => { const b = a + Math.PI / 10, r = 3.0; rail(k, [[Math.sin(a) * r * 1.27, 1.9, -Math.cos(a) * r * 1.27], [Math.sin(b) * r * 1.27, 1.9, -Math.cos(b) * r * 1.27]], { h: 0.2, r: 0.012 }); });
      });
      const petals = Array.from({ length: 5 }, () => kit((k) => { // hinged at its foot, standing up the crown's side
        k.hull([[0, 0.98, 0.14, 0.14], [1.2, 0.86, 0.18, 0.14, 0, 0.1], [2.4, 0.46, 0.16, 0.12, 0, 0.5], [3.0, 0.2, 0.1, 0.1, 0, 0.8]], { section: 'block', paint: (z) => (z > 0.9 && z < 1.3 ? 'accent' : 'body'), cuts: [0.9, 1.3], rot: [-Math.PI / 2, 0, 0], pivot: [0, 0, 0] });
      }));
      return { hull, doors: petals, heart: kit(heart(1.2, 2.3)), turrets: Array.from({ length: 5 }, () => kit(turret(1.15, 2, 1.8))) };
    },
    set(m, { open = 0, aim = 0 }) {
      m.heart.position.set(0, 8.5, 0);
      m.doors.forEach((d, i) => { const a = (i / 5) * Math.PI * 2; d.position.set(Math.sin(a) * 1.45, 8.55, -Math.cos(a) * 1.45); d.rotation.set(0, -a, 0); d.rotateX(-open * 1.75); });
      m.turrets.forEach((t, i) => { const a = ((i + 0.5) / 5) * Math.PI * 2 + 0.3; t.position.set(Math.sin(a) * 3.5, 1.85, -Math.cos(a) * 3.5); t.rotation.set(0, -a + aim * Math.sin(i * 2), 0); });
    },
  },
  /** B: a gantry on two pairs of legs, its gun slung under the beam on a carriage that runs from end to end. */
  gantry: {
    label: 'B', stand: 11.6, a: 5.0, b: 10.2, w: 1.15, toes: 4, reach: 1.9,
    hips: [[6.4, -0.4, -1.0], [6.4, -0.4, 1.0]].flatMap(([x, y, z]) => [[x, y, z], [-x, y, z]]),
    feet: [[8.4, -5.0], [8.4, 5.0]].flatMap(([x, z]) => [[x, z], [-x, z]]),
    order: [0, 0.5, 0.5, 0],
    build(kit) {
      const hull = kit((k) => {
        const turn = [0, Math.PI / 2, 0]; // drawn along Z, laid across
        const h = k.hull([[-8.2, 0.8, 0.5, 0.5], [-7.4, 1.5, 1.0, 1.0], [-5.2, 1.6, 1.2, 1.2], [-3.4, 1.15, 1.15, 0.7], [0, 1.15, 1.35, 0.5], [3.4, 1.15, 1.15, 0.7], [5.2, 1.6, 1.2, 1.2], [7.4, 1.5, 1.0, 1.0], [8.2, 0.8, 0.5, 0.5]], { section: 'belt', paint: (z, s) => (Math.abs(s) > 3.4 ? 'dark' : 'body'), rot: turn, pivot: [0, 0, 0], cuts: [-4.3, 4.3] });
        for (const x of [-4.4, 4.4]) k.box([0.5, 2.2, 3.0], [x, 0.1, 0], { paint: 'accent', both: false });
        for (const s of [-1, 1]) { k.box([2.2, 0.9, 2.2], [s * 6.3, 1.5, 0], { paint: 'body', both: false, nose: [0.8, 0.7], tail: [0.8, 0.7] }); k.rod([s * 7.0, 1.9, 0.5], [s * 7.0, 4.0, 0.5], 0.06, { seg: 6, paint: 'metal' }); k.box([0.12, 0.12, 0.12], [s * 7.0, 4.05, 0.5], { paint: 'lamp', cut: 0, both: false }); }
        for (const z of [-0.62, 0.62]) k.rod([-3.9, -0.82, z], [3.9, -0.82, z], 0.12, { seg: 8, paint: 'metal' }); // the carriage's rails
        for (let i = 0; i < 11; i++) { const x = -3.6 + i * 0.72; if (i % 4 !== 2) k.box([0.32, 0.1, 0.05], [x, 0.35, -1.17], { paint: 'lamp', cut: 0, both: false }); k.box([0.1, 1.0, 0.16], [x + 0.36, 0.1, -1.12], { paint: 'dark', both: false }); k.box([0.1, 1.0, 0.16], [x + 0.36, 0.1, 1.12], { paint: 'dark', both: false }); }
        rail(k, [[-4.0, 1.22, -0.72], [0, 1.38, -0.72], [4.0, 1.22, -0.72]]);
      });
      const gun = kit((k) => { // hung from the carriage, muzzle at -Z
        k.box([1.9, 0.5, 1.9], [0, -0.1, 0], { paint: 'dark', both: false });
        k.drum([0, 0], [[-1.0, 0.7, 0.7, 'dark'], [-0.3, 0.8, 0.8, 'dark']], { both: false, seg: 16, stand: [0, 0] });
        k.hull([[-1.9, 0.6, 0.4, 0.5, 0, -1.7], [-0.9, 1.0, 0.75, 0.8, 0, -1.7], [1.5, 1.0, 0.75, 0.8, 0, -1.7], [2.3, 0.6, 0.5, 0.5, 0, -1.7]], { section: 'block', paint: (z) => (z > 1.4 ? 'dark' : 'body') });
        for (const x of [0.4]) { k.rod([x, -1.75, -1.4], [x, -1.75, -4.4], 0.26, { seg: 14, paint: 'dark', both: true }); k.rod([x, -1.75, -4.4], [x, -1.75, -7.2], 0.17, { seg: 12, paint: 'metal', both: true }); k.rod([x, -1.75, -6.9], [x, -1.75, -7.6], 0.26, { seg: 12, paint: 'dark', both: true }); }
        k.box([0.1, 0.12, 0.6], [1.03, -1.5, 0.2], { paint: 'lamp', cut: 0 });
      });
      const doors = [-1, 1].map(() => kit((k) => k.hull([[-0.9, 0.7, 0.16, 0.1], [-0.6, 1.0, 0.22, 0.1], [0.6, 1.0, 0.22, 0.1], [0.9, 0.7, 0.16, 0.1]], { section: 'block', paint: 'accent' })));
      return { hull, gun, doors, heart: kit(heart(0.95, 1.5)), turrets: [kit(turret(0.9)), kit(turret(0.9))] };
    },
    set(m, { open = 0, slide = 0, aim = 0 }) {
      m.gun.position.set(slide * 3, -0.8, 0); m.gun.rotation.set(0, aim, 0);
      m.heart.position.set(0, 0.9, 0); m.heart.visible = open > 0.02;
      m.doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.set(s * (1.0 + 0.9 * open), 1.4 + 0.5 * open, 0); d.rotation.set(0, 0, -s * 1.1 * open); });
      m.turrets.forEach((t, i) => t.position.set((i ? 1 : -1) * 6.3, 1.95, 0));
    },
  },
};

const _x = v3(0, 0, 0), _y = v3(0, 0, 0), _z = v3(0, 0, 0), _m = new THREE.Matrix4();
/** `mesh` laid from `a` toward `b`, its outer face toward `out`. */
function lay(mesh, a, b, out) {
  _z.copy(a).sub(b).normalize();
  _x.crossVectors(out, _z).normalize();
  _y.crossVectors(_z, _x);
  mesh.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  mesh.position.copy(a);
}
/** The knee between hip `h` and ankle `f`, thigh `a` and shin `b` long, bent up and out. */
function kneeOf(h, f, a, b, out) {
  const d = f.clone().sub(h), l = Math.min(d.length(), (a + b) * 0.999);
  d.normalize();
  const t = (a * a - b * b + l * l) / (2 * l), r = Math.sqrt(Math.max(0, a * a - t * t));
  const side = out.clone().addScaledVector(UP, 1.4).addScaledVector(d, -out.clone().addScaledVector(UP, 1.4).dot(d)).normalize();
  return h.clone().addScaledVector(d, t).addScaledVector(side, r);
}
const ease = (t) => t * t * (3 - 2 * t);

/**
 * Walker `id` on `terrain`: `pose(o)` stands it at [x, z] facing `yaw`, `walked` far along its way (its feet keep to where
 * they were planted), `kneel` 0 standing to 1 down, `broken` legs (their numbers, or how far each has gone) folded under it, `open` its armour off its heart.
 */
export function walker(id, terrain, { side = 'hegemony', fine = true } = {}) {
  const D = DESIGNS[id], paint = machinePaint(side), dead = machinePaint(side, { lamp: 0, fire: 0, fill: 0.12 }), kit = (draw) => made(draw, paint, { fine });
  const body = new THREE.Group(), m = D.build(kit), group = new THREE.Group();
  for (const part of Object.values(m).flat()) body.add(part);
  const legs = D.hips.map(() => ({ thigh: kit(thigh(D.a, D.w)), shin: kit(shin(D.b, D.w)), foot: kit(foot(D.reach, D.w, D.toes)) }));
  group.add(body, ...legs.flatMap((l) => Object.values(l)));
  group.scale.setScalar(UNIT);
  const STRIDE = 4.4, SOLE = 0.66 * D.w, raw = (x, z) => terrain.surfaceAt(x * UNIT, z * UNIT) / UNIT;
  /** Where a foot meant for (x, z) stands: over a crack, on its lip. */
  const ground = (x, z) => { let h = raw(x, z); if (terrain.plan.biome !== 'ice') return h; for (let i = 0; i < 6; i++) h = Math.max(h, Math.min(h + 9, raw(x + Math.cos(i) * 1.1, z + Math.sin(i) * 1.1))); return h; };
  const out = { group, body, parts: m, legs, material: paint, knees: [] };
  out.pose = ({ at, yaw = 0, walked = 0, settle = 0, kneel = 0, broken = [], lean = 0, glow = 1, still = false, ...rest }) => {
    const fallen = (i) => (Array.isArray(broken) ? Number(broken.includes(i)) : broken[i] ?? 0);
    const fwd = v3(-Math.sin(yaw), 0, -Math.cos(yaw)), right = v3(Math.cos(yaw), 0, -Math.sin(yaw)), here = v3(at[0] / UNIT, 0, at[1] / UNIT);
    const stand = (f, s) => here.clone().addScaledVector(right, f[0]).addScaledVector(fwd, -f[1] + s);
    const feet = D.feet.map((f, i) => {
      if (still) { const p = stand(f, 0); p.y = ground(p.x, p.z); return { p, up: 0 }; }
      const u = walked / STRIDE + D.order[i], t = u - Math.floor(u), SWING = 0.3, swung = t < 1 - SWING ? 0 : ease((t - 1 + SWING) / SWING), go = swung + (Math.round(swung) - swung) * settle; // `settle`: it stops, every foot coming down
      const from = stand(f, (0.35 - t) * STRIDE), a = from, b = stand(f, (0.35 - t + 1) * STRIDE), p = a.clone().lerp(b, go);
      p.y = ground(a.x, a.z) * (1 - go) + ground(b.x, b.z) * go;
      return { p, up: Math.sin(Math.PI * go) * 1.5 };
    });
    const mean = feet.reduce((s, f) => s + f.p.y, 0) / feet.length;
    // It leans a little with the ground under its feet.
    let gx = 0, gz = 0, nx = 0, nz = 0;
    feet.forEach((f, i) => { const [x, z] = D.feet[i]; gx += (f.p.y - mean) * x; gz += (f.p.y - mean) * z; nx += x * x; nz += z * z; });
    const roll = Math.atan(gx / nx) * 0.5, pitch = -Math.atan(gz / nz) * 0.5, drop = D.stand + ((D.low ?? D.stand * 0.44) - D.stand) * kneel;
    body.position.copy(here).setY(mean + drop + 0.12 * Math.sin((walked / STRIDE) * Math.PI * 4) * (1 - kneel) * (still ? 0 : 1));
    body.rotation.set(0, 0, 0);
    body.quaternion.setFromEuler(new THREE.Euler(pitch + lean, yaw, roll, 'YXZ'));
    const least = ground(here.x, here.z) + (D.low ?? 2.2);
    if (body.position.y < least) body.position.y = least;
    body.updateMatrix();
    out.knees = [];
    legs.forEach((leg, i) => {
      const hip = v3(...D.hips[i]).applyMatrix4(body.matrix), away = v3(D.feet[i][0], 0, D.feet[i][1]);
      if (D === DESIGNS.gantry) away.set(D.feet[i][0] * 0.35, 0, D.feet[i][1]);
      const dir = right.clone().multiplyScalar(away.x).addScaledVector(fwd, -away.z).normalize(), n = v3(0, 1, 0);
      const { p, up } = feet[i], down = fallen(i);
      leg.shin.material = leg.thigh.material = down > 0 ? dead : paint;
      terrain.normalAt(p.x * UNIT, p.z * UNIT, n);
      const ankle = p.clone().addScaledVector(n, SOLE).addScaledVector(UP, up), knee = kneeOf(hip, ankle, D.a, D.b, dir);
      if (down > 0) { // the knee comes to the ground, the shin folded out along it
        const k = hip.clone(); let r = 3.6;
        for (let j = 0; j < 12; j++) { k.copy(hip).addScaledVector(dir, r); k.y = ground(k.x, k.z) + 0.75; r = Math.min(D.a, r * (D.a / Math.max(0.1, k.distanceTo(hip)))); }
        const e = k.clone().addScaledVector(dir.clone().multiplyScalar(0.55).addScaledVector(fwd, -0.9).normalize(), D.b);
        e.y = ground(e.x, e.z) + 0.5;
        knee.lerp(k, down); ankle.lerp(e, down);
      }
      lay(leg.thigh, hip, knee, dir.clone().multiplyScalar(1 - down).addScaledVector(UP, 2)); lay(leg.shin, knee, ankle, dir.clone().multiplyScalar(1 - down).addScaledVector(UP, down));
      leg.thigh.scale.z = hip.distanceTo(knee) / D.a;
      leg.shin.scale.z = knee.distanceTo(ankle) / D.b; // the strut takes up what is over
      leg.foot.position.copy(ankle);
      leg.foot.quaternion.setFromUnitVectors(UP, n.lerp(UP, up > 0 ? 0.7 : 0.15).lerp(knee.clone().sub(ankle).normalize().addScaledVector(UP, 0.4), down).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw + 0.1));
      out.knees.push(knee);
    });
    D.set(m, rest);
    paint.userData.u.uFire.value = glow;
    group.updateMatrixWorld(true);
  };
  return out;
}
