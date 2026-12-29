// Three designs for the prison ship: their sheet (npm run round -- docs/mockups/rogue-boss/prison-sheet.js <out folder>)
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { FX } from '../starwake-boss/fx.js';
import { pictureOf, setOf } from '../starwake-boss/scenes.js';
import { RIOT, SCRAP } from './prison.js';
import { SCENES } from './prisonscenes.js';
import { BARGE, LONG, WHEEL } from './prisonships.js';
import { ROCKS } from './scenes.js';

export const MODELS = [setOf(SCENES), FX, LONG, BARGE, WHEEL, RIOT, ...SCRAP, ...ROCKS, { name: 'dreadnought 2', warship: DREADNOUGHTS[2] }, { name: 'rogue', show: { kind: 'raider', role: 'gunboat', side: 'rogue' } }];
const from = (label, scene, fov = 58) => ({ label, ...pictureOf(SCENES, scene, 0.5, fov) });
const ship = (n, title, weapon, scene) => [{ title: `${n}. ${title}`, height: 560, font: 28, shots: [from('From your seat', `seat${n}`)] }, { height: 340, font: 24, shots: [from('From the side', `side${n}`, 39), from('From above', `above${n}`, 39)] }, { height: 560, font: 28, shots: [from(weapon, scene)] }];
export const ROUND = {
  place: 'space', sky: ['blue', 2.1],
  rows: [
    { title: 'Three prison ships. Which one?', height: 330, font: 24, shots: [from('1. The long block', 'seat1', 54), from('2. The barge', 'seat2', 54), from('3. The wheel', 'seat3', 54)] },
    ...ship(1, 'The long block', 'A battleship\'s gun, stolen. Each shot shoves her over', 'gun'),
    ...ship(2, 'The barge', 'Scrap guns: a blast of torn plate. Deadly near, thin far off', 'scrap'),
    ...ship(3, 'The wheel', 'Burners: they sweep as the ring turns. Fly in between', 'burners'),
    { title: 'What comes out of them', height: 440, font: 24, shots: [from('First wave: the riot line', 'riot'), from('Later: a few elites', 'elites')] },
    { title: 'Their size: over a Dreadnought, and you (circled)', height: 380, font: 24, shots: [from('1', 'size1', 38), from('2', 'size2', 38), from('3', 'size3', 38)] },
  ],
};
