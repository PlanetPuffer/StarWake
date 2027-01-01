// Calm space, the fourth piece: the tune of the piano and the cellos (style C of ../themestyles) at little more than half its speed, its
// notes single and far apart over bare fifths, each left to ring. No beat but a low note and a breath of cellos every two bars. The cellos
// take the tune whole; all opens where its second call falls, on a long C over A minor, and is least where the tune is highest. They stop a
// note short, and the piano has it. A round is 26 bars, 60 s, made and laid on itself as space2.mjs is.
import { ALONE, ALONE_HOME } from '../themestyles/tunes.mjs';
import { creep, hands, held, time, trimmer, under } from './calm.mjs';
import * as players from './players4.mjs';

export { players, time };
export const BARS = 26, LENGTH = 80, AT = { piano: [2, 5.5, 9], cellos: 12, opens: 16.5, last: 22.5 }; // bars; s
export const NEAR = { 'tune.felt': 0.5, 'tick.felt': 0.4, 'tick.cellos': 0.7 };
const CHORDS = [[2, 26, [50, 57, 62, 69]], [5.5, 34, [53, 58, 62, 65]], [9, 36, [48, 55, 60, 62]], [11, 33, [52, 57, 60, 64]], [12, 34, [53, 57, 62, 65]], [15, 31, [50, 55, 58, 62]], [16.5, 33, [52, 57, 60, 64]],
  [18, 34, [53, 58, 62, 65]], [19.5, 31, [50, 55, 58, 65]], [21, 36, [48, 55, 60, 62]], [22.5, 26, [50, 57, 62, 69]], [25, 26, [50, 57, 62, 64]], [28, 0, []]];
const { breaths, deep, voice } = hands(CHORDS);
/** The tune's notes from its beat `a` to `z`, the first at bar `at`, half a bar a beat; D minor and F major, `up` from there. */
const tune = (of, a, z, at, up = 0) => of.filter(([b]) => b >= a && b < z).map(([b, midi, long]) => [at + (b - a) / 2, midi + 2 + up, long / 2]);
/** A piano's note rings for `bars`. */
const ring = (bar, midi, v, bars) => ({ at: time(bar) + 0.02, to: time(bar + bars), midi, v, w: v });
const trimmed = trimmer({ cellos: { 57: 0.05, 60: 0.05, 62: 0.06, 64: 0.07, 67: 0.05 }, violas: { 60: -0.05, 62: -0.05, 65: 0.05 }, violins: { 79: -0.04, 81: -0.06, 88: 0.07 } });

export function parts() {
  const swell = [[10.8, 0.03], [13, 0.14], [15, 0.42], [16.2, 0.68], [16.7, 0.9], [17.8, 0.86], [19, 0.54], [21, 0.26], [23, 0.05], [24, 0]];
  const singing = [[12, 0.36], [13.5, 0.46], [15, 0.64], [16.5, 0.9], [17.8, 0.86], [19, 0.54], [21, 0.4], [22.9, 0.06]];
  // each of its three calls stays down until the next; the third is left open, on the E
  const calls = [[0, 6], [6, 12], [12, 16]].flatMap(([a, z], n) => tune(ALONE, a, z, AT.piano[n]).map(([bar, midi], k) => ring(bar, midi, [0.36, 0.26, 0.31][k], [3.3, 3.3, 3.2][n] - (bar - AT.piano[n]))));
  const line = (up, from) => { const notes = tune(ALONE_HOME, from, 21, AT.cellos + from / 2, up); notes.at(-1)[2] += 0.4; return notes; };
  // the cellos' breath, root and fifth, in for a bar and out for a bar
  const breath = (up) => Array.from({ length: BARS / 2 }, (_, n) => 2 + n * 2).map((bar) => {
    const low = CHORDS.findLast(([x]) => x <= bar)[1], root = low < 36 ? low + 12 : low;
    return creep(1.6, under([[bar, root + up, 0.9], [bar + 0.9, root + up, 0.9]], [[bar, 0.05], [bar + 0.9, 0.42], [bar + 1.8, 0.02]]));
  });
  return {
    'bed.ship': [{ at: 0, to: 63, v: 1, soft: 3, round: 60 }],
    'bed.pipes': breaths(2, 28, (from, to) => [[from - 0.25, 0.12], [(from + to) / 2, 0.32], [to + 0.1, 0.1]], { rise: 2, fall: 1.1, sung: 0.2 }),
    'bed.deep.pipes': deep(2, 28, [[2, 0.34], [20, 0.32], [25, 0.42], [28, 0.34]]),
    'bed.violins': { held: [trimmed('violins', creep(3, held(88, [[21, 0.02], [25, 0.3], [29, 0.3], [33.2, 0]])))] },
    'tick.felt': Array.from({ length: BARS / 2 }, (_, n) => 2 + n * 2).map((bar) => { const low = CHORDS.findLast(([x]) => x <= bar)[1]; return ring(bar, low < 36 ? low + 12 : low, 0.2, 1.9); }),
    'tick.cellos': { held: [0, 7].flatMap((up) => breath(up).map((l) => trimmed('cellos', l))) },
    'tune.felt': [...calls, ring(AT.last, 77, 0.32, 4)],
    'tune.cellos': { held: [trimmed('cellos', creep(1.8, under(line(-12, 0), singing, { slide: 0.18 })))] },
    'tune.violins': { held: [trimmed('violins', creep(1.8, under(line(0, 6), singing.map(([b, v]) => [b, v * 0.85]), { slide: 0.2 })))] },
    'swell.pipes': [...breaths(11, 24, () => swell, { rise: 1.6, fall: 1, sung: 0.3 }), ...breaths(16.5, 18, () => swell, { rise: 1.4, fall: 1.2, sung: 0.2 }).map((l) => l.map((x) => ({ ...x, midi: x.midi + 12, v: x.v * 0.6, w: x.w * 0.6 })))],
    'swell.deep.pipes': deep(11, 22.5, swell),
    'swell.cellos': { held: [0, 1].map((k) => trimmed('cellos', voice(k, 11.2 + k * 0.3, 23.4, swell))) },
    'swell.violas': { held: [2, 3].map((k) => trimmed('violas', voice(k, 11.2 + k * 0.3, 23.4, swell))) },
    'swell.violins': { held: [trimmed('violins', creep(2.6, held(81, [[12.6, 0.03], [15, 0.3], [16.6, 0.56], [17.8, 0.5], [19.4, 0.1], [20, 0]])))] }, // a still A over it
    'swell.metal': [{ kind: 'swell', at: time(AT.opens) - 4.6, long: 4.6, v: 0.45 }, { kind: 'gong', at: time(AT.opens), v: 0.26 }],
  };
}
// As in mix.mjs: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz).
export const DESK = {
  'bed.ship': [-26, -20, 0], 'bed.pipes': [-20, -4, 110], 'bed.deep.pipes': [-20, -13, 26], 'bed.violins': [-26, -2, 300], 'tick.felt': [-27, 1, 45], 'tick.cellos': [-27, -4, 60],
  'tune.felt': [-16, 2, 90], 'tune.cellos': [-9, -5, 80], 'tune.violins': [-12, -3, 200],
  'swell.pipes': [-10, -5, 100], 'swell.deep.pipes': [-10, -13, 26], 'swell.cellos': [-13, -6, 70], 'swell.violas': [-13, -6, 120], 'swell.violins': [-14, -4, 240], 'swell.metal': [-20, -5, 90],
};
export const GROUPS = Object.fromEntries(['bed', 'tick', 'tune', 'swell'].map((g) => [g, Object.keys(DESK).filter((k) => k.startsWith(`${g}.`))]));
