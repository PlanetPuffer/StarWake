// The three great walkers' design sheet: `npm run round -- docs/mockups/walkers/walkers.js <out>`.
import { WALKER_ROOM } from '../../../src/gen/walkers/index.js';
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';

const walker = (id, poses) => ({ name: id, walker: id, ground: 0, size: WALKER_ROOM[id], poses });
const tank = ALL.find((m) => m.name === 'attacker hegemony tank');
export const MODELS = [
  walker('siege', {
    Walking: { walked: 70 },
    'Firing its shell': { walked: 25, fit: { gun: { heat: 1, pitch: 0.16, kick: 0.5 }, turret: { heat: 1, pitch: 0.35 } } },
    'Three knees gone, its core bare': { walked: 25, broken: [0, 3, 4], fit: { gun: { heat: 0.5, pitch: 0.12 }, shutter: { open: 1, heat: 1 }, house: { open: 1 }, core: { heat: 1 } } },
  }),
  walker('keep', {
    Walking: { walked: 70 },
    'Firing all round': { walked: 25, fit: { missiles: { open: 1, heat: 1, spent: 0.3 }, house: { open: 0.17 }, flak: { yaw: 0.6, pitch: 0.7, heat: 1 }, turret: { heat: 1, pitch: 0.35 }, hatch: { open: 1, heat: 1 } } },
    'Three knees gone, its core bare': { walked: 25, broken: [1, 2, 4], fit: { house: { open: 1 }, core: { heat: 1 }, turret: { heat: 1, pitch: 0.3 }, flak: { yaw: 0.6, pitch: 0.5 } } },
  }),
  walker('gantry', {
    Walking: { walked: 70 },
    'Its beam, rockets and belly lit': { walked: 25, fit: { beam: { yaw: 0.35, pitch: -0.06, heat: 1, run: -0.5 }, 'sweep-right': { heat: 1 }, curtain: { heat: 1 }, rockets: { open: 1, heat: 1 }, turret: { heat: 1, pitch: 0.4 } } },
    'Three knees gone, its core bare': { walked: 25, broken: [0, 1, 3], fit: { house: { open: 1 }, core: { heat: 1 }, beam: { yaw: 0.4, heat: 1 } } },
  }),
  tank,
];
export const ROUND = {
  place: 'ice', seat: [300, 800], lens: 40, high: 260, tall: 0.8, strip: 330,
  choices: [
    { title: 'The siege gun (Hegemony)', models: [{ model: 'siege', label: '' }] },
    { title: 'The keep (rogues)', models: [{ model: 'keep', label: '' }] },
    { title: 'The gantry (Compact)', models: [{ model: 'gantry', label: '' }] },
  ],
  beside: [{ model: 'your ship', label: '' }, { model: tank.name, label: '' }], besideSays: 'All side by side, at one scale, with your ship and a tank at the left',
};
