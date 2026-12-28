// The duel's third film: the end of the road in rounds (see duel.js and end.js for the first two). Only what is new.
//
//   npm run round -- docs/mockups/starwake-duel/rounds.js <out folder> [--stills | --film]
import { FX } from '../starwake-boss/fx.js';
import { pieceOf } from '../starwake-boss/gate.js';
import { setOf } from '../starwake-boss/scenes.js';
import { roundOf } from './duel.js';
import { MODELS as OWN } from './models.js';
import { MODELS as NEW } from './roundmodels.js';
import { ROUNDS } from './roundscenes.js';

export const MODELS = [setOf(ROUNDS), FX, ...OWN, ...NEW, pieceOf(0), pieceOf(2)];
export const ROUND = roundOf([
  ['breath', 'Held breath, two shells', 'The near one flies at you. Go. Then the far one: turn again', [0.9, 5.4], 3.0],
  ['breathAside', 'Held breath, from aside', 'The first is spent; the second flies at where you are now', [2.5, 5.3], 4.5],
  ['bursts', 'The constellation: it bursts', 'Round stars that swell. Each bursts, as it was laid', [0.6, 4.6], 2.75],
  ['burstsAside', 'It bursts, from aside', 'Out by the stars that have burst already', [2.4, 4.6], 3.5],
  ['charges', 'The constellation: it charges', 'Three-pointed stars that spin and strain. Each tears loose and comes', [0.9, 5.1], 3.0],
  ['chargesAside', 'It charges, from aside', 'Turn across each one, or shoot it', [2.5, 4.7], 3.5],
  ['organ', 'The constellation: it opens', 'A wheel of stars turns, and is a window. Behind it, the Organ', [0.5, 4.6], 3.0],
  ['organAside', 'The window, from aside', 'All its horns at once. Get out from before the window', [2.7, 4.9], 3.8],
  ['maelstrom', 'The window again: the Maelstrom', 'Another boss, another way out: between its lines, and stay', [1.9, 5.7], 3.65],
  ['chase', 'You, again: one, two', 'It hunts you down your own trail. Turn hard: it flies wide', [0.2, 4.1], 1.55],
  ['chaseAhead', 'You, again: three', 'Closer, and quicker', [4.3, 5.9], 5.5],
  ['real', 'You, again: made real', 'Now it is a ship. Yours, in violet, with your guns', [0.2, 2.6], 2.0],
  ['beside', 'You, and the Starwake', 'Two against you. Shoot it down, and the Starwake falters', [0.2, 4.6], 1.5],
  ['pass', 'The last pass', 'Alone. Then with one of its ghosts. Then with two: up', [0.5, 4.3], 3.75],
  ['door', 'The breaking wreck: a door', 'It lights, leaves its frame, and comes at you', [0.3, 3.0], 2.0],
  ['cold', 'Stay warm', 'The cold closes in. Only about it is it warm: go to it', [0.6, 5.2], 3.4],
  ['coldAside', 'Stay warm, from aside', 'The warmth moves with it, and so do its guns', [2.6, 5.4], 4.2],
  ['lane', 'Somebody is outside', 'It opens, and its light draws you in', [0.2, 4.2], 2.4],
  ['inside', 'Somebody is outside: held', 'It mends you. Then it is too warm. Shoot the seam', [0.1, 4.0], 2.4],
  ['laneAside', 'Somebody is outside: the way out', 'Off the lane, to the side; and its heart lies open', [0.8, 4.4], 3.0],
], ROUNDS);
