// What the music round the fights (title, hangar, launch, star map and hyperspace, run over, run won) is written with. Notes are `{ b, long, midi, v, w }` in
// bars of 30/13 s, from the start of their own layer, until `lay` or `round` sets them down in the stem. A beat is a third of a bar (78 a minute) where nothing else is said.
import { time, trimmer } from './calm.mjs';

/** Notes `[beat, midi, beats]`, `each` beats to the bar, from bar `at`, `up` half steps higher, as loud as `line(bar)`, or so loud all through. */
export const row = (notes, at, line, { each = 3, up = 0, ...more } = {}) => notes.map(([beat, midi, beats]) => {
  const b = at + beat / each, long = beats / each, loud = typeof line === 'number' ? () => line : line;
  return { b, long, midi: midi + up, v: loud(b), w: loud(b + long), ...more };
});
const set = (from) => ({ b, long, ...note }) => ({ ...note, at: time(from + b), ...(long === undefined ? {} : { to: time(from + b + long) }) });
/** Notes, or lines of them, in the stem from bar `from`. */
export const lay = (x, from) => (Array.isArray(x[0]) ? x.map((line) => lay(line, from)) : x.map(set(from)));
/** The same as a round of `bars` that is cut out from bar `from`: what comes before it rings into it, and what comes after is there for the seam. */
export const round = (x, from, bars) => (Array.isArray(x[0]) ? x.map((line) => round(line, from, bars)) : [-1, 0, 1].flatMap((n) => x.map((note, k) => ({ as: k, ...note, b: note.b + n * bars }))).filter(({ b }) => b >= -4 && b < bars + 1).sort((p, q) => p.b - q.b).map(set(from)));
/** Chords `[bar, bars, [midi]]` as a line for each voice. */
export const chords = (all, line) => all[0][2].map((_, k) => all.map(([b, long, tones]) => ({ b, long, midi: tones[k], v: line(b), w: line(b + long) })));

/** The title theme, the calm title piece's: [step, half steps over D, steps], two steps to the beat. */
const THEME = [[0, 3, 3], [3, 2, 1], [4, 7, 4], [8, 8, 4], [12, 5, 3], [15, 7, 1], [16, 10, 6], [22, 7, 2], [24, 5, 8]];
export const theme = (root) => THEME.map(([step, up, long]) => [step / 2, root + up, long / 2]);
/** The piano's tune and its second end, in F: [beat, midi, beats], three beats to the bar. */
export const ALONE = [[0, 74, 2], [2, 65, 1], [3, 69, 3], [6, 74, 2], [8, 65, 1], [9, 72, 3], [12, 74, 2], [14, 77, 1], [15, 76, 1], [16, 74, 2], [18, 72, 1], [19, 69, 1], [20, 67, 1], [21, 65, 3]];
export const HOME = [...ALONE.slice(0, 7), [14, 81, 1], [15, 79, 1], [16, 77, 2], [18, 72, 1], [19, 74, 1], [20, 76, 1], [21, 77, 3]];
/** Under it, a bar of the tune each: the left hand, and three warm strings. */
export const LEFT = [[41, 48, 57], [40, 48, 57], [38, 45, 53], [34, 50, 53], [45, 53], [46, 53], [36, 48, 55], [38, 45, 53]];
export const WARM = [[57, 48, 53], [55, 48, 52], [53, 50, 57], [53, 46, 58], [53, 45, 60], [53, 46, 62], [52, 48, 60], [50, 45, 57]];

// The recorded players' notes that lie off, as the calm title piece has them.
const OFF = { farHorn: { 65: -0.05, 70: -0.05 }, cellos: { 53: -0.05, 55: 0.03, 57: 0.03 }, violas: { 57: -0.07, 58: -0.07, 60: -0.06, 62: -0.04, 72: 0.06 }, violins: { 79: 0.04, 81: -0.03, 86: 0.03 } }, trimmed = trimmer(OFF);
const through = (x, f) => (Array.isArray(x) ? (Array.isArray(x[0]) ? x.map((line) => through(line, f)) : f(x)) : Object.fromEntries(Object.entries(x).map(([how, lines]) => [how, through(lines, f)])));
/** All parts with those notes put right. */
export const inTune = (parts) => Object.fromEntries(Object.entries(parts).map(([part, notes]) => {
  const player = part.split('.').at(-1);
  return [part, player in OFF ? through(notes, (line) => trimmed(player, line)) : notes];
}));
