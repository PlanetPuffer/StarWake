// The Bloom's piece, one tune twice: against you, only scraps of it, low and slow, sliding, and it never ends; then flying
// for them, the whole of it at last, three times over, from a few voices to far too many.
//   node render.mjs <stems> --notes <notes> --score bloom.mjs ; node mix.mjs <stems> bloom.wav --score bloom.mjs
import { BLOOM, semis } from './candidates.mjs';
import { clock, hand } from './hand.mjs';

export const AT = { against: 0, silence: 28, last: 30, second: 46, third: 62, hold: 78, end: 86 };
export const time = clock([[0, 57], [27, 61], [28, 78], [29.9, 78], [30, 66], [44, 68], [46, 74], [60, 78], [62, 86], [76, 90], [78, 82], [86, 70], [100, 70]], 0.3);
const Dm = [0, 3, 7], Bb = [8, 0, 3], F = [3, 7, 10], Gm7 = [5, 8, 0, 3], Gm = [5, 8, 0], Eb = [1, 5, 8], Db = [11, 3, 6], Dm7 = [0, 3, 7, 10], Csus = [10, 3, 5];
// The bass goes down while the tune goes up; and at each round's end the last note, F, finds Db beneath it: the wrong turn.
export const CHORDS = [
  [0, Dm, 0, 'Dm'], [8, Bb, -4, 'Bb'], [13, Dm, 0, 'Dm'], [20, Gm, -7, 'Gm'], [24, Eb, 1, 'Eb/D'], [28, Dm, 0, 'nothing'],
  [30, Bb, -4, 'Bb'], [34, F, -5, 'F/A'], [38, Gm7, -7, 'Gm7'], [42, Bb, -9, 'Bb/F'], [43.9, Db, -1, 'Db'],
  [46, Bb, -4, 'Bb'], [50, F, -5, 'F/A'], [54, Gm7, -7, 'Gm7'], [58, Bb, -9, 'Bb/F'], [60, F, 3, 'F'],
  [62, Eb, 1, 'Eb'], [66, Dm7, 0, 'Dm7'], [70, Bb, -4, 'Bb'], [74, Csus, -2, 'Csus'], [76, F, 3, 'F'], [78, Db, -1, 'Db'], [82, F, 3, 'F'],
];
const { spans, near, phrase, inner, figure, beaten, lows } = hand(time, CHORDS, 86);
/** The tune from beat `at`, its D `root`; its last note `more` beats longer. */
export const tune = (at, root, more = 0) => BLOOM.map(([step, degree, long], n) => [at + step / 2, root + semis(degree), long / 2 + (n === BLOOM.length - 1 ? more : 0)]);
// As far as it gets when it hunts: its first two notes, its first four, and the climb that is cut off before the last.
const SCRAPS = [[[2, 55, 3], [5, 53, 3.5]], [[9.5, 55, 2.5], [12, 53, 1], [13, 57, 3.5], [16.5, 50, 2.5]], [[20, 60, 3], [23, 50, 1], [24, 62, 3.9]]];

export function parts() {
  const { silence: S, last: ONE, second: TWO, third: THREE, hold: H, end: E } = AT, rises = (a, b) => (u) => a + (b - a) * u;
  const sliding = (notes, slide) => notes.map((n) => ({ ...n, slide })), down = (notes) => notes.map((n) => ({ ...n, midi: n.midi - 12 })), low = (p) => p.map((n) => ({ w: n.v, ...n, midi: n.midi > 46 ? n.midi - 12 : n.midi }));
  const heart = (from, to, every, v) => Array.from({ length: Math.round((to - from) / every) }, (_, n) => from + n * every).flatMap((b) => { const g = v((b - from) / (to - from)); return [{ at: time(b), v: g, kind: 'great' }, { at: time(b) + 0.27, v: g * 0.62, kind: 'great' }]; });
  const beats = (from, to, each, v, open) => Array.from({ length: (to - from) * each }, (_, n) => from + n / each).map((b) => { const u = (b - from) / (to - from); return { at: time(b), to: time(b + 0.6 / each), midi: 38 + ((CHORDS.findLast(([x]) => x <= b)[2] + 12) % 12), v: v(u) * (b % 1 ? 0.7 : 1), open: open(u) }; });
  const scraps = SCRAPS.map((s, n) => phrase(s, 0.3 + 0.1 * n, 0.62 + 0.15 * n, { peak: n === 2 ? 1 : 0.5 }));
  const first = phrase(tune(ONE, 62), 0.34, 0.5), second = phrase(tune(TWO, 62), 0.55, 0.8), third = phrase(tune(THREE, 62, 4), 0.85, 1);
  const level = (notes) => notes.map((n) => { const k = { 69: 0.84, 62: 1.15 }[n.midi] ?? 1; return { ...n, v: n.v * k, w: n.w * k }; }); // their vowel rings on A and hardly on D
  const late = (at, root) => phrase(tune(at, root).filter((_, n) => ![1, 3, 5, 7].includes(n)).map(([b, m], n, all) => [b + 1, m, (all[n + 1]?.[0] ?? at + 15) - b]), 0.4, 0.6);
  return {
    'low.cellos': { held: scraps.map((s) => sliding(s, 0.7)) },
    'low.voices': scraps.map((s) => sliding(s, 0.8)),
    'lead.voices': [sliding(level([...first, ...second, ...third]), 0.3), sliding(down(third), 0.3)],
    'lead.violins': { held: [sliding(second, 0.22), sliding(phrase(tune(THREE, 74, 4), 0.85, 1), 0.22)] },
    'lead.horns': [second.map((n) => ({ ...n, v: n.v * 0.7, w: n.w * 0.7 })), third],
    'lead.trombones': [down(third)],
    'bed.voices': [
      ...inner(0, S, [45, 50], rises(0.12, 0.4), { touch: 1 }).map((p) => sliding(p, 1)),
      ...inner(ONE, E, [53, 58, 62], (u) => 0.4 + 0.42 * u, { touch: 1 }).map((p) => sliding(p, 0.45)),
      ...inner(TWO, E, [50, 70], (u) => 0.45 + 0.37 * u, { touch: 1 }).map((p) => sliding(p, 0.45)), ...inner(THREE, E, [77, 81], rises(0.45, 0.6), { touch: 1 }).map((p) => sliding(p, 0.45)),
    ],
    'shadow.voices': [late(TWO, 74), late(THREE, 74)].map((p) => sliding(p, 0.5)),
    drone: [{ at: 0, to: time(S), midi: 38, v: 0.5, w: 0.7, open: 190 }, { at: 0, to: time(S), midi: 26, v: 0.3, w: 0.7, open: 240 }],
    floor: lows(THREE, H + 4, 38, 0.7, { open: 620 }),
    pulse: [...beats(TWO, THREE, 2, rises(0.25, 0.55), rises(240, 520)), ...beats(THREE, H + 4, 4, rises(0.55, 0.8), rises(520, 900))],
    basses: { held: [lows(8, S, 38, 0.4), lows(ONE, TWO, 38, 0.22), lows(TWO, THREE, 38, 0.5), lows(THREE, E, 38, 0.85)].map(low) },
    cellos: { held: [...inner(ONE + 8, E, [48, 53], (u) => 0.28 + 0.52 * u, { touch: 1 })], short: figure(THREE, H + 4, 50, rises(0.6, 0.85)) },
    violas: { held: inner(TWO, E, [58, 62], rises(0.3, 0.75), { touch: 1 }), trem: inner(20, S, [57, 62], rises(0.1, 0.5)) },
    violins: { held: inner(TWO + 8, E, [70, 77, 82], rises(0.2, 0.6), { touch: 1 }) },
    horns: inner(THREE, E, [53, 58], rises(0.6, 0.8), { touch: 1 }),
    trombones: [...inner(13, 20, [38, 45], rises(0.1, 0.35)), ...inner(24, S, [39, 46, 51], rises(0.25, 0.8)), ...inner(THREE, E, [46, 50], rises(0.55, 0.8))],
    tubas: [lows(THREE, E, 38, 0.8)].map(low),
    organ: [...spans(0, S).map(([a, b, [, , deep]]) => ({ at: time(a), to: time(b) + 0.1, midi: 38 + deep, v: 0.3, w: 0.4 })),
      ...spans(ONE + 8, E).flatMap(([a, b, [, tones, deep]]) => { const big = 0.28 + 0.6 * (a - ONE) / (E - ONE); return [(deep < -4 ? 38 : 26) + deep, 38 + deep, ...[57, 62, 65, 69].map((m) => near(tones, m))].map((midi, n) => ({ at: time(a), to: time(b) + 0.05, midi, v: big * (n < 2 ? 1 : a < THREE ? 0.35 : 0.6) })); })],
    drums: [
      ...heart(4, 24, 4, rises(0.3, 0.5)), ...heart(24, 28, 2, rises(0.5, 0.6)), ...heart(ONE, TWO, 2, rises(0.28, 0.36)), ...heart(TWO, THREE, 2, rises(0.5, 0.68)), ...heart(THREE, H, 1, rises(0.62, 0.8)), ...heart(H, H + 4, 1, rises(0.9, 0.7)), ...heart(H + 4, E, 2, rises(0.5, 0.25)),
      ...beaten(THREE - 4, '....o...o.o.ooxx', 'war', 0.6), ...beaten(THREE, 'X..o..x.o.x..ooo' + 'X..o..x.o.x..oxo' + 'X..o..x.o.x..oxx' + 'X..oo.x.x.x.xxXX', 'war', 0.75),
    ],
    metal: [{ at: 0.3, v: 0.6, kind: 'bow', long: 10 }, { at: time(13), v: 0.7, kind: 'bow', long: 9 }, { at: time(S) - 4, v: 0.5, kind: 'swell', long: 4 }, { at: time(TWO) - 3, v: 0.35, kind: 'swell', long: 3 }, { at: time(THREE) - 3, v: 0.8, kind: 'swell', long: 3 }, { at: time(THREE), v: 0.9, kind: 'gong' }, { at: time(H) - 2.5, v: 0.8, kind: 'swell', long: 2.5 }, { at: time(H), v: 1, kind: 'gong' }],
    air: [{ at: time(THREE), v: 0.8, kind: 'drop', long: 2 }, { at: time(H), v: 1, kind: 'drop', long: 2.4 }],
  };
}
export const LENGTH = 80; // s
export const GROUPS = {
  lead: ['low.cellos', 'low.voices', 'lead.voices', 'lead.violins', 'lead.horns', 'lead.trombones'],
  rest: ['bed.voices', 'shadow.voices', 'drone', 'floor', 'pulse', 'basses', 'cellos', 'violas', 'violins', 'horns', 'trombones', 'tubas', 'organ', 'drums', 'metal', 'air'],
};
// as the desk of mix.mjs: loudness of its loudest stretch (LU under the drums), to the tail (dB), lows cut (Hz)
export const DESK = {
  'low.cellos': [-12, -5, 70], 'low.voices': [-12, -2, 90], 'lead.voices': [0, -3, 120], 'lead.violins': [-4, -6, 200], 'lead.horns': [-3, -6, 90], 'lead.trombones': [-6, -7, 70],
  'bed.voices': [-7, -2, 110], 'shadow.voices': [-15, 0, 250], drone: [-17, -12, 0], floor: [-10, -18, 0], pulse: [-15, -14, 55], basses: [-11, -10, 45], cellos: [-11, -8, 80], violas: [-12, -8, 150], violins: [-12, -5, 200],
  horns: [-11, -5, 90], trombones: [-10, -7, 70], tubas: [-12, -9, 40], organ: [-9, -7, 30], drums: [-3, -11, 0], metal: [-9, -8, 90], air: [-11, -12, 0],
};
