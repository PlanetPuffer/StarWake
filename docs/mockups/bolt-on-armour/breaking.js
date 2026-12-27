// How the bolt-on armour breaks (README.md): each way whole, a plate coming away, and half gone; the view from your own seat;
// and way A on the two ships that take thought, a carrier and folding wings.
//   npm run round -- docs/mockups/bolt-on-armour/breaking.js <out folder>
import { MODELS, NAMES, TITLES, behind, lost } from './design.js';

const FEW = {
  clamped: [lost([], { 3: 0.42 }), lost([1, 3, 6])],
  ahead: [lost([], { 4: 0.42 }), lost([2, 3, 6])],
  lapped: [lost([], { 5: 0.36, 11: 0.5 }), lost([1, 4, 5, 8, 10, 11, 13])],
};
const STAYS = { clamped: 'its clamps stay', ahead: 'its struts stay', lapped: 'its studs stay' };
const ACT = (act) => ({ speed: 0.5, burn: 8, act });
const SEAT = { eye: [0, 3.2, 11], look: [0, 0, -40], fov: 70, zoom: 1.5 };
export { MODELS };
export const ROUND = {
  place: 'space', sky: ['rose', 4.2],
  rows: [
    ...NAMES.map((way) => ({ title: TITLES[way], height: 350, shots: [
      behind('Whole', `wayfarer ${way}`), behind('A plate coming away', `wayfarer ${way}`, FEW[way][0]), behind(`Half gone: ${STAYS[way]}`, `wayfarer ${way}`, FEW[way][1]),
    ] })),
    { title: 'From your own seat', height: 262, shots: NAMES.map((way) => ({ label: TITLES[way].slice(0, 1), model: `wayfarer ${way}`, state: ACT(0), ...SEAT })) },
    { title: 'A on a carrier, and on folding wings', height: 360, shots: [behind('Shepherd', 'shepherd clamped', ACT(0)), behind('Switchblade, wings out', 'switchblade clamped', ACT(1)), behind('Switchblade, wings folded', 'switchblade clamped', ACT(0))] },
  ],
};
