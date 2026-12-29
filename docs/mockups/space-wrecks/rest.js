// What else floats in space, as it is today: `npm run round -- docs/mockups/space-wrecks/rest.js <out>`. SHOTS: a folder of
// pictures from `npm run shot -- snare` and `-- dead-ship`, cut to 694 by 340 (jump-trap.jpg, trap-near.jpg, crate.jpg).
import * as THREE from 'three';
import { drawBeacon } from '../../../src/gen/shipkit/beacon.js';
import { createPickups } from '../../../src/render/pickups.js';
import { podGeometry } from '../../../src/render/pods.js';

const speck = (k) => k.box([0.01, 0.01, 0.01], [0, 0, 0], {});
const shown = (name, object) => ({ name, pieces: { body: { draw: speck }, hull: { object } }, pose() {} });
const drops = () => { const p = createPickups(3); p.sync(['hull', 'credits', 'consumable'].map((kind, i) => ({ kind, alive: true, life: 20, pos: new THREE.Vector3((i - 1) * 6, 0, 0) })), 1); return p.object; };
export const MODELS = [
  shown('drops', drops),
  shown('pod', () => new THREE.Mesh(podGeometry(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }))),
  { name: 'beacon', draw: drawBeacon },
  { name: 'freighter', show: { kind: 'ship', role: 'freighter' } },
];
const SHOTS = typeof process === 'undefined' ? '' : process.env.SHOTS;
const pic = (label, file) => ({ label, picture: `${SHOTS}/${file}` });
const shot = (label, model, eye, more = {}) => ({ label, model, eye, fov: 40, ...more });
export const ROUND = {
  place: 'space', sky: ['blue', 1.0],
  rows: [
    { title: 'Fine as they are', height: 340, font: 20, shots: [pic('Jump trap: good', 'jump-trap.jpg'), shot("The navies' beacon: good", 'beacon', [125, 35, 130], { place: ['rose', 0.9] })] },
    { height: 340, font: 20, shots: [shot('Escape pod: good for its size', 'pod', [7, 3.5, -7]), pic('Crate in the dead ship: plain, but small and dark; leave it', 'crate.jpg')] },
    { title: 'Worth doing with this work', height: 340, font: 20, shots: [shot('Pickups: bare gems. A small canister, chip and cell inside the same glow would do', 'drops', [0, 5, 22]), shot('Escort freighter: boxes on a spine; wants a new model', 'freighter', [17, 9, -19])] },
  ],
};
