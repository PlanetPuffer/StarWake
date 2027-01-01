// The title: the orchestra starting small. The run film's harp, far violins and horn (branch music-run), its notes kept and its beat set on the one clock, 78 a minute:
//   intro, four bars: the low harp and a still A far over it (the last chord of a won run holds that A, and sinks into it);
//   loop, sixteen: the theme on the harp nearly alone; again with the far violins and cellos; the horn's answer, and what it opened closes again;
//   out, two bars into the hangar: the horn's high C stays, which is the piano's own fifth, and the harp's eighths, which its left hand takes over.
import { along } from './calm.mjs';
import { chords, inTune, lay, round, row, theme } from './frame.mjs';

export const LENGTH = 82; // s
const AT = { loop: 5, intro: 22, out: 29 }, PHRASE = 6, HORN = PHRASE * 2; // bars
const LOW = [[0, 50, 1], [1, 57, 1], [2, 62, 1], [3, 57, 1], [4, 46, 1], [5, 53, 1], [6, 48, 1], [7, 55, 1], [8, 53, 1], [9, 57, 1], [10, 60, 1], [11, 57, 1], [12, 48, 1], [13, 55, 1], [14, 60, 1], [15, 55, 1]];
const eighths = (from, ...tones) => tones.map((midi, n) => [from + n / 2, midi, 0.5]);
const TURN = eighths(16, 55, 58, 62, 58);
const harp = (root, v) => [...row(theme(root), 0, v), ...row(theme(root - 12), 0, v * 0.53)];
const ANSWER = [[34, 69, 1.5], [35.5, 67, 0.5], [36, 72, 5.5], [42, 70, 1.5], [43.5, 69, 0.5], [44, 67, 3]];
const CHORDS = [[0, 4 / 3, [50, 57]], [4 / 3, 2 / 3, [46, 53]], [2, 2 / 3, [48, 55]], [8 / 3, 4 / 3, [53, 57]], [4, 4 / 3, [48, 55]], [16 / 3, 2 / 3, [55, 58]], [6, 1, [48, 55]], [7, 1, [53, 57]], [8, 1, [55, 58]], [9, 1, [48, 52]]];

export function parts() {
  const warm = along([[0, 0.1], [3, 0.24], [7, 0.3], [9, 0.16], [10, 0.05]]), sung = along([[6, 0.24], [9, 0.42], [11.4, 0.28], [12, 0.1]]);
  const low = [...row(LOW, 0, 0.36), ...row(TURN, 0, 0.28), ...row(LOW, PHRASE, 0.42), ...row(TURN, PHRASE, 0.32),
    ...row([...eighths(36, 48, 55, 60, 64, 60, 55), ...eighths(39, 41, 48, 53, 57, 53, 48), ...eighths(42, 43, 50, 55, 58, 55, 50), ...eighths(45, 48, 55, 60, 52, 55, 60)], 0, along([[12, 0.36], [16, 0.26]]))];
  return inTune({
    'loop.harp': round([...harp(74, 0.62), ...harp(74, 0.75).map((n) => ({ ...n, b: n.b + PHRASE }))], AT.loop, 16), 'loop.low.harp': round(low, AT.loop, 16),
    'loop.violins': { held: [round(row(theme(74), PHRASE, sung), AT.loop, 16), round(row([[0, 81, 18]], 0, 0.07), AT.loop, 16)] },
    'loop.farHorn': [round(row(ANSWER, 0, along([[11.3, 0.45], [12.2, 0.6], [13.8, 0.3], [14, 0.4], [15.7, 0.1]])), AT.loop, 16)],
    'loop.cellos': { held: round(chords(CHORDS, (b) => warm(b)).map((l) => l.map((n) => ({ ...n, b: n.b + PHRASE }))), AT.loop, 16) },
    'intro.low.harp': lay([...row([[0, 38, 3], [0, 50, 1], [1, 57, 1], [2, 62, 1], [3, 57, 1], [4, 65, 2], [6, 46, 1], [7, 53, 1], [8, 58, 1], [9, 48, 1], [10, 55, 1], [11, 60, 1]], 0, along([[0, 0.3], [4, 0.38]]))], AT.intro),
    'intro.violins': { held: [lay(row([[0, 81, 6], [6, 81, 7]], 0, along([[0, 0.03], [2, 0.22], [4.3, 0.05]]), { rise: 1.6 }), AT.intro)] },
    'out.low.harp': lay(row([...eighths(0, 43, 55, 58, 62, 58, 55), ...eighths(3, 48, 55, 60, 64, 60, 55), [6, 41, 3]], 0, along([[0, 0.36], [2, 0.26]])), AT.out),
    'out.farHorn': [lay(row([[0, 69, 1.5], [1.5, 67, 0.5], [2, 72, 7.5]], 0, along([[0, 0.45], [1, 0.58], [3.2, 0.1]])), AT.out)],
    'out.cellos': { held: lay(chords([[0, 1, [55, 58]], [1, 1, [48, 55]], [2, 1.2, [53, 57]]], along([[0, 0.22], [2, 0.24], [3.2, 0.02]])), AT.out) },
  });
}
/** Each: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz), tenths of a second louder still; or as whom. The film's own. */
export const DESK = {
  'loop.harp': [0, -9, 150, 32], 'loop.low.harp': [-8, -6, 60, 32], 'loop.violins': [-8, -3, 200, 32], 'loop.farHorn': [-3, -4, 120, 32], 'loop.cellos': [-13, -5, 70, 32],
  'intro.low.harp': [-7, -6, 30, 32], 'intro.violins': [-15, -3, 300, 32], 'out.low.harp': 'loop.low.harp', 'out.farHorn': 'loop.farHorn', 'out.cellos': 'loop.cellos',
};
export const NEAR = Object.fromEntries(Object.keys(DESK).map((part) => [part, { harp: 0.7, farHorn: 0.55, violins: 0.85, cellos: 1 }[part.split('.').at(-1)]]));
export const LAYERS = { intro: { from: AT.intro, bars: 5, kbit: 56 }, loop: { from: AT.loop, bars: 16, every: 16, loop: true, kbit: 56 }, out: { from: AT.out, bars: 4, kbit: 56 } };
export const LEVELS = [{ loop: 0 }];
/** Bars that what is played once takes before the beat it leads to. */
export const TOLD = { before: { intro: 4, out: 2 } };
export const LOUD = -26;
