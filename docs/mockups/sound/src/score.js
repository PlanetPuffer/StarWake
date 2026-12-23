// What the music plays, as notes and nothing else (no audio here, so it is tested as data; band.js plays it). It grows
// out of src/audio/music.js: the sector's seed still picks the key, the chords and the patterns, and the wave's band is
// the game's own. What is new is the scene (a boss, a raid, a fleet battle, a duel, an incursion), the stage each is
// at, the mood of who is winning, and a tune for each side that its bosses and capitals carry.
import { KEYS, STEPS } from '../../../../src/audio/music.js';

/** The scale each mood of a fight is in, on the sector's own root: the tune stays, the light changes. */
export const MOODS = Object.freeze({
  even: [0, 2, 3, 5, 7, 8, 10],     // minor
  winning: [0, 2, 3, 5, 7, 9, 10],  // its sixth raised: the same tune, hopeful
  losing: [0, 1, 3, 5, 7, 8, 10],   // its second lowered: a shadow over the root
});

/**
 * Each side's tune, two bars: `[step, degree, length]` in the scale (0 the root, -3 the fifth below). They grow from
 * the hails the sides already have: the Compact's rises a fourth, the Hegemony's falls one. The Bloom's is in
 * semitones, `[step, from, length, to]`, and slides.
 */
export const TUNES = Object.freeze({
  compact: [[0, -3, 4], [4, 0, 8], [12, 1, 4], [16, 2, 6], [22, 1, 2], [24, 0, 8]],
  hegemony: [[0, 0, 3], [3, 0, 1], [4, -3, 8], [12, -2, 4], [16, -3, 3], [19, -4, 1], [20, -5, 4], [24, -7, 8]],
  rogue: [[2, 0, 2], [6, 2, 1], [8, 3, 2], [11, 2, 1], [14, 0, 2], [18, -1, 2], [22, 0, 1], [24, -3, 5]],
  bloom: [[0, 0, 10, 1], [12, 1, 4, 0], [16, 6, 12, 5], [28, 5, 4, 1]],
});
/** The voice that sings each side's tune. */
const SINGER = Object.freeze({ compact: 'horn', hegemony: 'brass', rogue: 'pluck', bloom: 'moan' });

/** The takes to choose between. A boss's: drums and brass, voices, or a machine of strings. A battle's: a march, or a slow tide. */
export const TAKES = Object.freeze({ boss: ['iron', 'choir', 'engine'], battle: ['march', 'tide'] });

/** How each scene goes by stage: beats a minute, and how loud each layer is. A layer not named is silent. */
export const SCENES = Object.freeze({
  // First waves, middle, last: the band the game has, one player short at first.
  wave: { stages: ['First', 'Middle', 'Last'], bpm: [96, 96, 96], layers: [
    { pad: 1, arp: 0.8, bass: 0.9, kick: 0.8 },
    { pad: 1, arp: 0.9, bass: 1, kick: 1, hat: 0.9 },
    { pad: 1, arp: 1, bass: 1, kick: 1, hat: 1, taiko: 0.45, strings: 0.45 }] },
  boss: { stages: ['Phase 1', 'Phase 2', 'Phase 3', 'Last stand'], bpm: [84, 90, 98, 104], takes: {
    iron: [
      { drone: 1, taiko: 0.8, bass: 0.6, tune: 1 },
      { drone: 0.8, taiko: 0.95, bass: 0.9, brass: 0.7, tune: 1 },
      { drone: 0.6, taiko: 1, bass: 1, brass: 0.9, strings: 0.6, tick: 0.8, tune: 1 },
      { drone: 1, taiko: 1, heart: 1, brass: 1, choir: 0.6, tune: 1 }],
    choir: [
      { drone: 1, choir: 0.8, heart: 0.8, tune: 0.9 },
      { drone: 0.8, choir: 1, taiko: 0.7, bass: 0.6, tune: 1 },
      { drone: 0.6, choir: 1, taiko: 0.9, bass: 0.9, strings: 0.55, tune: 1 },
      { drone: 1, choir: 1, taiko: 1, heart: 1, tune: 1 }],
    engine: [
      { drone: 0.7, strings: 0.8, bass: 0.6, tick: 0.6, tune: 0.9 },
      { strings: 0.95, bass: 0.9, kick: 0.7, tick: 0.8, tune: 1 },
      { strings: 1, bass: 1, kick: 0.9, tick: 1, taiko: 0.7, brass: 0.6, tune: 1 },
      { drone: 1, strings: 1, heart: 1, taiko: 0.8, brass: 0.8, tune: 1 }] } },
  // A raid: over one held note from start to finish, a section's fall adding a player.
  raid: { stages: ['1st section', '2nd section', '3rd section', 'Finisher'], bpm: [100, 100, 102, 108], layers: [
    { drone: 0.8, strings: 0.7, bass: 0.7, tick: 0.5, tune: 0.8 },
    { drone: 0.7, strings: 0.85, bass: 0.9, tick: 0.8, taiko: 0.8, tune: 0.9 },
    { drone: 0.6, strings: 0.95, bass: 1, tick: 0.9, taiko: 0.95, brass: 0.8, choir: 0.5, tune: 1 },
    { drone: 1, heart: 1, strings: 0.8, tick: 0.7 }] },
  battle: { stages: ['Approach', 'Clash', 'Turning point', 'The kill'], takes: {
    march: [
      { drone: 1, taiko: 0.6, pad: 0.5, tune: 0.7 },
      { drone: 0.5, taiko: 0.95, bass: 0.9, strings: 0.6, tick: 0.5, tune: 1 },
      { taiko: 1, bass: 1, strings: 0.8, brass: 0.8, choir: 0.7, tick: 0.8, tune: 1 },
      { drone: 1, heart: 1, choir: 0.9, taiko: 0.6, tune: 0.8 }],
    tide: [
      { drone: 1, pad: 0.9, tune: 0.6 },
      { drone: 0.7, pad: 0.8, choir: 0.6, arp: 0.7, taiko: 0.6, bass: 0.7, tune: 0.9 },
      { choir: 1, pad: 0.6, arp: 0.9, taiko: 0.8, bass: 0.9, brass: 0.6, tune: 1 },
      { drone: 1, heart: 1, choir: 1, tune: 0.8 }] }, bpm: { march: [80, 96, 104, 88], tide: [72, 80, 88, 72] } },
  // A duel: almost nothing. Your side's tune asks, theirs answers.
  duel: { stages: ['Two sides', 'Last pair'], bpm: [108, 108], layers: [
    { bass: 0.8, tick: 0.9, tune: 1 },
    { bass: 0.9, tick: 0.7, heart: 0.8, strings: 0.6, drone: 0.7, tune: 1 }] },
  // The Bloom's ground: no beat to march to. Something breathes.
  incursion: { stages: ['Quiet', 'Roused'], bpm: [66, 76], layers: [
    { drone: 1, heart: 0.7, swarm: 0.7, choir: 0.6, tune: 0.9 },
    { drone: 1, heart: 1, swarm: 1, choir: 0.9, taiko: 0.7, tune: 1 }] },
});

/** The chords, one a bar over eight bars, as degrees of the scale. */
const CHORDS = Object.freeze({
  boss: [0, 0, 5, 5, 0, 0, 3, 4],
  raid: [0, 0, 5, 5, 0, 0, 6, 6],   // the bass stays on the root under all of them
  battle: [0, 0, 5, 5, 2, 2, 6, 6],
  duel: [0, 0, 0, 0, 3, 3, 0, 0],
  incursion: [0, 0, 0, 0, 0, 0, 0, 0],
});

// Drums over two bars: X hard, x plain, o soft.
const TAIKO = Object.freeze({
  wave: ['', '', 'x.......o..o....x.......o...o.o.'],
  iron: ['X.......x..x....X.......x...x.o.', 'X..x..o.X..x....X..x..o.X.x.o.xx', 'X.oxX.o.X.oxX.x.X.oxX.o.XoxXx.XX', 'X..X..X.....x.x.X..X..X...x.x.xx'],
  choir: ['', 'X...............X...........o.x.', 'X.....x.X.......X.....x.X...x.x.', 'X.....X.....X...X.....X.....X.x.'],
  engine: ['', '', 'X.......X.......X.......X...x.x.', 'X...X...X...X...X...X...X...X.xx'],
  raid: ['', 'X.....x...x.....X.....x...x...o.', 'X..x..x.X..x..x.X..x..x.X.x.X.xx', ''],
  march: ['X...............o...........o.o.', 'X..xo.x.X..xo.x.X..xo.x.X.xxo.xx', 'X.oxX.oxX.oxX.x.X.oxX.oxX.xxXxXX', 'X...............X...............'],
  tide: ['', 'X...............X.......x.......', 'X.......x.......X.......x...x.x.', ''],
  incursion: ['', 'x..o..x..o..x...x..o..x..o..o.o.'], // counted in threes: it never quite lands
});
const FILL = 'x.o.x.xxX.x.XxXX'; // the last bar of eight, from the second stage up
const HEART = ['X..x............', 'X..x....X..x....'];
const TICK = Object.freeze({ boss: '..x...x...x...x.', raid: 'x.o.x.o.x.o.x.oo', battle: '..o.x.o...o.x.oo', duel: 'x..o..x...o.x...' });
const STRINGS = [[0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 3, 2, 1, 0], [0, -1, 0, 0, 2, -1, 0, 0, 1, -1, 0, 0, 2, -1, 1, 1]];
const KICK4 = [0, 4, 8, 12];
const HARD = Object.freeze({ X: 1, x: 0.65, o: 0.35 });

/** The MIDI note of `degree` of `scale` over `root` (7 is the root an octave up). */
const note = (root, scale, degree) => root + scale[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
/** `midi`s each moved by octaves to within half an octave of `centre`: chords then move by steps, not leaps. */
const near = (midis, centre) => midis.map((m) => m + 12 * Math.round((centre - m) / 12)).sort((a, b) => a - b);

/** Whether the drums hold their breath: two bars in every sixteen, so a long fight is not one long wall. */
export const breath = (bar) => bar % 16 >= 14;

/** The beats a minute of `state` (`{ scene, stage, take }`). */
export const bpmOf = ({ scene, stage, take }) => {
  const { bpm } = SCENES[scene];
  return (Array.isArray(bpm) ? bpm : bpm[take ?? TAKES[scene][0]])[stage];
};
/** How loud each layer plays in `state`. */
export const layersOf = ({ scene, stage, take }) => {
  const s = SCENES[scene];
  return (s.layers ?? s.takes[take ?? TAKES[scene][0]])[stage];
};

/** `side`'s tune at `at` (a step of its two bars) over chord `degree`, in the `scale` on `root`. */
function tuneAt(side, at, root, scale, degree, lift, vel) {
  const found = TUNES[side].find((n) => n[0] === at);
  if (!found) return [];
  const [, d, length, to] = found;
  const low = side === 'hegemony' ? 0 : side === 'bloom' ? 12 : 12;
  if (side === 'bloom') return [{ v: 'moan', midi: root + low + d, to: root + low + to, length, vel }];
  return [{ v: SINGER[side], midi: note(root, scale, d + degree) + low + lift, length, vel }];
}

/**
 * The notes starting on `step` of `bar` for `state`: `{ scene, stage, take, mood, mine, theirs, lead }` (`mine` and
 * `theirs` name sides, `lead` whose tune a battle sings, `'mine'` or `'theirs'`). `plan` is music.js planMusic's.
 * Each is `{ v, midi, length, vel }`, `midi` a list for a chord, `length` in steps; `layer` where it is not `v`'s.
 */
export function scoreAt(plan, state, bar, step) {
  const { scene, stage, mood = 'even', mine = 'compact', theirs = 'hegemony' } = state;
  const take = state.take ?? TAKES[scene]?.[0], on = layersOf(state), root = KEYS[plan.environment].root, out = [];
  const add = (layer, n) => { if (on[layer] > 0) out.push({ layer, vel: 1, ...n }); };
  const drums = (layer, v, pattern, at) => {
    const hit = HARD[pattern?.[at]];
    if (hit) add(layer, { v, vel: hit });
  };
  const two = (bar % 2) * STEPS + step, eight = bar % 8;
  const wave = scene === 'wave', scale = wave ? KEYS[plan.environment].scale : MOODS[mood];
  const degree = wave ? plan.progression[bar % plan.progression.length] : CHORDS[scene][eight];
  const chord = [0, 2, 4].map((i) => note(root, scale, degree + i));
  const resting = breath(bar) && !wave;
  // The finisher climbs: a semitone every four bars, the whole band held on the one note.
  const climb = scene === 'raid' && stage === 3 ? Math.min(7, Math.floor(bar / 4)) : 0;
  const held = scene === 'raid' || scene === 'incursion' ? root : note(root, scale, degree);

  if (step === 0) {
    if (bar % 2 === 0) add('drone', { v: 'drone', midi: root - 12 + climb, length: 2 * STEPS });
    add('pad', { v: 'pad', midi: wave ? chord.map((m) => m + 12) : near(chord, root + 12), length: STEPS });
    if (bar % 2 === 0) {
      const sung = scene === 'incursion' ? [0, 1, 7].map((s) => root + s + (bar % 4 ? 1 : 0)) : near(chord, root + 12);
      add('choir', { v: 'choir', midi: sung, length: 2 * STEPS });
    }
    if (bar % 2 === 0 || stage >= 2) add('brass', { v: 'brasses', midi: near(chord, root + (stage >= 2 ? 3 : 0)), length: bar % 2 === 0 ? 10 : 6 });
  }
  // The tune: at the head of every eight bars, and answered in the fifth (a duel's and a battle's by the other side).
  const lead = state.lead === 'mine' ? mine : theirs, other = lead === mine ? theirs : mine;
  if (!wave) {
    const asks = scene === 'duel' ? mine : lead, answers = scene === 'duel' ? theirs : scene === 'battle' && stage < 2 ? other : lead;
    if (eight < 2) for (const n of tuneAt(asks, two, root, scale, 0, 0, 1)) add('tune', n);
    if (eight === 4 || eight === 5) for (const n of tuneAt(answers, two, root, scale, scene === 'battle' ? 2 : 0, 0, scene === 'battle' ? 0.7 : 0.85)) add('tune', n);
  }
  // The strings run in sixteenths, the first of each four leaned on.
  const run = STRINGS[plan.arp[1] >= 0 ? 1 : 0][step];
  if (run >= 0 && !(resting && step % 4)) add('strings', { v: 'string', midi: (scene === 'raid' && run === 0 ? root + climb : near(chord, root + 9)[run % 3] + (run === 3 ? 12 : 0)), length: 1, vel: step % 4 === 0 ? 1 : 0.6 });
  if (on.arp) {
    const a = plan.arp[step];
    if (a >= 0) add('arp', { v: 'arp', midi: (a === 3 ? chord[0] + 12 : chord[a]) + 12, length: 1 });
  }
  if (scene === 'duel') { if (step % 2 === 0 && !(resting && step > 0)) add('bass', { v: 'bass', midi: held - 12, length: 1, vel: step % 8 === 0 ? 1 : 0.55 }); }
  else for (const [s, fifth] of plan.bass) if (s === step && !(resting && s)) add('bass', { v: 'bass', midi: (wave || !climb ? note(root, scale, (scene === 'raid' ? 0 : degree) + fifth) : root + climb) - 12, length: 2 });
  if (wave ? plan.kick.includes(step) : KICK4.includes(step) && !resting) add('kick', { v: 'kick' });
  if (plan.hat.includes(step)) add('hat', { v: 'hat' });

  const beats = TAIKO[scene === 'boss' || scene === 'battle' ? take : scene]?.[stage];
  if (resting) { if (step === 0) add('taiko', { v: 'taiko', vel: 0.8 }); }
  else if (eight === 7 && stage >= 1 && beats && !wave) drums('taiko', 'taiko', FILL, step);
  else drums('taiko', 'taiko', beats, two);
  if (!resting) drums('tick', scene === 'duel' ? 'wood' : 'metal', TICK[scene], step);
  drums('heart', 'heart', HEART[stage >= 1 && scene !== 'incursion' ? 1 : 0], step);
  if (on.swarm && (step * 7 + bar * 5) % 11 < (stage ? 4 : 2)) add('swarm', { v: 'click', vel: 0.4 + ((step * 5 + bar) % 7) / 10 });
  return out;
}

/** How a fight ends, over the sector's root: `[beat, length in beats, voice, notes]`. */
export function endingFor(plan, won, side = 'hegemony') {
  const root = KEYS[plan.environment].root, at = (list, centre) => near(list.map((s) => root + s), centre);
  if (won) { // the fourth, the seventh, home: and home is major
    return [
      [0, 1.8, 'brasses', at([5, 9, 12], root + 3)], [0, 1.8, 'choir', at([5, 9, 12], root + 12)], [0, 1, 'taiko', null],
      [2, 1.8, 'brasses', at([10, 14, 17], root + 3)], [2, 1.8, 'choir', at([10, 14, 17], root + 14)], [2, 1, 'taiko', null], [3.5, 1, 'taiko', null],
      [4, 5, 'brasses', at([0, 4, 7], root + 3)], [4, 6, 'choir', at([0, 4, 7], root + 12)], [4, 6, 'drone', root - 12], [4, 1, 'taiko', null], [4, 5, 'horn', root + 16],
    ];
  }
  return [ // the winner's tune, its first notes alone, over a note that sinks
    [0, 8, 'drone', root - 12], [0, 1, 'taiko', null], [0, 5, 'choir', at([0, 3, 7], root + 5)],
    ...TUNES[side === 'bloom' ? 'hegemony' : side].slice(0, 3).map(([s, d, l]) => [1 + s / 4, l / 4 + 0.6, 'horn', note(root, MOODS.losing, d)]),
    [6, 1, 'taiko', null],
  ];
}
