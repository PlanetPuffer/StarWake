// The dead warships: `npm run round -- docs/mockups/space-wrecks/hulks.js <out>`.
import * as THREE from 'three';
import { hulkGeometry } from '../../../src/render/wrecks.js';
import { HULK_SPACING } from '../../../src/gen/hulks.js';
import { PAINTS, R, halfOf, hulk } from './hulk.js';

const bent = 0.2;
/** A second piece `n2` long, across the gap from one `n1` long, turned a little. */
const second = (k, n1, gap, draw) => { const c = Math.cos(bent), s = Math.sin(bent); k.turned(([x, y, z]) => [x * c + z * s, y, (halfOf(n1) + gap) * R + z * c - x * s], draw); };
const PI = Math.PI;
const model = (name, side, draw) => ({ name, paints: PAINTS[side], draw });
/** Today's, over the same spheres. */
const today = () => {
  const centers = (n, z) => Array.from({ length: n }, (_, i) => [0, 0, (z + (i - (n - 1) / 2) * HULK_SPACING) * R]);
  const pieces = [{ radius: R, axis: [0, 0, 1], centers: centers(8, 0) }];
  return new THREE.Mesh(hulkGeometry({ seed: 5, pieces }), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0.4 }));
};
const speck = (k) => k.box([0.01, 0.01, 0.01], [0, 0, 0], {});
const N1 = 6, N2 = 5;
export const MODELS = [
  { name: 'today', pieces: { body: { draw: speck }, hull: { object: today } }, pose() {} },
  model('A hegemony', 'hegemony', (k) => hulk(k, { n: 8, side: 'hegemony', seed: 2, wounds: [{ z: -0.12, a: 0.9, rz: 1.0, ra: 0.95 }, { z: 0.72, a: -1.7, rz: 0.6, ra: 0.6 }, { z: -0.8, a: 2.4, rz: 0.5, ra: 0.5 }] })),
  model('A compact', 'compact', (k) => { hulk(k, { n: N1, side: 'compact', seed: 4, stern: 'broken', wounds: [{ z: -0.3, a: 1.2, rz: 0.6, ra: 0.6 }] }); second(k, N1, 1.8 + halfOf(N2), () => hulk(k, { n: N2, side: 'compact', seed: 7, bow: 'broken', wounds: [{ z: 0.3, a: -1.1, rz: 0.55, ra: 0.6 }] })); }),
  model('A stripped', 'hegemony', (k) => hulk(k, { n: 8, side: 'hegemony', seed: 2, stripped: true, wounds: [{ z: -0.12, a: 0.9, rz: 1.0, ra: 0.95 }] })),
  model('B hegemony', 'hegemony', (k) => hulk(k, { n: 8, side: 'hegemony', seed: 3, open: { a: 1.75, ra: 0.95 }, wounds: [{ z: 0.1, a: 1.4, rz: 1.3, ra: 0.7 }] })),
  model('B compact', 'compact', (k) => hulk(k, { n: 7, side: 'compact', seed: 6, open: { a: 1.6, ra: 0.95 }, wounds: [] })),
  model('C hegemony', 'hegemony', (k) => hulk(k, { n: 8, side: 'hegemony', seed: 5, skin: 0.3, dress: false, bones: true })),
  model('C compact', 'compact', (k) => hulk(k, { n: 7, side: 'compact', seed: 9, skin: 0.3, dress: false, bones: true })),
];
// Seen as a pilot does: R is drawn 6 to a radius, and a middling one is 50.
const BIG = 50 / R, wide = [0, 0, 0], unit = (v) => v.map((x) => x / Math.hypot(...v));
const from = (label, name, way, off, { look = wide, fov = 60, ...more } = {}) => ({ label, things: [{ model: name, at: [0, 0, 0], scale: BIG }], eye: unit(way).map((v, i) => v * off + look[i]), look, fov, ...more });
const DARK = ['dark', 1.0], RED = ['rose', 0.9];
const LEFT = [-0.75, 0.36, -0.62], RIGHT = [0.8, 0.42, -0.5], ABEAM = [1, 0.22, -0.1];
const choice = (title, id, rest) => [
  { title, height: 400, font: 22, shots: [from('A Hegemony ship, 260 off', `${id} hegemony`, RIGHT, 260), from(`A Compact ship, ${id === 'A' ? 345 : 240} off`, `${id} compact`, id === 'A' ? [1, 0.3, -0.35] : RIGHT, id === 'A' ? 345 : 240, { place: RED, ...(id === 'A' && { look: [0, 0, -8] }) })] },
  { height: 270, font: 20, shots: [from('As you often see it, 600 off', `${id} hegemony`, ABEAM, 600, { place: DARK }), from('Close by, 95 off', `${id} hegemony`, [1, 0.35, 0.25], 95, { place: DARK, look: [0, 0, -10] }), rest] },
];
export const ROUND = {
  place: 'space', sky: ['blue', 1.0],
  rows: [
    { title: "Today's dead warship", height: 270, font: 20, shots: [from('260 off', 'today', RIGHT, 260), from('As you often see it, 600 off', 'today', ABEAM, 600, { place: DARK }), from('Close by, 95 off', 'today', [1, 0.35, 0.25], 95, { place: DARK, look: [0, 0, -10] })] },
    ...choice('A. Torn open: a ship of either navy, holed, burnt, some broken in two (my pick)', 'A', from('After a Reaver stripped it', 'A stripped', RIGHT, 250)),
    ...choice('B. One side gone: you look into its decks and rooms from end to end', 'B', from('Its other side, still plated', 'B hegemony', LEFT, 260, { place: RED })),
    ...choice('C. Bones: ribs, spine, tanks and reactor, a few plates left', 'C', from('Compact, close by', 'C compact', [1, 0.4, 0.3], 100, { place: DARK })),
  ],
};
