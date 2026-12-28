// The duel's second film: its guns changing, the dash, and the dark end of the road (see duel.js).
//
//   npm run round -- docs/mockups/starwake-duel/end.js <out folder> [--stills | --film]
import { roundOf } from './duel.js';
export { MODELS } from './duel.js';

export const ROUND = roundOf([
  ['swap', 'All 18 of your weapons, by turns', 'New guns snap on; a second later they fire', [0.2, 3.6], 1.7],
  ['dash', 'The dash', 'Its plates lift, spine to wingtip. Then aside', [0.2, 3.7], 1.4],
  ['breath', '3. The end of the road: held breath', 'Its shots stop and hang. Then all fly at you: be gone', [0.2, 4.9], 3.45],
  ['stars', 'The constellation', 'Stars, then lines, then fire along them. Fly between', [0.1, 4.9], 2.1],
  ['you', 'You, again', 'You, ten seconds ago, firing where you fired. Break the circle', [0.2, 4.4], 2.2],
  ['pass', 'The last pass', '"Are you warm?" Head on, three times, each faster', [0.2, 5.8], 1.3],
]);
