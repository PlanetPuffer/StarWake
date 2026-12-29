// The escort freighter: three ideas beside today's. `npm run round -- docs/mockups/freighter/design.js <out folder>`.
import { createRng } from '../../../src/core/rng.js';
import { ALLY_COLOR, wornPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { broad, tanker, train } from './freighters.js';

const SIDE = 'compact';
/** A civilian's paint: pale, whoever's it is, with its side's colour in bands, its lamps the ally's blue. */
const civil = (side) => { const own = wornPalette(createRng(3), side, true); return { ...own, body: 0xd9d3c4, patch: 0x9aa0a3, dark: 0x30343a, glow: ALLY_COLOR }; };
const model = (name, draw) => ({ name, draw, palette: civil(SIDE), radius: 10, flame: 1, origin: true });
const IDEAS = {
  A: ['A. The tanker: three great globes in a cradle (my pick)', tanker],
  B: ['B. The broad ship: three great hatches down a wide back', broad],
  C: ['C. The tug and its train: a strong tug ahead, twelve sealed holds behind it', train],
};
/** Today's, as the game builds it: since A and C were built (built.js), one of those. */
const today = () => buildShipMesh(planShip(createRng(3), 'freighter'), wornPalette(createRng(3), SIDE, true));
export const MODELS = [
  { name: 'today', pieces: { body: { draw: (k) => k.box([0.01, 0.01, 0.01], [0, 0, 0], {}) }, ship: { object: today } }, pose() {} },
  ...Object.entries(IDEAS).flatMap(([id, [, draw]]) => [model(id, (k) => draw(k)), model(`${id} hurt`, (k) => draw(k, { hurt: true }))]),
  { name: 'raider', show: { kind: 'raider', role: 'strafer', side: 'hegemony' } },
];

const FLY = { speed: 0.6, burn: 7 };
const at = (name, [x, y, z], more = {}) => ({ model: name, at: [x, y, z], state: FLY, ...more });
const near = (label, id, eye, more = {}) => ({ label, things: [at(id, [0, 0, 0])], eye, look: [0, 0, 0], fov: 40, ...more });
/** As you start beside them, 110 off the first. */
const usual = (id) => ({ label: 'From 110 off', things: [at(id, [0, 0, 0]), at(id, [45, 2, 55]), at(id, [-45, -2, 55]), at('your ship', [-91, -3.2, 24], { yaw: -0.5 })], eye: [-116, 5, 16], look: [0, -1, 33], fov: 36 });
const GUN = [[17, 6.5, 12], [21, 1.5, -7]];
/** Two raiders on it: their shots, and where they strike. */
const fired = (id, hits) => ({
  label: 'Under fire', things: [at(id, [0, 0, 0]), at('raider', GUN[0], { yaw: 0.95, pitch: -0.3 }), at('raider', GUN[1], { yaw: 1.85, pitch: 0 })], eye: [-1, 13, 30], look: [8, 0.5, 0], fov: 46,
  bolts: hits.flatMap((h, i) => [0.35, 0.68].map((f) => ({ at: h.map((v, j) => v + (GUN[i % 2][j] - v) * f), way: h.map((v, j) => v - GUN[i % 2][j]), owner: 'enemy' }))),
  effects: hits.flatMap((h) => [{ do: 'spray', at: h, color: 0xffa050, ago: 0.08 }, { do: 'spark', at: h, color: 0xffd0a0, ago: 0.12 }]),
});
/** Hurt: fire and smoke from its wounds. */
const hurt = (id, wounds, eye) => ({ label: 'Badly hurt', things: [at(id, [0, 0, 0])], eye, look: [0, 0, 0], fov: 38,
  effects: wounds.flatMap(([p, size, smoke]) => [...Array.from({ length: 7 }, (_, i) => ({ do: 'puff', at: [p[0], p[1] + 0.5 + i * 0.12, p[2] + i * 0.75], size: size * (0.45 + i * 0.13), color: smoke, ago: 0.1 + i * 0.09 })), { do: 'flame', at: [p[0], p[1] + 0.2, p[2]], color: 0xff7a26, size, life: 0.3, ago: 0.05 }]) });
const block = (id, title, hits, wounds) => [
  { title, height: 420, font: 24, shots: [near('Close by, from ahead', id, [-15.5, 8.5, -16.5]), near('From behind', id, [13, 8.5, 18.5])] },
  { height: 290, font: 20, shots: [usual(id), fired(id, hits), hurt(id === 'today' ? id : `${id} hurt`, wounds, [-13, 14, 15])] },
];
export const ROUND = {
  place: 'space', sky: ['blue', 1.0],
  rows: [
    ...block('A', IDEAS.A[0], [[3.8, 0.4, 3], [3.8, 0.4, -3]], [[[0.35, 2.3, -0.2], 1.6]]),
    ...block('B', IDEAS.B[0], [[3.6, 0.9, 1], [3.7, 0.4, -4]], [[[-0.6, 2, 0.5], 1.6], [[-2.3, 1.9, -3.4], 0.9]]),
    ...block('C', IDEAS.C[0], [[2.7, 0.9, 5], [2.7, 0.3, -1]], [[[-0.4, 1.0, 2.4], 1.6], [[0, 2.6, 6.2], 0.9]]),
    ...block('today', "TODAY'S", [[2, 0.6, 1], [2, 0.6, -3]], [[[1.4, 0.8, 0], 1.2]]),
  ],
};
