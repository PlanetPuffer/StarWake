// The duel with the Starwake, the last boss's last part: a rough film of its ghost, the breaking wreck and the fight inside
// the jump, for the owner's choice (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "The Starwake, one on one").
// The dark end of the road is a film of its own: end.js.
//
//   npm run round -- docs/mockups/starwake-duel/duel.js <out folder> [--stills | --film]
import { FX } from '../starwake-boss/fx.js';
import { pieceOf } from '../starwake-boss/gate.js';
import { filmOf, pictureOf, setOf } from '../starwake-boss/scenes.js';
import { MODELS as OWN } from './models.js';
import { SCENES } from './scenes.js';

export const MODELS = [setOf(SCENES), FX, ...OWN, ...[0, 1, 2].map(pieceOf)];
/** The sheet and the film of `list`: [scene, name, line, the seconds of it that are filmed, the second its picture is of]. */
export const roundOf = (list) => ({
  place: 'space', sky: ['blue', 2.1],
  rows: list.flatMap((_, i) => (i % 2 ? [] : [{ height: 392, font: 34, shots: list.slice(i, i + 2).map(([scene, name, , , at]) => ({ label: name, ...pictureOf(SCENES, scene, at, 60) })) }])),
  scenes: list.map(([scene, name, line, [from, to]]) => filmOf(SCENES, scene, { from, fov: 60, seconds: to - from, words: [name, line] })),
});
export const ROUND = roundOf([
  ['ghost', 'The ghost', 'Its guns change. A ship of light flies its last pass again, with the old ones: off that line', [0.1, 8.1], 5.3],
  ['ghostAside', 'The ghost, from beyond it', 'The same way, the same shots, at the same moments', [2.7, 7.6], 5.3],
  ['needle', '1. The breaking wreck: needle and thread', 'It sews two pieces together, with you between. Up and out', [0.1, 7.1], 2.6],
  ['doors', 'It shuts the doors', 'One, two, three. Then they come in, one, two, three', [0.1, 6.3], 4.2],
  ['breaks', 'The wreck breaks', 'It tears the jump open, and you both go in', [0.1, 2.7], 1.3],
  ['longway', '2. Inside the jump: the long way round', 'What it fires ahead comes back from behind. Out of the lanes', [0.1, 5.7], 3.75],
  ['remembers', 'The road remembers', 'The wall tears, and a boss you beat fires across. Go by it', [0.1, 5.4], 2],
  ['stair', 'The winding stair', 'It winds round the wall and its light stays. Turn as it turned', [0.1, 6.3], 2.9],
]);
