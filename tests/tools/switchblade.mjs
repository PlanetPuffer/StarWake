// The Switchblade's wings flown by scripted hands (tests/handskit.js) in ordinary solo sectors, beside the same ship with
// wings that do nothing and the Wayfarer, paired seed by seed: what it lands, what lands on it, and how it swings.
//
//   node tests/tools/switchblade.mjs [--fly wayfarer,none,plain,ease,brake,dive,camp,blade] [--hands average,good,weak]
//     [--sectors 4,8,12] [--seeds 8] [--from 1] [--seconds 240] [--level 1] [--gun pulse] [--side hegemony] [--perks aab]
//     [--set '{"hull":0.95,"folded":{"damage":0.75}}']
//
// Flown: `wayfarer`; `none`, the ship with its wings held between its stances and changing nothing, by hands that never
// think of them; and the Switchblade by hands that differ in what they do with a ship under their guns inside 350:
// `plain` nothing, `ease` taps the brake to about half its top speed, `brake` holds it, `dive` brakes and, its shield
// gone, folds and runs for 2.5 s; `camp` sits slow and open, `blade` never lets it open. Gear and tracks at the hands' level
// (or `--level`), the hull refilled each step. `--set` overrides its record and its trait (progress.js SHIPS.switchblade, in memory only).
// Columns, of the time with an enemy out: damage dealt a second, damage taken and kills a minute, swings a minute, the
// share of the time open; `fire` and `hits`, the open share of what it lands and of what lands on it, each before the wings'
// own multipliers; and `cost`, what lands for what it deals over its hull and shield, against the Wayfarer's (under 1 is
// better), its error by seed. Then each against `none`: `landed`, the fire that lands on it before the wings' cut, and
// `held`, what the wings are worth in all (1 less cost beside `none`'s). `fire`, `hits` and `held` are what
// curvekit.js WINGS takes.
import { SHIPS } from '../../src/sim/progress.js';
import { flySector } from '../wingskit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const argv = process.argv.slice(2), opts = {};
for (let i = 0; i < argv.length; i += 2) opts[argv[i].slice(2)] = argv[i + 1];
const RECORD = SHIPS.switchblade;
for (const [k, v] of Object.entries(JSON.parse(opts.set ?? '{}'))) {
  const into = k in RECORD ? RECORD : RECORD.traits[0];
  into[k] = typeof v === 'object' ? { ...into[k], ...v } : v;
}
const list = (name, all) => (opts[name] ?? all).split(',');
const SEEDS = Number(opts.seeds ?? 8), FROM = Number(opts.from ?? 1), { side = null, gun = 'pulse' } = opts, perks = [...(opts.perks ?? '')];
const flight = { side, gun, perks, seconds: Number(opts.seconds ?? 240), level: opts.level && Number(opts.level) };
const sum = (rows, k) => rows.reduce((n, r) => n + r[k], 0), rate = (rows, k) => sum(rows, k) / sum(rows, 'time');
/** `f` of these rows over all their seeds, beside `base`'s, and the error of the seeds' own ratios (%). */
const beside = (rows, base, f) => {
  const l = rows.map((r, i) => Math.log(f([r]) / f([base[i]]))).filter(Number.isFinite), m = l.reduce((a, b) => a + b, 0) / l.length;
  return [f(rows) / f(base), (100 * Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, l.length - 1))) / Math.sqrt(l.length)];
};
const cost = (r) => sum(r, 'taken') / sum(r, 'dealt') / r[0].pool;
console.log(`${SEEDS} seeds a sector from ${FROM}, ${gun}${side ? `, for the ${side}` : ''}${opts.level ? `, level ${opts.level}` : ''}${perks.length ? `, perks ${perks.join('')}` : ''}${opts.set ? `, ${opts.set}` : ''}`);
console.log(`${'hands ship'.padEnd(20)}${['dealt/s', 'taken/min', 'kills/min', 'swings/min', 'open', 'fire', 'hits', 'cost', '', 'landed', '', 'held', ''].map((h) => h.padStart(h ? 11 : 6)).join('')}`);
for (const hands of list('hands', 'average,good')) {
  const flown = {};
  for (const which of list('fly', 'wayfarer,none,plain,ease,brake,dive,camp,blade')) {
    const r = flown[which] = list('sectors', '4,8,12').map(Number).flatMap((n) => Array.from({ length: SEEDS }, (_, k) => flySector(which, hands, n, k + FROM, flight)));
    const pair = (base, f, of = (v) => v) => { if (!base || base === r) return ['-'.padStart(11), ''.padStart(6)]; const [v, e] = beside(r, base, f); return [of(v).toFixed(3).padStart(11), ` ±${e.toFixed(0)}%`.padEnd(6)]; };
    console.log(`${`${hands} ${which}`.padEnd(20)}${[
      rate(r, 'dealt').toFixed(1), (60 * rate(r, 'taken')).toFixed(0), (60 * rate(r, 'kills')).toFixed(2), (60 * rate(r, 'swings')).toFixed(1), rate(r, 'open').toFixed(3),
      (sum(r, 'rawOpen') / sum(r, 'raw')).toFixed(3), (sum(r, 'landOpen') / sum(r, 'land')).toFixed(3),
    ].map((v) => v.padStart(11)).join('')}${[...pair(flown.wayfarer, cost), ...pair(flown.none, (x) => rate(x, 'land')), ...pair(flown.none, cost, (v) => 1 - v)].join('')}`);
  }
}
