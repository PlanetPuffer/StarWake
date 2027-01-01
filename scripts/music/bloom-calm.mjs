// The Bloom's calm piece, as rounds and turns: what ../../docs/superpowers/specs/2027-01-01-music-design.md asks of the sample the owner
// heard. Its tune goes over ten bars of four; bed, tick and swell are that round, the tune's turns are played once each and may end
// late. All share the round's chords, so any of them fits any other.
const BPM = 104, LEAD = 8; // beats written before the round's first, for what creeps in ahead of it
export const BEATS = 40, BAR = 4;
/** Seconds into a stem at beat `b` of the round. */
export const time = (b) => (b + LEAD) * 60 / BPM;
export const LENGTH = Math.ceil(time(68)); // s
const Bb = [8, 0, 3], F = [3, 7, 10], Gm7 = [5, 8, 0, 3]; // half steps over D
const ROUND = [[0, 10, Bb, 34], [10, 20, F, 33], [20, 30, Gm7, 31], [30, 36, Bb, 29], [36, 40, F, 29]]; // from, to, tones, lowest note
// The Bloom's tune, G F | A D | C D | D C F: [half steps over D, beats]
const TUNE = [[5, 8], [3, 2], [7, 8], [0, 2], [10, 8], [0, 2], [12, 4], [10, 2], [3, 4]];
const START = TUNE.map((_, n) => TUNE.slice(0, n).reduce((s, [, long]) => s + long, 0));
/** The tune's notes `from` to `to`, its D `root`, the last one `more` beats longer: `[beat, midi, beats]`. */
const tune = (root, from = 0, to = TUNE.length, more = 0) => TUNE.slice(from, to).map(([up, long], n) => [START[from + n], root + up, long + (from + n === to - 1 ? more : 0)]);
const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes((((m - 2) % 12) + 12) % 12)) return m; return midi; };
/** Loudness at beat `b` along `[beat, loud]`. */
const along = (line) => (b) => { const i = line.findIndex(([x]) => x > b); if (!i) return line[0][1]; if (i < 0) return line.at(-1)[1]; const [x0, y0] = line[i - 1], [x1, y1] = line[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
const under = (notes, line, more) => notes.map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: along(line)(b), w: along(line)(b + long), ...more }));
const held = (midi, line, more) => under(line.slice(1).map(([b], n) => [line[n][0], midi, b - line[n][0]]), line, more);
/** An inner part near `home` that creeps in before the round and sinks over its end, so that it breathes where the round meets itself. */
const part = (home, line) => under([[-3, near(F, home), 3], ...ROUND.map(([a, z, tones]) => [a, near(tones, home), z - a]), [40, near(Bb, home), 3]], line).map((x, n) => (n ? x : { ...x, rise: 2.4 }));
const pedals = (line, rise) => ROUND.flatMap(([a, z, , low]) => [low, low + 12].map((midi, n) => under([[a - 0.3, midi, z - a + 0.3]], line.map(([b, v]) => [b, v * (n ? 0.7 : 1)]), { rise, fall: 0.5, sung: 0 })));

const ARCH = [[-3, 0], [1, 0.46], [10, 0.5], [20, 0.62], [30, 0.84], [36, 0.76], [40, 0.4], [43, 0]], ORGAN = [[0, 0.5], [10, 0.52], [20, 0.62], [30, 0.84], [36, 0.76], [40, 0.5]];
/** The turns: which notes, how much longer the last is, the bar of the round it starts in, and its bars with what rings after. */
export const TURNS = { whole: [0, 9, 8, 0, 14], first: [0, 4, 6, 0, 8], second: [4, 9, 8, 5, 9], last: [6, 9, 8, 7, 7] };
/** A turn's loudness: from soft to its middle and back. */
const sings = ([from, to, more], top) => { const a = START[from], z = START[to - 1] + TUNE[to - 1][1] + more; return [[a, 0.5], [a + (z - a) * 0.6, top], [z, 0.2]]; };

/** What everybody plays: `layer.instrument`. */
export function parts() {
  const turns = Object.entries(TURNS).flatMap(([name, turn]) => {
    const line = under(tune(62, ...turn), sings(turn, name === 'whole' ? 0.84 : 0.64), { slide: 0.34, rise: 3, fall: 0.9, sung: 1 });
    return [[`${name}.pipes`, [line]], [`${name}.voices`, [line.map((x) => ({ ...x, v: x.v * 0.9, w: x.w * 0.9 }))]]];
  });
  return {
    'bed.ship': [{ at: 0, to: LENGTH, v: 1, soft: 0.01 }],
    'bed.pipes': pedals([[0, 0.42], [20, 0.5], [40, 0.42]], 1.6),
    'bed.cellos': { held: [part(53, [[-3, 0], [6, 0.34], [20, 0.44], [34, 0.36], [43, 0]])] },
    'bed.violas': { held: [part(62, [[-3, 0], [9, 0.24], [24, 0.36], [36, 0.24], [43, 0]])] },
    'tick.tick': Array.from({ length: BEATS / 2 }, (_, n) => ({ at: time(n * 2), v: 0.8 })),
    ...Object.fromEntries(turns),
    'swell.pipes': [53, 57, 62, 65].flatMap((home, k) => ROUND.map(([a, z, tones]) => under([[a - 0.6, near(tones, home), z - a + 0.6]], ORGAN.map(([b, v]) => [b, v * (k === 3 ? 0.7 : 1)]), { rise: 1.3, fall: 0.5, sung: 0.3 }))),
    'swell.deep.pipes': pedals(ORGAN, 0.8),
    'swell.cellos': { held: [part(46, ARCH), part(53, ARCH)] },
    'swell.violas': { held: [part(58, ARCH), part(65, ARCH)] },
    'swell.tune.cellos': { held: [under(tune(50, 2, 9, 3), ARCH, { slide: 0.28 })] },
    // the recorded violins lie an eighth of a half step low
    'swell.tune.violins': { held: [under(tune(74.12, 4, 9, 3), [[20, 0.3], [30, 0.74], [36, 0.66], [43, 0]], { slide: 0.28 })] },
  };
}
// Each: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz), how much comes straight.
export const DESK = {
  'bed.ship': [-26, -20, 0, 1], 'bed.pipes': [-15, -13, 26, 1], 'bed.cellos': [-19, -6, 70, 1], 'bed.violas': [-20, -6, 130, 0.85], 'tick.tick': [-36, 2, 500, 1],
  'whole.pipes': [-6, -5, 120, 1], 'whole.voices': [-18, -1, 150, 0.4], 'first.pipes': [-8, -5, 120, 1], 'first.voices': [-20, -1, 150, 0.4],
  'second.pipes': [-8, -5, 120, 1], 'second.voices': [-20, -1, 150, 0.4], 'last.pipes': [-8, -5, 120, 1], 'last.voices': [-20, -1, 150, 0.4],
  'swell.pipes': [-13, -6, 110, 1], 'swell.deep.pipes': [-10, -13, 26, 1], 'swell.cellos': [-13, -6, 70, 1], 'swell.violas': [-14, -6, 130, 0.85], 'swell.tune.cellos': [-10, -6, 80, 1], 'swell.tune.violins': [-13, -4, 250, 0.85],
};
/** The layers: bars, the bar of the round they start in, played once or round and round, samples a second. */
export const LAYERS = {
  bed: { bars: 10, at: 0, rate: 24000 }, tick: { bars: 10, at: 0, rate: 48000 }, swell: { bars: 10, at: 0, rate: 24000 },
  ...Object.fromEntries(Object.entries(TURNS).map(([name, [, , , at, bars]]) => [name, { bars, at, once: true, rate: 24000 }])),
};
/** What sounds together at its loudest, and how loud that is made (LUFS). */
export const FULL = ['bed', 'tick', 'whole', 'swell'], LOUD = -18.5;
