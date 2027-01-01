// The launch: the chase, its riff run up out of the hangar's pulse, by the chase fight's own players (chase-fight.mjs). Flying off takes as long as you like, from
// some four seconds (Boost held on the strip) to a minute:
//   start, four bars: the driven string alone, then the bows and drums on the third;
//   run, its round of eight with the tune: again and again, or not at all;
//   out, four bars into calm flight, from any fourth bar: the horns climb D E F and hold the F, the string sinks away, and its first beat of seven is left, the calm's tick.
import * as chase from './chase-fight.mjs';
import { along } from './calm.mjs';
import { lay, row } from './frame.mjs';

export const LENGTH = 84; // s
const BAR = 30 / 13, AT = { run: 9, start: 21, out: 28 };
const WHO = ['pulse.riff', 'run.riff', 'run.shaker', 'strings.growl', 'strings.cellos', 'strings.violins', 'sample.drums', 'drums.metal', 'brass.tubas', 'brass.trombones', 'tune.horns', 'tune.trombones', 'tune.violins'];
const mapped = (x, f) => (Array.isArray(x) ? x.flatMap((y) => { const z = mapped(y, f); return z === null || (Array.isArray(z) && !z.length) ? [] : [z]; }) : 'at' in x ? f(x) : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, mapped(y, f)])));
/** Bars `a` to `z` of the chase's stem, laid at bar `to`, each as loud as `line(bar from a)`; what is silent is left out. */
const taken = (x, a, z, to, line) => mapped(x, (n) => {
  const b = n.at / BAR - a, v = line(b + 0.001);
  return b < -0.01 || b >= z - a - 0.01 || !v ? null : { ...n, at: n.at + (to - a) * BAR, ...(n.to ? { to: n.to + (to - a) * BAR } : {}), v: n.v * v, ...(n.w === undefined ? {} : { w: n.w * v }) };
});
// How each comes in over the first four bars, and goes over the last.
const from = (bar, v = 1) => along([[0, 0], [bar - 0.01, 0], [bar, v * 0.75], [4, v]]);
const COMES = { 'run.riff': along([[0, 0.7], [1, 1], [4, 0.9]]), 'run.shaker': from(3), 'drums.metal': () => 0.9, 'strings.growl': along([[0, 0.6], [2, 1]]), 'strings.cellos': from(1), 'strings.violins': from(2), 'sample.drums': from(2), 'brass.tubas': from(2) };
const GOES = { 'run.riff': along([[0, 0.85], [1, 0.6], [2.6, 0.12], [2.9, 0]]), 'run.shaker': along([[0, 0.7], [1, 0.3], [1.5, 0]]), 'strings.growl': along([[0, 0.9], [1.2, 0.5], [2, 0]]), 'strings.cellos': along([[0, 0.8], [1.5, 0.3], [2, 0]]), 'strings.violins': along([[0, 0.7], [1, 0.3], [1.5, 0]]), 'sample.drums': along([[0, 0.85], [0.8, 0.5], [1.5, 0]]) };
/** The low notes of the out go with its climb: B flat, C, F. */
const climbs = (b) => (b < 0.99 ? 34 : b < 1.99 ? 36 : 29);

export function parts() {
  const all = chase.parts(), out = {};
  for (const part of WHO) out[`go.${part}`] = taken(all[part], 1, 18, 1, () => 1);
  for (const [part, line] of Object.entries(COMES)) out[`start.${part}`] = taken(all[part], 9, 13, AT.start, line);
  // the round's first bar again and again, all on D, and set to the climb
  for (const [part, line] of Object.entries(GOES)) out[`out.${part}`] = [0, 1, 2].map((n) => mapped(taken(all[part], 9, 9.5, AT.out + n, (b) => line(n + b)), (x) => x)).reduce(joined);
  for (const [part, line] of Object.entries(GOES)) out[`out.${part}`] = joined(out[`out.${part}`], [0, 1, 2].map((n) => taken(all[part], 9, 9.5, AT.out + n + 0.5, (b) => line(n + 0.5 + b))).reduce(joined));
  for (const part of ['out.run.riff', 'out.strings.growl', 'out.strings.cellos', 'out.strings.violins']) out[part] = mapped(out[part], (x) => ({ ...x, midi: x.midi + shift(part, climbs(x.at / BAR - AT.out)) }));
  out['out.horns'] = [0, 1, 2].map(() => lay(row([[0, 62, 1], [1, 64, 1], [2, 65, 3.9]], 0, along([[0, 0.8], [2, 0.72], [5.9, 0.05]]), { each: 1 }), AT.out));
  out['out.tubas'] = [lay(row([[0, 34, 0.95], [1, 36, 0.95], [2, 29, 2.5]], 0, along([[0, 0.7], [2, 0.6], [4.4, 0.1]]), { each: 1 }), AT.out)];
  out['out.tick'] = lay(Array.from({ length: 11 }, (_, n) => ({ b: n / 2, v: along([[0, 0.5], [2, 0.9], [5, 0.7]])(n / 2) })), AT.out);
  out['out.metal'] = lay([{ b: 0, v: 0.9, kind: 'gong' }], AT.out);
  return out;
}
const joined = (x, y) => (Array.isArray(x) ? (Array.isArray(x[0]) || Array.isArray(y[0]) ? x.map((l, n) => joined(l, y[n] ?? [])) : [...x, ...y].sort((p, q) => p.at - q.at)) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, joined(v, y[k] ?? [])])));
/** How far from D the low string goes, and who plays chords keeps near its hand. */
const shift = (part, low) => (/riff|growl/.test(part) ? low - 26 : { 34: -4, 36: -2, 29: 3 }[low]);

/** The start stands at the desk by itself: it comes from nothing and must be heard at once. The out goes on as the round was. */
const DESKED = (group, who) => who.map((part) => [`${group}.${part}`, [].concat(chase.DESK[part])]);
export const DESK = {
  ...Object.fromEntries([...DESKED('go', WHO), ...DESKED('start', Object.keys(COMES)), ...Object.keys(GOES).map((part) => [`out.${part}`, `go.${part}`])]),
  'out.horns': [-5, -7, 130, 23], 'out.tubas': [-13, -13, 30, 23], 'out.tick': [-27, -4, 500, 32], 'out.metal': [-15, -9, 200, 23],
};
export const DUCKS = Object.fromEntries(Object.entries(chase.DUCKS).flatMap(([part, by]) => ['go', 'start'].map((g) => [`${g}.${part}`, by])));
export const blows = [...chase.blows.filter((at) => at < 18 * BAR), ...chase.blows.filter((at) => at > 10.99 * BAR && at < 12.99 * BAR).map((at) => at + (AT.start - 9) * BAR)];
export const NEAR = Object.fromEntries(Object.keys(DESK).map((part) => [part, { horns: 0.9, trombones: 0.95, tubas: 0.9, drums: 1, metal: 0.6, cellos: 1, violins: 1 }[part.split('.').at(-1)]]).filter(([, dry]) => dry));
export const LAYERS = { start: { from: AT.start, bars: 5, rate: 48000, kbit: 64 }, go: { from: AT.run, bars: 8, every: 8, loop: true, rate: 48000, kbit: 64 }, out: { from: AT.out, bars: 6, kbit: 56 } };
export const LEVELS = [{ go: 0 }];
export const TOLD = { before: { start: 4, out: 4 } };
export const LOUD = -16.8;
