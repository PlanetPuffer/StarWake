// Communion: the battle's players left holding notes that sour, the calm space tune come back as throats, the three holes
// torn in it with a horn and the main theme, and the light's chord. In seconds of the film, no beat: whole.mjs lays it together.
//   cd docs/mockups/musicscale ; S=../communionmusic/score.mjs ; node render.mjs <stems> --notes <notes> --score $S
//   for g in sour lead late bed deep climb heart horn light; do node mix.mjs <stems> <out>/$g.wav --only $g --score $S; done ; then whole.mjs
import * as players from './players.mjs';

export { players };
export const LENGTH = 58; // s
/** On the picture: the sky opens, the three hits, the beams, the theme whole. */
export const AT = { opens: 8, hits: [27, 32, 37], beams: 39, theme: 45.7 };
export const time = (t) => t;
/** When the Bloom is heard: from, and until (each hit tears it; its notes are written on for the tail). */
export const OPEN = [[AT.opens, AT.hits[0]], [29.3, AT.hits[1]], [34, AT.hits[2]]];
/** Spans written only for what tears away, left out when mix.mjs measures how loud a player gets. */
const ON = 1.5;
export const BEYOND = AT.hits.map((h) => [h - 0.1, h + 0.6 + ON]);

const line = (notes, slide, more = {}) => notes.map(([at, to, midi, v, w = v]) => ({ at, to, midi, v, w, slide, ...more }));
// The calm tune, G F A D C D and then the high D, which is never let stand; from the second long note on each bends away at its end.
const TUNE = [[11.6, 15.5, 67], [15.5, 16.55, 65], [16.55, 19.3, 69], [19.3, 20.45, 68.55], [20.45, 21.5, 62], [21.5, 24, 72], [24, 25.4, 71.4], [25.4, 26.45, 62], [26.45, 27.1, 74]];
const AGAIN = [[29.5, 30.7, 74], [30.7, 31.1, 73.45], [31.1, 31.6, 72], [31.6, 32.1, 75]], MORE = [[34.2, 35, 79], [35, 35.35, 77], [35.35, 36.3, 81], [36.3, 37.1, 81.7]];
/** A level by the clock, straight between its points. */
export const swell = (points) => (t) => { const i = Math.max(1, points.findIndex(([x]) => x >= t)), [x0, y0] = points[i - 1], [x1, y1] = points[i]; return y0 + (y1 - y0) * Math.max(0, Math.min(1, (t - x0) / (x1 - x0))); };
const sung = (notes, points, { up = 0, late = 0, slide = 0.4, ...more } = {}) => { const v = swell([[0, 0], ...points, [99, points.at(-1)[1]]]); return line(notes.map(([a, b, m]) => [a + late, b + late, m + up, v(a), v(b)]), slide, more); };
const CHORDS = [[11.6, 16.55, 34, [46, 53, 58, 62, 65]], [16.55, 21.5, 33, [48, 53, 57, 60, 65]], [21.5, 25.2, 31, [46, 53, 55, 62, 65]], [25.2, 27.1, 37, [49, 53, 56, 61, 65]]];
const CLOSE = [[29.3, 30.9, 34, [46, 53, 58, 65, 70]], [30.9, 32.1, 37, [49, 53, 56, 65, 68]]], LAST = [[34, 35.6, 31, [46, 55, 58, 65, 70]], [35.6, 37.1, 37, [49, 53, 56, 65, 70]]];
/** Yours quick at first and slower with every beat, until at `meet` it has theirs (one every 1.5 s) and keeps it until `to`. */
const yours = (from, meet, to, slows, v) => { const beats = []; for (let t = meet, p = 1.5; t > from; p = Math.max(0.58, p * slows), t -= p) beats.unshift(t); for (let t = meet + 1.5; t < to - 0.3; t += 1.5) beats.push(t); return beats.map((at) => ({ at, v, kind: 'yours' })); };
const theirs = (from, to, v, w) => Array.from({ length: Math.ceil((to - 0.3 - from) / 1.5) }, (_, n) => from + n * 1.5).map((at) => ({ at, v: v + (w - v) * (at - from) / (to - from), kind: 'theirs' }));
// Tune 2 of the main theme as far as each hole lets it: three notes, four, and in the light eight beats of it with its thirds raised.
const horn = (from, beat, notes, last) => { let t = from; const out = []; for (const [midi, long, v] of notes) { out.push([t, t + long * beat, midi, v, v]); t += long * beat; } if (last) out.push([t, t + last[1], last[0], out.at(-1)[3], 0.15]); return out; };

/** What everybody plays: `group.instrument`. */
export function parts() {
  const O = AT.opens, B = AT.beams, sours = (from, turns, to, midi, sour, v) => line([[from, turns, midi, v, v * 0.85], [turns, to, sour, v * 0.85, 0.04]], (to - turns) * 0.9);
  const bed = (chords, v, w) => [0, 1, 2, 3, 4].map((k) => line(chords.map(([a, b, , tones]) => { const u = (t) => v + (w - v) * (t - chords[0][0]) / (chords.at(-1)[1] - chords[0][0]); return [a, b, tones[k] + (k % 2 ? 0.08 : -0.05), u(a), u(b)]; }), 0.9));
  const deep = (chords, v, w, rise = 1.2) => [0, 12].map((up) => line(chords.map(([a, b, low], n) => [a, b, low + up, v + (w - v) * n / chords.length, v + (w - v) * (n + 1) / chords.length]), 0.8, { rise, fall: 0.4, sung: 0 }));
  const chord = (tones, v, rise = 1.5) => tones.map((m, n) => line([[B + 0.03 * (n % 3), B + rise, m, v * 0.55, v], [B + rise, 42.3, m, v, v * 0.8], [42.3, 46, m, v * 0.8, 0.05]], 0.2));
  // What sounds at a hit goes on for `ON` s more, growing as it did, for whole.mjs to tear away.
  const on = (x) => (Array.isArray(x) ? x.map(on) : AT.hits.some((h) => x.to >= h && x.to < h + 0.6) ? { ...x, to: x.to + ON, w: x.w + (x.w - x.v) * ON / (x.to - x.at) } : x);
  return {
    'sour.horns': [sours(O, 9.1, 11, 57, 56.2, 0.75), sours(O, 9.3, 11.4, 62, 62.55, 0.7)],
    'sour.violins': { held: [sours(O, 10.2, 12.8, 77, 75.9, 0.6), sours(O, 10.6, 13.3, 74, 74.5, 0.55)] },
    'sour.violas': { held: [sours(O, 11.2, 14, 65, 64.4, 0.55)] },
    'sour.cellos': { held: [sours(O, 12, 15.2, 50, 49.2, 0.6)] },
    'tune.pipes': [sung(TUNE.slice(0, 5), [[11.6, 0.6], [16, 0.7], [20, 0.4], [21.5, 0.1]], { rise: 2, fall: 0.8, sung: 0.5 }), ...[53, 58].map((midi) => line([[9.9, 11.6, midi, 0.2, 0.35], [11.6, 14, midi, 0.35, 0.1]], 0.4, { rise: 2, fall: 1.5, sung: 0 }))], // (its breath, under the last of the battle)
    'tune.voices': on([sung(TUNE, [[11.6, 0.1], [16, 0.45], [21, 0.75], [26, 0.95]]), sung(AGAIN, [[29.5, 0.6], [32, 1]]), sung(MORE, [[34.2, 0.7], [37, 1]], { slide: 0.5 })]),
    'late.voices': on([sung(TUNE.slice(2), [[16.5, 0.25], [26, 0.7]], { late: 0.11, up: 0.14 }), sung(TUNE.slice(2), [[16.5, 0.1], [21, 0.5], [26, 0.75]], { late: 0.42, up: -12.1 }), sung(AGAIN, [[29.5, 0.5], [32, 0.9]], { late: 0.13, up: -11.85 }), sung(MORE, [[34.2, 0.4], [37, 0.6]], { late: 0.1, up: -11.85 }), sung(MORE, [[34.2, 0.35], [37, 0.6]], { late: 0.24, up: -24.1 })]),
    'bed.voices': on([...bed(CHORDS, 0.12, 0.6), ...bed(CLOSE, 0.45, 0.9), ...bed(LAST, 0.35, 0.7)]),
    'deep.pipes': on([...deep([[9.8, ...CHORDS[0].slice(1)], ...CHORDS.slice(1)], 0.4, 0.75, 2.6), ...deep(CLOSE, 0.5, 0.9), ...deep(LAST, 0.6, 1)]),
    'under.climb': on([{ at: 15, to: 27.1, v: 0.3, w: 0.9, soft: 4 }, { at: 29.3, to: 32.1, v: 0.7, w: 1, soft: 1.4 }, { at: 34, to: 37.1, v: 0.8, w: 1.1, soft: 1.4 }]),
    'under.heart': [...yours(9.4, 23, 27, 0.93, 0.7), ...theirs(14, 27, 0.25, 0.9), ...yours(29.4, 30.5, 32, 0.6, 0.7), ...theirs(30.5, 32, 0.9, 1), ...yours(34.1, 35, 37, 0.5, 0.8), ...theirs(35, 37, 1, 1.1), { at: AT.hits[2] + 0.8, v: 1.3, kind: 'last' }],
    'horn.farHorn': [
      line(horn(27.5, 0.5, [[65, 1.5, 0.7], [64, 0.5, 0.66], [69, 2, 0.8]], [68, 1]), 0.14), line(horn(32.45, 0.5, [[65, 1.5, 0.75], [64, 0.5, 0.7], [69, 2, 0.85], [70, 2, 0.9]], [69.3, 1]), 0.14),
      line(horn(40.1, 5.6 / 9, [[66, 1.5, 0.8], [64, 0.5, 0.75], [69, 2, 0.9], [71, 2, 1], [67, 1.5, 0.9], [69, 1.4, 0.95]]), 0.12)],
    'light.voices': chord([50, 57, 62, 66, 69, 74, 78, 81], 1),
    'light.organ': [26, 38, 50, 57, 62, 66, 69, 74].map((midi, n) => ({ at: B, to: 43.2, midi, v: n < 2 ? 0.85 : 0.6 })),
    'light.horns': chord([50, 57, 62], 0.85), 'light.trombones': chord([38, 45, 50], 0.8), 'light.tubas': chord([38], 0.9),
    'light.violins': { held: chord([81, 86], 0.8) }, 'light.violas': { held: chord([66, 69], 0.7) }, 'light.cellos': { held: chord([50, 57], 0.8) },
    'light.metal': [{ at: B, v: 0.8, kind: 'gong' }], 'light.air': [{ at: B, v: 0.8, kind: 'drop', long: 3 }],
  };
}
export const NEAR = { 'horn.farHorn': 0.7 };
// as in mix.mjs: loudness of its loudest stretch (LU under the battle's drums), to the tail (dB), lows cut (Hz)
export const DESK = {
  'sour.horns': [-9, -5, 90], 'sour.violins': [-11, -4, 200], 'sour.violas': [-13, -5, 150], 'sour.cellos': [-11, -6, 80],
  'tune.pipes': [-9, -4, 120], 'tune.voices': [-3, -2, 150], 'late.voices': [-12, 0, 120], 'bed.voices': [-12.5, -2, 110], 'deep.pipes': [-9, -12, 26], 'under.climb': [-15, -10, 35], 'under.heart': [-10, -12, 0],
  'horn.farHorn': [-4, -3, 120],
  'light.voices': [0, -3, 110], 'light.organ': [-4, -6, 26], 'light.horns': [-5, -5, 90], 'light.trombones': [-7, -7, 70], 'light.tubas': [-9, -9, 40], 'light.violins': [-9, -4, 200], 'light.violas': [-11, -5, 150], 'light.cellos': [-9, -7, 80], 'light.metal': [-10, -6, 90], 'light.air': [-10, -12, 0],
};
const of = (...heads) => Object.keys(DESK).filter((k) => heads.includes(k.split('.')[0]));
export const GROUPS = { sour: of('sour'), lead: ['tune.pipes', 'tune.voices'], late: of('late'), bed: of('bed'), deep: of('deep'), climb: ['under.climb'], heart: ['under.heart'], horn: of('horn'), light: of('light') };
