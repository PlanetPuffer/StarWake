// The orchestra's ordinary fight: the approved sample that follows the fight, its rounds of eight bars, in layers that come and go on one clock.
// Every layer is written from a round before it is cut, so that what rings on over its end rings into its beginning. 4 beats a bar at 104.
import { hand } from './hand.mjs';

/** Beats in a bar. */
export const BEATS = 4;
const ROUND = 32, WRITTEN = ROUND * 3 + BEATS; // beats; the bar before the first beat is for what starts ahead of it
/** Seconds into a stem at beat `b`. */
export const time = (b) => (b + BEATS) * 60 / 104;
export const LENGTH = 62; // s
// The sample's round: `[beat, tones over D, low note]`. The last bar stands on the fifth, which leads home.
const again = (notes) => [0, 1, 2, 3].flatMap((n) => notes.map(([b, ...rest]) => [b + n * ROUND, ...rest])).filter(([b]) => b < WRITTEN);
const CHORDS = again([[0, [0, 3, 7], 0], [4, [8, 0, 3], 0], [6, [10, 2, 5], 2], [8, [3, 7, 10], 3], [12, [5, 8, 0], 5], [16, [3, 7, 10], 7], [20, [8, 0, 3], 8], [22, [10, 2, 5], 10], [24, [0, 3, 7], 12], [28, [7, 0, 2], 7], [30, [7, 11, 2], 7]]);
const { spans, near, phrase, inner, figure, beaten, lows, chordAt } = hand(time, CHORDS, WRITTEN);
const TUNE = [[0, 62, 2], [2, 67, 1.5], [3.5, 65, 0.5], [4, 70, 2], [6, 67, 2], [8, 69, 3], [11, 67, 1], [12, 62, 4]];
const ANSWER = [[16, 57, 2], [18, 65, 4], [22, 67, 2], [24, 69, 3], [27, 70, 1], [28, 69, 3.9]];
const SLOW = [[0, 69, 2], [2, 65, 2], [4, 70, 2], [6, 67, 2], [8, 69, 2], [10, 72, 2], [12, 70, 2], [14, 67, 2], [16, 69, 2], [18, 72, 2], [20, 74, 2], [22, 72, 2], [24, 69, 2], [26, 65, 2], [28, 62, 2], [30, 61, 2]];
const SINKS = [[0, 57, 4], [4, 58, 2], [6, 55, 2], [8, 57, 4], [12, 55, 4], [16, 57, 4], [20, 53, 2], [22, 55, 2], [24, 53, 4], [28, 52, 2], [30, 49, 2]];
const OVER = [[0, 65, 2], [2, 69, 1], [3, 72, 1], [4, 74, 1], [5, 77, 1], [6, 76, 1], [7, 79, 1], [8, 81, 1.5], [9.5, 79, 0.5], [10, 77, 1], [11, 79, 1], [12, 82, 2], [14, 81, 0.5], [14.5, 79, 0.5], [15, 82, 1],
  [16, 77, 2], [18, 81, 2], [20, 82, 1], [21, 81, 1], [22, 79, 1], [23, 76, 1], [24, 77, 2], [26, 81, 2], [28, 86, 2], [30, 85, 2]];

/** Loudness that swells to the middle of every four bars and back, from `a` to `b`, over what is written. */
const breath = (a, b) => (u) => a + (b - a) * Math.sin(Math.PI * ((u * WRITTEN / 16) % 1)) ** 2;
const each = (step, home, v, open, from = 0, to = WRITTEN) => Array.from({ length: (to - from) / step }, (_, n) => from + n * step).map((b) => {
  const u = (b - from) / (to - from), [, , low] = chordAt(b);
  return { at: time(b), to: time(b + step * 0.62), midi: home + low, v: v(u) * (b % 4 === 0 ? 1.1 : b % 1 ? 0.7 : 0.95), open: open(u) };
});
const ticks = (step, v, from = 0, to = WRITTEN) => Array.from({ length: (to - from) / step }, (_, n) => from + n * step).map((b) => ({ at: time(b), v: v((b - from) / (to - from)) * (b % 4 === 0 ? 1.15 : b % 1 ? 0.6 : 0.85) }));
const rounds = (text, kind, v) => [0, 1, 2, 3].flatMap((n) => beaten(n * ROUND, text, kind, v)).filter(({ at }) => at < time(WRITTEN));
const held = (notes, v, w = v) => again(notes).map(([b, midi, long]) => ({ at: time(b), to: time(b + long) - 0.02, midi, v, w }));
/** A phrase each time round. */
const sung = (notes, lo, hi, more) => [0, 1, 2, 3].map((n) => notes.map(([b, ...rest]) => [b + n * ROUND, ...rest]).filter(([b]) => b < WRITTEN)).filter((p) => p.length).map((p) => phrase(p, lo, hi, more));
/** The last chord, home, struck at beat 0 and let go: who holds `long` beats more sinks over them. */
const last = (midis, long, v) => midis.map((midi) => [{ at: time(0), to: time(1 + long), midi, v, w: v * 0.5 }]);
/** One note that stays: the same bow to its end, ever softer. */
const stays = (midi) => [[0, 1, 0.45, 0.6], [1, 7, 0.6, 0.42], [8, 5, 0.42, 0.12]].map(([b, long, v, w]) => ({ at: time(b), to: time(b + long), midi, v, w }));

const GREAT = rounds('X.....x...X.....' + 'X.....x.X.....x.' + 'X.....x...X.....' + 'X.....x.X...x.x.' + 'X.....x...X...x.' + 'X.....x.X.....x.' + 'X.....x...X...x.' + 'X...X...X.x.X.x.', 'great', 0.95);
const SOFT = [...rounds('..oox.oox.ooxoox' + '..oox.oox.xxooxx' + '..oox.oox.ooxoox' + 'x.oox.oxx.xxxxXx' + '..oxx.oxx.oxxoxx' + '..oxx.oxx.xxoxxx' + 'X.oxx.oxX.oxxoxx' + 'X.xxX.xxX.xxXxXx', 'war', 0.85),
  ...rounds('....x.......x...' + '....x.......x.x.' + '....x.......x...' + '....x...x...xxxx' + '....x.......x...' + '....x.......x.x.' + '....x.......x...' + '....x...x...xxxx', 'rim', 0.7)];
/** When the great drums are hit hard: the low parts make way. */
export const blows = GREAT.filter(({ v }) => v > 0.6).map(({ at }) => at);

/** What everybody plays: `layer.instrument`. */
export function parts() {
  return {
    'bed.drone': [[26, 0.5, 0.8, 210], [38, 0.35, 0.6, 280]].flatMap(([midi, a, b, open], k) => Array.from({ length: 13 }, (_, n) => ({ at: time(n * 8 + k * 4) - 0.15, to: time(n * 8 + k * 4 + 8) + 0.15, midi, v: n % 2 ? b : a, w: n % 2 ? a : b, open })).filter(({ at }) => at < time(WRITTEN))),
    'bed.organ': [...held(SLOW, 0.75, 0.68), ...inner(0, WRITTEN, [50, 57], breath(0.35, 0.6), { touch: 1 }).flat()],
    'pulse.pulse': each(1, 38, breath(0.5, 0.7), breath(260, 420)), 'pulse.tick': ticks(2, () => 0.5),
    'run.pulse': each(0.25, 38, breath(0.55, 0.9), breath(520, 1300)), 'run.tick': ticks(0.5, () => 0.62),
    'strings.basses': { short: figure(0, WRITTEN, 38, breath(0.5, 0.8)).filter((_, n) => [0, 3, 6, 10, 13].includes(n % 16)) },
    'strings.cellos': { short: figure(0, WRITTEN, 50, breath(0.55, 0.95)) }, 'strings.violas': { short: figure(0, WRITTEN, 62, breath(0.4, 0.9)) },
    'strings.violins': { trem: inner(0, WRITTEN, [74, 81], breath(0.2, 0.7)) },
    'soft.drums': SOFT, 'drums.drums': GREAT, 'sample.drums': [...GREAT, ...SOFT],
    'drums.metal': again([[12, 'iron', 0.45], [16, 'swell', 0.5], [28, 'iron', 0.45], [32, 'swell', 0.5]]).map(([b, kind, v]) => ({ at: time(b) - (kind === 'swell' ? 2.1 : 0), v, kind, long: 2.1 })),
    'drums.floor': [...lows(0, WRITTEN, 26, 0.85, { open: 620 }), ...lows(0, WRITTEN, 38, 0.6, { open: 1100 })], 'drums.basses': { held: [lows(0, WRITTEN, 38, 0.85, { w: 0.8 })] },
    // the low brass: a long root, then two short steps into the next chord
    'brass.trombones': [...[50, 45].map((home) => spans(0, WRITTEN).flatMap(([a, b, [, tones, low]]) => [[a, near(tones, home + (low > 6 ? 2 : 0)), b - a - 1.1], [b - 1, near(tones, home - 3), 0.45], [b - 0.5, near(tones, home + 4), 0.45]])
      .map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: long > 1 ? 0.7 : 0.9, w: long > 1 ? 0.95 : 0.85 }))), ...inner(0, WRITTEN, [57], breath(0.5, 0.8))],
    'brass.tubas': [lows(0, WRITTEN, 38, 0.85, { w: 0.85 }).map((n) => ({ ...n, midi: n.midi > 46 ? n.midi - 12 : n.midi }))],
    'tune.horns': [...sung(TUNE, 0.85, 1), ...sung(ANSWER, 0.78, 1, { peak: 0.9 })], 'tune.trombones': [...sung(TUNE, 0.85, 1, { up: -12 }), ...sung(ANSWER, 0.8, 1, { peak: 0.9, up: -12 })],
    'tune.organ': spans(0, WRITTEN).flatMap(([a, b, [, tones, low]]) => [26 + low, 38 + low, ...[57, 62, 67, 74].map((m) => near(tones, m))].map((midi, n) => ({ at: time(a), to: time(b) - 0.05, midi, v: n < 2 ? 0.9 : 0.55, w: n < 2 ? 0.95 : 0.62 }))),
    'tune.choir': inner(0, WRITTEN, [50, 57, 65, 72], breath(0.7, 1), { touch: 1 }), 'tune.violins': { held: [...sung(OVER, 0.75, 1, { peak: 0.85 }), ...sung(OVER, 0.7, 0.95, { peak: 0.85, up: -12 })] },
    // hurt: a heart, and low voices that sink
    'heart.drums': Array.from({ length: WRITTEN / 2 }, (_, n) => [{ at: time(n * 2), v: 0.5, kind: 'great' }, { at: time(n * 2) + 0.3, v: 0.36, kind: 'great' }]).flat(), 'choir.choir': [held(SINKS, 0.7, 0.6)],
    // Played once. The bar before the fight: its riff creeps in shut and opens towards the bar, the tick comes nearer, a cymbal draws up to it.
    'lead.pulse': each(0.25, 38, (u) => 0.14 + 0.5 * u, (u) => 300 + 900 * u ** 2, 0, 4), 'lead.tick': ticks(0.5, (u) => 0.4 + 0.22 * u, 0, 4),
    'lead.cellos': { short: figure(0, 4, 50, (u) => 0.16 + 0.5 * u) }, 'lead.metal': [{ at: time(4) - 2.1, v: 0.5, kind: 'swell', long: 2.1 }],
    // A hard fill of a bar from beat 16; from 32 two bars, and the blow they lead to.
    'fill.drums': [...beaten(16, 'x.......x...x.XX', 'great', 0.85), ...beaten(16, '..o.o.ooxoxxxxXX', 'war', 0.85), ...beaten(32, 'x.....x.....x...' + 'x...x...X.x.X.XX', 'great', 0.95), ...beaten(32, '..oxo.oxo.oxoxxx' + 'oxxxoxxxxxxxXXXX', 'war', 0.95),
      { at: time(40), v: 1.2, kind: 'great' }, { at: time(40) + 0.02, v: 1, kind: 'war' }],
    'fill.metal': [[20, 0.6, 2.2], [40, 0.9, 4.2]].map(([b, v, long]) => ({ at: time(b) - long, v, kind: 'swell', long })).concat({ at: time(40), v: 1, kind: 'gong' }),
    'fill.air': [{ at: time(40) - 4.2, v: 0.5, kind: 'riser', long: 4.2 }, { at: time(40), v: 0.9, kind: 'drop', long: 1.9 }],
    // The end: one last blow, the chord let go from the top down, and a cello that holds its D until the calm has come.
    'end.drums': [{ at: time(0), v: 1.1, kind: 'great' }], 'end.violins': { held: last([74, 81], 0.9, 0.7) }, 'end.violas': { held: last([62, 65], 1.3, 0.7) }, 'end.horns': last([57, 65], 1.3, 0.7),
    'end.trombones': last([45, 50], 1.7, 0.75), 'end.tubas': last([38], 1.7, 0.75), 'end.basses': { held: last([38], 1.7, 0.8) }, 'hold.cellos': { held: [stays(50)] },
  };
}
// Each part: loudness of its loudest stretch, what goes to the hall's tail, its lows cut, how many tenths of a second are louder still. A name: as that part.
export const DESK = {
  'bed.drone': [-21, -12, 0, 23], 'bed.organ': [-18, -5, 40, 23], 'pulse.pulse': [-16, -10, 45, 23], 'pulse.tick': [-34, -10, 800, 23], 'run.pulse': [-13, -14, 55, 23], 'run.tick': [-31, -10, 800, 23],
  'strings.basses': [-11, -10, 45, 23], 'strings.cellos': [-7, -8, 80, 23], 'strings.violas': [-9, -8, 150, 23], 'strings.violins': [-11, -6, 200, 23], 'sample.drums': [0, -11, 0, 23], 'soft.drums': 'sample.drums', 'drums.drums': 'sample.drums', 'drums.metal': [-9, -8, 90, 23],
  'drums.floor': [-7, -18, 0, 23], 'drums.basses': [-9, -10, 45, 23], 'brass.trombones': [-5, -7, 70, 23], 'brass.tubas': [-9, -9, 40, 23],
  'tune.organ': [-8, -8, 30, 23], 'tune.choir': [-8, -3, 140, 23], 'tune.violins': [-6, -6, 200, 23], 'tune.horns': [-4, -5, 90, 23], 'tune.trombones': [-4, -7, 70, 23], 'heart.drums': [-12, -14, 0, 23], 'choir.choir': [-19, -2, 100, 23],
  'lead.pulse': 'run.pulse', 'lead.tick': 'run.tick', 'lead.cellos': 'strings.cellos', 'lead.metal': 'drums.metal', 'fill.drums': [0, -11, 0, 16], 'fill.metal': [-6, -8, 90, 16], 'fill.air': [-9, -12, 0, 16],
  'end.drums': 'sample.drums', 'end.violins': 'tune.violins', 'end.violas': 'strings.violas', 'end.horns': 'tune.horns', 'end.trombones': 'brass.trombones', 'end.tubas': 'brass.tubas', 'end.basses': 'drums.basses', 'hold.cellos': 'strings.cellos',
};
export const DUCKS = { 'drums.floor': 1, 'drums.basses': 1, 'tune.organ': 0.3, 'tune.choir': 0.3, 'tune.violins': 0.3 };
// How near each sits, and the name whose chance its seats had in the sample.
const DRY = { choir: 0.35, organ: 0.5, horns: 0.6, trombones: 0.75, tubas: 0.75, drums: 0.9, floor: 1.3, pulse: 1.2 };
export const NEAR = Object.fromEntries(Object.keys(DESK).filter((part) => part.split('.')[1] in DRY).map((part) => [part, DRY[part.split('.')[1]]]));
export const WAS = { 'pulse.pulse': 'slow.pulse', 'pulse.tick': 'slow.tick', 'soft.drums': 'drums.drums', 'drums.floor': 'low.floor', 'drums.basses': 'low.basses', 'tune.organ': 'full.organ', 'tune.choir': 'full.choir', 'tune.violins': 'full.violins', 'heart.drums': 'hull.drums', 'choir.choir': 'hull.choir' };
// What is cut for the pack: bars. What a machine or a drum plays the same each time goes round in eight; the players have two rounds.
const ONE = { from: 9, bars: 8, every: 8, loop: true }, TWO = { from: 9, bars: 16, every: 16, loop: true };
export const LAYERS = {
  bed: { ...ONE, kbit: 28 }, pulse: { ...ONE, mono: true, kbit: 18 }, run: { ...ONE, mono: true, kbit: 20 }, strings: { ...TWO, kbit: 36 }, soft: { ...ONE, kbit: 32 }, drums: { ...ONE, rate: 48000, kbit: 56 },
  brass: { ...TWO, kbit: 32 }, tune: { ...TWO, kbit: 40 }, heart: { ...ONE, mono: true, kbit: 16 }, choir: { ...ONE, kbit: 28 },
  lead: { from: 1, bars: 2, kbit: 40 }, fill: { from: 5, bars: 2, rate: 48000, kbit: 48 }, big: { of: 'fill', from: 9, bars: 4, rate: 48000, kbit: 48 }, end: { from: 1, bars: 3, kbit: 40 }, hold: { from: 1, bars: 4, mono: true, kbit: 24 },
};
// Who plays at each level, dB; beside them while hurt; and what is played once, with the bars it takes before the beat it leads to.
// The sample's glue lifted its quieter stretches: here the numbers do.
export const LEVELS = [
  { bed: 9, pulse: 8 },
  { bed: 11, run: 9 },
  { bed: 8, run: 5, strings: 3, soft: -2 },
  { bed: 2, run: 2, strings: 2, soft: 1, drums: 1, brass: 2 },
  { bed: 0, run: 0, strings: -1, soft: 0, drums: 0, brass: -2, tune: 0 },
];
export const HURT = { heart: 5, choir: 5 };
export const TOLD = { levels: LEVELS, hurt: HURT, before: { lead: 1, fill: 1, big: 2 } };
export const LOUD = -18;
