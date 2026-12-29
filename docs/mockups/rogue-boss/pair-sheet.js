// The pair on the line: its sheet, and its film (npm run round -- docs/mockups/rogue-boss/pair-sheet.js <out folder> [--stills | --film])
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { FX } from '../starwake-boss/fx.js';
import { filmOf, pictureOf, setOf } from '../starwake-boss/scenes.js';
import { BLADESHIP, CLAW, LINE, REELSHIP } from './pair.js';
import { CUT_ROCKS, SCENES } from './pairscenes.js';
import { ROCKS } from './scenes.js';

export const MODELS = [setOf(SCENES), FX, REELSHIP, BLADESHIP, CLAW, LINE, ...ROCKS, ...CUT_ROCKS, { name: 'dreadnought 2', warship: DREADNOUGHTS[2] }];
const from = (label, scene, at, fov = 58) => ({ label, ...pictureOf(SCENES, scene, at, fov) }), film = (title, line, scene, seconds, more = {}) => filmOf(SCENES, scene, { words: [title, line], seconds, fov: 58, ...more });
export const ROUND = {
  place: 'space', sky: ['blue', 2.1],
  rows: [
    { title: '4. The pair on the line', height: 760, font: 30, shots: [from('Two raiders of one gang, a white-hot cutting cable between them', 'seat', 0.8)] },
    { height: 760, font: 30, shots: [from('They sweep the line across you. It goes through rock', 'sweep', 3.14)] },
    { height: 520, font: 26, shots: [from('The reel ship: the winch between her shoulders', 'reel', 0.4, 48), from('The blade ship: her keel is a hot blade', 'blade', 0.4, 48)] },
    { height: 520, font: 26, shots: [from('They pass on both sides and draw a loop shut', 'loop', 2.8), from('One lets go and is slung at you', 'sling', 2.2)] },
    { height: 420, font: 26, shots: [from('Their size: under them a Dreadnought, and you (circled)', 'sizes', 0.4, 27)] },
  ],
  scenes: [
    film('The pair on the line', 'They sweep it across you, and it goes through rock', 'sweep', 5),
    film('They swing round each other', 'One great wheel of hot wire, coming on', 'swing', 4),
    film('One lets go', 'and is slung at you, the line running out behind', 'sling', 3.4),
    film('They draw a loop shut', 'Current comes down the line. Get out before it closes', 'loop', 4.8),
  ],
};
