// The last fight as a player lives it, part 2 of 5: the Gate, stages 4 and 5, and its end.
//
//   npm run round -- docs/mockups/starwake-fight/part2.js <out folder> [--stills | --film]
import { ATTACKS } from '../starwake-boss/attackscenes.js';
import { FX } from '../starwake-boss/fx.js';
import { GATE, HEART_BARE, LOOSE, pieceOf } from '../starwake-boss/gate.js';
import { SCENES, setOf } from '../starwake-boss/scenes.js';
import { HUD } from '../starwake-duel/display.js';
import { each, part } from './fight.js';
import { GATE_END } from './gateend.js';

const at = (play, from, to, more = {}) => ({ play, from, to, nowake: true, fade: 0.28, ...more });
export const film = part({
  title: ['Part 2 of 5: the Gate, broken', 'Drawn, not the game'], name: 'THE GATE', goal: 'THE GATE', end: 0.9, it: ({ model }) => model === 'Gate' || model === 'the heart',
  scenes: [
    at(SCENES.breaks, 0.3, 3.7, { fade: 0, outside: true }),
    at(ATTACKS.letgo, 0.4, 6.9, { call: 'Let go' }),
    at(ATTACKS.millstones, 0.3, 4.6, { call: 'The millstones' }),
    at(ATTACKS.geysers, 0.4, 4.7, { call: 'The geysers' }),
    at(SCENES.bare, 0.3, 4.1, { outside: true }),
    at(ATTACKS.spring, 0.3, 4.7, { call: 'Wreck to wreck' }),
    at(ATTACKS.flower, 0.4, 4.7, { call: 'The flower' }),
    at(ATTACKS.whole, 0.3, 6.9, { call: 'Whole again' }),
    at(GATE_END.last, 0.2, 8.2),
  ],
  hull: [[0, 0.38], [5, 0.38], [7, 0.31], [11, 0.29], [14.5, 0.24], [18.4, 0.16], [22.5, 0.15], [26.6, 0.11], [29, 0.11], [31, 0.07], [34, 0.05], [37.5, 0.04], [39, 0.04], [40.1, 0]],
  you: [[0, [104, 90, 86]], [8.05, [104, 90, 70]], [8.15, [66, 90, 68]], [14.1, [74, 90, 44]], [14.2, [41, 90, 42]], [24.45, [62, 90, 66]], [24.55, [30, 82, 60]], [45, [92, 82, 100]]],
  hits: [[8.05, 0.7], [24.45, 1]],
});
export const MODELS = [setOf({ fight: film.play }), FX, GATE, HEART_BARE, LOOSE, ...[0, 1, 2].map(pieceOf), HUD];
export const ROUND = { place: 'space', sky: ['blue', 2.1], megabytes: 12.4, scenes: film.scenes, rows: film.stills(each(1.6, 0.8, film.seconds)) };
