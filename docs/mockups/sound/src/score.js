// The game's score (src/audio/score.js), with the one scene the page has and the game does not: the take of a battle not
// chosen, a slow tide. The game's band plays it all.
import * as GAME from '../../../../src/audio/score.js';

export const { ENDING, FILL, endingFor, struck } = GAME;

const SCENES = Object.freeze({
  ...GAME.SCENES,
  tide: { chords: [0, 0, 5, 5, 2, 2, 6, 6], tick: '..o.x.o...o.x.oo', trades: true, stages: [
    { bpm: 72, layers: { drone: 1, pad: 0.9, tune: 0.6 } },
    { bpm: 80, layers: { drone: 0.7, pad: 0.8, choir: 0.6, arp: 0.7, taiko: 0.6, bass: 0.7, tune: 0.9 }, drums: 'X...............X.......x.......' },
    { bpm: 88, layers: { choir: 1, pad: 0.6, arp: 0.9, taiko: 0.8, bass: 0.9, brass: 0.6, tune: 1 }, drums: 'X.......x.......X.......x...x.x.' },
    { bpm: 72, layers: { drone: 1, heart: 1, choir: 1, tune: 0.8 } }] },
});
export const partOf = (state) => GAME.partOf(state, SCENES);
export const scoreAt = (plan, state, bar, step) => GAME.scoreAt(plan, state, bar, step, SCENES);
