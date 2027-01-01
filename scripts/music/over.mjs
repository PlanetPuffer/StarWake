// The run is over: one note stays, and out of it a piano alone. The run film's notes; its tune set a bar to two beats, as the calm piano piece has it, which is slow and sad.
//   note, a round of one bar: the violins' high D, which lies unpacked at all times and fits every chord of a fight in D minor;
//   alone, a round of thirty-two: the tune over a thin left hand, four bars that only ring, the tune that reaches further, and four more;
//   out, two bars into the hangar: the tune's last steps down to its F, now at the hangar's pace, with the cellos and the machine coming back.
import { along } from './calm.mjs';
import { ALONE, HOME, LEFT, chords, lay, round, row } from './frame.mjs';

export const LENGTH = 122; // s
const AT = { note: 5, alone: 11, out: 48 }, two = { each: 2 };
/** Two beats a bar: each of the tune's bars of three takes one and a half. */
const left = (at, v, from = 0) => LEFT.slice(from).flatMap((tones, n) => tones.slice(0, 2).map((midi, k) => ({ b: at + (n + from) * 1.5 + k * 0.75, long: 1.48 - k * 0.75, midi, v: v * (k ? 0.9 : 1) })));
const right = (tune, at, v) => row(tune, at, v, two).map((n, k) => ({ ...n, long: Math.max(n.long + 0.05, Math.ceil((n.b - at + 0.1) / 1.5) * 1.5 - (n.b - at)), v: n.v * (tune[k][0] % 3 ? 0.88 : 1) }));
const RINGS = [[12, 38, 2], [12.5, 57, 2], [13, 65, 3], [14, 34, 2], [14.5, 53, 2], [15, 62, 1]];

export function parts() {
  const rings = (at) => RINGS.map(([b, midi, long]) => ({ b: at + b, long, midi, v: 0.2 }));
  return {
    'note.violins': { held: [round([{ b: -4, long: 7, midi: 86, v: 0.5 }], AT.note, 1).slice(0, 1), round([{ b: -4, long: 7, midi: 74, v: 0.4 }], AT.note, 1).slice(0, 1)] },
    'alone.felt': round([...right(ALONE, 0, along([[0, 0.44], [6, 0.5], [12, 0.4]])), ...right(HOME, 16, along([[16, 0.46], [24, 0.54], [28, 0.38]]))], AT.alone, 32),
    // the tune's first bars are alone; the left hand comes to it on the third
    'alone.left.felt': round([...left(0, 0.3, 2), ...rings(0), ...left(16, 0.3), ...rings(16)].sort((a, b) => a.b - b.b), AT.alone, 32),
    'out.felt': lay(row([[0, 72, 1], [1, 69, 1], [2, 67, 1], [3, 65, 3.2]], 0, 0.5).map((n) => ({ ...n, long: n.long + 0.05 })), AT.out), 'out.left.felt': lay([6, 7].flatMap((bar, n) => LEFT[bar].map((midi, k) => ({ b: n + k / 3, long: 0.99 - k / 3, midi, v: 0.36 }))), AT.out),
    'out.cellos': { held: lay(chords([[0, 1, [52, 48]], [1, 1, [50, 45]], [2, 0.8, [53, 48]]], along([[0, 0.06], [2, 0.36], [2.8, 0.1]])), AT.out) },
    'out.pulse': lay(Array.from({ length: 6 }, (_, n) => ({ b: n / 3, long: 0.2, midi: 29, v: 0.12 + 0.09 * n, open: 200 + 16 * n })), AT.out),
  };
}
export const DESK = {
  'note.violins': [-11, -3, 300, 20], 'alone.felt': [0, -12, 0, 32], 'alone.left.felt': [-9, -13, 30, 32], 'out.felt': [0, -14, 0, 15], 'out.left.felt': [-10, -17, 45, 15], 'out.cellos': [-12, -6, 62, 15], 'out.pulse': [-14, -14, 30, 10],
};
export const NEAR = { 'note.violins': 0.4, 'out.cellos': 1, 'out.pulse': 1.2 };
export const LAYERS = { note: { from: AT.note, bars: 1, every: 1, loop: true, mono: true, kbit: 40 }, alone: { from: AT.alone, bars: 32, every: 32, loop: true, kbit: 48 }, out: { from: AT.out, bars: 3, kbit: 48 } };
export const LEVELS = [{ alone: 0 }];
export const TOLD = { before: { out: 2 } };
export const LOUD = -25;
