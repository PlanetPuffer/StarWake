// The three rough rogue cruisers as the studio takes them (README.md), and what stands beside them.
import * as THREE from 'three';
import { PAINTS, PALETTE, UNIT } from './parts.js';
import { raider } from './raider.js';
import { lopsided } from './lopsided.js';
import { opener } from './opener.js';
import { HEATS, WORN } from './hot.js';
import { fan } from './fan.js';
import { split } from './split.js';
import { tow } from './tow.js';

const rogue = { unit: UNIT, palette: PALETTE, paints: PAINTS, origin: true };
export const SHIPS = [
  { ...rogue, name: 'raider', draw: raider, flame: 14, travel: { aim: [0, 1] }, poses: { rest: {}, trained: { aim: 1 } } },
  { ...rogue, name: 'lopsided', draw: lopsided, flame: 11, travel: { aim: [0, 1] }, poses: { rest: {}, trained: { aim: 1 } } },
  { ...rogue, name: 'opener', draw: opener, flame: 10, travel: { act: [0, 1] }, poses: { shut: {}, open: { act: 1 } } },
];
/** The second round's (sheet-2.js). */
const TWO = [['blade', fan, 15], ['split', split, 15], ['tow', tow, 20]].map(([name, draw, flame]) => ({ unit: UNIT, palette: WORN, paints: HEATS[2], origin: true, name, draw, flame, travel: { act: [0, 1], aim: [0, 1] }, poses: { shut: {}, open: { act: 1, aim: 1 } } }));
/** Each at each heat, 0 cold to 3 white hot: 'blade 0' and so on. */
export const HOT = TWO.flatMap((m) => HEATS.map((paints, i) => ({ ...m, name: `${m.name} ${i}`, paints })));
export const MODELS = [...SHIPS, ...TWO];
/** `model` with its moving parts drawn where state `s` has them, for a black outline, which moves nothing. */
export const posed = (model, name, s) => ({ ...model, name, draw: (k) => model.draw({ ...k, move: (at, pose, draw) => {
  const { turn = [0, 0, 0], slide = [0, 0, 0] } = pose(s), v = new THREE.Vector3(...turn), angle = v.length(), q = new THREE.Quaternion().setFromAxisAngle(v.divideScalar(angle || 1), angle), p = new THREE.Vector3();
  k.turned((a) => p.set(...a).sub(new THREE.Vector3(...at)).add(new THREE.Vector3(...slide)).applyQuaternion(q).add(new THREE.Vector3(...at)).toArray(), draw);
} }) });
