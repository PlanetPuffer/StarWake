// The duel with the Starwake, the last boss's last part, attack by attack in its three places: a rough film for the owner's
// choice (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "The Starwake, one on one").
//
//   npm run round -- docs/mockups/starwake-duel/duel.js <out folder> [--stills | --film]
import { FX } from '../starwake-boss/fx.js';
import { pieceOf } from '../starwake-boss/gate.js';
import { filmOf, pictureOf, setOf } from '../starwake-boss/scenes.js';
import { MODELS as OWN } from './models.js';
import { SCENES } from './scenes.js';

export const MODELS = [setOf(SCENES), FX, ...OWN, ...[0, 1, 2].map(pieceOf)];

/** [scene, name, line, the seconds of it that are filmed, the second its picture on the sheet is of]. */
const LIST = [
  ['swap', 'All 18 of your weapons, by turns', 'New guns snap on; a second later they fire', [0.2, 3.6], 1.7],
  ['again', 'Again', 'A ship of light flies its last pass once more. Off its line', [0.2, 5.2], 3.4],
  ['dash', 'The dash', 'Its plates lift, spine to wingtip. Then aside', [0.2, 3.7], 1.35],
  ['needle', '1. The breaking wreck: needle and thread', 'It sews two pieces together, with you between. Up and out', [0.2, 6.2], 3.1],
  ['doors', 'It shuts the doors', 'One, two, three. Then they come in, one, two, three', [0.3, 5.6], 3.2],
  ['breaks', 'The wreck breaks', 'It tears the jump open, and you both go in', [0.1, 2.7], 1.3],
  ['longway', '2. Inside the jump: the long way round', 'What it fires ahead comes back behind you. Out of the lanes', [0.2, 5.2], 3.6],
  ['remembers', 'The road remembers', 'The wall tears, and a boss you beat fires across. Go by it', [0.2, 4.5], 2.2],
  ['stair', 'The winding stair', 'Its light stands behind it. Turn with it', [0.1, 4.4], 2.2],
  ['breath', '3. The end of the road: held breath', 'Its shots stop and hang. Then all fly at you: be gone', [0.2, 4.9], 3.2],
  ['stars', 'The constellation', 'Stars, then lines, then fire along them. Fly between', [0.1, 4.9], 3.4],
  ['you', 'You, again', 'You, ten seconds ago, firing where you fired. Break the circle', [0.2, 4.4], 2.2],
  ['pass', 'The last pass', '"Are you warm?" Head on, three times, each faster', [0.2, 5.8], 1.3],
];
const cell = ([scene, name, , , at]) => ({ label: name, ...pictureOf(SCENES, scene, at, 66) });
export const ROUND = {
  place: 'space', sky: ['blue', 2.1],
  rows: LIST.flatMap((_, i) => (i % 2 ? [] : [{ height: 392, font: 34, shots: LIST.slice(i, i + 2).map(cell) }])),
  scenes: LIST.map(([scene, name, line, [from, to]]) => filmOf(SCENES, scene, { from, fov: 66, seconds: to - from, words: [name, line] })),
};
