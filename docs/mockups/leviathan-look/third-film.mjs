// The film of the third round's three, how each moves and then its attacks:
//   npm run round -- docs/mockups/leviathan-look/third-film.mjs <out> --film   (--stills first)
import { MODELS1, SCENES1 } from './d1-scenes.js';
import { MODELS2, SCENES2 } from './d2-scenes.js';
import { MODELS3, SCENES3 } from './e2-scenes.js';
import { FX } from './fx.js';
import { SKY } from './shots.js';

export const MODELS = [...MODELS1, ...MODELS2, ...MODELS3, FX];
export const ROUND = { place: 'space', sky: SKY, scenes: [...SCENES1, ...SCENES2, ...SCENES3].map(([name, seconds, shot]) => ({ name, seconds, shot })) };
