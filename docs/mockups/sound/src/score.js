// The music the page has and the game does not: a raid, a duel, an incursion (PR 6 builds them), and the take of a battle
// not chosen. The rest is the game's own (src/audio/score.js), and its band (src/audio/band.js) plays it all.
import { KEYS, STEPS } from '../../../../src/audio/music.js';
import * as GAME from '../../../../src/audio/score.js';

export const { ENDING, FILL, endingFor, struck } = GAME;
const { MOODS, STRINGS, breath, near, note, tuneAt } = GAME;

/** Each scene's stages: `layers` and `drums` as score.js has them; and `held`, the bass stays on the root under every chord. */
const OWN = {
  // Over one held note from start to finish, a section's fall adding a player; its finisher climbs.
  raid: { chords: [0, 0, 5, 5, 0, 0, 6, 6], held: true, tick: 'x.o.x.o.x.o.x.oo', stages: [
    { bpm: 100, layers: { drone: 0.8, strings: 0.7, bass: 0.7, tick: 0.5, tune: 0.8 } },
    { bpm: 100, layers: { drone: 0.7, strings: 0.85, bass: 0.9, tick: 0.8, taiko: 0.8, tune: 0.9 }, drums: 'X.....x...x.....X.....x...x...o.' },
    { bpm: 102, layers: { drone: 0.6, strings: 0.95, bass: 1, tick: 0.9, taiko: 0.95, brass: 0.8, choir: 0.5, tune: 1 }, drums: 'X..x..x.X..x..x.X..x..x.X.x.X.xx' },
    { bpm: 108, layers: { drone: 1, heart: 1, strings: 0.8, tick: 0.7 }, now: true, climbs: true }] },
  tide: { chords: [0, 0, 5, 5, 2, 2, 6, 6], tick: '..o.x.o...o.x.oo', trades: true, stages: [
    { bpm: 72, layers: { drone: 1, pad: 0.9, tune: 0.6 } },
    { bpm: 80, layers: { drone: 0.7, pad: 0.8, choir: 0.6, arp: 0.7, taiko: 0.6, bass: 0.7, tune: 0.9 }, drums: 'X...............X.......x.......' },
    { bpm: 88, layers: { choir: 1, pad: 0.6, arp: 0.9, taiko: 0.8, bass: 0.9, brass: 0.6, tune: 1 }, drums: 'X.......x.......X.......x...x.x.' },
    { bpm: 72, layers: { drone: 1, heart: 1, choir: 1, tune: 0.8 } }] },
  // Almost nothing. Your side's tune asks, theirs answers.
  duel: { chords: [0, 0, 0, 0, 3, 3, 0, 0], tick: 'x..o..x...o.x...', stages: [
    { bpm: 108, layers: { bass: 0.8, tick: 0.9, tune: 1 } },
    { bpm: 108, layers: { bass: 0.9, tick: 0.7, heart: 0.8, strings: 0.6, drone: 0.7, tune: 1 } }] },
  // The Bloom's ground: no beat to march to. Something breathes, and clicks (at the tick's stand).
  incursion: { chords: [0, 0, 0, 0, 0, 0, 0, 0], stages: [
    { bpm: 66, layers: { drone: 1, heart: 0.7, tick: 0.7, choir: 0.6, tune: 0.9 } },
    { bpm: 76, layers: { drone: 1, heart: 1, tick: 1, choir: 0.9, taiko: 0.7, tune: 1 }, drums: 'x..o..x..o..x...x..o..x..o..o.o.' }] }, // counted in threes: it never quite lands
};
export const partOf = (state) => OWN[state.scene]?.stages[state.stage] ?? GAME.partOf(state);
const HEART = ['X..x............', 'X..x....X..x....'];

/** As score.js scoreAt, for these scenes too. */
export function scoreAt(plan, state, bar, step) {
  const { scene, stage, mood = 'even', mine, theirs } = state;
  if (!OWN[scene]) return GAME.scoreAt(plan, state, bar, step);
  const { chords, held, tick, trades } = OWN[scene], { layers, drums, climbs } = partOf(state), out = [];
  const root = KEYS[plan.environment].root + (climbs ? Math.min(7, Math.floor(bar / 4)) : 0), scale = MOODS[mood];
  const add = (layer, v, n) => { if (layers[layer] > 0) out.push({ layer, v, vel: 1, ...n }); };
  const two = (bar % 2) * STEPS + step, eight = bar % 8, pair = bar % 2 === 0, resting = breath(bar), duel = scene === 'duel', bloom = scene === 'incursion';
  const degree = chords[eight], chord = [0, 2, 4].map((i) => note(root, scale, degree + i));
  if (step === 0) {
    if (pair) {
      add('drone', 'drone', { midi: root - 12, length: 2 * STEPS });
      add('choir', 'choir', { midi: bloom ? [0, 1, 7].map((s) => root + s + (bar % 4 ? 1 : 0)) : near(chord, root + 12), length: 2 * STEPS });
    }
    add('pad', 'pad', { midi: near(chord, root + 12), length: STEPS });
    if (pair || stage >= 2) add('brass', 'brasses', { midi: near(chord, root + (stage >= 2 ? 3 : 0)), length: pair ? 10 : 6 });
  }
  const asks = duel || mood === 'winning' ? mine : theirs, answers = duel || (trades && stage < 2) ? (asks === mine ? theirs : mine) : asks;
  const sung = eight < 2 ? tuneAt(asks, two, root, scale, 0, 1) : eight === 4 || eight === 5 ? tuneAt(answers, two, root, scale, trades ? 2 : 0, trades ? 0.7 : 0.85) : null;
  if (sung) add('tune', sung.v, sung);
  const run = STRINGS[plan.arp[1] >= 0 ? 1 : 0][step];
  if (run >= 0 && !(resting && step % 4)) add('strings', 'string', { midi: held && run === 0 ? root : near(chord, root + 9)[run % 3] + (run === 3 ? 12 : 0), length: 1, vel: step % 4 === 0 ? 1 : 0.6 });
  const a = plan.arp[step];
  if (a >= 0) add('arp', 'arp', { midi: (a === 3 ? chord[0] + 12 : chord[a]) + 12, length: 1 });
  if (duel) { if (step % 2 === 0 && !(resting && step)) add('bass', 'bass', { midi: chord[0] - 12, length: 1, vel: step % 8 === 0 ? 1 : 0.55 }); }
  else for (const [s, fifth] of plan.bass) if (s === step && !(resting && s)) add('bass', 'bass', { midi: note(root, scale, (held ? 0 : degree) + fifth) - 12, length: 2 });
  const taiko = resting ? (step === 0 ? 0.8 : 0) : drums && eight === 7 && stage >= 1 ? struck(FILL, step) : struck(drums, two);
  if (taiko) add('taiko', 'taiko', { vel: taiko });
  if (bloom && (step * 7 + bar * 5) % 11 < (stage ? 4 : 2)) add('tick', 'click', { vel: 0.4 + ((step * 5 + bar) % 7) / 10 });
  if (!resting && struck(tick, step)) add('tick', duel ? 'wood' : 'metal', { vel: struck(tick, step) });
  const beat = struck(HEART[stage >= 1 && !bloom ? 1 : 0], step);
  if (beat) add('heart', 'heart', { vel: beat });
  return out;
}

/** The voices of these scenes that the game's band has not: a duel's wood block and the Bloom's clicking. */
export const moreVoices = ({ tone, burst, about, rnd }, layer) => ({
  wood: [layer.tick, (n, t, len, to) => {
    tone('sine', 1040 * about(0.02), 880, t, 0.045, 0.09 * n.vel, to);
    burst(t, 0.012, 0.06 * n.vel, 'bandpass', 2400, 1800, to);
  }],
  click: [layer.tick, (n, t, len, to) => {
    const f = 1500 + 2600 * rnd();
    for (let k = 0; k < 3; k++) burst(t + k * (0.022 + 0.01 * rnd()), 0.012, 0.05 * n.vel, 'bandpass', f * (1 + k * 0.12), f, to, { q: 6 });
  }],
});
