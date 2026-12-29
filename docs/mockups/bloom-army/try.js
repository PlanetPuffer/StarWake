// What is being drawn, in tiles, to look at: the bells as they stand, step, fire, are struck and fall; and all six for modelcheck (--from this).  npm run round -- docs/mockups/bloom-army/try.js <out>
import { BELLS, IDS } from './bells.js';
import { trooper } from './bell-crowd.js';
import { on } from './field.js';
import { SKY } from './sky.js';
export const MODELS = [...BELLS, ...SKY];
const SPOT = [30, 40], C = { x: SPOT[0], z: SPOT[1], turn: 0, beat: 0, pace: 1, breath: 0, big: 1 };
const tile = (label, id, t, o, eye) => { const x = trooper(id, C, t, o), [a, , b] = x.at; return { label, things: [x], eye: on(a + eye[0], b + eye[2], eye[1]), look: on(a, b, 2.9), fov: 34, near: [SPOT, 30] }; };
const F = [-13.4, 4.6, 5.2], D = [-3, 5, 15], row = (id) => [
  { height: 250, shots: [tile('front', id, 0, {}, F), tile('behind, above', id, 0.1, {}, [11, 9, -8]), ...[0, 0.3, 0.6, 0.9].map((t) => tile(`walks ${t}`, id, t, {}, D))] },
  { height: 250, shots: [tile('fires', id, 1, { shots: [0.95] }, F), tile('struck', id, 1, { hits: [0.97] }, F), ...[0.25, 0.7, 1.1, 2].map((t) => tile(`dies ${t}`, id, 1 + t, { end: 1 }, D))] }];
export const ROUND = { place: 'cairn', wide: 1900, rows: IDS.flatMap(row) };
if (typeof process !== 'undefined') for (const b of MODELS) console.log(b.name, JSON.stringify(b.cost()));
