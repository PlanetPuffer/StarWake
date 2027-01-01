// Calm space, the second piece: the synth theme's tune (../themestyles/tunes.mjs), four half steps down in F and more than twice as
// slow, three beats to the bar of 30/13 s. A warm synthesiser has its first half, a cello alone its second, and all opens on the
// last note. A round is 26 bars, 60 s to the sample; it is written from bar 0 to past bar 30, and round2.mjs lays the end over the start.
//   cd docs/mockups/musicscale ; S=../spacemusic/space2.mjs ; node render.mjs <stems> --notes <notes> --score $S
//   for g in bed tick tune swell: node mix.mjs <stems> <out>/$g.wav --only $g --score $S ; then node ../spacemusic/round2.mjs <out>
import { SYNTHS, SYNTHS_HOME } from '../themestyles/tunes.mjs';
import * as players from './players2.mjs';

export { players };
export const BARS = 26, LENGTH = 80, AT = { tune: 4, cello: 13, opens: 19, calm: 23 }; // bars; s
/** Seconds at bar `b`. */
export const time = (b) => b * 30 / 13;
// Each chord from its bar: the low note, and four voices.
const CHORDS = [[4, 34, [50, 53, 57, 62]], [6, 36, [52, 55, 60, 64]], [8, 38, [53, 57, 62, 65]], [10, 33, [52, 57, 60, 64]], [13, 34, [50, 53, 58, 65]], [15, 40, [52, 55, 60, 64]], [17, 31, [50, 53, 58, 62]], [19, 29, [53, 57, 60, 65]], [21, 29, [53, 58, 62, 65]], [22.5, 26, [50, 57, 62, 65]], [26, 26, [53, 57, 60, 65]], [30, 0, []]];
const spans = (from, to) => CHORDS.slice(0, -1).map((c, n) => [c[0], CHORDS[n + 1][0], c[1], c[2]]).filter(([a]) => a >= from && a < to);

/** Loudness at bar `b` along `[bar, loud]`; notes `[bar, midi, bars]` leaning along it. */
const along = (line) => (b) => { const i = line.findIndex(([x]) => x > b); if (!i) return line[0][1]; if (i < 0) return line.at(-1)[1]; const [x0, y0] = line[i - 1], [x1, y1] = line[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
const under = (notes, line, more) => notes.map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: along(line)(b), w: along(line)(b + long), ...more }));
const held = (midi, line, more) => under(line.slice(1).map(([b], n) => [line[n][0], midi, b - line[n][0]]), line, more);
/** Where a beat of the tune's own four lands in two bars of three: its second half leans, long and short. */
const lean = (b) => { const f = b % 4; return Math.floor(b / 4) * 2 + (f < 2 ? f / 2 : f < 3 ? 1 + (f - 2) * 2 / 3 : 5 / 3 + (f - 3) / 3); };
/** Notes of a tune from its own beat `a` to `z`, the first at bar `at`, an octave under the theme's own; the last one `more` bars longer. */
function tune(of, a, z, at, more) {
  const notes = of.filter(([b]) => b >= a && b < z);
  return notes.map(([b, midi, long], n) => [at + lean(b - a), midi - 4 - 12, lean(b + long - a) - lean(b - a) + (n === notes.length - 1 ? more : 0)]);
}
/** What is out of tune as recorded or played, in half steps, by what the stems measured (tune2.py). */
const TRIM = { solo: { 55: 0.09, 57: 0.1, 58: 0.09, 60: 0.1, 62: 0.12, 65: 0.1, 67: 0.12 }, cellos: { 55: 0.05, 57: 0.05, 58: 0.05 }, violas: { 60: -0.04, 62: -0.04, 64: 0.07, 65: 0.06 }, violins: { 81: -0.1 } };
const trimmed = (name, line) => line.map((x) => ({ ...x, midi: x.midi + (TRIM[name]?.[x.midi] ?? 0) }));

export function parts() {
  const swell = [[13, 0.1], [15, 0.28], [17, 0.46], [18.6, 0.56], [19, 0.84], [20.5, 0.88], [22, 0.6], [24, 0.25], [26, 0]];
  const first = tune(SYNTHS, 0, 16, AT.tune, 1), second = tune(SYNTHS_HOME, 16, 32, AT.cello, 2), singing = [[13, 0.5], [14.6, 0.6], [15.6, 0.56], [17, 0.66], [18.6, 0.8], [19.2, 0.95], [20.6, 0.8], [23, 0]];
  const breaths = (from, to, line, more) => [0, 1, 2, 3].flatMap((k) => spans(from, to).map(([a, b, , voices]) => under([[a - 0.25, voices[k], (b - a) * 0.5], [a - 0.25 + (b - a) * 0.5, voices[k], (b - a) * 0.5 + 0.35]], line(a, b), more)));
  const deep = (from, to, line) => spans(from, to).flatMap(([a, b, low]) => [low, low + 12].map((m, n) => under([[a - 0.1, m, (b - a) / 2], [(a + b) / 2 - 0.1, m, (b - a) / 2 + 0.2]], line.map(([x, v]) => [x, v * (n ? 0.75 : 1)]), { rise: 0.9, fall: 0.6, sung: 0 })));
  const voice = (k, up, line) => under(spans(13, 26).map(([a, b, , v]) => [a, v[k] + up, b - a]), line);
  const beats = Array.from({ length: 78 }, (_, n) => [4 + n / 3, n]);
  return {
    'bed.ship': [{ at: 0, to: 63, v: 1, soft: 3, round: 60 }],
    'bed.pipes': breaths(4, 30, (a, b) => [[a - 0.25, 0.14], [(a + b) / 2, 0.34], [b + 0.1, 0.12]], { rise: 1.6, fall: 0.8, sung: 0.3 }),
    'bed.deep.pipes': deep(4, 30, [[4, 0.34], [22, 0.34], [26, 0.42], [30, 0.34]]),
    'bed.violins': { held: [trimmed('violins', held(81, [[22.5, 0], [25, 0.3], [28, 0.34], [33, 0]]))] },
    'tick.tick': beats.map(([b, n]) => ({ at: time(b), v: [0.9, 0.28, 0.45][n % 3] })),
    'tick.glow': beats.map(([b, n]) => { const v = CHORDS.findLast(([a]) => a <= b + 1e-6)[2]; return { at: time(b), midi: [v[1], v[3], v[2] + 12, v[3], v[2], v[1] + 12][n % 6], v: [0.9, 0.5, 0.7, 0.75, 0.5, 0.6][n % 6] }; }),
    'tune.warm': under(first, [[4, 0.5], [6.4, 0.72], [9, 0.8], [10, 0.7], [11.5, 0.5], [13.2, 0]], { slide: 0.24 }),
    'tune.solo': { held: [trimmed('solo', under(second, singing, { slide: 0.14 }))] },
    'tune.cellos': { held: [trimmed('cellos', under(second, singing, { slide: 0.14 }))] },
    'swell.pipes': breaths(13, 26, () => swell, { rise: 1.1, fall: 0.9, sung: 0.3 }).concat(breaths(19, 22, () => swell, { rise: 0.7, fall: 1.1, sung: 0.2 }).map((l) => l.map((x) => ({ ...x, midi: x.midi + 12, v: x.v * 0.6, w: x.w * 0.6 })))),
    'swell.deep.pipes': deep(13, 26, swell),
    'swell.cellos': { held: [0, 1].map((k) => trimmed('cellos', voice(k, 0, swell))) },
    'swell.violas': { held: [2, 3].map((k) => trimmed('violas', voice(k, 0, swell))) },
    // a still C over everything, then the tune's last two notes two octaves above the cello
    'swell.violins': { held: [held(84, [[13, 0], [16, 0.3], [18.6, 0.5], [19.4, 0.3], [21, 0]]), under([[18 + 2 / 3, 79, 1 / 3], [19, 77, 2], [21, 77, 4.5]], [[18.6, 0.5], [19, 0.85], [20.5, 0.8], [22, 0.5], [25.5, 0]], { slide: 0.16 }), held(69, [[19, 0.5], [20.5, 0.7], [22.5, 0.4], [25, 0]])].map((l) => trimmed('violins', l)) },
    'swell.metal': [{ kind: 'swell', at: time(19) - 4.6, long: 4.6, v: 0.5 }, { kind: 'gong', at: time(19), v: 0.35 }],
  };
}
// As in mix.mjs: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz).
export const DESK = {
  'bed.ship': [-26, -20, 0], 'bed.pipes': [-20, -5, 110], 'bed.deep.pipes': [-19, -13, 26], 'bed.violins': [-25, -3, 300], 'tick.tick': [-35, 2, 500], 'tick.glow': [-23, -3, 150],
  'tune.warm': [-9.5, -6, 80], 'tune.solo': [-8.5, -6, 80], 'tune.cellos': [-15, -5, 80],
  'swell.pipes': [-10, -5, 100], 'swell.deep.pipes': [-9, -13, 26], 'swell.cellos': [-12, -6, 70], 'swell.violas': [-12, -6, 120], 'swell.violins': [-10, -5, 240], 'swell.metal': [-19, -5, 90],
};
export const GROUPS = Object.fromEntries(['bed', 'tick', 'tune', 'swell'].map((g) => [g, Object.keys(DESK).filter((k) => k.startsWith(`${g}.`))]));
