// The piece as notes, and nothing of how they sound: `parts()` gives each instrument what it plays, in seconds. Five parts
// over the tune of the player's own side (src/audio/tunes.js), at half its speed; an answer to it and all else are new.
import { MINOR, TUNES } from '../../../src/audio/tunes.js';
import { chance } from './dsp.mjs';

// Beats each part starts on, and the speed (beats a minute) the players lean through.
export const AT = { quiet: 0, pulse: 20, turn: 44, silence: 76, last: 78, end: 98 };
const SPEED = [[0, 78], [6, 82], [14, 84], [19, 76], [20, 92], [30, 96], [42, 99], [44, 103], [58, 107], [70, 111], [75.9, 106], [76, 90], [78, 94], [88, 97], [93, 92], [97, 74], [98, 72], [140, 72]];
const speedAt = (b) => { const i = Math.max(1, SPEED.findIndex(([x]) => x >= b)), [x0, y0] = SPEED[i - 1], [x1, y1] = SPEED[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
const CLOCK = [0];
for (let n = 0; n < 140 * 48; n++) CLOCK.push(CLOCK[n] + 60 / speedAt((n + 0.5) / 48) / 48);
/** Seconds at beat `b`. */
export const time = (b) => { const i = Math.floor(b * 48), f = b * 48 - i; return CLOCK[i] + (CLOCK[i + 1] - CLOCK[i]) * f; };

// Chords as semitones over D; `low` the bass under them. Each `[beat, tones, low, name]`.
const Dm = [0, 3, 7], Bb = [8, 0, 3], C = [10, 2, 5], F = [3, 7, 10], Gm = [5, 8, 0], Eb = [1, 5, 8], A = [7, 11, 2], Asus = [7, 0, 2];
const Fm = [3, 6, 10], Db = [11, 3, 6], Ebm3 = [1, 5, 8], Ab = [6, 10, 1], Bbm = [8, 11, 3], Gb = [4, 8, 11], F5 = [3, 10];
export const CHORDS = [
  [0, Dm, 0, 'Dm'],
  [20, Dm, 0, 'Dm'], [28, Bb, -4, 'Bb'], [32, Gm, -7, 'Gm'], [36, Eb, -11, 'Eb'], [40, Asus, -5, 'Asus'], [42, A, -5, 'A'],
  [44, Dm, 0, 'Dm'], [48, Bb, 0, 'Bb/D'], [50, C, 2, 'C/E'], [52, F, 3, 'F'], [56, Gm, 5, 'Gm'], [60, F, 7, 'F/A'], [64, Bb, 8, 'Bb'], [66, C, 10, 'C'], [68, Dm, 12, 'Dm'], [72, Asus, 14, 'Asus/E'], [74, A, 14, 'A/E'],
  [78, Fm, 3, 'Fm'], [82, Db, -1, 'Db'], [84, Ebm3, 1, 'Eb'], [86, Ab, 6, 'Ab'], [89, Ebm3, 5, 'Eb/G'], [90, Bbm, 8, 'Bbm'], [94, Db, -1, 'Db'], [96, Gb, 4, 'Gb'],
  [98, F5, 3, 'F5'],
];
export const chordAt = (b) => CHORDS.findLast(([at]) => at <= b + 1e-6);
const spans = (from, to) => CHORDS.map((c, i) => [c[0], CHORDS[i + 1]?.[0] ?? 104, c]).filter(([a]) => a >= from && a < to);
/** The chord's tone nearest to note `midi`. */
const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes((((m - 2) % 12) + 12) % 12)) return m; return midi; };

/** The side's tune from beat `at`, its root `root`: `[beat, midi, beats]`. */
const tune = (at, root) => TUNES.compact.map(([step, degree, long]) => [at + step / 2, root + MINOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7), long / 2]);
const ANSWER = [[0, 57, 2], [2, 65, 4], [6, 67, 2], [8, 69, 3], [11, 70, 1], [12, 69, 3.9]];
const COUNTER = [[78, 68, 2], [80, 72, 1], [81, 75, 1], [82, 77, 1], [83, 80, 1], [84, 79, 1], [85, 82, 1], [86, 84, 1.5], [87.5, 82, 0.5], [88, 80, 1], [89, 82, 1], [90, 85, 2], [92, 84, 0.5], [92.5, 82, 0.5], [93, 85, 1], [94, 89, 2], [96, 90, 1], [97, 85, 1], [98, 84, 3]];
export const MELODY = [...tune(4, 62), ...tune(44, 50), ...ANSWER.map(([b, m, l]) => [b + 60, m, l]), ...tune(78, 65), [94, 68, 2], [96, 70, 2], [98, 72, 3]];

/** Notes `[beat, midi, beats]` as one phrase from `lo` loud to `hi` in its middle and back, joined, in seconds; each long note swells a little too. */
function phrase(notes, lo, hi, { up = 0, touch = 1, peak = 0.62 } = {}) {
  const a = notes[0][0], z = notes.at(-1)[0] + notes.at(-1)[2];
  const loud = (b) => { const u = (b - a) / (z - a); return lo + (hi - lo) * Math.sin(Math.PI / 2 * Math.min(1, u < peak ? u / peak : (1.25 - u) / (1.25 - peak))) ** 1.3; };
  return notes.map(([b, m, l]) => ({ at: time(b), to: time(b + l * touch), midi: m + up, v: loud(b), w: loud(b + l) * (l >= 3 ? 1.06 : 0.97) }));
}
/** Chords as inner parts, each keeping near its `homes` note: one phrase a part. */
const inner = (from, to, homes, v, { touch = 0.97, climb = 0 } = {}) => homes.map((home) => spans(from, to).map(([a, b, [, tones]]) => {
  const u = (x) => (x - from) / (to - from);
  return { at: time(a), to: time(a + (b - a) * touch), midi: near(tones, Math.round(home + climb * u(a))), v: v(u(a)), w: v(u(Math.min(b, to))) };
}));
/** The low strings' figure, a bar of sixteenths: threes and a four against the beat. Which tone of the chord over its low note, and how hard. */
const FIGURE = [[2, 1], [0, 0.45], [0, 0.5], [3, 0.95], [0, 0.45], [0, 0.55], [1, 0.9], [0, 0.45], [0, 0.5], [0, 0.6], [3, 1], [0, 0.45], [0, 0.55], [2, 0.9], [1, 0.6], [0, 0.65]];
function figure(from, to, home, v) {
  const notes = [];
  for (let n = 0; n < (to - from) * 4; n++) {
    const b = from + n / 4, [pick, hard] = FIGURE[n % 16], [, tones] = chordAt(b), low = near(tones, home), ladder = [low];
    for (let m = low + 1; ladder.length < 4; m++) if (tones.includes((((m - 2) % 12) + 12) % 12)) ladder.push(m);
    notes.push([{ at: time(b), to: time(b + 0.17), midi: ladder[pick], v: v((b - from) / (to - from)) * hard, w: v((b - from) / (to - from)) * hard * 0.8 }]);
  }
  return notes;
}
/** Drum hits written out, a letter a sixteenth: X hard, x plain, o soft. */
const beaten = (from, text, kind, v) => [...text.replace(/\s/g, '')].flatMap((c, n) => (c === '.' ? [] : [{ at: time(from + n / 4), v: v * { X: 1, x: 0.72, o: 0.42 }[c], kind }]));
const lows = (from, to, home, v, more = {}) => spans(from, to).map(([a, b, [, , low]]) => ({ at: time(a), to: time(b) - 0.03, midi: home + low - (home + low > 45 && home < 30 ? 12 : 0), v, ...more }));

/** What everybody plays. */
export function parts() {
  const rnd = chance(4), { pulse: P, turn: T, silence: S, last: L, end: E } = AT, rises = (a, b) => (u) => a + (b - a) * u;
  const ticks = [];
  for (let b = 2; b < T; b += b < P ? 1 : 0.5) ticks.push({ at: time(b), v: (b < P ? 0.5 : 0.62) * (b % 4 === 0 ? 1.15 : b % 1 ? 0.6 : 0.85) * (0.9 + 0.2 * rnd()) });
  const beats = (from, to, each, v, home, open) => Array.from({ length: (to - from) / each }, (_, n) => from + n * each).map((b) => {
    const [, , low] = chordAt(b), u = (b - from) / (to - from), hard = b % 1 === 0 ? 1 : 0.7;
    return { at: time(b), to: time(b + each * 0.62), midi: home + low, v: v(u) * hard, open: open(u) };
  });
  return {
    farHorn: [phrase(tune(4, 62), 0.34, 0.56), phrase([[101, 60, 2], [103, 65, 5]], 0.3, 0.26)],
    drone: [
      { at: 0, to: time(P + 2), midi: 26, v: 0.5, w: 0.75, open: 190 }, { at: 0.6, to: time(P + 2), midi: 38, v: 0.35, w: 0.6, open: 260 },
      { at: time(12), to: time(P + 1), midi: 45, v: 0.15, w: 0.5, open: 330 },
      { at: time(E), to: time(E + 9), midi: 29, v: 0.7, w: 0.1, open: 220 },
    ],
    floor: [...lows(P + 8, T, 38, 0.45, { open: 300 }), ...lows(T, S, 26, 0.85, { open: 620 }), ...lows(T, S, 38, 0.6, { open: 1100 }), ...lows(L, E, 26, 0.95, { open: 760 }), ...lows(L, E, 38, 0.7, { open: 1500 }),
      { at: time(E), to: time(E + 2.5), midi: 29, v: 1, w: 0.5, open: 800 }, { at: time(E), to: time(E + 2.5), midi: 41, v: 0.8, w: 0.3, open: 1200 }],
    pulse: [...beats(P, T, 0.5, rises(0.4, 0.85), 38, rises(260, 900)), ...beats(T, S, 0.25, rises(0.6, 0.85), 38, rises(700, 1500)), ...beats(L, E, 0.25, rises(0.7, 0.9), 38, rises(900, 1600))],
    tick: ticks,
    basses: { held: [phrase([[10, 38, 10]], 0.1, 0.4, { peak: 1 }), ...[lows(T, S, 38, 0.85), [...lows(L, E, 38, 0.95), { at: time(E), to: time(E + 2.6), midi: 41, v: 1, w: 0.3 }]].map((p) => p.map((n) => ({ w: n.v * 0.95, ...n, midi: n.midi > 48 ? n.midi - 12 : n.midi })))], short: figure(P, T, 38, rises(0.35, 0.8)).filter((_, n) => [0, 3, 6, 10, 13].includes(n % 16)) },
    cellos: { held: [phrase([[14, 45, 2], [16, 50, 4]], 0.1, 0.35, { peak: 1 }), ...inner(L, E, [53], rises(0.8, 0.95))], short: [...figure(P, T, 50, rises(0.35, 0.95)), ...figure(T, S, 50, rises(0.9, 1)), ...figure(L, E, 50, rises(0.95, 1))] },
    violas: { short: [...figure(P + 8, T, 62, rises(0.2, 0.8)), ...figure(T, S, 62, rises(0.85, 1))], held: [...inner(L, E, [60, 65], rises(0.8, 1)), [{ at: time(E), to: time(E + 2.5), midi: 65, v: 1, w: 0.2 }]] },
    violins: {
      trem: [[{ at: time(P + 8), to: time(T - 0.3), midi: 74, v: 0.06, w: 0.5 }], [{ at: time(P + 20), to: time(T - 0.3), midi: 81, v: 0.1, w: 0.6 }], ...inner(T, S, [74, 81], rises(0.5, 0.8), { climb: 6 })],
      short: figure(T + 16, S, 74, rises(0.5, 0.8)), held: [phrase(COUNTER, 0.75, 1, { peak: 0.85 }), phrase(COUNTER, 0.7, 0.95, { peak: 0.85, up: -12 })],
    },
    horns: [phrase([[P + 8, 58, 4], [P + 12, 62, 3], [P + 15, 60, 1], [P + 16, 63, 4], [P + 20, 64, 3.6]], 0.2, 0.72, { peak: 1 }),
      phrase(tune(T, 62), 0.62, 0.86), phrase(ANSWER.map(([b, m, l]) => [T + 16 + b, m, l]), 0.72, 0.98, { peak: 0.9 }), phrase(tune(L, 65), 0.85, 1), phrase([[94, 68, 2], [96, 70, 2], [98, 72, 2.6]], 0.95, 1),
      ...inner(L, E, [60], rises(0.75, 0.9))],
    trombones: [...inner(P + 12, T, [45, 50], rises(0.12, 0.6)), phrase(tune(T, 50), 0.72, 0.95), phrase(ANSWER.map(([b, m, l]) => [T + 16 + b, m - 12, l]), 0.8, 1, { peak: 0.9 }), ...inner(T, S, [46], rises(0.6, 0.85)),
      phrase(tune(L, 53), 0.92, 1), phrase([[94, 56, 2], [96, 58, 2], [98, 60, 2.5]], 1, 1), ...inner(L, E, [49, 56], rises(0.8, 0.95)), [{ at: time(E), to: time(E + 2.5), midi: 53, v: 1, w: 0.6 }]],
    tubas: [lows(T, S, 38, 0.85), lows(L, E, 38, 0.95), [{ at: time(E), to: time(E + 2.6), midi: 41, v: 1, w: 0.5 }]].map((p) => p.map((n) => ({ w: n.v, ...n, midi: n.midi > 46 ? n.midi - 12 : n.midi }))),
    organ: [...spans(T, S).concat(spans(L, E)).flatMap(([a, b, [, tones, low]]) => {
      const u = a < S ? (a - T) / 32 : 1, v = 0.5 + 0.4 * u;
      return [26 + low + (low < -3 ? 12 : 0), 38 + low, ...[57, 62, 67, 74].map((m) => near(tones, m + Math.round(4 * u)))].map((midi, n) => ({ at: time(a), to: time(b) - 0.05, midi, v: v * (n < 2 ? 1 : 0.6), w: v * (n < 2 ? 1.05 : 0.68) }));
    }), ...[29, 41, 53, 60, 65, 72].map((midi, n) => ({ at: time(E), to: time(E + 2.8), midi, v: n < 2 ? 1.1 : 0.75 }))],
    choir: [...inner(L, E, [53, 60, 68, 75], rises(0.7, 1), { touch: 1, climb: 3 }), ...[53, 60, 65, 72, 77].map((midi) => [{ at: time(E), to: time(E + 3.2), midi, v: 1, w: 0.35 }])],
    drums: [
      ...beaten(P, 'o...............' + 'o.........o.....' + 'x.........o.o...' + 'x.....o...x.....' + 'x.....o.x.....o.' + 'X...x...x.x.xxXX', 'great', 0.75),
      ...beaten(P + 16, '......o...o.o.o.' + '..o.o.oooxoxxxxx', 'war', 0.7),
      ...beaten(T, 'X.....x...X.....' + 'X.....x.X.....x.' + 'X.....x...X.....' + 'X.....x.X...x.x.', 'great', 0.95), ...beaten(T + 16, 'X.....x...X...x.' + 'X.....x.X.....x.' + 'X.....x...X...x.' + 'X...X...X.X.X.X.', 'great', 1),
      ...beaten(T, '..oox.oox.ooxoox' + '..oox.oox.xxooxx' + '..oox.oox.ooxoox' + 'x.oox.oxx.xxxxXx', 'war', 0.8), ...beaten(T + 16, '..oxx.oxx.oxxoxx' + '..oxx.oxx.xxoxxx' + 'X.oxx.oxX.oxxoxx' + 'X.xxX.xxX.xxXXXX', 'war', 0.95),
      ...beaten(T + 16, '....x.......x...' + '....x.......x.x.' + '....x.......x...' + '....x...x...xxxx', 'rim', 0.7),
      ...beaten(L, 'X.......x.X.....' + 'X.....x.X.....x.' + 'X.......x.x.X...' + 'X.....x.X...x.x.' + 'X...x...X.x.XxXX', 'great', 1), ...beaten(L, 'X.ooxoooX.ooxoxx' + 'X.ooxoooX.ooxxxx' + 'X.ooxoooX.ooxoxx' + 'X.ooxoooX.xxxxxx' + 'X.xxX.xxXxxxXXXX', 'war', 0.95),
      ...beaten(L, '....X.......X...' + '....X.......X.x.' + '....X.......X...' + '....X.......X.xx' + '....X...X...X...', 'rim', 0.8),
      { at: time(E), v: 1.25, kind: 'great' }, { at: time(E) + 0.02, v: 1.1, kind: 'war' }, { at: time(E + 4), v: 0.35, kind: 'great' },
    ],
    metal: [{ at: 0.5, v: 0.5, kind: 'bow', long: 9 }, { at: time(9), v: 0.6, kind: 'bow', long: 8.5 }, { at: time(T) - 4.2, v: 0.9, kind: 'swell', long: 4.2 }, { at: time(T), v: 0.9, kind: 'gong' },
      ...[T + 8, T + 16, T + 24].map((b) => ({ at: time(b) - 2.1, v: 0.5, kind: 'swell', long: 2.1 })), ...[T + 12, T + 20, T + 28, L + 4, L + 12].map((b) => ({ at: time(b), v: 0.45, kind: 'iron' })),
      { at: time(L), v: 1, kind: 'gong' }, { at: time(E) - 3, v: 1, kind: 'swell', long: 3 }, { at: time(E), v: 1.2, kind: 'gong' }, { at: time(E + 3), v: 0.45, kind: 'bow', long: 7 }],
    air: [{ at: time(T) - 5, v: 0.55, kind: 'riser', long: 5 }, { at: time(T), v: 0.9, kind: 'drop', long: 1.7 }, { at: time(L) - 0.62, v: 0.35, kind: 'breath', long: 0.5 }, { at: time(L), v: 1, kind: 'drop', long: 1.9 }, { at: time(E), v: 1.2, kind: 'drop', long: 3.6 }],
  };
}
export const LENGTH = 74; // s
