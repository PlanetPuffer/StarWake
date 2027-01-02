// What the music plays, as notes and nothing else (band.js plays them). A state names a scene and a stage of it:
// the sector's own band (its key, chords and patterns, from music.js), or a big fight's, which is in the minor on the
// place's own root with chords of its own, and carries a side's tune.
import { KEYS, STEPS } from './music.js';
import { MINOR, TUNES } from './tunes.js';

/** The scale each mood of a battle is in: the tune stays, one note of it brighter or darker. */
export const MOODS = Object.freeze({
  even: MINOR,
  winning: [0, 2, 3, 5, 7, 9, 10],  // its sixth raised
  losing: [0, 1, 3, 5, 7, 8, 10],   // its second lowered
});

/** The sector's own band: its stages. */
export const SECTOR = Object.freeze({ calm: 0, first: 1, middle: 2, last: 3, gate: 4 });
/** Whether `state` is calm flight in a sector, its gate open or not. */
export const calmly = (state) => state?.scene === 'sector' && (state.stage === SECTOR.calm || state.stage === SECTOR.gate);
/** Whether `state` is an ordinary fight's, which the recorded music follows by how hot it is (heat.js). One at your own `base` is not: it keeps the band. */
export const ordinary = (state) => state?.scene === 'sector' && !calmly(state) && !state.base;
/** A big fight's last stage (a boss's last stand, a battle's kill, a raid's finisher). */
export const LAST = 3;
/** A duel's stages, and an incursion's. */
export const DUEL = Object.freeze({ sides: 0, pair: 1 }), INCURSION = Object.freeze({ quiet: 0, roused: 1 });
/** The scene a boss is fought to, by the side it flies for. */
export const BOSS_SCENES = Object.freeze({ compact: 'machine', hegemony: 'iron', rogue: 'iron', bloom: 'voices' });

const BOSS_BPM = [84, 90, 98, 104], RAID_BPM = [100, 100, 102, 108], BATTLE_BPM = [80, 96, 104, 88];
/** The stages of a big fight: each `[layers, drums, more]`, at `bpm`; the last does not wait for the bar. */
const staged = (bpm, stages) => stages.map(([layers, drums, more], i) => ({ bpm: bpm[i], layers, drums, now: i === LAST, ...more }));
const boss = (stages) => ({ chords: [0, 0, 5, 5, 0, 0, 3, 4], tick: '..x...x...x...x.', stages: staged(BOSS_BPM, stages) });

/**
 * The scenes. A stage: `bpm`; how loud each layer is (one not named is silent); `drums`, the great drums over two bars, X
 * hard, x plain, o soft; `now`, it comes in on the next beat, not the next bar; `climbs`, up a semitone every four bars, to
 * a fifth. A big fight has its `chords`, one a bar over eight, as degrees of its scale, and
 *   tick    its small steady beat over a bar, struck on metal, or on `ticks` if it names another voice
 *   trades  both sides' tunes are heard, the one leading and the other answering a third up
 *   held    the bass and the strings keep coming back to the root, whatever the chord
 *   asks    your side's tune always leads and theirs answers it, over a bass that walks in eighths
 *   creeps  nothing keeps time: clicks here and there, two voices a semitone apart that slide, and the heart always slow
 */
export const SCENES = Object.freeze({
  sector: { stages: [
    { bpm: 96, layers: { pad: 0.34, arp: 0.225 } }, // the calm and the open gate as quiet as they have always been
    { bpm: 96, layers: { pad: 1, arp: 0.8, bass: 0.9, kick: 0.8 } },
    { bpm: 96, layers: { pad: 1, arp: 0.9, bass: 1, kick: 1, hat: 0.9 } },
    { bpm: 96, layers: { pad: 1, arp: 1, bass: 1, kick: 1, hat: 1, taiko: 0.45, strings: 0.45 }, drums: 'x.......o..o....x.......o...o.o.' },
    { bpm: 96, layers: { pad: 0.394, arp: 0.394, bass: 0.394, hat: 0.394 }, lift: true }, // the arpeggio an octave up
  ] },
  iron: boss([
    [{ drone: 1, taiko: 0.8, bass: 0.6, tune: 1 }, 'X.......x..x....X.......x...x.o.'],
    [{ drone: 0.8, taiko: 0.95, bass: 0.9, brass: 0.7, tune: 1 }, 'X..x..o.X..x....X..x..o.X.x.o.xx'],
    [{ drone: 0.6, taiko: 1, bass: 1, brass: 0.9, strings: 0.6, tick: 0.8, tune: 1 }, 'X.oxX.o.X.oxX.x.X.oxX.o.XoxXx.XX'],
    [{ drone: 1, taiko: 1, heart: 1, brass: 1, choir: 0.6, tune: 1 }, 'X..X..X.....x.x.X..X..X...x.x.xx']]),
  voices: boss([
    [{ drone: 1, choir: 0.8, heart: 0.8, tune: 0.9 }],
    [{ drone: 0.8, choir: 1, taiko: 0.7, bass: 0.6, tune: 1 }, 'X...............X...........o.x.'],
    [{ drone: 0.6, choir: 1, taiko: 0.9, bass: 0.9, strings: 0.55, tune: 1 }, 'X.....x.X.......X.....x.X...x.x.'],
    [{ drone: 1, choir: 1, taiko: 1, heart: 1, tune: 1 }, 'X.....X.....X...X.....X.....X.x.']]),
  machine: boss([
    [{ drone: 0.7, strings: 0.8, bass: 0.6, tick: 0.6, tune: 0.9 }],
    [{ strings: 0.95, bass: 0.9, kick: 0.7, tick: 0.8, tune: 1 }],
    [{ strings: 1, bass: 1, kick: 0.9, tick: 1, taiko: 0.7, brass: 0.6, tune: 1 }, 'X.......X.......X.......X...x.x.'],
    [{ drone: 1, strings: 1, heart: 1, taiko: 0.8, brass: 0.8, tune: 1 }, 'X...X...X...X...X...X...X...X.xx']]),
  march: { chords: [0, 0, 5, 5, 2, 2, 6, 6], tick: '..o.x.o...o.x.oo', trades: true, stages: staged(BATTLE_BPM, [
    [{ drone: 1, taiko: 0.6, pad: 0.5, tune: 0.7 }, 'X...............o...........o.o.'],
    [{ drone: 0.5, taiko: 0.95, bass: 0.9, strings: 0.6, tick: 0.5, tune: 1 }, 'X..xo.x.X..xo.x.X..xo.x.X.xxo.xx'],
    [{ taiko: 1, bass: 1, strings: 0.8, brass: 0.8, choir: 0.7, tick: 0.8, tune: 1 }, 'X.oxX.oxX.oxX.x.X.oxX.oxX.xxXxXX'],
    [{ drone: 1, heart: 1, choir: 0.9, taiko: 0.6, tune: 0.8 }, 'X...............X...............']]) },
  raid: { chords: [0, 0, 5, 5, 0, 0, 6, 6], tick: 'x.o.x.o.x.o.x.oo', held: true, stages: staged(RAID_BPM, [
    [{ drone: 0.8, strings: 0.7, bass: 0.7, tick: 0.5, tune: 0.8 }],
    [{ drone: 0.7, strings: 0.85, bass: 0.9, tick: 0.8, taiko: 0.8, tune: 0.9 }, 'X.....x...x.....X.....x...x...o.'],
    [{ drone: 0.6, strings: 0.95, bass: 1, tick: 0.9, taiko: 0.95, brass: 0.8, choir: 0.5, tune: 1 }, 'X..x..x.X..x..x.X..x..x.X.x.X.xx'],
    [{ drone: 1, heart: 1, strings: 0.8, tick: 0.7 }, undefined, { climbs: true }]]) },
  duel: { chords: [0, 0, 0, 0, 3, 3, 0, 0], tick: 'x..o..x...o.x...', ticks: 'wood', asks: true, stages: [
    { bpm: 108, layers: { bass: 0.8, tick: 0.9, tune: 1 } },
    { bpm: 108, layers: { bass: 0.9, tick: 0.7, heart: 0.8, strings: 0.6, drone: 0.7, tune: 1 } }] },
  incursion: { chords: [0, 0, 0, 0, 0, 0, 0, 0], creeps: true, stages: [
    { bpm: 66, layers: { drone: 1, heart: 0.7, tick: 0.7, choir: 0.6, tune: 0.9 } },
    { bpm: 76, layers: { drone: 1, heart: 1, tick: 1, choir: 0.9, taiko: 0.7, tune: 1 }, drums: 'x..o..x..o..x...x..o..x..o..o.o.' }] }, // counted in threes: it never quite lands
});

/** A bar of drums into the next (band.js `fill`), and the last of eight from a big fight's second stage up. */
export const FILL = 'x.o.x.xxX.x.XxXX';
const HEART = ['X..x............', 'X..x....X..x....']; // at first, and from the second stage up
/** The strings' runs, by the sector: tones of the chord in sixteenths (3 its first an octave up), -1 a rest. */
export const STRINGS = Object.freeze([[0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 2, 1, 0], [0, -1, 0, 0, 2, -1, 0, 0, 1, -1, 0, 0, 2, -1, 1, 1]]);
const KICK = [0, 4, 8, 12];
const HARD = Object.freeze({ X: 1, x: 0.65, o: 0.35 });
/** How hard a drum pattern strikes at `step`: 0, it does not. */
export const struck = (pattern, step) => HARD[pattern?.[step]] ?? 0;

/** The MIDI note of `degree` of `scale` over `root` (7 is the root an octave up). */
export const note = (root, scale, degree) => root + scale[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
/** `midis` each moved by octaves to within half an octave of `centre`: chords then move by steps, not leaps. */
export const near = (midis, centre) => midis.map((m) => m + 12 * Math.round((centre - m) / 12)).sort((a, b) => a - b);

/** The stage `state` (`{ scene, stage }`) is at, of `scenes`: the game's, or the sound design's page's. */
export const partOf = ({ scene, stage }, scenes = SCENES) => scenes[scene].stages[stage];
/** Whether a big fight's drums hold their breath: two bars in every sixteen, so a long one is not one long wall. */
export const breath = (bar) => bar % 16 >= 14;

/** The voice that sings each side's tune. */
const SINGER = Object.freeze({ compact: 'horn', hegemony: 'brass', rogue: 'pluck', bloom: 'moan' });
/** What `side`'s tune starts at step `at` of its two bars, over chord `degree`, in `scale` on `root`: a note, or null. */
export function tuneAt(side, at, root, scale, degree, vel) {
  const found = TUNES[side].find(([step]) => step === at);
  if (!found) return null;
  const [, d, length, to] = found;
  if (side === 'bloom') return { v: 'moan', midi: root + 12 + d, to: root + 12 + to, length, vel };
  return { v: SINGER[side], midi: note(root, scale, d + degree) + (side === 'hegemony' ? 0 : 12), length, vel };
}

const FIFTH = 7, CLIMB = 4; // semitones a climb goes up in all, and bars to each
/** How loud the `step` of `bar` clicks where nothing keeps time: here and there, more of them at a later `stage`. */
const click = (bar, step, stage) => ((step * 7 + bar * 5) % 11 < (stage ? 4 : 2) ? 0.4 + ((step * 5 + bar) % 7) / 10 : 0);

/**
 * The notes starting on `step` of `bar` for `state`: `{ scene, stage }`, and in a big fight `theirs`, the side fought, with
 * `mine` in a battle and a duel, and `mood` (see MOODS) in a battle. `plan` is planMusic's, `scenes` as for `partOf`. Each
 * is `{ layer, v, midi, length, vel }`: `v` its voice, `midi` a list for a chord, `length` in steps.
 */
export function scoreAt(plan, state, bar, step, scenes = SCENES) {
  const { chords, tick, ticks = 'metal', trades, held, asks, creeps } = scenes[state.scene], { layers, drums, lift, climbs } = partOf(state, scenes), { stage } = state, big = Boolean(chords), out = [];
  const root = KEYS[plan.environment].root + (climbs ? Math.min(FIFTH, Math.floor(bar / CLIMB)) : 0), scale = big ? MOODS[state.mood ?? 'even'] : KEYS[plan.environment].scale;
  const add = (layer, v, n) => { if (layers[layer] > 0) out.push({ layer, v, vel: 1, ...n }); };
  const two = (bar % 2) * STEPS + step, eight = bar % 8, resting = big && breath(bar);
  const degree = big ? chords[eight] : plan.progression[bar % plan.progression.length];
  const chord = [0, 2, 4].map((i) => note(root, scale, degree + i));

  if (step === 0) {
    const pair = bar % 2 === 0;
    if (pair) add('drone', 'drone', { midi: root - 12, length: 2 * STEPS });
    add('pad', 'pad', { midi: big ? near(chord, root + 12) : chord.map((m) => m + 12), length: STEPS });
    if (pair) add('choir', 'choir', { midi: creeps ? [0, 1, 7].map((s) => root + s + (bar % 4 ? 1 : 0)) : near(chord, root + 12), length: 2 * STEPS });
    if (pair || stage >= 2) add('brass', 'brasses', { midi: near(chord, root + (stage >= 2 ? 3 : 0)), length: pair ? 10 : 6 });
  }
  // The tune: at the head of every eight bars, and again in the fifth. In a battle the winner's leads, and until its
  // turning point the other side's answers; in a duel yours leads and theirs answers.
  if (big) {
    const leads = asks || state.mood === 'winning' ? state.mine : state.theirs, other = leads === state.mine ? state.theirs : state.mine;
    const sung = eight < 2 ? tuneAt(leads, two, root, scale, 0, 1)
      : eight === 4 || eight === 5 ? tuneAt(asks || (trades && stage < 2) ? other : leads, two, root, scale, trades ? 2 : 0, trades ? 0.7 : 0.85) : null;
    if (sung) add('tune', sung.v, sung);
  }
  // The strings run in sixteenths, the first of each four leaned on.
  const run = STRINGS[plan.arp[1] >= 0 ? 1 : 0][step];
  if (run >= 0 && !(resting && step % 4)) add('strings', 'string', { midi: held && run === 0 ? root : near(chord, root + 9)[run % 3] + (run === 3 ? 12 : 0), length: 1, vel: step % 4 === 0 ? 1 : 0.6 });
  const a = plan.arp[step];
  if (a >= 0) add('arp', 'arp', { midi: (a === 3 ? chord[0] + 12 : chord[a]) + (lift ? 24 : 12), length: 1 });
  if (asks) {
    if (step % 2 === 0 && !(resting && step)) add('bass', 'bass', { midi: chord[0] - 12, length: 1, vel: step % 8 === 0 ? 1 : 0.55 });
  } else for (const [s, fifth] of plan.bass) if (s === step && !(resting && s)) add('bass', 'bass', { midi: note(root, scale, (held ? 0 : degree) + fifth) - 12, length: 2 });
  if (big ? KICK.includes(step) && !resting : plan.kick.includes(step)) add('kick', 'kick');
  if (plan.hat.includes(step)) add('hat', 'hat');

  const last = big && eight === 7 && stage >= 1, taiko = resting ? (step === 0 ? 0.8 : 0) : last && drums ? struck(FILL, step) : struck(drums, two);
  if (taiko) add('taiko', 'taiko', { vel: taiko });
  if (!resting && struck(tick, step)) add('tick', ticks, { vel: struck(tick, step) });
  if (creeps && click(bar, step, stage)) add('tick', 'click', { vel: click(bar, step, stage) });
  const beat = struck(HEART[stage >= 1 && !creeps ? 1 : 0], step);
  if (beat) add('heart', 'heart', { vel: beat });
  return out;
}

/** The end of a fight, its beats a minute and how many of them it takes till what comes next may begin. */
export const ENDING = Object.freeze({ bpm: 92, beats: 8 });
/**
 * How a fight ends, on the place's root: `[beat, length in beats, layer, voice, note]`. Won, three chords home, and home
 * is major; lost, the first notes of the tune of `side`, the winner (null: nobody), alone over one low note.
 */
export function endingFor(plan, won, side) {
  const { root } = KEYS[plan.environment], at = (list, centre) => near(list.map((s) => root + s), centre), drum = (beat) => [beat, 1, 'taiko', 'taiko', {}];
  if (won) {
    return [
      [0, 1.8, 'brass', 'brasses', { midi: at([5, 9, 12], root + 3) }], [0, 1.8, 'choir', 'choir', { midi: at([5, 9, 12], root + 12) }], drum(0),
      [2, 1.8, 'brass', 'brasses', { midi: at([10, 14, 17], root + 3) }], [2, 1.8, 'choir', 'choir', { midi: at([10, 14, 17], root + 14) }], drum(2), drum(3.5),
      [4, 5, 'brass', 'brasses', { midi: at([0, 4, 7], root + 3) }], [4, 6, 'choir', 'choir', { midi: at([0, 4, 7], root + 12) }], [4, 6, 'drone', 'drone', { midi: root - 12 }], drum(4), [4, 5, 'tune', 'horn', { midi: root + 16 }],
    ];
  }
  const sung = side ? TUNES[side].slice(0, 3).map(([step, d, length]) => [1 + step / 4, length / 4 + 0.6, 'tune',
    ...(side === 'bloom' ? ['moan', tuneAt(side, step, root, MOODS.losing, 0, 1)] : ['horn', { midi: note(root, MOODS.losing, d) }])]) : [];
  return [[0, 8, 'drone', 'drone', { midi: root - 12 }], drum(0), [0, 5, 'choir', 'choir', { midi: at([0, 3, 7], root + 5) }], ...sung, drum(6)];
}
