// The second half of the duel's third film: the two attacks from the Starwake's own story, "Keep them warm" and "Leave nobody
// outside". Its first half is guns.mjs, filmed in the real game; the two are joined by scripts/film/encode.mjs `join`.
//
//   npm run round -- docs/mockups/starwake-duel/story.js <out folder> [--stills | --film]
import { FX } from '../starwake-boss/fx.js';
import { setOf } from '../starwake-boss/scenes.js';
import { roundOf } from './duel.js';
import { MODELS as OWN } from './models.js';
import { ROUNDS } from './roundscenes.js';

export const MODELS = [setOf(ROUNDS), FX, ...OWN];
export const ROUND = roundOf([
  ['cold', 'Stay warm', 'The cold closes in. Only about it is it warm: go to it', [0.6, 5.2], 3.4],
  ['coldAside', 'Stay warm, from aside', 'The warmth moves with it, and so do its guns', [2.6, 5.4], 4.2],
  ['lane', 'Somebody is outside', 'It opens, and its light draws you in', [0.2, 4.2], 2.4],
  ['inside', 'Somebody is outside: held', 'It mends you. Then it is too warm. Shoot the seam', [0.1, 4.0], 2.4],
  ['laneAside', 'Somebody is outside: the way out', 'Off the lane, to the side; and its heart lies open', [0.8, 4.4], 3.0],
], ROUNDS);
