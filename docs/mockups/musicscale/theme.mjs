// The main theme as the title screen's piece: the tune small and alone, a far horn, a build, a beat of nothing, the whole
// orchestra, and its last note left open, so that the first note of the next time round is its answer.
//   node render.mjs <stems> --notes <notes> --score theme.mjs ; node mix.mjs <stems> theme.wav --score theme.mjs
import { CANDIDATES, semis } from './candidates.mjs';
import { clock, hand } from './hand.mjs';

export const AT = { small: 0, horn: 16, build: 32, silence: 39, last: 40, falls: 56, end: 63 };
export const time = clock([[0, 84], [14, 86], [16, 88], [32, 92], [39, 99], [39.02, 48], [39.98, 48], [40, 92], [54, 90], [57, 80], [62, 70], [90, 70]], 0.35);
const Dm = [0, 3, 7], Bb = [8, 0, 3], C = [10, 2, 5], F = [3, 7, 10], Gm = [5, 8, 0], A = [7, 11, 2];
export const CHORDS = [
  [0, Dm, 0, 'Dm'], [4, Bb, -4, 'Bb'], [6, C, -2, 'C'], [8, F, 3, 'F'], [12, C, -2, 'C'],
  [16, Dm, 0, 'Dm'], [20, Bb, -4, 'Bb'], [22, C, -2, 'C'], [24, F, 3, 'F'], [28, Gm, 5, 'Gm'],
  [32, Dm, 0, 'Dm'], [34, Gm, 5, 'Gm'], [36, F, 7, 'F/A'], [38, A, 7, 'A'],
  [40, Dm, 0, 'Dm'], [44, Bb, 8, 'Bb'], [46, C, 10, 'C'], [48, F, 3, 'F'], [52, Gm, 5, 'Gm'], [54, C, 10, 'C'],
  [56, F, 3, 'F'], [59, C, -2, 'C'],
];
const { spans, near, phrase, inner, figure, beaten, lows } = hand(time, CHORDS, 65);
/** Tune 2 from beat `at`, its root `root`. */
export const tune = (at, root) => CANDIDATES[2].map(([step, degree, long]) => [at + step / 2, root + semis(degree), long / 2]);
/** Its first three notes, twice as fast and climbing. */
const CELLS = [[32, 65, 0.75], [32.75, 64, 0.25], [33, 69, 1], [34, 67, 0.75], [34.75, 65, 0.25], [35, 70, 1], [36, 69, 0.75], [36.75, 67, 0.25], [37, 72, 1], [38, 76, 0.95]];
const FALLS = [[56, 72, 2], [58, 69, 1], [59, 67, 5]]; // the tune's last three notes again, one horn

export function parts() {
  const { horn: H, build: B, silence: S, last: L, falls: E } = AT, rises = (a, b) => (u) => a + (b - a) * u, low = (p) => p.map((n) => ({ w: n.v, ...n, midi: n.midi > 46 ? n.midi - 12 : n.midi }));
  const plucked = (b, midi, v) => ({ at: time(b), midi, v }), broken = spans(H, B).flatMap(([a, b, [, tones]]) => Array.from({ length: (b - a) * 2 }, (_, n) => plucked(a + n / 2, near(tones, [50, 57, 62, 65, 69, 65, 62, 57][n % 8]), 0.3 + 0.1 * (n % 4 === 0))));
  const beats = (from, to, v, open) => Array.from({ length: (to - from) * 4 }, (_, n) => from + n / 4).map((b) => { const u = (b - from) / (to - from); return { at: time(b), to: time(b + 0.155), midi: 38 + CHORDS.findLast(([x]) => x <= b)[2] % 12, v: v(u) * (b % 1 ? 0.7 : 1), open: open(u) }; });
  return {
    'lead.harp': tune(0, 74).flatMap(([b, m]) => [plucked(b, m, 0.75), plucked(b, m - 12, 0.4)]),
    'lead.violins': { held: [phrase(tune(0, 74), 0.3, 0.42)] },
    'lead.farHorn': [phrase(tune(H, 62), 0.6, 0.82), phrase(FALLS, 1, 1).map((n, i) => ({ ...n, v: [1, 0.85, 0.75, 0.45][i], w: [1, 0.85, 0.75, 0.45][i + 1] }))],
    'lead.horns': [phrase(CELLS, 0.5, 0.95, { peak: 1 }), phrase(tune(L, 62), 0.95, 1)],
    'lead.trombones': [phrase(tune(L, 50), 0.92, 1)],
    'high.violins': { held: [phrase(CELLS, 0.4, 0.85, { peak: 1 }), phrase(tune(L, 74), 0.95, 1)] },
    harp: [...spans(0, H).flatMap(([b, , [, tones]]) => [plucked(b, near(tones, 50), 0.4), plucked(b + 1, near(tones, 57), 0.25)]), ...broken, plucked(56, 53, 0.4), plucked(59, 48, 0.45), plucked(60, 55, 0.3), plucked(61, 60, 0.25), plucked(62, 64, 0.2)],
    drone: [{ at: 0, to: time(H), midi: 38, v: 0.45, w: 0.5, open: 230 }, { at: time(E), to: time(E + 7), midi: 36, v: 0.45, w: 0.1, open: 220 }],
    floor: [...lows(L, E, 26, 0.9, { open: 760 }), ...lows(L, E, 38, 0.65, { open: 1500 })],
    pulse: [...beats(B, S, rises(0.35, 0.8), rises(260, 900)), ...beats(L, E, rises(0.75, 0.85), rises(900, 1400))],
    basses: { held: [lows(H, B, 38, 0.35), lows(B, S, 38, 0.6), lows(L, E, 38, 0.95), [{ at: time(E), to: time(E + 3), midi: 41, v: 0.4, w: 0.25 }, { at: time(E + 3), to: time(E + 7), midi: 36, v: 0.25, w: 0.1 }]].map(low) },
    cellos: { held: [...inner(H, B, [50, 57], rises(0.12, 0.34)), ...inner(E, E + 7, [48, 55], rises(0.3, 0.1))], short: [...figure(B, S, 50, rises(0.45, 0.95)), ...figure(L, E, 50, rises(0.95, 1))] },
    violas: { held: [...inner(H, B, [60, 65], rises(0.1, 0.32)), ...inner(E, E + 7, [60, 64], rises(0.22, 0.08))], short: [...figure(B, S, 62, rises(0.35, 0.9)), ...figure(L, E, 62, rises(0.85, 1))] },
    violins: { held: inner(H + 8, B, [77, 81], rises(0.08, 0.36)) },
    horns: inner(L, E, [53, 58], rises(0.75, 0.9)),
    trombones: [...inner(B, S, [45, 50], rises(0.25, 0.8)), ...inner(L, E, [45, 53], rises(0.8, 0.95))],
    tubas: [lows(B, S, 38, 0.5), lows(L, E, 38, 0.95)].map(low),
    organ: spans(L, E).flatMap(([a, b, [, tones, deep]]) => [26 + deep, 38 + deep, ...[57, 62, 65, 72].map((m) => near(tones, m))].map((midi, n) => ({ at: time(a), to: time(b) - 0.05, midi, v: n < 2 ? 0.85 : 0.55 }))),
    choir: [...inner(B + 2, S, [57, 64], rises(0.2, 0.7), { touch: 1 }), ...inner(L, E, [53, 60, 65, 69], rises(0.8, 1), { touch: 1 }), ...inner(E, E + 7, [60, 67], rises(0.25, 0.07), { touch: 1 })],
    drums: [
      ...beaten(B, 'x.......x...x...' + 'x...x...x.x.', 'great', 0.7), ...beaten(B, '..o.o.o...o.o.oo' + 'o.oxoxxxXxXX', 'war', 0.7),
      ...beaten(L, 'X.......x.X.....' + 'X.....x.X.....x.' + 'X.......x.X.....' + 'X.....x.X...x.X.', 'great', 1), ...beaten(L, 'X.ooxoooX.ooxoxx' + 'X.ooxoooX.ooxxxx' + 'X.ooxoooX.ooxoxx' + 'X.ooxoxxX.xxxxXX', 'war', 0.9), ...beaten(L, '....X.......X...' + '....X.......X.x.' + '....X.......X...' + '....X.......X.xx', 'rim', 0.7),
      { at: time(E), v: 1.1, kind: 'great' }, { at: time(E + 3), v: 0.35, kind: 'great' },
    ],
    metal: [{ at: 0.2, v: 0.4, kind: 'bow', long: 9 }, { at: time(S) - 4, v: 0.9, kind: 'swell', long: 4 }, { at: time(L), v: 1, kind: 'gong' }, { at: time(L + 8) - 2, v: 0.45, kind: 'swell', long: 2 }, { at: time(L + 8), v: 0.6, kind: 'gong' }, { at: time(E) - 2.4, v: 0.7, kind: 'swell', long: 2.4 }, { at: time(E), v: 0.9, kind: 'gong' }],
    air: [{ at: time(S) - 4, v: 0.45, kind: 'riser', long: 4 }, { at: time(L) - 0.6, v: 0.35, kind: 'breath', long: 0.5 }, { at: time(L), v: 1, kind: 'drop', long: 1.9 }, { at: time(E), v: 0.9, kind: 'drop', long: 2.6 }],
  };
}
export const LENGTH = 46; // s
export const GROUPS = {
  lead: ['lead.harp', 'lead.violins', 'lead.farHorn', 'lead.horns', 'lead.trombones', 'high.violins'],
  rest: ['harp', 'drone', 'floor', 'pulse', 'basses', 'cellos', 'violas', 'violins', 'horns', 'trombones', 'tubas', 'organ', 'choir', 'drums', 'metal', 'air'],
};
/** One player alone: nearer than the hall has him, or the walls throw each note to another side. */
export const NEAR = { 'lead.farHorn': 0.7, 'lead.harp': 1 };
// as the desk of mix.mjs: loudness of its loudest stretch (LU under the drums), to the tail (dB), lows cut (Hz)
export const DESK = {
  'lead.harp': [-11.5, -9, 150], 'lead.violins': [-20, -3, 200], 'lead.farHorn': [-7, -6, 120], 'lead.horns': [0, -6, 90], 'lead.trombones': [-3, -7, 70], 'high.violins': [-2, -6, 200],
  harp: [-19, -6, 60], drone: [-24, -12, 0], floor: [-8, -18, 0], pulse: [-13, -14, 55], basses: [-10, -10, 45], cellos: [-9, -8, 80], violas: [-11, -8, 150], violins: [-23, -5, 200], horns: [-12, -5, 90], trombones: [-9, -7, 70], tubas: [-10, -9, 40],
  organ: [-12, -8, 30], choir: [-10, -4, 140], drums: [0, -11, 0], metal: [-7, -8, 90], air: [-9, -12, 0],
};
