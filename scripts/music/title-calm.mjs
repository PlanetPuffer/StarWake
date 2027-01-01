// The title theme's calm piece: the film the owner heard and loved (branch space-music, space3.mjs), cut where it breathes into parts that the
// game lays out anew. Nothing in them is rewritten:
//   the bed is the film's bars 0 to 14, with the plucked basses that step 3, 3 and 2 beats apart; its last chord leads home, so it comes again after 14;
//   the far horn's tune lies over it, or its second breath alone;
//   the swell has all the film had from bar 11 to 26: the low strings' answer whole, opening on its high C, and the bed and the basses under them;
//   the far horn's last three notes, left alone, come after it: played as the third of its breaths, for their sound goes by what was before them.
import { creep, hands, held, time, trimmer, under } from './calm.mjs';

export const LENGTH = 80; // s
const AT = { horn: 3, strings: 12, opens: 16, last: 21.5 }; // bars
const TUNE = [[0, 3, 3], [3, 2, 1], [4, 7, 4], [8, 8, 4], [12, 5, 3], [15, 7, 1], [16, 10, 6], [22, 7, 2], [24, 5, 8]]; // the theme's own: [step, half steps over D, steps], 4 steps a bar
// Each chord from its bar: the low note, and four voices.
const CHORDS = [[3, 38, [50, 57, 62, 65]], [5, 34, [50, 53, 58, 62]], [6, 36, [48, 55, 60, 64]], [7, 29, [48, 53, 60, 65]], [9, 31, [50, 55, 58, 62]], [11, 33, [50, 53, 57, 62]], [14, 34, [50, 53, 58, 65]], [15, 36, [48, 55, 60, 64]],
  [16, 29, [53, 57, 60, 65]], [18, 31, [50, 55, 58, 62]], [20, 36, [48, 55, 60, 62]], [21.5, 34, [50, 53, 57, 62]], [23.5, 36, [48, 55, 60, 64]], [26, 26, [50, 57, 62, 65]], [29, 0, []]];
const { breaths, deep, voice } = hands(CHORDS);
const start = hands([[0, ...CHORDS[13].slice(1)], ...CHORDS.slice(0, 14)]); // a round on, from its last chord
/** The tune's notes `from` to `to` from bar `at`, its D `root`; the last one `more` bars longer, or shorter. */
const tune = (at, root, more = 0, from = 0, to = 9) => { const notes = TUNE.slice(from, to), first = notes[0][0]; return notes.map(([step, up, long], n) => [at + (step - first) / 4, root + up, long / 4 + (n === notes.length - 1 ? more : 0)]); };
const trimmed = trimmer({ farHorn: { 65: -0.05, 70: -0.05 }, cellos: { 53: -0.05, 55: 0.03, 57: 0.03 }, violas: { 57: -0.07, 58: -0.07, 60: -0.06, 62: -0.04, 72: 0.06 }, violins: { 79: 0.04, 81: -0.03, 86: 0.03 } });

export function parts() {
  const swell = [[10, 0.04], [12, 0.14], [14, 0.34], [15.5, 0.56], [16, 0.84], [17.5, 0.9], [18.5, 0.66], [20, 0.36], [22, 0.14], [24, 0]], singing = [[12, 0.3], [13, 0.46], [15, 0.6], [16, 0.9], [17.4, 0.9], [18.5, 0.66], [20.6, 0.12]];
  const call = [[3, 0.44], [4.5, 0.6], [5.8, 0.5], [7, 0.66], [8.4, 0.6], [9.5, 0.5], [11.3, 0.2]], after = [[21.5, 0.5], [23, 0.44], [25.6, 0.14]];
  // the horn breathes in the middle of the tune, and begins each breath softly
  const [a, b, c] = [[tune(AT.horn, 62, -0.12, 0, 4), call, 0.45], [tune(AT.horn + 3, 62, 0.3, 4), call, 0.3], [tune(AT.last, 62, 0.2, 6), after, 0.45]].map(([notes, line, rise]) => trimmed('farHorn', creep(rise, under(notes, line, { slide: 0.14 }))));
  // the basses' three steps every two bars, from bar 3 of the round on
  const steps = (from, to) => Array.from({ length: (to - from) / 2 }, (_, n) => from + 1 + n * 2).flatMap((bar) => [[0, 0, 0.9], [0.75, 7, 0.55], [1.5, 12, 0.7]].map(([on, up, v], k) => {
    const low = bar < 3 ? 26 : CHORDS.findLast(([x]) => x <= bar + on)[1], third = up === 7 && low === 33; // on A the D's own fourth, not a strange E
    return { at: time(bar + on), midi: (low < 33 ? low + 12 : low) + (third ? 5 : up), v, as: ((bar + 23) % 26 / 2) * 3 + k };
  }));
  const organ = (from, to) => [[from - 0.25, 0.14], [(from + to) / 2, 0.32], [to + 0.1, 0.12]], soft = { rise: 1.8, fall: 0.9, sung: 0.3 }, low = [[0, 0.42], [3, 0.36], [20, 0.34], [26, 0.42]];
  return {
    'air.ship': [{ at: time(4), to: time(9), v: 1, soft: time(1), round: time(4) }],
    'bed.pipes': start.breaths(0, 14, organ, soft, 1), 'bed.deep.pipes': start.deep(0, 14, low, 1), 'bed.tick.pluck': steps(0, 14),
    'bed.violins': { held: [trimmed('violins', creep(3, held(86, [[0, 0.31], [2, 0.32], [7, 0]])))] },
    'first.farHorn': [a, b], 'second.farHorn': [b],
    'swell.under.pipes': breaths(14, 26, organ, soft, 0), 'swell.under.deep.pipes': deep(14, 26, low, 0), 'swell.tick.pluck': steps(14, 26),
    'swell.tune.cellos': { held: [trimmed('cellos', creep(1.5, under(tune(AT.strings, 50, 0.6), singing, { slide: 0.16 })))] },
    'swell.tune.violas': { held: [trimmed('violas', creep(2, under(tune(AT.strings, 62, 0.6), singing, { slide: 0.16 })))] },
    'swell.pipes': [...breaths(11, 24, () => swell, { rise: 1.6, fall: 0.9, sung: 0.3 }), ...breaths(16, 18, () => swell, { rise: 1.4, fall: 1.1, sung: 0.2 }).map((l) => l.map((x) => ({ ...x, midi: x.midi + 12, v: x.v * 0.6, w: x.w * 0.6 })))],
    'swell.deep.pipes': deep(11, 23.5, swell),
    'swell.cellos': { held: [0, 1].map((k) => trimmed('cellos', voice(k, 11.1 + k * 0.25, 23.5, swell))) },
    'swell.violas': { held: [2, 3].map((k) => trimmed('violas', voice(k, 11.1 + k * 0.25, 23.5, swell))) },
    // a still A over everything; then the tune's high C and its fall, an octave over the violas
    'swell.violins': { held: [creep(2.6, held(81, [[11.4, 0.03], [14.5, 0.34], [16, 0.5], [18, 0.3], [21, 0]])), creep(0.9, under(tune(AT.strings, 74, 0.6).slice(4), [[15, 0.2], [16, 0.84], [17.4, 0.84], [18.5, 0.56], [20.6, 0]], { slide: 0.18 }))].map((l) => trimmed('violins', l)) },
    'swell.metal': [{ kind: 'swell', at: time(AT.opens) - 4.6, long: 4.6, v: 0.5 }, { kind: 'gong', at: time(AT.opens), v: 0.3 }],
    'horn.farHorn': [a, b, c], 'horn.violins': { held: [trimmed('violins', creep(3, held(86, [[21, 0.07], [24, 0.3], [26, 0.31], [28, 0]])))] },
  };
}
// Each: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz), and how many tenths of a second that
// stretch is; or whose loudness it shares, the same player in another part. The bed's are what gives it the sample's loudness: there its loudest
// stretch was later, over the swell.
export const DESK = {
  'air.ship': [-26, -20, 0, 32], 'bed.pipes': [-20.2, -5, 110, 32], 'bed.deep.pipes': [-20.5, -13, 26, 32], 'bed.violins': [-25.7, -3, 300, 32], 'bed.tick.pluck': [-14.6, -6, 34, 32],
  'first.farHorn': [-13, 2, 120, 32], 'second.farHorn': 'first.farHorn',
  'swell.under.pipes': 'bed.pipes', 'swell.under.deep.pipes': 'bed.deep.pipes', 'swell.tick.pluck': 'bed.tick.pluck', 'swell.tune.cellos': [-9, -6, 80, 32], 'swell.tune.violas': [-11, -5, 130, 32],
  'swell.pipes': [-10, -5, 100, 32], 'swell.deep.pipes': [-9, -13, 26, 32], 'swell.cellos': [-13, -6, 70, 32], 'swell.violas': [-13, -6, 120, 32], 'swell.violins': [-10, -4, 240, 32], 'swell.metal': [-20, -5, 90, 32],
  'horn.farHorn': 'first.farHorn', 'horn.violins': 'bed.violins',
};
/** What a part was called in the sample: its echoes go by its name, and are the sample's own. */
export const WAS = {
  'bed.tick.pluck': 'tick.pluck', 'swell.tick.pluck': 'tick.pluck', 'first.farHorn': 'tune.farHorn', 'second.farHorn': 'tune.farHorn', 'horn.farHorn': 'tune.farHorn',
  'swell.tune.cellos': 'tune.cellos', 'swell.tune.violas': 'tune.violas', 'swell.under.pipes': 'bed.pipes', 'swell.under.deep.pipes': 'bed.deep.pipes', 'horn.violins': 'bed.violins',
};
/** The layers: the film's bar they are cut from, bars with what rings after, bars after which they come again; `bed`, bars from a swell's start to the next bed. */
export const LAYERS = { air: { from: 4, bars: 5, every: 4 }, bed: { from: 0, bars: 15, every: 14 }, first: { from: 3, bars: 10 }, second: { from: 6, bars: 7 }, swell: { from: 11, bars: 17, bed: 15 }, horn: { from: 21, bars: 7 } };
/** What the last stage is set by, and how loud that was in the film (LUFS). */
export const FULL = 'swell', LOUD = -17.5;
