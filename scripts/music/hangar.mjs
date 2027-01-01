// The hangar: the run film's piano and cellos over a machine's slow pulse, in F. People stay for minutes, so its forty bars take turns, eight each: the piano's tune;
// the cellos' answer, the same tune low; only warm strings and a few high notes; the piano again, which comes home above; and a rest before it all comes again.
//   machine, its own round of eight, so that it can stop, or run on alone;
//   lead, two bars into the launch: the pulse runs up, one a beat, two, four, and the strings draw up over their low D;
//   out, two bars into the title: the piano's last chord rings and the cellos sink.
import { along } from './calm.mjs';
import { ALONE, HOME, LEFT, WARM, chords, inTune, lay, round, row } from './frame.mjs';

export const LENGTH = 142; // s
const AT = { music: 5, lead: 49, out: 55 }, PART = 8;
const left = (at, v, thin) => LEFT.flatMap((tones, n) => tones.slice(0, thin ? 2 : 3).map((midi, k) => ({ b: at + n + k * (thin ? 1 / 2 : 1 / 3), long: 1 - k * (thin ? 1 / 2 : 1 / 3) - 0.01, midi, v: v * (k ? 0.95 : 1) })));
/** The right hand: each note rings to the end of its bar at the least. */
const right = (tune, at, v, w) => row(tune, at, along([[at, v], [at + PART, w]])).map((n, k) => ({ ...n, long: Math.max(n.long + 0.03, Math.ceil(n.b + 0.17) - n.b), v: n.v * (tune[k][0] % 3 ? 0.88 : 1) }));
const warm = (at, line) => chords(WARM.map((tones, n) => [at + n, 1, tones]), line);
const lines = (...parts) => parts[0].map((_, k) => parts.flatMap((p) => p[k] ?? []));
/** The machine: `[beat, v, open]`, each as long as `long` beats. */
const machine = (hits, midi, long) => hits.map(([beat, v, open]) => ({ b: beat / 3, long: long(beat) / 3, midi, v, open }));
const beats = (n, each = 1, from = 0) => Array.from({ length: n }, (_, k) => from + k * each);

export function parts() {
  const near = along([[0, 0.3], [5, 0.42], [8, 0.36], [16, 0.34], [20, 0.42], [24, 0.3], [29, 0.46], [32, 0.4], [36, 0.3], [40, 0.3]]), sings = along([[8, 0.5], [11, 0.66], [13.6, 0.72], [16.2, 0.3]]);
  const far = [[16.67, 77, 4], [18.67, 74, 4], [20.67, 72, 4], [22.33, 69, 5], [33.67, 72, 4], [35.67, 74, 4], [37.67, 69, 5]].map(([b, midi, long]) => ({ b, long: long / 3, midi, v: 0.34 }));
  const run = [...beats(3).map((b) => [b, 0.45 + b * 0.04, 330 + b * 30]), ...beats(2, 0.5, 3).map((b) => [b, 0.6, 450]), ...beats(8, 0.25, 4).map((b) => [b, 0.55 + (b - 4) * 0.2, 500 + (b - 4) * 400])];
  return inTune({
    'music.felt': round([...right(ALONE, 0, 0.52, 0.58), ...right(HOME, 24, 0.55, 0.62), ...far].sort((a, b) => a.b - b.b), AT.music, 40),
    'music.left.felt': round([...left(0, 0.4), ...left(8, 0.33, true), ...left(16, 0.26, true), ...left(24, 0.4), ...left(32, 0.26, true)], AT.music, 40),
    'music.cellos': { held: lines(round(warm(0, near), AT.music, 40), round(warm(8, near), AT.music, 40), round(warm(16, near), AT.music, 40), round(warm(24, near), AT.music, 40), round(warm(32, near), AT.music, 40)).map((l) => l.sort((a, b) => a.at - b.at)) },
    'music.tune.cellos': { held: [round(row(ALONE, 8, sings, { up: -12, slide: 0.16 }), AT.music, 40)] },
    'music.violas': { held: [round(WARM.flatMap((tones, n) => [18, 26].map((at) => ({ b: at + n, long: 1, midi: tones[2], v: 0.22 + 0.03 * n, w: 0.25 + 0.03 * n }))).filter(({ b }) => b < 24 || (b >= 26 && b < 32)).map((n) => ({ ...n, midi: WARM[Math.floor(n.b) % 8][2] })).sort((a, b) => a.b - b.b), AT.music, 40)] },
    'machine.pulse': round(machine(beats(24).map((b) => [b, b % 3 ? 0.5 : 0.6, 280 + 50 * Math.sin(b / 24 * 2 * Math.PI)]), 29, () => 0.6), AT.music, 8),
    'lead.pulse': lay(machine(run, 26, (b) => (b < 3 ? 0.6 : b < 4 ? 0.3 : 0.15)), AT.lead),
    'lead.felt': lay([{ b: 0, long: 2, midi: 38, v: 0.4 }, { b: 1 / 3, long: 1.6, midi: 45, v: 0.3 }, { b: 0, long: 1.5, midi: 74, v: 0.4 }], AT.lead),
    'lead.cellos': { held: lay(chords([[0, 2.04, [50, 45]]], along([[0, 0.34], [2, 0.8]])), AT.lead) }, 'lead.violas': { held: lay([row([[0, 57, 6.1]], 0, along([[0, 0.3], [2, 0.85]]))], AT.lead) },
    'lead.metal': lay([{ b: 2 - 2.2 * 13 / 30, v: 0.6, kind: 'swell', long: undefined }], AT.lead).map((n) => ({ ...n, long: 2.2 })),
    'out.felt': lay([[0, 29, 6], [1, 41, 5], [2, 48, 4], [0, 77, 6], [0, 65, 6], [3, 69, 5]].map(([b, midi, long], k) => ({ b: b / 3, long: long / 3 + 0.8, midi, v: k < 3 ? 0.32 : 0.38 })), AT.out),
    'out.cellos': { held: lay(chords([[0, 2.8, [53, 48]]], along([[0, 0.34], [2.8, 0.02]])), AT.out) },
  });
}
/** As title.mjs has it. */
export const DESK = {
  'music.felt': [0, -17, 0, 32], 'music.left.felt': [-10, -19, 45, 32], 'music.cellos': [-12, -6, 62, 32], 'music.tune.cellos': [-5, -7, 62, 32], 'music.violas': [-15, -5, 150, 32], 'machine.pulse': [-13, -14, 30, 32],
  'lead.pulse': [-6, -14, 30, 10], 'lead.felt': [-6, -17, 30, 20], 'lead.cellos': [-9, -6, 62, 20], 'lead.violas': [-11, -5, 150, 20], 'lead.metal': [-8, -8, 200, 10], 'out.felt': [-3, -15, 30, 32], 'out.cellos': [-14, -6, 62, 32],
};
export const NEAR = Object.fromEntries(Object.keys(DESK).map((part) => [part, { pulse: 1.2, violas: 0.85, metal: 0.6, cellos: 1 }[part.split('.').at(-1)]]).filter(([, dry]) => dry));
export const LAYERS = {
  music: { from: AT.music, bars: 40, every: 40, loop: true, kbit: 56 }, machine: { from: AT.music, bars: 8, every: 8, loop: true, mono: true, kbit: 24 },
  lead: { from: AT.lead, bars: 3, kbit: 56 }, out: { from: AT.out, bars: 4, kbit: 56 },
};
export const LEVELS = [{ music: 0, machine: 0 }];
export const TOLD = { levels: LEVELS, before: { lead: 2, out: 2 } };
export const LOUD = -25.5;
