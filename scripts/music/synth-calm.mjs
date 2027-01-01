// The synth theme's calm piece: the film the owner heard and loved (branch space-music, space2.mjs), on its own beats, three to the bar of
// 30/13 s, cut where it breathes into parts that the game lays out anew. Nothing in them is rewritten:
//   the bed is the film's bars 0 to 13, with its tick and lights, which follow its chords; its last chord leads home, so it comes again after 13;
//   the warm synthesiser's half of the tune lies over it, whole, or its answer alone;
//   the swell has all the film had from bar 11 to 26: the cello's half, organ, strings and far gong, and the bed under them;
//   in the far horn's place, after it, the still high A.
import { creep, hands, held, time, trimmer, under } from './calm.mjs';

export const LENGTH = 80; // s
const SYNTHS = [[0, 73, 2], [2, 78, 1], [3, 76, 1], [4, 71, 3], [7, 69, 0.5], [7.5, 71, 0.5], [8, 73, 2], [10, 81, 1], [11, 80, 1], [12, 76, 4]]; // the theme's own: [beat, midi, beats]
const HOME = [[16, 73, 2], [18, 78, 1], [19, 76, 1], [20, 71, 2], [22, 76, 1], [23, 74, 1], [24, 73, 1.5], [25.5, 74, 0.5], [26, 76, 1], [27, 83, 1], [28, 81, 4]];
// Each chord from its bar: the low note, and four voices.
const CHORDS = [[0, 26, [53, 57, 60, 65]], [4, 34, [50, 53, 57, 62]], [6, 36, [52, 55, 60, 64]], [8, 38, [53, 57, 62, 65]], [10, 33, [52, 57, 60, 64]], [13, 34, [50, 53, 58, 65]], [15, 40, [52, 55, 60, 64]], [17, 31, [50, 53, 58, 62]], [19, 29, [53, 57, 60, 65]], [21, 29, [53, 58, 62, 65]], [22.5, 26, [50, 57, 62, 65]], [26, 0, []]];
const { breaths, deep, voice } = hands(CHORDS);

/** Where a beat of the tune's own four lands in two bars of three: its second half leans, long and short. */
const lean = (b) => { const f = b % 4; return Math.floor(b / 4) * 2 + (f < 2 ? f / 2 : f < 3 ? 1 + (f - 2) * 2 / 3 : 5 / 3 + (f - 3) / 3); };
/** A tune's notes from its own beat `a`, that one at bar `at`, an octave and four half steps down; the last one `more` bars longer. */
const tune = (of, a, at, more) => of.filter(([b]) => b >= a).map(([b, midi, long], n, { length }) => [at + lean(b - a), midi - 16, lean(b + long - a) - lean(b - a) + (n === length - 1 ? more : 0)]);
// What is out of tune as recorded or played, in half steps, by what the stems measured.
const trimmed = trimmer({ solo: { 55: 0.09, 57: 0.1, 58: 0.09, 60: 0.1, 62: 0.12, 65: 0.1, 67: 0.12 }, cellos: { 52: -0.05, 55: 0.05, 57: 0.05, 58: 0.05 }, violas: { 60: -0.04, 62: -0.04, 64: 0.02, 65: 0.02 }, violins: { 69: 0.08, 81: -0.03 } });

export function parts() {
  const swell = [[11.5, 0.04], [13, 0.12], [15, 0.28], [17, 0.46], [18.6, 0.56], [19, 0.84], [20.5, 0.88], [22, 0.6], [24, 0.25], [26, 0]];
  const second = tune(HOME, 16, 13, 2), singing = [[13, 0.4], [14.6, 0.6], [15.6, 0.56], [17, 0.66], [18.6, 0.8], [19.2, 0.95], [20.6, 0.8], [23, 0]], warm = [[4, 0.5], [6.4, 0.72], [9, 0.8], [10, 0.7], [11.5, 0.5], [13, 0.36], [14.4, 0]];
  const beats = (from, to) => Array.from({ length: (to - from) * 3 }, (_, n) => [from + n / 3, n + (from + 22) * 3]); // counted from the film's bar 4, a round back
  const ticks = (from, to) => beats(from, to).map(([b, n]) => ({ at: time(b), v: [0.9, 0.28, 0.45][n % 3] }));
  const lights = (from, to) => beats(from, to).map(([b, n]) => { const v = CHORDS.findLast(([a]) => a <= b + 1e-6)[2]; return { at: time(b), midi: [v[1], v[3], v[2] + 12, v[3], v[2], v[1] + 12][n % 6], v: [0.9, 0.5, 0.7, 0.75, 0.5, 0.6][n % 6] }; });
  const breath = (a, b) => [[a - 0.25, 0.14], [(a + b) / 2, 0.34], [b + 0.1, 0.12]], soft = { rise: 1.6, fall: 0.8, sung: 0.3 }, low = [[0, 0.42], [4, 0.34], [22, 0.34], [26, 0.42]];
  return {
    'air.ship': [{ at: time(4), to: time(9), v: 1, soft: time(1), round: time(4) }],
    'bed.pipes': breaths(0, 13, breath, soft, 1), 'bed.deep.pipes': deep(0, 13, low, 1), 'bed.tick': ticks(0, 13), 'bed.glow': lights(0, 13),
    'bed.violins': { held: [trimmed('violins', creep(2.4, held(81, [[0, 0.31], [2, 0.34], [7, 0]])))] },
    'first.warm': under(tune(SYNTHS, 0, 4, 2.4), warm, { slide: 0.24 }), 'second.warm': under(tune(SYNTHS, 8, 8, 2.4), warm, { slide: 0.24 }),
    'swell.under.pipes': breaths(13, 26, breath, soft, 1), 'swell.under.deep.pipes': deep(13, 26, low, 1), 'swell.tick': ticks(13, 26), 'swell.glow': lights(13, 26),
    'swell.solo': { held: [trimmed('solo', creep(1.4, under(second, singing, { slide: 0.14 })))] },
    'swell.tune.cellos': { held: [trimmed('cellos', creep(1.2, under(second, singing, { slide: 0.14 })))] },
    'swell.pipes': breaths(13, 26, () => swell, { rise: 1.1, fall: 0.9, sung: 0.3 }).concat(breaths(19, 22, () => swell, { rise: 1.4, fall: 1.1, sung: 0.2 }).map((l) => l.map((x) => ({ ...x, midi: x.midi + 12, v: x.v * 0.6, w: x.w * 0.6 })))),
    'swell.deep.pipes': deep(13, 26, swell),
    // the strings are there before the cello, on the chord that is ending: the low ones first, the top last
    'swell.cellos': { held: [0, 1].map((k) => trimmed('cellos', voice(k, 11.7 + k * 0.2, 26, swell))) },
    'swell.violas': { held: [2, 3].map((k) => trimmed('violas', voice(k, 11.7 + k * 0.2, 26, swell))) },
    // a still C over everything, then the tune's last two notes two octaves above the cello
    'swell.violins': { held: [held(84, [[12.8, 0.03], [16, 0.3], [18.6, 0.5], [19.4, 0.3], [21, 0]]), under([[18 + 2 / 3, 79, 1 / 3], [19, 77, 2], [21, 77, 4.5]], [[18.6, 0.5], [19, 0.85], [20.5, 0.8], [22, 0.5], [25.5, 0]], { slide: 0.16 }), held(69, [[18, 0.1], [19, 0.5], [20.5, 0.7], [22.5, 0.4], [25, 0]])].map((l, n) => trimmed('violins', creep([2.4, 0.7, 1.8][n], l))) },
    'swell.metal': [{ kind: 'swell', at: time(19) - 4.6, long: 4.6, v: 0.5 }, { kind: 'gong', at: time(19), v: 0.35 }],
    'horn.violins': { held: [trimmed('violins', creep(2.4, held(81, [[22.5, 0.02], [25, 0.3], [26, 0.31], [28, 0]])))] },
  };
}
// Each: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz), and how many tenths of a second that
// stretch is; or whose loudness it shares, the same player in another part. The bed's are what gives it the sample's loudness: there its loudest
// stretch was later, over the swell.
export const DESK = {
  'air.ship': [-26, -20, 0, 32], 'bed.pipes': [-20.6, -5, 110, 32], 'bed.deep.pipes': [-19.2, -13, 26, 32], 'bed.violins': [-25, -3, 300, 32], 'bed.tick': [-35.1, 2, 500, 32], 'bed.glow': [-23, -3, 150, 32],
  'first.warm': [-9.5, -6, 80, 32], 'second.warm': 'first.warm',
  'swell.under.pipes': 'bed.pipes', 'swell.under.deep.pipes': 'bed.deep.pipes', 'swell.tick': 'bed.tick', 'swell.glow': 'bed.glow', 'swell.solo': [-8.5, -6, 80, 32], 'swell.tune.cellos': [-15, -5, 80, 32],
  'swell.pipes': [-10, -5, 100, 32], 'swell.deep.pipes': [-9, -13, 26, 32], 'swell.cellos': [-12, -6, 70, 32], 'swell.violas': [-12, -6, 120, 32], 'swell.violins': [-10, -5, 240, 32], 'swell.metal': [-19, -5, 90, 32],
  'horn.violins': 'bed.violins',
};
/** What a part was called in the sample: its echoes go by its name, and are the sample's own. */
export const WAS = {
  'bed.tick': 'tick.tick', 'bed.glow': 'tick.glow', 'first.warm': 'tune.warm', 'second.warm': 'tune.warm', 'swell.solo': 'tune.solo', 'swell.tune.cellos': 'tune.cellos',
  'swell.under.pipes': 'bed.pipes', 'swell.under.deep.pipes': 'bed.deep.pipes', 'swell.tick': 'tick.tick', 'swell.glow': 'tick.glow', 'horn.violins': 'bed.violins',
};
/** The layers: the film's bar they are cut from, bars with what rings after, bars after which they come again; `bed`, bars from a swell's start to the next bed. */
export const LAYERS = { air: { from: 4, bars: 5, every: 4 }, bed: { from: 0, bars: 16, every: 13 }, first: { from: 4, bars: 12 }, second: { from: 8, bars: 8 }, swell: { from: 11, bars: 18, bed: 15 }, horn: { from: 22, bars: 7 } };
/** What the last stage is set by, and how loud that was in the film (LUFS). */
export const FULL = 'swell', LOUD = -16.4;
