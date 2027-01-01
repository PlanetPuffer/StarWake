// The piece as loops of eight bars, for music that follows the fight (follow.mjs): all run on one clock, so any may come in
// or go at any bar. Each is written past its end, so that the second time round can be cut out with its seam whole.
//   node render.mjs <stems> --notes <notes> --score loops.mjs ; node mix.mjs <stems> <group>.wav --only <group> --score loops.mjs
import { hand } from './hand.mjs';
import { ANSWER, CHORDS as PIECE, COUNTER, tune } from './score.mjs';

export const BPM = 104, BEATS = 32; // one loop
const WRITTEN = BEATS * 2 + 4, LEAD = 0.5; // beats, s
/** Seconds into a stem at beat `b`. */
export const time = (b) => LEAD + b * 60 / BPM;
export const LENGTH = 42; // s
const ROUND = PIECE.filter(([b]) => b >= 44 && b < 76).map(([b, tones, low, name]) => [b - 44, tones, b < 72 ? low : 7, name]); // the last bar on the fifth, which leads home
const again = (notes) => [0, 1, 2].flatMap((n) => notes.map(([b, ...rest]) => [b + n * BEATS, ...rest])).filter(([b]) => b < WRITTEN);
const CHORDS = again(ROUND);
const { spans, near, phrase, inner, figure, beaten, lows, chordAt } = hand(time, CHORDS, WRITTEN);

/** Loudness that swells to the middle of every four bars and back, from `a` to `b`, over what is written. */
const breath = (a, b) => (u) => a + (b - a) * Math.sin(Math.PI * ((u * WRITTEN / 16) % 1)) ** 2;
const each = (step, home, v, open) => Array.from({ length: WRITTEN / step }, (_, n) => n * step).map((b) => {
  const u = b / WRITTEN, [, , low] = chordAt(b);
  return { at: time(b), to: time(b + step * 0.62), midi: home + low, v: v(u) * (b % 4 === 0 ? 1.1 : b % 1 ? 0.7 : 0.95), open: open(u) };
});
const ticks = (step, v) => Array.from({ length: WRITTEN / step }, (_, n) => n * step).map((b) => ({ at: time(b), v: v * (b % 4 === 0 ? 1.15 : b % 1 ? 0.6 : 0.85) }));
const rounds = (text, kind, v) => [0, 1, 2].flatMap((n) => beaten(n * BEATS, text, kind, v)).filter(({ at }) => at < time(WRITTEN));
const held = (notes, v, w = v) => again(notes).map(([b, midi, long]) => ({ at: time(b), to: time(b + long) - 0.02, midi, v, w }));
/** A phrase each time round, and its first bar once more. */
const sung = (notes, lo, hi, more) => [0, 1, 2].map((n) => notes.map(([b, ...rest]) => [b + n * BEATS, ...rest]).filter(([b]) => b < WRITTEN)).filter((p) => p.length).map((p) => phrase(p, lo, hi, more));

// What moves inside each level. Quiet: the organ's own slow line. Hull nearly gone: one low voice that sinks.
const SLOW = [[0, 69, 2], [2, 65, 2], [4, 70, 2], [6, 67, 2], [8, 69, 2], [10, 72, 2], [12, 70, 2], [14, 67, 2], [16, 69, 2], [18, 72, 2], [20, 74, 2], [22, 72, 2], [24, 69, 2], [26, 65, 2], [28, 62, 2], [30, 61, 2]];
const SINKS = [[0, 57, 4], [4, 58, 2], [6, 55, 2], [8, 57, 4], [12, 55, 4], [16, 57, 4], [20, 53, 2], [22, 55, 2], [24, 53, 4], [28, 52, 2], [30, 49, 2]];
const OVER = [...COUNTER.filter(([b]) => b < 94).map(([b, m, l]) => [b - 78, m - 3, l]), [16, 77, 2], [18, 81, 2], [20, 82, 1], [21, 81, 1], [22, 79, 1], [23, 76, 1], [24, 77, 2], [26, 81, 2], [28, 86, 2], [30, 85, 2]];

/** What everybody plays: `group.instrument`. */
export function parts() {
  return {
    'bed.drone': [[26, 0.5, 0.8, 210], [38, 0.35, 0.6, 280]].flatMap(([midi, a, b, open], k) => Array.from({ length: 9 }, (_, n) => ({ at: time(n * 8 + k * 4) - 0.15, to: time(n * 8 + k * 4 + 8) + 0.15, midi, v: n % 2 ? b : a, w: n % 2 ? a : b, open })).filter(({ at }) => at < time(WRITTEN))),
    'bed.organ': [...held(SLOW, 0.75, 0.68), ...inner(0, WRITTEN, [50, 57], breath(0.35, 0.6), { touch: 1 }).flat()],
    'slow.pulse': each(1, 38, breath(0.5, 0.7), breath(260, 420)), 'slow.tick': ticks(2, 0.5),
    'run.pulse': each(0.25, 38, breath(0.55, 0.9), breath(520, 1300)), 'run.tick': ticks(0.5, 0.62),
    'strings.basses': { short: figure(0, WRITTEN, 38, breath(0.5, 0.8)).filter((_, n) => [0, 3, 6, 10, 13].includes(n % 16)) },
    'strings.cellos': { short: figure(0, WRITTEN, 50, breath(0.55, 0.95)) }, 'strings.violas': { short: figure(0, WRITTEN, 62, breath(0.4, 0.9)) },
    'strings.violins': { trem: inner(0, WRITTEN, [74, 81], breath(0.2, 0.7)) },
    'low.floor': [...lows(0, WRITTEN, 26, 0.85, { open: 620 }), ...lows(0, WRITTEN, 38, 0.6, { open: 1100 })], 'low.basses': { held: [lows(0, WRITTEN, 38, 0.85, { w: 0.8 })] },
    // the low brass: a long root, then two short steps into the next chord
    'brass.trombones': [...[50, 45].map((home) => spans(0, WRITTEN).flatMap(([a, b, [, tones, low]]) => [[a, near(tones, home + (low > 6 ? 2 : 0)), b - a - 1.1], [b - 1, near(tones, home - 3), 0.45], [b - 0.5, near(tones, home + 4), 0.45]])
      .map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: long > 1 ? 0.7 : 0.9, w: long > 1 ? 0.95 : 0.85 }))), ...inner(0, WRITTEN, [57], breath(0.5, 0.8))],
    'brass.tubas': [lows(0, WRITTEN, 38, 0.85, { w: 0.85 }).map((n) => ({ ...n, midi: n.midi > 46 ? n.midi - 12 : n.midi }))],
    'drums.drums': [
      ...rounds('X.....x...X.....' + 'X.....x.X.....x.' + 'X.....x...X.....' + 'X.....x.X...x.x.' + 'X.....x...X...x.' + 'X.....x.X.....x.' + 'X.....x...X...x.' + 'X...X...X.x.X.x.', 'great', 0.95),
      ...rounds('..oox.oox.ooxoox' + '..oox.oox.xxooxx' + '..oox.oox.ooxoox' + 'x.oox.oxx.xxxxXx' + '..oxx.oxx.oxxoxx' + '..oxx.oxx.xxoxxx' + 'X.oxx.oxX.oxxoxx' + 'X.xxX.xxX.xxXxXx', 'war', 0.85),
      ...rounds('....x.......x...' + '....x.......x.x.' + '....x.......x...' + '....x...x...xxxx' + '....x.......x...' + '....x.......x.x.' + '....x.......x...' + '....x...x...xxxx', 'rim', 0.7)],
    'drums.metal': again([[12, 'iron', 0.45], [16, 'swell', 0.5], [28, 'iron', 0.45], [32, 'swell', 0.5]]).map(([b, kind, v]) => ({ at: time(b) - (kind === 'swell' ? 2.1 : 0), v, kind, long: 2.1 })),
    'full.organ': spans(0, WRITTEN).flatMap(([a, b, [, tones, low]]) => [26 + low, 38 + low, ...[57, 62, 67, 74].map((m) => near(tones, m))].map((midi, n) => ({ at: time(a), to: time(b) - 0.05, midi, v: n < 2 ? 0.9 : 0.55, w: n < 2 ? 0.95 : 0.62 }))),
    'full.choir': inner(0, WRITTEN, [50, 57, 65, 72], breath(0.7, 1), { touch: 1 }), 'full.violins': { held: [...sung(OVER, 0.75, 1, { peak: 0.85 }), ...sung(OVER, 0.7, 0.95, { peak: 0.85, up: -12 })] },
    'tune.horns': [...sung(tune(0, 62), 0.85, 1), ...sung(ANSWER.map(([b, m, l]) => [b + 16, m, l]), 0.78, 1, { peak: 0.9 })], 'tune.trombones': [...sung(tune(0, 50), 0.85, 1), ...sung(ANSWER.map(([b, m, l]) => [b + 16, m - 12, l]), 0.8, 1, { peak: 0.9 })],
    'hull.choir': [held(SINKS, 0.7, 0.6)], 'hull.drums': Array.from({ length: WRITTEN / 2 }, (_, n) => [{ at: time(n * 2), v: 0.5, kind: 'great' }, { at: time(n * 2) + 0.3, v: 0.36, kind: 'great' }]).flat(),
    // Played once: a soft fill of a bar from beat 0, a hard one from 16, two bars from 32, and the blow that opens all out at 56
    'fill.drums': [...beaten(0, '........o...o.oo', 'great', 0.6), ...beaten(0, '....o...o.o.oxox', 'war', 0.6), ...beaten(16, 'x.......x...x.XX', 'great', 0.85), ...beaten(16, '..o.o.ooxoxxxxXX', 'war', 0.85),
      ...beaten(32, 'x.....x.....x...' + 'x...x...X.x.X.XX', 'great', 0.95), ...beaten(32, '..oxo.oxo.oxoxxx' + 'oxxxoxxxxxxxXXXX', 'war', 0.95), { at: time(56), v: 1.2, kind: 'great' }, { at: time(56) + 0.02, v: 1, kind: 'war' }],
    'fill.metal': [[4, 0.35, 2.2], [20, 0.6, 2.2], [40, 0.9, 4.2]].map(([b, v, long]) => ({ at: time(b) - long, v, kind: 'swell', long })).concat({ at: time(56), v: 1, kind: 'gong' }), 'fill.air': [{ at: time(40) - 4.2, v: 0.5, kind: 'riser', long: 4.2 }, { at: time(56), v: 0.9, kind: 'drop', long: 1.9 }],
  };
}
/** Where each of `fill`'s pieces begins and the bar it leads to, in beats. */
export const FILLS = { soft: [0, 4], hard: [16, 20], big: [32, 40], blow: [56, 56] };
// As in mix.mjs: loudness of its loudest stretch, what goes to the tail, its lows cut.
export const DESK = {
  'bed.drone': [-21, -12, 0], 'bed.organ': [-18, -5, 40], 'slow.pulse': [-16, -10, 45], 'slow.tick': [-34, -10, 800], 'run.pulse': [-13, -14, 55], 'run.tick': [-31, -10, 800],
  'strings.basses': [-11, -10, 45], 'strings.cellos': [-7, -8, 80], 'strings.violas': [-9, -8, 150], 'strings.violins': [-11, -6, 200], 'low.floor': [-7, -18, 0], 'low.basses': [-9, -10, 45],
  'brass.trombones': [-5, -7, 70], 'brass.tubas': [-9, -9, 40], 'drums.drums': [0, -11, 0], 'drums.metal': [-9, -8, 90], 'full.organ': [-8, -8, 30], 'full.choir': [-8, -3, 140], 'full.violins': [-6, -6, 200],
  'tune.horns': [-4, -5, 90], 'tune.trombones': [-4, -7, 70], 'hull.choir': [-19, -2, 100], 'hull.drums': [-12, -14, 0], 'fill.drums': [0, -11, 0], 'fill.metal': [-6, -8, 90], 'fill.air': [-9, -12, 0],
};
export const GROUPS = Object.keys(DESK).reduce((g, key) => { (g[key.split('.')[0]] ??= []).push(key); return g; }, {});
