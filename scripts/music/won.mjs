// The run is won: the title's theme whole, once, for the full orchestra, twelve bars: horns over the low strings, then everyone, an octave up, and F major held,
// of which the violins' A stays: the title's small start has the same A, and sinks out of it.
import { along } from './calm.mjs';
import { chords, inTune, lay, row, theme } from './frame.mjs';

export const LENGTH = 42; // s
const AT = 1, AGAIN = 16 / 3, HELD = 28 / 3; // bars
// Under the theme, [beat, beats, low, three voices].
const UNDER = [[0, 4, 38, [50, 57, 65]], [4, 2, 34, [53, 58, 62]], [6, 2, 36, [52, 55, 60]], [8, 4, 41, [53, 57, 60]], [12, 4, 36, [52, 55, 60]]];
const CHORDS = [...UNDER, ...UNDER.slice(0, 4).map(([b, long, ...x]) => [b + 16, long, ...x]), [28, 9, 41, [53, 57, 60]]].map(([b, long, low, tones]) => [b / 3, long / 3, [low, ...tones]]);

export function parts() {
  const grows = along([[0, 0.5], [4, 0.62], [5.3, 0.8], [8, 0.95], [9.4, 1], [12.3, 0.12]]), voices = chords(CHORDS, grows).map((l) => lay(l, AT));
  const all = (root) => row([...theme(root).slice(0, -1), [12, root + 3, 9]], AGAIN, grows), first = (root) => row(theme(root), 0, grows).map((n) => ({ ...n, long: n.long - 0.02 }));
  const hit = (b, v) => [{ b, v, kind: 'great' }, { b: b + 0.01, v: v * 0.8, kind: 'war' }], rolls = Array.from({ length: 8 }, (_, n) => ({ b: AGAIN - 0.66 + n / 12, v: 0.25 + n * 0.08, kind: 'war' }));
  return inTune({
    'whole.horns': [0, 1, 2].map(() => lay([...first(62), ...all(62)], AT)), 'whole.violins': { held: [lay(all(74), AT), lay(row([[28, 81, 10.5]], 0, along([[9, 0.6], [11, 0.5], [12.8, 0.15]])), AT)] },
    'whole.trombones': [1, 2, 3].map((k) => voices[k].filter((n) => n.at > (AT + AGAIN - 0.1) * 30 / 13)), 'whole.tubas': [voices[0].map((n) => ({ ...n, midi: n.midi < 36 ? n.midi : n.midi - 12 }))],
    'whole.cellos': { held: [voices[0], voices[1]] }, 'whole.violas': { held: [voices[2], voices[3]] }, 'whole.harp': lay(CHORDS.flatMap(([b, , tones]) => [...tones, tones[1] + 12].map((midi, n) => ({ b: b + n / 24, midi, v: 0.5 }))), AT),
    'whole.drums': lay([...hit(0, 0.5), ...rolls, ...hit(AGAIN, 0.9), ...hit(AGAIN + 4 / 3, 0.6), ...hit(AGAIN + 8 / 3, 0.75), ...hit(HELD, 1)].sort((a, b) => a.b - b.b), AT),
    'whole.metal': lay([{ b: AGAIN, v: 0.8, kind: 'gong' }, { b: HELD, v: 1, kind: 'gong' }], AT).concat([[AGAIN, 0.5], [HELD, 0.8]].map(([b, v]) => ({ at: (AT + b) * 30 / 13 - 1.8, v, kind: 'swell', long: 1.8 }))).sort((a, b) => a.at - b.at),
  });
}
export const DESK = {
  'whole.horns': [-1, -7, 110, 23], 'whole.violins': [-5, -7, 200, 23], 'whole.trombones': [-8, -9, 90, 23], 'whole.tubas': [-12, -11, 30, 23], 'whole.cellos': [-9, -8, 45, 23], 'whole.violas': [-10, -7, 120, 23],
  'whole.harp': [-14, -7, 60, 23], 'whole.drums': [-9, -11, 30, 10], 'whole.metal': [-13, -8, 180, 10],
};
export const NEAR = Object.fromEntries(Object.keys(DESK).map((part) => [part, { horns: 0.8, violins: 0.85, trombones: 0.85, tubas: 0.85, cellos: 1, violas: 0.85, harp: 0.7, drums: 0.95, metal: 0.6 }[part.split('.').at(-1)]]));
export const LAYERS = { whole: { from: AT, bars: 14, rate: 48000, kbit: 64 } };
export const LEVELS = [{ whole: 0 }];
/** The bar on which the title's intro may start under it. */
export const TOLD = { before: { whole: 12 } };
export const LOUD = -18;
