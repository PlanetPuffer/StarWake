// The last fight as a player lives it, part 5 of 5: Communion, the last rounds in short, the last pass, the ending.
//
//   npm run round -- docs/mockups/starwake-fight/part5.js <out folder> [--stills | --film]
import { mix, ease } from '../starwake-boss/blocks.js';
import { way } from '../starwake-boss/attackscenes.js';
import { FX } from '../starwake-boss/fx.js';
import { setOf } from '../starwake-boss/scenes.js';
import { SCENES as COMMUNION, VISION } from '../starwake-duel/communion.js';
import { HUD } from '../starwake-duel/display.js';
import { MODELS as OWN } from '../starwake-duel/models.js';
import { MODELS as ROUNDS_OWN } from '../starwake-duel/roundmodels.js';
import { ROUNDS } from '../starwake-duel/roundscenes.js';
import { poseOf, starwake } from '../starwake-duel/scenes.js';
import { ENDING, MODELS as LAST } from './ending.js';
import { each, part } from './fight.js';

const grown = (from, to) => (things, _, t) => { for (const o of things) if (o.model === 'grown') o.state.k = mix(from, to, ease(t / 5.2)); };
/** It opens the window and flies on round it, over you. */
const OFF = way([[2.2, [120, 125, -395]], [2.4, [134, 89, -450]], [3, [150, 120, -500]], [3.7, [60, 190, -430]], [4.7, [-70, 150, -260]], [6, [-60, 60, -60]]]), flies = (things, fx, t) => { for (const o of things) if (o.model === 'window') o.state.r *= 1 - ease((t - 4.25) / 0.45); if (t >= 2.4) starwake(things, fx, poseOf(OFF, t), { gun: 4, boost: 1, breath: 1 }); };
export const film = part({
  title: ['Part 5 of 5: Communion, and the end', 'Drawn, not the game'], goal: 'THE LAST DUEL', begin: 0.6, end: 1.1,
  scenes: [
    { play: COMMUNION.duel, from: 1.4, to: 3.8, own: true },
    { play: COMMUNION.turn, keys: [[0, 1], [2.5, 5.5], [6.7, 11], [9.5, 17.6]], own: true, join: 0.6 },
    { play: COMMUNION.taken, from: 0.5, to: 5.3, rate: 1.2, own: true, join: 0.7, edit: grown(0, 1) },
    { play: COMMUNION.many, from: 2.6, to: 15, rate: 1.2, own: true, join: 0.8 },
    { play: COMMUNION.star, from: 0.1, to: 2.6, own: true, join: 0, outside: true },
    { play: COMMUNION.back, from: 0, to: 3.4, rate: 1.1, own: true, join: 0 },
    { play: ROUNDS.charges, from: 2, to: 6, rate: 1.15, call: 'The constellation: it charges' },
    { play: ROUNDS.organ, from: 2, to: 4.7, join: 0.8, edit: flies, call: 'The constellation: it opens' },
    { play: ROUNDS.pass, from: 0.1, to: 4.35, join: 0.7, call: 'The last pass' },
    { play: ENDING.coasts, from: 0, to: 10, join: 0.5, wake: (t) => 1 - ease((t - 0.8) / 2.4) },
    { play: ENDING.home, from: 0, to: 6.8, fade: 0.55, own: true },
  ],
  hull: [[0, 0.31], [2.4, 0.31], [12, 0.32], [18.95, 0.32], [19.05, 0.29], [20.95, 0.29], [21.05, 0.26], [22.95, 0.26], [23.05, 0.23], [32.6, 0.23], [33.4, 0.2], [34.2, 0.18], [35, 0.14], [36, 0.12], [37.4, 0.07], [38, 0.06], [38.6, 0.04]],
  you: [[0, [38, 61, 74]], [33.6, [38, 61, 90]], [33.7, [9, 61, 88]], [37.35, [14, 61, 60]], [37.45, [0, 47, 58]], [42, [0, 47, 31]], [50, [22, 47, 66]]],
  hits: [[33.6, 0.7], [37.35, 1]], volleys: [[31.9, 6], [33.9, 7], [35.6, 6]],
  says: [
    { at: 38.1, text: 'Are you warm?', long: 3 },
    { at: 44.6, name: 'THE LAST WATCH', text: 'You can come in now.', color: '#cfe0f4', long: 3 },
    { at: 47.2, text: 'Somebody is outside.', long: 4 }, { at: 49, text: 'Are you warm?', long: 2.6 }, { at: 50.7, text: 'There you are.', long: 1.6 },
  ],
  look: (T) => (T < 42.2 ? {} : { bar: 1 - ease((T - 45.2) / 1.6), target: null, foes: T < 45 ? 1 : 0, on: T > 52 ? 0 : 1 - 0.0 * T }),
});
export const MODELS = [setOf({ fight: film.play }), FX, ...OWN, ...ROUNDS_OWN, ...VISION, ...LAST, HUD];
export const ROUND = { place: 'space', sky: ['blue', 2.1], megabytes: 12.4, scenes: film.scenes, rows: film.stills(each(2, 0.5, 58)) };
