// Calm space, the third piece: the main theme's tune (tune 2 of ../musicscale/candidates.mjs, the title's) at little more than half its
// speed. One far horn has it, over plucked basses that step 3, 3 and 2 beats apart; low strings answer; all opens on its high C, in the
// middle of the tune, and the horn's last three notes are left alone. A round is 26 bars, 60 s, made and laid on itself as space2.mjs is.
import { CANDIDATES, semis } from '../musicscale/candidates.mjs';
import { creep, hands, held, time, trimmer, under } from './calm.mjs';
import * as players from './players3.mjs';

export { players, time };
export const BARS = 26, LENGTH = 80, AT = { horn: 3, strings: 12, opens: 16, last: 21.5 }; // bars; s
const CHORDS = [[3, 38, [50, 57, 62, 65]], [5, 34, [50, 53, 58, 62]], [6, 36, [48, 55, 60, 64]], [7, 29, [48, 53, 60, 65]], [9, 31, [50, 55, 58, 62]], [11, 33, [50, 53, 57, 62]], [14, 34, [50, 53, 58, 65]], [15, 36, [48, 55, 60, 64]],
  [16, 29, [53, 57, 60, 65]], [18, 31, [50, 55, 58, 62]], [20, 36, [48, 55, 60, 62]], [21.5, 34, [50, 53, 57, 62]], [23.5, 36, [48, 55, 60, 64]], [26, 26, [50, 57, 62, 65]], [29, 0, []]];
const { breaths, deep, voice } = hands(CHORDS);
/** The tune's notes `from` to `to` from bar `at`, its D `root`; the last one `more` bars longer, or shorter. */
const tune = (at, root, more = 0, from = 0, to = 9) => { const notes = CANDIDATES[2].slice(from, to), first = notes[0][0]; return notes.map(([step, degree, long], n) => [at + (step - first) / 4, root + semis(degree), long / 4 + (n === notes.length - 1 ? more : 0)]); };
const trimmed = trimmer({ farHorn: { 65: -0.05, 70: -0.05 }, cellos: { 53: -0.05, 55: 0.03, 57: 0.03 }, violas: { 57: -0.07, 58: -0.07, 60: -0.06, 62: -0.04, 72: 0.06 }, violins: { 79: 0.04, 81: -0.03, 86: 0.03 } });

export function parts() {
  const swell = [[10, 0.04], [12, 0.14], [14, 0.34], [15.5, 0.56], [16, 0.84], [17.5, 0.9], [18.5, 0.66], [20, 0.36], [22, 0.14], [24, 0]], singing = [[12, 0.3], [13, 0.46], [15, 0.6], [16, 0.9], [17.4, 0.9], [18.5, 0.66], [20.6, 0.12]];
  const call = [[3, 0.44], [4.5, 0.6], [5.8, 0.5], [7, 0.66], [8.4, 0.6], [9.5, 0.5], [11.3, 0.2]], after = [[21.5, 0.5], [23, 0.44], [25.6, 0.14]];
  // it breathes in the middle of the tune, and begins each breath softly
  const [a, b, c] = [tune(AT.horn, 62, -0.12, 0, 4), tune(AT.horn + 3, 62, 0.3, 4), tune(AT.last, 62, 0.2, 6)];
  return {
    'bed.ship': [{ at: 0, to: 63, v: 1, soft: 3, round: 60 }],
    'bed.pipes': breaths(3, 29, (from, to) => [[from - 0.25, 0.14], [(from + to) / 2, 0.32], [to + 0.1, 0.12]], { rise: 1.8, fall: 0.9, sung: 0.3 }),
    'bed.deep.pipes': deep(3, 29, [[3, 0.36], [20, 0.34], [26, 0.42], [29, 0.36]]),
    'bed.violins': { held: [trimmed('violins', creep(3, held(86, [[20, 0.02], [24, 0.3], [28, 0.32], [33, 0]])))] },
    'tick.pluck': Array.from({ length: BARS / 2 }, (_, n) => 3 + n * 2).flatMap((bar) => [[0, 0, 0.9], [0.75, 7, 0.55], [1.5, 12, 0.7]].map(([on, up, v]) => {
      const low = CHORDS.findLast(([x]) => x <= bar + on)[1], third = up === 7 && low === 33; // on A the D's own fourth, not a strange E
      return { at: time(bar + on), midi: (low < 33 ? low + 12 : low) + (third ? 5 : up), v };
    })),
    'tune.farHorn': [[a, 0.45], [b, 0.3]].map(([notes, rise]) => trimmed('farHorn', creep(rise, under(notes, call, { slide: 0.14 })))).concat([trimmed('farHorn', creep(0.45, under(c, after, { slide: 0.14 })))]),
    'tune.cellos': { held: [trimmed('cellos', creep(1.5, under(tune(AT.strings, 50, 0.6), singing, { slide: 0.16 })))] },
    'tune.violas': { held: [trimmed('violas', creep(2, under(tune(AT.strings, 62, 0.6), singing, { slide: 0.16 })))] },
    'swell.pipes': [...breaths(11, 24, () => swell, { rise: 1.6, fall: 0.9, sung: 0.3 }), ...breaths(16, 18, () => swell, { rise: 1.4, fall: 1.1, sung: 0.2 }).map((l) => l.map((x) => ({ ...x, midi: x.midi + 12, v: x.v * 0.6, w: x.w * 0.6 })))],
    'swell.deep.pipes': deep(11, 23.5, swell),
    'swell.cellos': { held: [0, 1].map((k) => trimmed('cellos', voice(k, 10.3 + k * 0.25, 23.5, swell))) },
    'swell.violas': { held: [2, 3].map((k) => trimmed('violas', voice(k, 10.3 + k * 0.25, 23.5, swell))) },
    // a still A over everything; then the tune's high C and its fall, an octave over the violas
    'swell.violins': { held: [creep(2.6, held(81, [[11.4, 0.03], [14.5, 0.34], [16, 0.5], [18, 0.3], [21, 0]])), creep(0.9, under(tune(AT.strings, 74, 0.6).slice(4), [[15, 0.2], [16, 0.84], [17.4, 0.84], [18.5, 0.56], [20.6, 0]], { slide: 0.18 }))].map((l) => trimmed('violins', l)) },
    'swell.metal': [{ kind: 'swell', at: time(AT.opens) - 4.6, long: 4.6, v: 0.5 }, { kind: 'gong', at: time(AT.opens), v: 0.3 }],
  };
}
// As in mix.mjs: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz).
export const DESK = {
  'bed.ship': [-26, -20, 0], 'bed.pipes': [-20, -5, 110], 'bed.deep.pipes': [-19, -13, 26], 'bed.violins': [-25, -3, 300], 'tick.pluck': [-13, -6, 34],
  'tune.farHorn': [-13, 2, 120], 'tune.cellos': [-9, -6, 80], 'tune.violas': [-11, -5, 130],
  'swell.pipes': [-10, -5, 100], 'swell.deep.pipes': [-9, -13, 26], 'swell.cellos': [-13, -6, 70], 'swell.violas': [-13, -6, 120], 'swell.violins': [-10, -4, 240], 'swell.metal': [-20, -5, 90],
};
export const GROUPS = Object.fromEntries(['bed', 'tick', 'tune', 'swell'].map((g) => [g, Object.keys(DESK).filter((k) => k.startsWith(`${g}.`))]));
