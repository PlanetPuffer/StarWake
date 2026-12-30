// What the second round's three share: metal that heats through, and a gun out of each navy on the rogues' own mounts.
import * as THREE from 'three';
import { PAINTS, PALETTE, armoured, box, cutBox, hash, loft, panel, stood } from './parts.js';

const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** Lighter bare metal than the first round's, for a dark sky. `heat`: the windows, lit whatever the ship does; `flesh`, `skin`: the Bloom's violet shell and its green light. */
export const WORN = { ...PALETTE, body: 0xb6bcc4, patch: 0xdedacd, dark: 0x7d8592, metal: 0xe2e5e8, fill: 0.37 };
const LOOK = { ...PAINTS, keen: 0x3a86e0, bar: 0xc8742e, heat: C(0xffdca0, 2.1), flesh: 0x8a63ad, skin: C(0x9dff50, 2.2) };
/** The metal that heats, nearest the fire first: cold, dull red, red, white. */
export const HEATS = [
  { lamp: C(0x4c474a), vein: C(0x68666c), fibre: C(0x7c7c82), primer: C(0x8d8f96), heat: C(0xffdca0, 0.8), skin: C(0x6fbf48, 0.7) },
  { lamp: C(0xc23408, 0.9), vein: C(0x8e2208, 0.9), fibre: C(0x5a3630), primer: C(0x7d7678) },
  { lamp: C(0xff7a20, 1.25), vein: C(0xf23c0a, 1.7), fibre: C(0xa42408, 1.2), primer: C(0x74443a) },
  { lamp: C(0xffd890, 1.3), vein: C(0xff9a34, 2.0), fibre: C(0xff4c12, 2.0), primer: C(0xb8300f, 1.4) },
].map((heat) => ({ ...LOOK, ...heat }));
/** From white hot to bare: which of them a place `t` of the way out from the fire takes. */
const STEPS = ['lamp', 'lamp', 'vein', 'vein', 'fibre', 'fibre', 'primer', 'metal'];
export const heated = (t, jitter = 0) => STEPS[Math.max(0, Math.min(7, Math.floor(t * 8 + jitter)))];

/** The turn (kit.js `move`) that takes what points along `d0`, its face to `n0`, to `d1` and `n1`, `t` of the way. */
export function turnTo([d0, n0], [d1, n1], t) {
  const frame = (d, n) => { const f = new THREE.Vector3(...d).normalize(), x = new THREE.Vector3().crossVectors(new THREE.Vector3(...n), f).normalize(); return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(f, x), f); };
  const q = new THREE.Quaternion().setFromRotationMatrix(frame(d1, n1).multiply(frame(d0, n0).invert()));
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const angle = 2 * Math.acos(Math.min(1, q.w)), v = new THREE.Vector3(q.x, q.y, q.z);
  return v.lengthSq() < 1e-12 ? [0, 0, 0] : v.setLength(angle * t).toArray();
}

/**
 * One slab of an engine's cowling, from the origin along -z, its broad faces up and down: thick as armour, square ended, wider at its far end. It
 * glows from its root out; a ram swings it. `of` paints the shoe on its end, `cool` how much sooner it is cold.
 */
export function slab(k, { long, root, wide, thick = 3, salt = 0, of = 'dark', cool = 0 }) {
  const w = (t) => root + (wide - root) * t, T = (t) => thick * (1 - 0.3 * t), out = (t, f = 1) => cutBox(w(t) * f, T(t), T(t) * 0.7);
  const h = loft(k, [[-long, out(1, 0.94)], [-long * 0.97, out(0.97)], [-long * 0.66, out(0.66)], [-long * 0.33, out(0.33)], [0, out(0)]], { paint: () => 'dark', ends: ['metal', 'dark'] });
  const lay = (j, t0, t1, u, paint, rise) => panel(k, h, j, [-long * t1, -long * t0], u, { rise, paint, cut: 0.06 });
  // Lanes of plate down each face, side by side, each going cold at a length of its own.
  const N = 5;
  for (const j of [0, 4]) for (let s = 0; s < N; s++) {
    const u = [(s + 0.06) / N, (s + 0.94) / N], far = 1 + 0.42 * (hash(s, salt + j) - 0.5) - cool, up = 0.2 + 0.22 * hash(s, salt); let t = 0.04;
    ['lamp', 'vein', 'fibre', 'primer'].forEach((paint, i) => { const to = Math.min(0.77, far * [0.2, 0.42, 0.64, 0.8][i] + 0.06 * (hash(s + i * 5, salt + j) - 0.5)); if (to - t > 0.03) lay(j, t, to, u, paint, up); t = to; });
    if (t < 0.76) lay(j, t, 0.77, u, 'metal', up);
  }
  for (const j of [1, 2, 3, 5, 6, 7]) ['lamp', 'vein', 'fibre', 'primer'].forEach((paint, i) => lay(j, 0.03 + i * 0.185, 0.21 + i * 0.185, [0.04, 0.96], paint, 0.14));
  for (let j = 0; j < 8; j++) lay(j, 0.78, 0.96, [0.02, 0.98], of, 0.36); // the shoe on its end
  for (const y of [1, -1]) { const p = (t, up) => [0, y * (T(t) + up), -long * t]; k.rod(p(0.02, 1.5), p(0.56, 0.9), 0.8, { seg: 8, paint: 'metal' }); k.rod(p(0.02, 1.5), p(0.27, 1.2), 1.35, { seg: 10, paint: 'dark' }); box(k, [3.4, 2, 2.6], p(0.56, 0.7), 'mark', { cut: 0.4 }); }
  box(k, [root * 1.9, thick * 2, 3], [0, 0, -0.4], 'dark', { cut: 0.6 }); k.rod([-root * 1.05, 0, 0.6], [root * 1.05, 0, 0.6], thick * 0.85, { seg: 12, paint: 'metal' }); // the hinge
  if (salt % 3 === 1) box(k, [w(0.65) * 1.2, 0.6, 3], [w(0.65) * 0.3, T(0.65) + 0.4, -long * 0.65], 'patch', { cut: 0.12 }); // a plate over an old hole
}

/** Where the fire leaves each gun, in the gun's own lengths: [x, y, z] of each muzzle, and how wide it is. */
export const MUZZLE = { compact: { at: [[0, 1.05, -7.3]], r: 0.26 }, hegemony: { at: [[-0.55, 1.05, -5.3], [0.55, 1.05, -5.3]], r: 0.33 }, bloom: { at: [[0, 1.1, -4.4]], r: 0.5 } };
const KINDS = {
  // A Compact lance: long, slim, ivory and blue, two rails with its light between them.
  compact(k) {
    const h = armoured(k, [[-2.6, cutBox(0.5, 0.42, 0.16, 0, 1.05)], [-1.2, cutBox(0.95, 0.78, 0.3, 0, 1)], [1.5, cutBox(0.95, 0.78, 0.3, 0, 1)], [2.3, cutBox(0.55, 0.5, 0.2, 0, 1)]], { across: 1, long: 1.5, of: [['iron', 1]], rise: 0.05, small: 0, gone: 0, paint: 'dark', ends: ['dark', 'dark'] });
    for (const j of [0, 1, 2, 6, 7]) panel(k, h, j, [-0.2, 0.75], [0, 1], { rise: 0.1, paint: 'keen' });
    k.rod([0, 1.05, -2.4], [0, 1.05, -7.1], 0.2, { seg: 10, paint: 'keen' });
    for (const s of [1, -1]) loft(k, [[-7.3, cutBox(0.2, 0.16, 0.06, 0, 1.05 + s * 0.48)], [-6.6, cutBox(0.3, 0.2, 0.08, 0, 1.05 + s * 0.5)], [-2.2, cutBox(0.42, 0.24, 0.08, 0, 1.05 + s * 0.52)]], { paint: () => 'iron', ends: ['iron', 'iron'] });
    for (const z of [-6.3, -4.7, -3.1]) k.drum([0, 1.05], [[z - 0.2, 0.36, 0.72, 'iron'], [z + 0.2, 0.36, 0.72, 'iron']], { seg: 12, both: false });
  },
  // A Hegemony siege gun: a square house, two short fat barrels, slab brakes, bronze.
  hegemony(k) {
    const h = armoured(k, [[-1.7, cutBox(1.2, 0.7, 0.2, 0, 0.95)], [-1, cutBox(1.45, 0.95, 0.25, 0, 1)], [1.6, cutBox(1.45, 0.95, 0.25, 0, 1)], [2, cutBox(1.2, 0.7, 0.2, 0, 1)]], { across: 1, long: 1.3, of: [['bar', 1]], rise: 0.07, small: 0, gone: 0, paint: 'dark', ends: ['soot', 'dark'] });
    panel(k, h, 0, [-0.6, 0.1], [0, 1], { rise: 0.14, paint: 'dark' });
    for (const x of [-0.55, 0.55]) {
      k.rod([x, 1.05, -1.6], [x, 1.05, -4.6], 0.36, { seg: 10, paint: 'dark' }); box(k, [0.95, 0.95, 0.5], [x, 1.05, -2.3], 'bar', { cut: 0.12 });
      k.drum([x, 1.05], [[-5.3, 0.01, 0.01, 'soot'], [-5.3, 0.33, 0.33, 'bar'], [-5.3, 0.5, 0.5, 'bar'], [-4.4, 0.5, 0.5, 'dark'], [-4.4, 0.3, 0.3, 'dark']], { seg: 8, both: false });
    }
  },
  // A Bloom thrower: violet shell laid in lapping plates, a green light in its mouth. Clamped down, for it is not of a sort to be bolted.
  bloom(k) {
    const o = (r, y = 1.1) => Array.from({ length: 8 }, (_, i) => { const a = -(i + 0.5) / 8 * Math.PI * 2; return [Math.sin(a) * r, y + Math.cos(a) * r]; });
    [[1.9, 0.7, 1.05, 2.3], [0.6, 1.15, 1.35, 1.7], [-0.8, 1.05, 1.25, 1.6], [-2, 0.8, 1, 1.4]].forEach(([z, r0, r1, l]) => loft(k, [[z - l, o(r0 * 0.86)], [z - l * 0.4, o(r1)], [z, o(r1 * 0.8)]], { paint: (j) => (j % 2 ? 'flesh' : 'flesh'), ends: ['dark', 'dark'] }));
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2, p = (r) => [Math.sin(a) * r, 1.1 + Math.cos(a) * r]; k.rod([...p(0.78), -2.9], [...p(0.66), -4.4], 0.3, { r1: 0.12, seg: 6, paint: 'flesh' }); k.rod([...p(1.2), 1], [...p(1.05), -1.5], 0.13, { seg: 5, paint: 'skin' }); }
    k.drum([0, 1.1], [[-3.7, 0.01, 0.01, 'skin'], [-3.5, 0.5, 0.5, 'skin'], [-3.1, 0.62, 0.62, 'dark'], [-3, 0.62, 0.62, 'dark']], { seg: 10, both: false });
    for (const z of [-0.9, 0.9]) for (const s of [1, -1]) box(k, [0.3, 1.9, 0.55], [s * 1.42, 0.85, z], 'mark', { cut: 0.08 });
  },
};
/** A gun of `kind` standing at `at`, its foot along `up`, its muzzle `ahead`, `s` long; `pose(state)` as kit.js `move` takes it. */
export function stolen(k, kind, at, { up = [0, 1, 0], ahead = [0, 0, -1], s = 2, pose = () => ({}), name }) {
  k.move(at, pose, () => stood(k, at, up, ahead, s, () => {
    k.drum([0, 0], [[-1.4, 0.8, 0.8, 'metal'], [-0.25, 0.8, 0.8, 'dark'], [-0.25, 1.35, 1.35, 'metal'], [0.12, 1.35, 1.35, 'dark'], [0.12, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 18, both: false });
    KINDS[kind](k);
  }), { far: true, name });
}
