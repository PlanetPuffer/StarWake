// The second half of the duel's third film: the attack from the Starwake's own story, "Keep them warm".
// Its first half is guns.mjs, filmed in the real game; the two are joined by scripts/film/encode.mjs `join`.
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
], ROUNDS);
