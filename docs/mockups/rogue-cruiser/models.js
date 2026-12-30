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
import { FINS, STEPS, cleaver, fin, finPaints, hullPaints, riders, whole } from './cleaver.js';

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
/** The third round's (sheet-3.js): the hull at each of its heats with its fins riding in it, each fin at its own; and the whole as one. */
const G = { unit: UNIT, palette: { ...WORN, body: 0x8e97a6, patch: 0xc4c0b2, dark: 0x5e6674 }, origin: true }, steps = (of) => Array.from({ length: STEPS[of] }, (_, i) => [i, i / (STEPS[of] - 1)]);
export const CLEAVER = [
  ...steps('hull').map(([i, h]) => ({ ...G, name: `cleaver ${i}`, draw: (k) => cleaver(k), paints: hullPaints(h), flame: 15, load: riders })),
  ...[...new Set(FINS.map((f) => f.of))].flatMap((of) => steps('fin').map(([i, h]) => ({ ...G, name: `fin ${of} ${i}`, draw: (k) => fin(k, of), paints: finPaints(h) }))),
];
/** It lying dark in a planet's shade, and waking (attack.js `edge`): the same drawing with its paints put down to a share of their light. */
const dim = (paints, k) => Object.fromEntries(Object.entries(paints).map(([n, c]) => [n, typeof c === 'string' ? c : n === 'fill' ? c * (k < 1 ? k : 2) : new THREE.Color(c).multiplyScalar(k)]));
export const DARK = [[0.02, 0], [0.15, 0], [0.4, 0.2], [0.75, 0.4], [1, 0.6]].map(([k, h], i) => ({ ...G, name: `cleaver dark ${i}`, draw: whole, palette: dim(G.palette, k), paints: { ...dim({ ...HEATS[0], iron: PAINTS.iron, mark: PAINTS.mark }, k), ...(h && finPaints(h)) }, flame: 15 }));
export const WHOLE = { ...G, name: 'cleaver', draw: whole, paints: HEATS[2], flame: 15, travel: { act: [0, 1], brake: [0, 1] }, poses: { shut: {}, chase: { act: 1 }, brake: { act: 1, brake: 1 } } };
export const MODELS = [...SHIPS, ...TWO, WHOLE];
/** `model` with its moving parts drawn where state `s` has them, for a black outline, which moves nothing. */
export const posed = (model, name, s) => ({ ...model, name, draw: (k) => model.draw({ ...k, move: (at, pose, draw) => {
  const { turn = [0, 0, 0], slide = [0, 0, 0] } = pose(s), v = new THREE.Vector3(...turn), angle = v.length(), q = new THREE.Quaternion().setFromAxisAngle(v.divideScalar(angle || 1), angle), p = new THREE.Vector3();
  k.turned((a) => p.set(...a).sub(new THREE.Vector3(...at)).add(new THREE.Vector3(...slide)).applyQuaternion(q).add(new THREE.Vector3(...at)).toArray(), draw);
} }) });
