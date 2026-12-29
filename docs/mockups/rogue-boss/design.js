// A boss for the rogues: three of what outlaws might really have got hold of. A sheet for each, and one of all three:
//   npm run round -- docs/mockups/rogue-boss/digger-sheet.js <out folder>   (star-sheet.js, den-sheet.js, all-sheet.js)
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { FX } from '../starwake-boss/fx.js';
import { pictureOf, setOf } from '../starwake-boss/scenes.js';
import { DEN } from './den.js';
import { DIGGER } from './digger.js';
import { ROCKS, SCENES } from './scenes.js';
import { STARSHIP } from './star.js';

export const MODELS = [setOf(SCENES), FX, DIGGER, STARSHIP, DEN, ...ROCKS, { name: 'dreadnought 2', warship: DREADNOUGHTS[2] }, { name: 'rogue', show: { kind: 'raider', role: 'gunboat', side: 'rogue' } }];
const from = (label, scene, at, fov = 58) => ({ label, ...pictureOf(SCENES, scene, at, fov) });
/** A boss's sheet: from the seat, its attack, then its best part and its size. */
export const sheetOf = (title, key, [seat, close, attack, size], names) => ({
  place: 'space', sky: ['blue', 2.1],
  rows: [
    { title, height: 760, font: 30, shots: [from(seat, names[0], 0.75)] },
    { height: 760, font: 30, shots: [from(attack, names[2], 0.4)] },
    { height: 560, font: 26, shots: [from(close, names[1], 0.4, 54), from(size, 'sizes', key, 44)] },
  ],
});
export { from };
