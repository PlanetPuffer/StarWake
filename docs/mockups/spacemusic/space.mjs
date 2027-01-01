// Calm space, built on the Bloom's own tune: a soft organ, strings that come so slowly that one only finds them there, one
// small tick, and real quiet. Written as one flight, in the battle's beats (104 a minute), so that the battle's loops can
// take over on a bar; the tune itself goes at half of that, in bars of five, with its long notes a beat longer.
//   cd docs/mockups/musicscale ; S=../spacemusic/space.mjs
//   node render.mjs <stems> --notes <notes> --score $S ; node mix.mjs <stems> calm.wav --only calm --score $S ; then flight.mjs
import { BLOOM, semis } from '../musicscale/candidates.mjs';
import { hand } from '../musicscale/hand.mjs';
import * as players from './players.mjs';

export { players };
export const BPM = 104, LENGTH = 102; // s
/** Seconds at beat `b`. */
export const time = (b) => b * 60 / BPM;
/** Where the flight changes, in beats: the planet comes, the tune opens, the planet is behind, enemies, the battle, its blow. */
export const AT = { quiet: 0, planet: 60, tune: 64, past: 104, enemies: 128, battle: 140, blow: 168 };
const Bb = [8, 0, 3], F = [3, 7, 10], Gm7 = [5, 8, 0, 3], P = AT.tune;
export const CHORDS = [[P, Bb, -4, 'Bb'], [P + 10, F, -5, 'F/A'], [P + 20, Gm7, -7, 'Gm7'], [P + 30, Bb, -9, 'Bb/F'], [P + 36, F, -9, 'F'], [P + 52, F, -9, 'end']];
const { spans, near } = hand(time, CHORDS, P + 52);

const LONG = [8, 2, 8, 2, 8, 2, 4, 2, 4]; // the tune's notes in battle beats
/** The tune's notes `from` to `to` from beat `at`, its D `root`; the last one `more` beats longer: `[beat, midi, beats]`. */
function tune(at, root, from = 0, to = LONG.length, more = 0) {
  return LONG.slice(from, to).map((long, n) => [at + LONG.slice(from, from + n).reduce((s, x) => s + x, 0), root + semis(BLOOM[from + n][1]), long + (from + n === to - 1 ? more : 0)]);
}
/** Loudness at beat `b` along `[beat, loud]`, and notes under it, each leaning from its start to its end. */
const along = (line) => (b) => { const i = Math.max(1, line.findIndex(([x]) => x >= b)), [x0, y0] = line[i < 1 ? 1 : i - 1], [x1, y1] = line[i] ?? line.at(-1); return b >= line.at(-1)[0] ? line.at(-1)[1] : y0 + (y1 - y0) * Math.max(0, (b - x0) / (x1 - x0)); };
const under = (notes, line, more = {}) => notes.map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: along(line)(b), w: along(line)(b + long), ...more }));
/** One note held from the first to the last of `line`, its loudness going through all of it. */
const held = (midi, line, more) => under(line.slice(1).map(([b], n) => [line[n][0], midi, b - line[n][0]]), line, more);
/** The chords as an inner part near `home`. */
const part = (home, line, more) => under(spans(P, P + 52).map(([a, b, [, tones]]) => [a, near(tones, home), b - a]), line, more);

/** What everybody plays: `group.instrument`. */
export function parts() {
  const swell = [[P, 0.4], [P + 10, 0.5], [P + 20, 0.62], [P + 30, 0.84], [P + 36, 0.78], [P + 41, 0.46], [P + 52, 0]], over = [[P, 0.56], [P + 10, 0.6], [P + 20, 0.7], [P + 30, 0.84], [P + 36, 0.8], [P + 41, 0.5], [P + 52, 0]];
  const first = tune(9, 62, 0, 2, 4), second = tune(27, 62, 2, 4, 6), whole = tune(P, 62, 0, 9, 8);
  const lines = [[first, [[10, 0.48], [18, 0.58], [23, 0.22]]], [second, [[28, 0.48], [36, 0.64], [43, 0.18]]], [whole, over]], singing = lines.map(([notes, line]) => under(notes, line, { slide: 0.34, rise: 3, fall: 0.9, sung: 1 }));
  const deep = (midi, line) => [midi, midi + 12].map((m, n) => held(m, line.map(([b, v]) => [b, v * (n ? 0.7 : 1)]), { rise: 2.5, fall: 0.9, sung: 0 }));
  const ticks = (from, to, line) => Array.from({ length: (to - from) / 2 }, (_, n) => from + n * 2).map((b) => ({ at: time(b), v: along(line)(b) })).filter(({ v }) => v > 0.02);
  return {
    'ship.ship': [{ at: 0, to: time(AT.battle + 2), v: 1, soft: 3 }],
    'far.tick': ticks(4, AT.battle, [[4, 0.3], [12, 0.8], [36, 0.8], [46, 0.35], [54, 0.3], [66, 0], [106, 0], [118, 0.7], [126, 1], [AT.battle, 0.5]]),
    'near.tick': ticks(AT.past + 16, AT.battle, [[AT.past + 16, 0.03], [AT.enemies, 0.25], [AT.battle, 1]]),
    'tune.pipes': singing,
    'hidden.voices': singing.map((line) => line.map((n) => ({ ...n, v: n.v * 0.9, w: n.w * 0.9 }))),
    'tune.cellos': { held: [under(tune(P + 10, 50, 2, 9, 8), swell, { slide: 0.28 })] },
    // the recorded violins lie an eighth of a half step low
    'tune.violins': { held: [under(tune(P + 20, 74.12, 4, 9, 8), [[P + 20, 0.3], [P + 30, 0.74], [P + 36, 0.7], [P + 41, 0.4], [P + 50, 0]], { slide: 0.28 })] },
    'church.pipes': [53, 57, 62, 65].flatMap((home, k) => spans(P, P + 52).slice(0, 5).map(([a, b, [, tones]]) => under([[a - 0.6, near(tones, home), b - a + 0.6]], swell.map(([x, v]) => [x, v * (k === 3 ? 0.7 : 1)]), { rise: 1.3, fall: 0.5, sung: 0.3 }))),
    'deep.pipes': [
      ...deep(29, [[2, 0.1], [12, 0.48], [20, 0.44], [26, 0]]), ...deep(34, [[24, 0.1], [34, 0.5], [46, 0]]), ...deep(29, [[54, 0.02], [64, 0.42]]),
      ...[[P, 34, 10], [P + 10, 33, 10], [P + 20, 31, 10], [P + 30, 29, 22]].flatMap(([b, midi, long]) => [midi, midi + 12].map((m, n) => under([[b - 0.3, m, long + 0.3]], swell.map(([x, v]) => [x, v * (n ? 0.7 : 1)]), { rise: 0.8, fall: 0.45, sung: 0 })))],
    'strings.cellos': { held: [held(53, [[18, 0], [33, 0.44], [39, 0.36], [47, 0]]), held(46, [[50, 0], [64, 0.4]]), held(53, [[46, 0], [64, 0.42]]), part(46, swell), part(53, swell)] },
    'strings.violas': { held: [held(62, [[24, 0], [36, 0.36], [47, 0]]), held(58, [[52, 0], [64, 0.38]]), held(65, [[56, 0], [64, 0.36]]), part(58, swell), part(62, swell)] },
    'strings.violins': { held: [part(70, [[P, 0.1], [P + 20, 0.5], [P + 30, 0.8], [P + 41, 0.4], [P + 52, 0]]), held(77, [[P + 30, 0.3], [P + 38, 0.5], [P + 46, 0.34], [P + 58, 0]])] },
    'horn.farHorn': [under([[110, 62, 3], [113, 60, 1.5], [114.5, 53, 6.5]], [[110, 0.5], [113, 0.62], [121, 0.28]], { slide: 0.16 })],
  };
}
// As in mix.mjs: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz).
export const DESK = {
  'ship.ship': [-26, -20, 0], 'far.tick': [-36, 2, 500], 'near.tick': [-29, -9, 500], 'tune.pipes': [-6, -5, 120], 'hidden.voices': [-18, -1, 150], 'tune.cellos': [-10, -6, 80], 'tune.violins': [-13, -4, 250],
  'church.pipes': [-13, -6, 110], 'deep.pipes': [-10, -13, 26], 'strings.cellos': [-13, -6, 70], 'strings.violas': [-14, -6, 130], 'strings.violins': [-17, -4, 250], 'horn.farHorn': [-17, 0, 120],
};
const all = Object.keys(DESK);
export const GROUPS = { calm: all, lead: all.filter((k) => /^(tune|hidden|horn)/.test(k)), rest: all.filter((k) => !/^(tune|hidden|horn)/.test(k)), ...Object.fromEntries(all.map((k) => [k, [k]])) };
