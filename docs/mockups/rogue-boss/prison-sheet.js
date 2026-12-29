// The prison ship: her sheet, and her film (npm run round -- docs/mockups/rogue-boss/prison-sheet.js <out folder> [--stills | --film];
// prison-sound.mjs lays the game's sounds under it)
import { FX } from '../starwake-boss/fx.js';
import { filmOf, pictureOf, setOf } from '../starwake-boss/scenes.js';
import { CUFF, FROST, LINK, PRISON, RIOT, ROCKET, WRECK } from './prison.js';
import { SCENES } from './prisonscenes.js';
import { ROCKS } from './scenes.js';

export const MODELS = [setOf(SCENES), FX, PRISON, ROCKET, RIOT, CUFF, LINK, WRECK, FROST, ...ROCKS, { name: 'rogue', show: { kind: 'raider', role: 'gunboat', side: 'rogue' } }];
const from = (label, scene, at, fov = 58) => ({ label, ...pictureOf(SCENES, scene, at, fov) });
/** The film's cuts so far, of what the owner has kept: scene, seconds, title, line. */
export const CUTS = [
  ['comes', 3, 'The prison ship', 'Her prisoners took her. Now she is the gang\'s'],
  ['miss', 3.4, 'The holding beam', 'A thin line finds you and thickens. Get off it, or put a rock between'],
  ['held', 5.6, 'If it lands, you are held', 'You can turn and shoot. Break the projector to get free'],
  ['drum', 2.8, 'Rocket drums', 'A notch, a rocket, a notch. Spent chambers stay empty'],
  ['flank', 4.8, 'Fire from the cells', 'From bow to stern. Shoot a stretch up, and blast doors slam over it'],
];
export const ROUND = {
  place: 'space', sky: ['blue', 2.1],
  rows: [
    { title: 'The prison ship: which attacks?', height: 640, font: 30, shots: [from('Taken by her prisoners. Now she is the gang\'s', 'comes', 1.9)] },
    { title: '1. The holding beam', height: 480, font: 25, shots: [from('A line finds you, then it fires', 'miss', 2.05), from('It lands: you cannot move, only turn and shoot', 'held', 2.9)] },
    { title: '2. Rocket drums', height: 480, font: 25, shots: [from('Great revolvers: a notch, a rocket, a notch', 'drum', 1.2)] },
    { title: '3. Shackles', height: 480, font: 25, shots: [from('Two cuffs on a chain, fired spinning', 'cuffs', 0.5), from('Chained to a wreck: swing it into her', 'swung', 0.5)] },
    { title: '4. The riot line', height: 480, font: 25, shots: [from('A wall of shields. Nothing gets through', 'riot', 0.5), from('Get round it, or put a rocket in a seam', 'seam', 0.5)] },
    { title: '5. Tear gas', height: 480, font: 25, shots: [from('No lock, no sight. They slip in and out', 'gas', 0.5), from('Fire sets a cloud alight: them, or you', 'lit', 0.5)] },
    { title: '6. The ram', height: 480, font: 25, shots: [from('Engines flare, and the whole ship comes at you', 'ram', 0.5), from('Then her engines are hot and bare', 'bare', 0.5)] },
    { title: 'Two more, to choose', height: 400, font: 25, shots: [from('7. Fire from the cell windows', 'flank', 2.5), from('8. Blast doors shut over what you hurt', 'flank', 4.3)] },
  ],
  scenes: CUTS.map(([scene, seconds, title, line]) => filmOf(SCENES, scene, { words: [title, line], seconds, fov: 58 })),
};
