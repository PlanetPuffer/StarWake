// The Bloom's calm piece: the flight the owner heard and loved (branch space-music, space.mjs), on that flight's own beats, cut where it
// breathes into parts that the game lays out anew. Nothing in them is rewritten, only what a flight of any length needs:
//   the bed is the flight's quiet start; it comes again after ten bars, its first low F under the last Bb as that fades, where the flight left some four bars to the air and the tick;
//   the ship's air and the tick are four bars each that run on, as the game and not the score says when the tick sinks and comes back;
//   the tune's two quiet phrases, the swell and the horn after it are apart, so that they come when something happens;
//   the near tick is left to the fights, which it leads into.
const BPM = 104;
/** Seconds at beat `b` of the flight. */
export const time = (b) => b * 60 / BPM;
export const LENGTH = 77; // s
const Bb = [8, 0, 3], F = [3, 7, 10], Gm7 = [5, 8, 0, 3], P = 64; // half steps over D; the beat the swell's tune opens on
const CHORDS = [[P, P + 10, Bb, 34], [P + 10, P + 20, F, 33], [P + 20, P + 30, Gm7, 31], [P + 30, P + 36, Bb, 29], [P + 36, P + 52, F, 29]]; // from, to, tones, lowest note
// The Bloom's tune, G F | A D | C D | D C F: [half steps over D, beats]
const TUNE = [[5, 8], [3, 2], [7, 8], [0, 2], [10, 8], [0, 2], [12, 4], [10, 2], [3, 4]];
/** The tune's notes `from` to `to` from beat `at`, its D `root`, the last one `more` beats longer: `[beat, midi, beats]`. */
function tune(at, root, from = 0, to = TUNE.length, more = 0) {
  return TUNE.slice(from, to).map(([up, long], n, notes) => [at + notes.slice(0, n).reduce((s, [, x]) => s + x, 0), root + up, long + (from + n === to - 1 ? more : 0)]);
}
const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes((((m - 2) % 12) + 12) % 12)) return m; return midi; };
/** Loudness at beat `b` along `[beat, loud]`, and notes under it, each leaning from its start to its end. */
const along = (line) => (b) => { const i = line.findIndex(([x]) => x > b); if (!i) return line[0][1]; if (i < 0) return line.at(-1)[1]; const [x0, y0] = line[i - 1], [x1, y1] = line[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
const under = (notes, line, more) => notes.map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: along(line)(b), w: along(line)(b + long), ...more }));
/** One note held from the first to the last of `line`, its loudness going through all of it. */
const held = (midi, line, more) => under(line.slice(1).map(([b], n) => [line[n][0], midi, b - line[n][0]]), line, more);
/** The chords as an inner part near `home`. */
const part = (home, line) => under(CHORDS.map(([a, z, tones]) => [a, near(tones, home), z - a]), line);
/** A pedal in octaves. `as` here and below: which of the organ's lines it was in the flight, for its chances go by that. */
const deep = (midi, line, as) => [midi, midi + 12].map((m, n) => held(m, line.map(([b, v]) => [b, v * (n ? 0.7 : 1)]), { rise: 2.5, fall: 0.9, sung: 0, as: as + n }));

const SWELL = [[P, 0.4], [P + 10, 0.5], [P + 20, 0.62], [P + 30, 0.84], [P + 36, 0.78], [P + 41, 0.46], [P + 52, 0]], OVER = [[P, 0.56], [P + 10, 0.6], [P + 20, 0.7], [P + 30, 0.84], [P + 36, 0.8], [P + 41, 0.5], [P + 52, 0]];
/** Organ and hidden voices on notes of the tune. */
const sung = (as, notes, line) => { const all = under(notes, line, { slide: 0.34, rise: 3, fall: 0.9, sung: 1, as }); return { pipes: [all], voices: [all.map((x) => ({ ...x, v: x.v * 0.9, w: x.w * 0.9 }))] }; };

/** What everybody plays: `layer.instrument`. */
export function parts() {
  const first = sung(0, tune(9, 62, 0, 2, 4), [[10, 0.48], [18, 0.58], [23, 0.22]]), second = sung(1, tune(27, 62, 2, 4, 6), [[28, 0.48], [36, 0.64], [43, 0.18]]), whole = sung(2, tune(P, 62, 0, 9, 8), OVER);
  return {
    'air.ship': [{ at: time(16), to: time(36), v: 1, soft: time(4), round: time(16) }],
    'bed.pipes': [...deep(29, [[2, 0.1], [12, 0.48], [20, 0.44], [26, 0]], 0), ...deep(34, [[24, 0.1], [34, 0.5], [46, 0]], 2)],
    'bed.cellos': { held: [held(53, [[18, 0], [33, 0.44], [39, 0.36], [47, 0]])] },
    'bed.violas': { held: [held(62, [[24, 0], [36, 0.36], [47, 0]])] },
    'tick.tick': Array.from({ length: 8 }, (_, n) => ({ at: time(16 + n * 2), v: 0.8 })),
    'first.pipes': first.pipes, 'first.voices': first.voices, 'second.pipes': second.pipes, 'second.voices': second.voices,
    'swell.tune.pipes': whole.pipes, 'swell.voices': whole.voices,
    'swell.tune.cellos': { held: [under(tune(P + 10, 50, 2, 9, 8), SWELL, { slide: 0.28 })] },
    // the recorded violins lie an eighth of a half step low
    'swell.tune.violins': { held: [under(tune(P + 20, 74.12, 4, 9, 8), [[P + 20, 0.3], [P + 30, 0.74], [P + 36, 0.7], [P + 41, 0.4], [P + 50, 0]], { slide: 0.28 })] },
    'swell.pipes': [53, 57, 62, 65].flatMap((home, k) => CHORDS.map(([a, z, tones]) => under([[a - 0.6, near(tones, home), z - a + 0.6]], SWELL.map(([x, v]) => [x, v * (k === 3 ? 0.7 : 1)]), { rise: 1.3, fall: 0.5, sung: 0.3 }))),
    'swell.deep.pipes': [
      ...deep(29, [[54, 0.02], [64, 0.42]], 4),
      ...[...CHORDS.slice(0, 3), [P + 30, P + 52, F, 29]].flatMap(([a, z, , low], k) => [low, low + 12].map((m, n) => under([[a - 0.3, m, z - a + 0.3]], SWELL.map(([x, v]) => [x, v * (n ? 0.7 : 1)]), { rise: 0.8, fall: 0.45, sung: 0, as: 6 + k * 2 + n })))],
    'swell.cellos': { held: [held(46, [[50, 0], [64, 0.4]]), held(53, [[46, 0], [64, 0.42]]), part(46, SWELL), part(53, SWELL)] },
    'swell.violas': { held: [held(58, [[52, 0], [64, 0.38]]), held(65, [[56, 0], [64, 0.36]]), part(58, SWELL), part(62, SWELL)] },
    'swell.violins': { held: [part(70, [[P, 0.1], [P + 20, 0.5], [P + 30, 0.8], [P + 41, 0.4], [P + 52, 0]]), held(77, [[P + 30, 0.3], [P + 38, 0.5], [P + 46, 0.34], [P + 58, 0]])] },
    'horn.farHorn': [under([[110, 62, 3], [113, 60, 1.5], [114.5, 53, 6.5]], [[110, 0.5], [113, 0.62], [121, 0.28]], { slide: 0.16 })],
  };
}
// Each: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz), and how many
// tenths of a second that stretch is, if not 40; or whose loudness it shares, the
// same player in another part.
export const DESK = {
  'air.ship': [-26, -20, 0], 'tick.tick': [-38, 2, 500, 28],
  'swell.tune.pipes': [-6, -5, 120], 'swell.voices': [-18, -1, 150], 'swell.tune.cellos': [-10, -6, 80], 'swell.tune.violins': [-13, -4, 250],
  'swell.pipes': [-13, -6, 110], 'swell.deep.pipes': [-10, -13, 26], 'swell.cellos': [-13, -6, 70], 'swell.violas': [-14, -6, 130], 'swell.violins': [-17, -4, 250], 'horn.farHorn': [-17, 0, 120],
  'first.pipes': 'swell.tune.pipes', 'second.pipes': 'swell.tune.pipes', 'first.voices': 'swell.voices', 'second.voices': 'swell.voices',
  'bed.pipes': 'swell.deep.pipes', 'bed.cellos': 'swell.cellos', 'bed.violas': 'swell.violas',
};
/** What a part was called in the flight: its echoes go by its name, and are the flight's own. */
export const WAS = {
  'swell.pipes': 'church.pipes', 'swell.tune.pipes': 'tune.pipes', 'first.pipes': 'tune.pipes', 'second.pipes': 'tune.pipes', 'swell.voices': 'hidden.voices', 'first.voices': 'hidden.voices', 'second.voices': 'hidden.voices',
  'swell.tune.cellos': 'tune.cellos', 'swell.tune.violins': 'tune.violins', 'swell.deep.pipes': 'deep.pipes', 'bed.pipes': 'deep.pipes', 'bed.cellos': 'strings.cellos', 'bed.violas': 'strings.violas',
  'swell.cellos': 'strings.cellos', 'swell.violas': 'strings.violas', 'swell.violins': 'strings.violins',
};
/** The layers: the flight's bar they are cut from, bars with what rings after, bars after which they come again, samples a second. */
export const LAYERS = {
  air: { from: 4, bars: 5, every: 4 }, bed: { from: 0, bars: 14, every: 10 }, tick: { from: 4, bars: 5, every: 4, rate: 48000 }, first: { from: 2, bars: 7 }, second: { from: 6, bars: 7 }, swell: { from: 11, bars: 22 }, horn: { from: 27, bars: 6 },
};
/** What the flight's last stage is set by, and how loud that was there (LUFS). */
export const FULL = 'swell', LOUD = -17.8, ONCE = -16;
