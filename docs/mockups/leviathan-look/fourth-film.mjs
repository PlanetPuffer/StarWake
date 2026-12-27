// The film of the fourth round's Ray, 60 s: how it flies, its ten attacks, a wing shot off:
//   npm run round -- docs/mockups/leviathan-look/fourth-film.mjs <out> --film   (--stills first)
import { FX } from './fx.js';
import { MODELS4, SCENES4 } from './ray4-scenes.js';
import { SKY } from './shots.js';

export const MODELS = [...MODELS4, FX];
export const ROUND = { place: 'space', sky: SKY, scenes: SCENES4.map(([name, seconds, shot]) => ({ name, seconds, shot })) };
