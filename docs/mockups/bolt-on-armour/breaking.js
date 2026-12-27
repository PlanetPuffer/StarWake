// How the bolt-on armour breaks (README.md): each way whole, a plate coming away, and half gone; as you see it when you fly;
// and way A on the two ships that take thought, a carrier and folding wings.
//   npm run round -- docs/mockups/bolt-on-armour/breaking.js <out folder>
import { MODELS, NAMES, TITLES, behind, lost } from './design.js';

const FEW = {
  clamped: [lost([], { 3: 0.42 }), lost([1, 3, 6])],
  ahead: [lost([], { 4: 0.42 }), lost([2, 3, 6])],
  lapped: [lost([], { 11: 0.3 }), lost([1, 4, 5, 8, 10, 11, 13])],
};
const ONE = { clamped: 'A plate', ahead: 'A piece', lapped: 'A scale' };
const STAYS = { clamped: 'its clamps stay', ahead: 'its struts stay', lapped: 'its studs stay' };
const ACT = (act) => ({ speed: 0.5, burn: 8, act });
const SEAT = { eye: [0, 3.2, 11], look: [0, 0.35, 0], fov: 21, zoom: 1 };
export { MODELS };
export const ROUND = {
  place: 'space', sky: ['rose', 4.2],
  rows: [
    ...NAMES.map((way) => ({ title: TITLES[way], height: 350, shots: [
      behind('Whole', `wayfarer ${way}`), behind(`${ONE[way]} coming away`, `wayfarer ${way}`, FEW[way][0]), behind(`Half gone: ${STAYS[way]}`, `wayfarer ${way}`, FEW[way][1]),
    ] })),
    { title: 'As you fly, from just behind (nearer than in play)', height: 250, shots: NAMES.map((way) => ({ label: `${TITLES[way].slice(0, 1)}, whole`, model: `wayfarer ${way}`, state: ACT(0), ...SEAT })) },
    { height: 250, shots: NAMES.map((way) => ({ label: `${TITLES[way].slice(0, 1)}, half gone`, model: `wayfarer ${way}`, state: FEW[way][1], ...SEAT })) },
    { title: 'A on a carrier, and on folding wings', height: 360, shots: [behind('Shepherd', 'shepherd clamped', ACT(0)), behind('Switchblade, wings out', 'switchblade clamped', ACT(1)), behind('Switchblade, wings folded', 'switchblade clamped', ACT(0))] },
  ],
};
