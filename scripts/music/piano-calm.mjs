// The piano and cello theme's calm piece: the film the owner heard and loved (branch space-music, space4.mjs), cut where it breathes into parts
// that the game lays out anew. Nothing in them is rewritten:
//   the bed is the film's bars 0 to 12, with its low note and breath of cellos every two bars; its last chord leads home, so it comes again after 12;
//   the piano's three calls lie over it, or the last two alone;
//   the swell has all the film had from bar 11 to 26: the cellos' tune whole, organ, strings and far gong, and the bed under them;
//   in the far horn's place, after it, the note the cellos stopped short of, by the piano, and the still high E.
import { creep, hands, held, time, trimmer, under } from './calm.mjs';

export const LENGTH = 80; // s
const CALLS = [[0, 72, 2], [2, 63, 1], [3, 67, 3], [6, 72, 2], [8, 63, 1], [9, 70, 3], [12, 72, 2], [14, 75, 1], [15, 74, 1]]; // the theme's own: [beat, midi, beats]
const HOME = [...CALLS.slice(0, 7), [14, 79, 1], [15, 77, 1], [16, 75, 2], [18, 70, 1], [19, 72, 1], [20, 74, 1]];
// Each chord from its bar: the low note, and four voices.
const CHORDS = [[2, 26, [50, 57, 62, 69]], [5.5, 34, [53, 58, 62, 65]], [9, 36, [48, 55, 60, 62]], [11, 33, [52, 57, 60, 64]], [12, 34, [53, 57, 62, 65]], [15, 31, [50, 55, 58, 62]], [16.5, 33, [52, 57, 60, 64]],
  [18, 34, [53, 58, 62, 65]], [19.5, 31, [50, 55, 58, 65]], [21, 36, [48, 55, 60, 62]], [22.5, 26, [50, 57, 62, 69]], [25, 26, [50, 57, 62, 64]], [28, 0, []]];
const { breaths, deep, voice } = hands(CHORDS);
const start = hands([[0, ...CHORDS[11].slice(1)], ...CHORDS.slice(0, 12)]); // a round on, from the middle of its last chord
/** The tune's notes from its beat `a` to `z`, the first at bar `at`, half a bar a beat; D minor and F major, `up` from there. */
const tune = (of, a, z, at, up = 0) => of.filter(([b]) => b >= a && b < z).map(([b, midi, long]) => [at + (b - a) / 2, midi + 2 + up, long / 2]);
/** A piano's note rings for `bars`. */
const ring = (bar, midi, v, bars, as) => ({ at: time(bar) + 0.02, to: time(bar + bars), midi, v, w: v, as });
const trimmed = trimmer({ cellos: { 57: 0.05, 60: 0.05, 62: 0.06, 64: 0.07, 67: 0.05 }, violas: { 60: -0.05, 62: -0.05, 65: 0.05 }, violins: { 79: -0.04, 81: -0.06, 88: 0.07 } });

export function parts() {
  const swell = [[10.8, 0.03], [13, 0.14], [15, 0.42], [16.2, 0.68], [16.7, 0.9], [17.8, 0.86], [19, 0.54], [21, 0.26], [23, 0.05], [24, 0]];
  const singing = [[12, 0.36], [13.5, 0.46], [15, 0.64], [16.5, 0.9], [17.8, 0.86], [19, 0.54], [21, 0.4], [22.9, 0.06]];
  // each of its three calls stays down until the next; the third is left open, on the E
  const call = (n) => { const at = [2, 5.5, 9][n]; return tune(CALLS, n * 6, n * 6 + 6, at).map(([bar, midi], k) => ring(bar, midi, [0.36, 0.26, 0.31][k], [3.3, 3.3, 3.2][n] - (bar - at), n * 3 + k)); };
  const line = (up, from) => { const notes = tune(HOME, from, 21, 12 + from / 2, up); notes.at(-1)[2] += 0.4; return notes; };
  const twos = (from, to) => Array.from({ length: (to - from) / 2 }, (_, n) => from + n * 2), root = (bar) => { const low = bar ? CHORDS.findLast(([x]) => x <= bar)[1] : 26; return low < 36 ? low + 12 : low; };
  const low = (from, to) => twos(from, to).map((bar) => ring(bar, root(bar), 0.2, 1.9, bar ? bar / 2 - 1 : 12));
  // the cellos' breath, root and fifth, in for a bar and out for a bar
  const breath = (from, to) => ({ held: [0, 7].flatMap((up) => twos(from, to).map((bar) => trimmed('cellos', creep(1.6, under([[bar, root(bar) + up, 0.9], [bar + 0.9, root(bar) + up, 0.9]], [[bar, 0.05], [bar + 0.9, 0.42], [bar + 1.8, 0.02]]))))) });
  const organ = (a, b) => [[a - 0.25, 0.12], [(a + b) / 2, 0.32], [b + 0.1, 0.1]], soft = { rise: 2, fall: 1.1, sung: 0.2 };
  return {
    'air.ship': [{ at: time(4), to: time(9), v: 1, soft: time(1), round: time(4) }],
    'bed.pipes': start.breaths(0, 12, organ, soft, 1), 'bed.deep.pipes': start.deep(0, 12, [[0, 0.38], [2, 0.34], [20, 0.32]], 1), 'bed.tick.felt': low(0, 12), 'bed.tick.cellos': breath(0, 12),
    'bed.violins': { held: [trimmed('violins', creep(3, held(88, [[0, 0.3], [3, 0.3], [7.2, 0]])))] },
    'first.felt': [0, 1, 2].flatMap(call), 'second.felt': [1, 2].flatMap(call),
    'swell.under.pipes': breaths(12, 28, (a, b) => (a < 25 ? organ(a, b) : [[24.75, 0.12], [26, 0.22], [27, 0]]), soft, 0), 'swell.under.deep.pipes': deep(12, 28, [[12, 0.33], [20, 0.32], [25, 0.42], [26, 0.3], [27, 0]], 0),
    'swell.tick.felt': low(12, 26), 'swell.tick.cellos': breath(12, 26),
    'swell.tune.cellos': { held: [trimmed('cellos', creep(1.8, under(line(-12, 0), singing, { slide: 0.18 })))] },
    'swell.tune.violins': { held: [trimmed('violins', creep(1.8, under(line(0, 6), singing.map(([b, v]) => [b, v * 0.85]), { slide: 0.2 })))] },
    'swell.pipes': [...breaths(11, 24, () => swell, { rise: 1.6, fall: 1, sung: 0.3 }), ...breaths(16.5, 18, () => swell, { rise: 1.4, fall: 1.2, sung: 0.2 }).map((l) => l.map((x) => ({ ...x, midi: x.midi + 12, v: x.v * 0.6, w: x.w * 0.6 })))],
    'swell.deep.pipes': deep(11, 22.5, swell),
    'swell.cellos': { held: [0, 1].map((k) => trimmed('cellos', voice(k, 11.2 + k * 0.3, 23.4, swell))) },
    'swell.violas': { held: [2, 3].map((k) => trimmed('violas', voice(k, 11.2 + k * 0.3, 23.4, swell))) },
    'swell.violins': { held: [trimmed('violins', creep(2.6, held(81, [[12.6, 0.03], [15, 0.3], [16.6, 0.56], [17.8, 0.5], [19.4, 0.1], [20, 0]])))] }, // a still A over it
    'swell.metal': [{ kind: 'swell', at: time(16.5) - 4.6, long: 4.6, v: 0.45 }, { kind: 'gong', at: time(16.5), v: 0.26 }],
    'horn.felt': [ring(22.5, 77, 0.32, 4, 9)], 'horn.violins': { held: [trimmed('violins', creep(3, held(88, [[21, 0.02], [25, 0.3], [26, 0.3], [28, 0]])))] },
  };
}
// Each: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz), and how many tenths of a second that
// stretch is; or whose loudness it shares, the same player in another part. The bed's are what gives it the sample's loudness: there its loudest
// stretch was later, over the swell.
export const DESK = {
  'air.ship': [-26, -20, 0, 32], 'bed.pipes': [-20.7, -4, 110, 32], 'bed.deep.pipes': [-20.6, -13, 26, 32], 'bed.violins': [-26.6, -2, 300, 32], 'bed.tick.felt': [-29, 1, 45, 32], 'bed.tick.cellos': [-27.3, -4, 60, 32],
  'first.felt': [-16, 2, 90, 32], 'second.felt': 'first.felt',
  'swell.under.pipes': 'bed.pipes', 'swell.under.deep.pipes': 'bed.deep.pipes', 'swell.tick.felt': 'bed.tick.felt', 'swell.tick.cellos': 'bed.tick.cellos', 'swell.tune.cellos': [-9, -5, 80, 32], 'swell.tune.violins': [-12, -3, 200, 32],
  'swell.pipes': [-10, -5, 100, 32], 'swell.deep.pipes': [-10, -13, 26, 32], 'swell.cellos': [-13, -6, 70, 32], 'swell.violas': [-13, -6, 120, 32], 'swell.violins': [-14, -4, 240, 32], 'swell.metal': [-20, -5, 90, 32],
  'horn.felt': 'first.felt', 'horn.violins': 'bed.violins',
};
/** How near a part's player is, where it is not as far as that player's own. */
export const NEAR = { 'first.felt': 0.5, 'second.felt': 0.5, 'horn.felt': 0.5, 'bed.tick.felt': 0.4, 'swell.tick.felt': 0.4, 'bed.tick.cellos': 0.7, 'swell.tick.cellos': 0.7 };
/** What a part was called in the sample: its echoes go by its name, and are the sample's own. */
export const WAS = {
  'bed.tick.felt': 'tick.felt', 'swell.tick.felt': 'tick.felt', 'bed.tick.cellos': 'tick.cellos', 'swell.tick.cellos': 'tick.cellos', 'first.felt': 'tune.felt', 'second.felt': 'tune.felt', 'horn.felt': 'tune.felt',
  'swell.tune.cellos': 'tune.cellos', 'swell.tune.violins': 'tune.violins', 'swell.under.pipes': 'bed.pipes', 'swell.under.deep.pipes': 'bed.deep.pipes', 'horn.violins': 'bed.violins',
};
/** The layers: the film's bar they are cut from, bars with what rings after, bars after which they come again; `bed`, bars from a swell's start to the next bed. */
export const LAYERS = { air: { from: 4, bars: 5, every: 4 }, bed: { from: 0, bars: 14, every: 12 }, first: { from: 2, bars: 12 }, second: { from: 5, bars: 8 }, swell: { from: 11, bars: 18, bed: 15 }, horn: { from: 22, bars: 7 } };
/** What the last stage is set by, and how loud that was in the film (LUFS). */
export const FULL = 'swell', LOUD = -17.4;
