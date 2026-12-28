// The last fight as a player lives it, part 3 of 5: the breaking wreck, and the jump.
//
//   npm run round -- docs/mockups/starwake-fight/part3.js <out folder> [--stills | --film]
import { FX } from '../starwake-boss/fx.js';
import { HEART_BARE, pieceOf } from '../starwake-boss/gate.js';
import { setOf } from '../starwake-boss/scenes.js';
import { HUD } from '../starwake-duel/display.js';
import { END } from '../starwake-duel/endscenes.js';
import { MODELS as OWN } from '../starwake-duel/models.js';
import { SCENES as DUEL } from '../starwake-duel/scenes.js';
import { each, part, placeOf } from './fight.js';
import { WRECK, flares } from './wreck.js';

/** The road runs by at one pace from attack to attack. */
const runs = (since) => (things, _, t) => { for (const o of things) if (o.model === 'tunnel') o.state.travel = 0.7 * (t + since); };
const it = placeOf(DUEL.ghost), me = placeOf(DUEL.ghost, 'your ship');
export const film = part({
  title: ['Part 3 of 5: the breaking wreck, and the jump', 'Drawn, not the game'], goal: 'THE LAST DUEL', place: 'THE BREAKING WRECK', end: 0.9,
  scenes: [
    { play: WRECK.free, from: 0.2, to: 13.6 },
    { play: DUEL.needle, from: 0.1, to: 6.7, fade: 0.3, call: 'Needle and thread' },
    { play: DUEL.ghost, from: 0.1, to: 7.7, fade: 0.3, call: 'The ghost', callAt: 3.9, edit: (_, fx, t) => flares(fx, t, me, it, 0.55, 1.35) },
    { play: DUEL.breaks, from: 0.1, to: 2.6, fade: 0.3 },
    { play: DUEL.longway, from: 0.1, to: 5.3, fade: 0.25, call: 'The long way round', edit: runs(0), nowake: true },
    { play: DUEL.stair, from: 0.1, to: 5.3, still: true, join: 0.7, call: 'The winding stair', edit: runs(5.2), nowake: true },
    { play: DUEL.remembers, from: 0.1, to: 4.8, still: true, join: 0.7, call: 'The road remembers', edit: runs(10.4), nowake: true },
    { play: END.thrown, from: 0.1, to: 3.3, still: true, join: 0.6 },
  ],
  hull: [[0, 1], [6.3, 1], [6.9, 0.92], [7.9, 0.92], [9.6, 0.96], [18, 0.96], [18.9, 0.89], [23, 0.89], [23.8, 0.84], [26, 0.84], [26.8, 0.78], [27.6, 0.75], [32.4, 0.75], [33.2, 0.69], [36.5, 0.69], [37.4, 0.61], [41, 0.61], [42, 0.53], [44.2, 0.53], [44.9, 0.5]],
  you: [[0, [92, 82, 100]], [4.95, [96, 82, 78]], [5.05, [54, 82, 76]], [12, [64, 82, 52]], [20, [76, 82, 30]], [28, [84, 82, 84]], [33.4, [88, 82, 70]], [40.45, [90, 82, 60]], [40.55, [46, 74, 60]], [48, [58, 74, 82]]],
  hits: [[4.95, 0.8], [40.45, 1]], volleys: [[5.75, 7], [17.7, 6], [22.3, 6], [26, 6], [31.9, 8], [36.2, 8], [40.8, 8], [43.7, 5]],
  boosts: [[5.95, 1.3], [22.9, 1.3]], // it breaks away, with you on its tail; it swings round to come again
  says: [
    { at: 2.3, text: 'Hold still.' }, { at: 15.2, text: 'It is only a wound.' }, { at: 23.2, name: '', text: 'RAIL DRIVER OFF. SCATTER GUN ON', long: 2.4 }, { at: 21.2, name: '', text: 'FLARES', long: 1.6 }, { at: 10.9, name: '', text: 'PHASE BLINK', long: 1.8 },
    { at: 28.1, text: 'Nobody stays outside.' },
  ],
  look: (T) => (T < 30.2 ? {} : { place: T < 45.6 ? 'INSIDE THE JUMP' : 'PAST THE LAST BEACON' }),
});
export const MODELS = [setOf({ fight: film.play }), FX, ...OWN, HEART_BARE, ...[0, 1, 2].map(pieceOf), HUD];
export const ROUND = { place: 'space', sky: ['blue', 2.1], megabytes: 12.4, scenes: film.scenes, rows: film.stills(each(1.6, 0.8, 48)) };
