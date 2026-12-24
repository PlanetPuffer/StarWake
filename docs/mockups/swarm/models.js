// The Swarm's machines, in two shapes, A and B: a drone, a command drone and the launch ship. Each is one geometry with
// its colours on it, so the drones are one instanced mesh. Nose -Z, up +Y; a drone is about two units from its middle to
// its edge, a command drone about six.
import * as THREE from 'three';
import { SLOTS, createKit } from '../ship-looks/kit.js';

/** The paints: grey steel, one dull ochre band, and nothing else with a colour of its own. Lights are the `lamp` and `fire` slots. */
const PAINT = { body: 0x93abd6, accent: 0xb8802a, patch: 0x7088b2, dark: 0x3e4e6a, metal: 0xa8bde4, glass: 0x10161e, soot: 0x0c0e12, fire: 0x000000, lamp: 0x000000, flesh: 0, vein: 0 };

/** The kit's geometry with its paint and shade as vertex colours, and `glow`: 1 its gun's lamp, 2 its engine's flame (stretched by speed), 3 a command drone's lantern. */
function painted(kit) {
  const g = kit.finish({ shade: true }), slot = g.attributes.slot, lit = g.attributes.lit, n = slot.count, color = new Float32Array(n * 3), glow = new Float32Array(n), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const name = SLOTS[slot.getX(i)];
    c.setHex(PAINT[name]).multiplyScalar(0.45 + 0.55 * lit.getX(i)).toArray(color, i * 3);
    glow[i] = name === 'lamp' ? 1 : name === 'fire' ? 2 : name === 'vein' ? 3 : 0;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return out;
}

const DRONES = {
  /** A: a dart. A flat armoured arrowhead with a gun slung under it and one wide engine across its back. */
  A(k) {
    k.sheet([[0, -2.7], [0.55, -1.7], [2.2, 1.0], [2.2, 1.7], [1.1, 1.35], [-1.1, 1.35], [-2.2, 1.7], [-2.2, 1.0], [-0.55, -1.7]], 0, 0.42, { edge: 'dark' });
    k.sheet([[0, -1.7], [0.95, 0.1], [0.95, 1.1], [-0.95, 1.1], [-0.95, 0.1]], 0.36, 0.36, { paint: 'patch' });
    k.box([0.5, 0.1, 0.5], [1.65, 0.24, 1.05], { paint: 'accent', cut: 0 });
    k.box([0.62, 0.5, 2.2], [0, -0.42, -0.5], { paint: 'dark' });
    k.box([0.22, 0.22, 1.6], [0, -0.45, -2.2], { paint: 'metal', cut: 0 });
    k.box([0.44, 0.44, 0.3], [0, -0.45, -3.0], { paint: 'lamp', cut: 0 });
    k.fin([[0, 0], [1.0, 0.7], [1.0, 1.2], [0, 1.2]], 0.14, [1.5, 0.15, 0.4], 0.35, { paint: 'dark' });
    k.box([1.9, 0.6, 0.6], [0, 0.05, 1.5], { paint: 'dark' });
    k.box([1.6, 0.34, 1], [0, 0.05, 2.2], { paint: 'fire', tail: [0.55, 0.3], cut: 0 });
  },
  /** B: a gun with four engines. A long gun through a square block, and four thruster pods held out on a cross of girders. */
  B(k) {
    k.box([1.15, 1.15, 1.9], [0, 0, 0.1], {});
    k.box([1.3, 1.3, 0.3], [0, 0, 0.35], { paint: 'accent', cut: 0 });
    k.box([0.4, 0.4, 2.2], [0, 0, -1.7], { paint: 'dark', cut: 0 });
    k.box([0.62, 0.62, 0.34], [0, 0, -2.85], { paint: 'metal', cut: 0 });
    k.box([0.5, 0.5, 0.16], [0, 0, -3.06], { paint: 'lamp', cut: 0 });
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = 1.55 * a, y = 1.2 * b;
      k.rod([0.35 * a, 0.35 * b, 0.1], [x, y, 0.2], 0.19, { seg: 4, paint: 'metal' });
      k.rod([0.3 * a, 0.3 * b, -0.7], [x, y, -0.2], 0.1, { seg: 4, paint: 'dark' });
      k.box([0.74, 0.74, 1.7], [x, y, 0.25], { nose: [0.6, 0.6], both: false });
      k.box([0.5, 0.5, 0.2], [x, y, 1.12], { paint: 'soot', cut: 0, both: false });
      k.box([0.46, 0.46, 1.1], [x, y, 1.7], { paint: 'fire', tail: [0.25, 0.25], cut: 0, both: false });
    }
  },
};

/** Its lantern: the lit core you aim for. */
const lantern = (k, x, y, z, r, h) => k.box([r * 2, h, r * 2], [x, y, z], { paint: 'vein', cut: r * 0.3, both: false });

const COMMANDS = {
  /** A: a broad arrowhead with a tall mast and a dish on its back, its lantern in a cage at the mast's foot. */
  A(k) {
    k.sheet([[0, -7], [1.4, -4.6], [5.8, 2.6], [5.8, 4.4], [2.8, 3.6], [-2.8, 3.6], [-5.8, 4.4], [-5.8, 2.6], [-1.4, -4.6]], 0, 1.1, { edge: 'dark' });
    k.sheet([[0, -4.4], [2.6, 0.2], [2.6, 3], [-2.6, 3], [-2.6, 0.2]], 0.95, 0.9, { paint: 'patch' });
    k.box([1.4, 0.16, 1.5], [4.3, 0.6, 2.7], { paint: 'accent', cut: 0 });
    k.box([5, 1.5, 1.6], [0, 0.1, 4], { paint: 'dark' });
    k.box([4.4, 0.9, 2.2], [0, 0.1, 5.6], { paint: 'fire', tail: [0.6, 0.4], cut: 0 });
    k.box([1.5, 1.2, 5], [0, -1, -1.6], { paint: 'dark' });
    k.box([0.5, 0.5, 3], [0, -1.05, -5], { paint: 'metal', cut: 0 });
    lantern(k, 0, 2.3, -0.4, 1.05, 1.7);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.rod([1.35 * a, 1.2, -0.4 + 1.35 * b], [0.9 * a, 3.9, -0.4 + 0.9 * b], 0.16, { seg: 5 });
    k.box([2.3, 0.4, 2.3], [0, 3.8, -0.4], { paint: 'dark' });
    k.rod([0, 3.9, -0.4], [0, 8.2, 0.2], 0.24, { r1: 0.1, paint: 'metal' });
    for (const y of [5.2, 6.4, 7.4]) k.box([2.6 - (y - 5) * 0.6, 0.12, 0.2], [0, y, 0], { paint: 'metal', cut: 0 });
    k.drum([0, 0], [[0, 0.25, 0.25, 'dark'], [0.35, 1.9, 1.9, 'body'], [0.5, 1.9, 1.9, 'dark'], [0.15, 0.3, 0.3, 'dark']], { stand: [2.0, 2.6], seg: 14 });
  },
  /** B: the drone's cross grown large, its four pods armoured, a ring of aerial round the whole of it and its lantern in the open middle. */
  B(k) {
    lantern(k, 0, 0, 0, 1.45, 2.9);
    for (const z of [-2.1, 2.1]) k.box([3.7, 3.7, 1.0], [0, 0, z], { paint: z < 0 ? 'body' : 'dark' });
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      k.rod([1.75 * a, 1.75 * b, -2], [1.75 * a, 1.75 * b, 2], 0.24, { seg: 5, paint: 'dark' });
      const x = 4.5 * a, y = 3.5 * b;
      for (const z of [-1.9, 1.9]) k.rod([1.4 * a, 1.4 * b, z], [x, y, z * 0.7], 0.42, { seg: 5, paint: 'metal' });
      k.box([2.1, 2.1, 5.2], [x, y, 0.4], { nose: [0.55, 0.55], both: false });
      k.box([2.25, 2.25, 0.7], [x, y, 0.8], { paint: 'accent', cut: 0, both: false });
      k.box([1.5, 1.5, 0.5], [x, y, 3.1], { paint: 'soot', cut: 0, both: false });
      k.box([1.3, 1.3, 2.6], [x, y, 4.4], { paint: 'fire', tail: [0.3, 0.3], cut: 0, both: false });
    }
    k.box([1.4, 1.4, 3], [0, 0, -3.8], { paint: 'dark', nose: [0.7, 0.7] });
    k.box([0.55, 0.55, 2.4], [0, 0, -6.1], { paint: 'metal', cut: 0 });
    // The aerial: twelve straight lengths round it, with a mast above and below.
    const at = (i) => [Math.sin((i * Math.PI) / 6) * 7.4, Math.cos((i * Math.PI) / 6) * 6.4, 0.3];
    for (let i = 0; i < 12; i++) { k.rod(at(i), at(i + 1), 0.17, { seg: 5, paint: 'metal' }); if (i % 3 === 0) k.box([0.5, 0.5, 0.9], at(i), { paint: 'dark', both: false }); }
    for (const s of [1, -1]) k.rod([0, 1.8 * s, 0.3], [0, 10 * s, 0.3], 0.2, { r1: 0.08, seg: 6, paint: 'metal' });
  },
};

export const droneGeometry = (shape, fine = false) => { const k = createKit({ fine }); DRONES[shape](k); return painted(k); };
export const commandGeometry = (shape) => { const k = createKit({ fine: true }); COMMANDS[shape](k); return painted(k); };

/** What a drone breaks into: a plate, a girder with its pod, and the gun. */
export function wreckGeometry() {
  const k = createKit({ fine: false });
  k.box([0.6, 0.6, 1.5], [0, 0, 0], {});
  k.rod([0.2, 0, 0], [1.5, 0.3, 0.2], 0.16, { seg: 4, paint: 'metal' });
  return painted(k);
}

/** The launch cells down one flank: columns along the ship, rows up it, a drone in each. */
export const CELLS = { cols: 30, rows: 5, step: 9.6, high: 8.6 };
/** Where cell (c, r) of flank `side` opens, in the ship's own axes. */
export const cellAt = (c, r, side) => [side * 31, (r - (CELLS.rows - 1) / 2) * CELLS.high, (c - (CELLS.cols - 1) / 2) * CELLS.step + (r % 2 ? CELLS.step / 2 : 0) - 6];

/** The launch ship: a long slab whose flanks are racks of launch cells and nothing else, a small bridge aft, four engines. No bays, no deck, no batteries. */
export function launchShip() {
  const k = createKit({ fine: true }), L = 160;
  k.box([50, 54, 2 * L], [0, 0, -4], { nose: [0.72, 0.6], cut: 6 });
  for (const s of [1, -1]) {
    k.box([64, 5, 2 * L - 30], [0, s * 27, -6], { paint: 'patch' });
    k.box([18, 7, 2 * L - 70], [0, s * 31, -6], { paint: 'body' });
  }
  for (const z of [-150, -76, 0, 76, 145]) k.box([66, 62, 4.5], [0, 0, z - 6], { paint: z === 0 ? 'accent' : 'dark', cut: 1 });
  k.box([30, 26, 34], [0, 44, 118], { nose: [0.7, 0.6], drop: [-4, 0] });
  k.box([22, 3, 1], [0, 49, 100.6], { paint: 'glass', cut: 0 });
  k.rod([0, 56, 122], [0, 92, 128], 1.4, { r1: 0.4, paint: 'metal' });
  k.box([20, 1, 1], [0, 74, 125], { paint: 'metal', cut: 0 });
  k.box([58, 58, 26], [0, 0, 164], { paint: 'dark', tail: [0.9, 0.9] });
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { k.box([20, 20, 14], [14 * a, 14 * b, 182], { paint: 'metal', both: false, tail: [1.12, 1.12] }); k.box([15, 15, 60], [14 * a, 14 * b, 214], { paint: 'fire', both: false, tail: [0.12, 0.12], cut: 0 }); }
  return painted(k);
}

/** One launch cell, a six-sided tube to look into, its mouth to +Z (many of it to a flank: one instanced mesh). */
export function cellGeometry() {
  const k = createKit({ fine: true });
  k.drum([0, 0], [[-1, 4.6, 4.6, 'dark'], [3.6, 4.6, 4.6, 'body'], [3.9, 4.2, 4.2, 'metal'], [3.9, 3.6, 3.6, 'soot'], [0, 3.4, 3.4, 'soot'], [0, 0.01, 0.01, 'soot']], { seg: 6 });
  return painted(k);
}
