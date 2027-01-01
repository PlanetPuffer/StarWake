// The wingman drone (the winged help), two directions, nose -z. Today's own size: 2 of the drawing's units are one of the game's.
import * as THREE from 'three';
import { DRONE_GLOW } from '../../../src/gen/droneplan.js';
import { engine } from '../../../src/gen/shipkit/raiderparts.js';
import { glowTexture } from '../../../src/render/textures.js';

/** A gun along -z: a dark breech in the hull, a sleeve, a barrel one can see and its muzzle. */
function gun(k, [x, y], z0, z1, r) {
  const both = x > 0;
  k.drum([x, y], [[z1, 0.001, 0.001, 'soot'], [z1, r * 1.35, r * 1.35, 'metal'], [z1 + r * 2.6, r * 1.35, r * 1.35, 'metal'], [z1 + r * 2.6, r * 0.9, r * 0.9, 'metal'], [z0 - r * 6, r * 0.9, r * 0.9, 'metal'], [z0 - r * 6, r * 1.9, r * 1.9, 'dark'], [z0, r * 2.1, r * 2.1, 'dark'], [z0, 0.001, 0.001, 'dark']], { seg: 10, both });
}
/** A: today's craft, finished: one gun under its chin, swept wings, two tail fins, one engine. */
function finished(k) {
  const h = k.hull([[-2.1, 0.12, 0.08, 0.08, 0, -0.04], [-1.6, 0.27, 0.19, 0.16, 0, 0], [-0.6, 0.43, 0.33, 0.27, 0, 0], [0.8, 0.46, 0.34, 0.28, 0, 0], [1.45, 0.33, 0.27, 0.24, 0, 0]], { section: 'belt', ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'body') });
  k.plate(h, [-1.5, -0.75], [-1.6, 1.6], { rise: 0.03, paint: 'glass' }); k.plate(h, [-1.36, -1.22], [-1.2, 1.2], { rise: 0.045, paint: 'lamp' }); // its eye
  k.plate(h, [-0.6, 0.25], [-1.5, 1.5], { rise: 0.04, paint: 'accent' }); k.plate(h, [0.33, 0.95], [-1.5, 1.5], { rise: 0.04, paint: 'patch' });
  for (const z of [0.45, 0.6, 0.75]) k.box([0.34, 0.03, 0.06], [0, 0.39, z], { paint: 'soot' });
  k.box([0.2, 0.3, 1.3], [0.47, 0.0, 0.1], { paint: 'patch', nose: [0.8, 0.8], tail: [0.5, 0.7], cut: 0.05 }); k.box([0.13, 0.2, 0.05], [0.47, 0.0, -0.56], { paint: 'soot' }); // intakes
  k.wing([[0.4, -0.02, -0.5, 0.95, 0.17], [1.1, -0.05, 0.05, 1.1, 0.12], [1.8, -0.08, 0.66, 1.25, 0.06]], { paint: (i, c, up) => (c < 0.14 ? (i === 1 ? 'lamp' : 'patch') : c > 0.8 ? 'accent' : up ? 'body' : 'dark') });
  k.box([0.09, 0.1, 0.72], [1.83, -0.08, 0.95], { paint: 'dark', nose: [0.5, 0.5] }); k.box([0.05, 0.05, 0.16], [1.88, -0.08, 0.72], { paint: 'lamp' });
  k.fin([[0, 0], [0.42, 0.42], [0.42, 0.72], [0, 0.66]], 0.06, [0.27, 0.26, 0.78], 0.42, { paint: 'accent' });
  k.box([0.3, 0.2, 1.1], [0, -0.3, -0.7], { paint: 'patch', nose: [0.7, 0.7], cut: 0.05 }); gun(k, [0, -0.32], -1.1, -2.2, 0.05);
  engine(k, [0, 0.02, 1.95], 0.27, 0.25, 1.0);
}
/** B: a flat gun craft: a gun in each wing's root, wings that drop and then level, their tips turned up. */
function twinGun(k) {
  const h = k.hull([[-1.9, 0.2, 0.07, 0.07, 0, -0.03], [-1.35, 0.38, 0.17, 0.13, 0, 0], [-0.3, 0.56, 0.3, 0.2, 0, 0], [0.8, 0.58, 0.3, 0.22, 0, 0], [1.4, 0.46, 0.22, 0.2, 0, 0]], { section: 'facet', ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'body') });
  k.plate(h, [-1.64, -1.55], [-2, 2], { rise: 0.03, paint: 'lamp' });
  k.plate(h, [-1.2, -0.45], [-1.2, 1.2], { rise: 0.04, paint: 'accent' }); k.plate(h, [-0.35, 0.3], [-1.6, 1.6], { rise: 0.05, paint: 'patch' }); k.plate(h, [0.4, 1.0], [-1.6, 1.6], { rise: 0.04, paint: 'accent' });
  k.hull([[-0.7, 0.09, 0.05, 0.05, 0, 0.3], [-0.45, 0.14, 0.12, 0.1, 0, 0.3], [0.9, 0.1, 0.1, 0.1, 0, 0.3], [1.3, 0.05, 0.04, 0.06, 0, 0.26]], { section: 'block', ends: ['soot', 'dark'], paint: 'body' }); // its spine, an intake at the front
  k.wing([[0.45, 0.02, -0.45, 1.0, 0.18], [1.05, -0.16, 0.0, 1.02, 0.14], [1.72, -0.16, 0.5, 1.15, 0.08]], { paint: (i, c, up) => (c < 0.14 ? (i === 1 ? 'lamp' : 'patch') : c > 0.8 ? 'accent' : up ? 'body' : 'dark') });
  k.fin([[0, 0], [0.4, 0.3], [0.4, 0.6], [0, 0.66]], 0.06, [1.72, -0.18, 0.5], 0.3, { paint: 'body' }); k.box([0.06, 0.05, 0.2], [1.78, -0.14, 0.52], { paint: 'lamp' });
  k.box([0.26, 0.24, 1.2], [0.72, -0.07, 0.05], { paint: 'patch', nose: [0.75, 0.75], tail: [0.6, 0.6], cut: 0.05 }); gun(k, [0.72, -0.07], -0.4, -1.6, 0.05);
  engine(k, [0.25, 0, 1.85], 0.19, 0.17, 1.0);
}
const CYAN = { finish: 'clean', glare: 0.45, rim: null, body: 0x76838f, accent: 0x414c58, patch: 0x9aa6b2, dark: 0x2a323a, glow: 0x8ff0ff };
/** The cradle it stands in on your ship: a plate, and an arm under each wing. */
const docked = (draw) => (k) => {
  const still = { ...k, get fine() { return k.fine; }, bell: ([x, y, z], w, h) => k.drum([x, y], [[z - 0.4, w * 0.8, h * 0.8, 'metal'], [z, w, h, 'metal'], [z, w * 0.8, h * 0.8, 'soot'], [z - 0.25, 0.001, 0.001, 'soot']], { seg: 14, both: x > 0 }) };
  draw(still); // its engine out
  k.box([1.5, 0.16, 1.9], [0, -0.78, 0.3], { paint: 'patch', cut: 0.05 });
  k.box([0.3, 0.5, 0.5], [0, -0.5, 0.35], { paint: 'dark' });
  k.box([0.14, 0.72, 0.34], [0.72, -0.42, 0.5], { paint: 'dark' });
};
/** The little that is left of its cloud: a breath of light round its engine, half today's size and a third as bright. */
function breath() {
  const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(DRONE_GLOW).multiplyScalar(0.16), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  light.scale.setScalar(2.4); light.position.set(0, 0, 1.6);
  return light;
}
const flying = (name, draw) => ({ name, palette: CYAN, unit: 0.5, origin: true, size: [3.8, 1.4, 4.2], pose() {}, flame: 0.8, pieces: { craft: { draw }, light: { object: breath } } });
const craft = (name, draw) => ({ name, draw, palette: CYAN, unit: 0.5, origin: true, radius: 1.2, flame: 0.8 });
export const WINGMEN = [flying('wingman A', finished), flying('wingman B', twinGun), craft('docked A', docked(finished)), craft('docked B', docked(twinGun))];
