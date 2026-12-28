// The last fight as a player lives it, part 4 of 5: the end of the road, rounds 1 to 3.
//
//   npm run round -- docs/mockups/starwake-fight/part4.js <out folder> [--stills | --film]
import { FX, add } from '../starwake-boss/fx.js';
import { setOf } from '../starwake-boss/scenes.js';
import { HUD } from '../starwake-duel/display.js';
import { END } from '../starwake-duel/endscenes.js';
import { MODELS as OWN } from '../starwake-duel/models.js';
import { MODELS as ROUNDS_OWN } from '../starwake-duel/roundmodels.js';
import { ROUNDS } from '../starwake-duel/roundscenes.js';
import { poseOf, starwake } from '../starwake-duel/scenes.js';
import { DARK } from './dark.js';
import { each, part, placeOf } from './fight.js';

/** While your own light hunts you, it flies on ahead of you and over. */
const you = placeOf(ROUNDS.chase, 'your ship'), ahead = (q) => add(you(q + 1.5).at, [26 * Math.sin(q * 1.1), 34 + 8 * Math.sin(q * 1.7), 0]), leads = (things, fx, t) => starwake(things, fx, poseOf(ahead, t), { gun: 4 });
export const film = part({
  title: ['Part 4 of 5: the end of the road', 'Drawn, not the game'], goal: 'THE LAST DUEL', begin: 0.7, end: 0.9,
  scenes: [
    { play: END.breath, from: 0.1, to: 5.1, call: 'Starfall', callAt: 1.6 },
    { play: END.stars, from: 0, to: 5.6, call: 'The constellation' },
    { play: END.dash, keys: [[0, 0.1], [0.8, 0.4], [2, 1.5], [3.8, 3.3]], join: 0.7, call: 'The dash' },
    { play: ROUNDS.breath, from: 0.1, to: 5.7, call: 'Starfall: two shells' },
    { play: ROUNDS.bursts, from: 0.1, to: 5.3, call: 'The constellation: it bursts' },
    { play: ROUNDS.cold, from: 0, to: 7, call: 'Stay warm' },
    { play: DARK.breathes, from: 0, to: 5.2, call: 'Starfall: it breathes' },
    { play: ROUNDS.chase, from: 0.1, to: 6.3, call: 'You, again', edit: leads },
    { play: ROUNDS.real, from: 0.3, to: 1.9, join: 0, outside: true, nowake: true },
    { play: ROUNDS.beside, from: 0, to: 5.2, join: 0, fresh: true },
  ],
  hull: [[0, 0.5], [5.2, 0.5], [6, 0.47], [9, 0.47], [9.7, 0.44], [13.4, 0.44], [14.2, 0.41], [16.5, 0.41], [17.3, 0.39], [23, 0.39], [23.8, 0.37], [28.5, 0.37], [30.5, 0.345], [33, 0.345], [33.7, 0.33], [48.6, 0.33], [50.2, 0.31]],
  you: [[0, [58, 74, 82]], [8.85, [68, 74, 60]], [8.95, [41, 74, 58]], [20, [55, 74, 40]], [27.4, [60, 74, 62]], [29.4, [60, 70, 55]], [40.95, [66, 70, 40]], [41.05, [12, 61, 38]], [50, [38, 61, 74]]],
  hits: [[8.85, 0.8], [40.95, 1]], volleys: [[5.1, 6], [9, 5, false], [13, 7], [16.4, 6], [22.8, 6], [28.2, 14], [32.8, 6]],
  boosts: [[9.9, 1.1], [14.5, 1.3]], // it closes as you run; it swings round behind its own pass
  says: [{ at: 0.7, text: 'It is dark here. Stay close.', long: 3.6 }],
});
export const MODELS = [setOf({ fight: film.play }), FX, ...OWN, ...ROUNDS_OWN, HUD];
export const ROUND = { place: 'space', sky: ['blue', 2.1], megabytes: 12.4, scenes: film.scenes, rows: film.stills(each(1.7, 0.8, film.seconds)) };
