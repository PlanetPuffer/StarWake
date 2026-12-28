// The duel's second film: the dark end of the road (see duel.js for the first).
//
//   npm run round -- docs/mockups/starwake-duel/end.js <out folder> [--stills | --film]
import { FX } from '../starwake-boss/fx.js';
import { setOf } from '../starwake-boss/scenes.js';
import { roundOf } from './duel.js';
import { END } from './endscenes.js';
import { MODELS as OWN } from './models.js';

export const MODELS = [setOf(END), FX, ...OWN];
export const ROUND = roundOf([
  ['thrown', '3. The end of the road', 'The road goes out, and throws you both into the dark', [0.1, 3.0], 2.6],
  ['thrownAside', 'The end of the road, from aside', 'The way shuts behind you both. Now its trail stays, and burns', [0.1, 2.7], 1.9],
  ['dashNear', 'The dash', 'Its plates lift, from the spine out to the wingtips', [0.1, 1.7], 1.2],
  ['dash', 'The dash', 'As the last one lifts, it comes. Aside', [0.3, 2.6], 1.5],
  ['dashAside', 'The dash, from aside', 'Through where you were; its two bands stay. Then up and out', [1.45, 4.3], 2.8],
  ['breath', 'Held breath', 'Its shots stop in the air about you, more and more', [0.2, 4.0], 3.4],
  ['breathAside', 'Held breath, from aside', 'It breathes out: all fly at where you were. Be gone', [3.2, 5.4], 4.1],
  ['stars', 'The constellation', 'It leaves stars. Lines join them; then fire runs along the lines', [0.1, 3.8], 3.0],
  ['starsBeyond', 'The constellation, from beyond', 'Out between the lines, by any gap', [3.8, 5.6], 4.7],
  ['youFirst', 'You, again', 'This is you, firing at it', [0.1, 1.9], 1.2],
  ['youAgain', 'You, again', 'Your light slides off you, and flies it again, firing', [0.05, 2.85], 1.9],
  ['youSeat', 'You, again', 'It leads you into your own fire. Do not follow: up', [0.2, 3.0], 1.7],
  ['passNear', 'The last pass', '"Are you warm?"', [0.1, 1.9], 1.2],
  ['pass', 'The last pass: one', 'Head on. Aside', [0.1, 1.7], 0.75],
  ['pass', 'The last pass: two', 'Faster. The other way: the first bands still burn', [1.7, 3.2], 2.4],
  ['pass', 'The last pass: three', 'Faster still. Up', [3.2, 4.5], 3.7],
  ['passLast', 'The last pass', 'The third time, its engines go out', [0.1, 5.1], 2.6],
], END);
