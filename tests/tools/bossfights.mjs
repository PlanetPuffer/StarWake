// How long each boss lasts, flown in the sim by a scripted pilot (tests/bosstimekit.js) with the boss presence survey's
// eight fully upgraded loadouts, a half-upgraded one and the stock ship: seconds from the first shot to the kill, the
// quicker of straight at the hull and guards first (marked g), the median of the seeds.
//
//   node tests/tools/bossfights.mjs [<boss> …] [--src <folder>] [--sector N[,N]] [--seeds N] [--loadout a,b] [--taken] [--mortal]
//                                   [--orders]
//                                   [--share 0.5] [--set '{"knee":{"carrier":0.03},"hull":{"carrier":1300}}']
//
// With no boss named, all eight, at the first of sectors 1, 4, 8 and 12 each can come at, then 12 (the table of the
// spec's §1), 3 seeds. `--src` is another checkout's `src`, to compare; `--set` tries a boss's knee or hull before the
// source is changed; `--taken` adds the damage the pilot, who never dodges, took; `--mortal` flies the ship with its own
// hull and gives, after the time, how many of the seeds it won (the rest it died in). One boss takes about a minute.
// `--share 0.5` lands only that part of every hit, a stand-in for a pilot who dodges the rest.
// `--orders`: a boss that comes apart (a Prism), a row for each order of shooting its ships down. The last columns are the
// poorest loadout over the best of the eight. tests/bosstime.test.js holds the limits.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LIGHTER, LOADOUTS, SURVEY_FROM, killOrders, loadFights, spreadOf } from '../bosstimekit.js';

const args = process.argv.slice(2), bosses = [], opts = {};
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) bosses.push(args[i]);
  else if (args[i] === '--taken') opts.taken = true;
  else if (args[i] === '--mortal') opts.mortal = true;
  else if (args[i] === '--orders') opts.orders = true;
  else opts[args[i].slice(2)] = args[++i];
}
const src = resolve(opts.src ?? join(import.meta.dirname, '../../src'));
const load = (path) => import(pathToFileURL(join(src, path)));
const tries = JSON.parse(opts.set ?? '{}');
const { ROLE_STATS } = await load('sim/ai.js'), { BOSS_FORMS = {} } = await load('sim/boss.js');
const forms = Object.values(BOSS_FORMS).flat();
/** Where `role`'s numbers are read from: a staged boss's from each of its forms, its guards' hulls from there too. */
const heldBy = (role, key) => BOSS_FORMS[role] ?? [ROLE_STATS[role], ...(key === 'hull' ? forms.flatMap((f) => f.parts[role] ?? []) : [])];
for (const [key, by] of Object.entries(tries)) for (const [role, value] of Object.entries(by)) for (const its of heldBy(role, key)) its[key] = value;

const { quickest } = await loadFights(load);
const names = opts.loadout?.split(',') ?? [...Object.keys(LOADOUTS), ...Object.keys(LIGHTER)], seeds = Number(opts.seeds ?? 3);
const middle = (list) => [...list].sort((a, b) => a.time - b.time)[list.length >> 1];
const cell = (r) => `${r.died ? 'dies' : r.time === Infinity ? '240+' : r.time.toFixed(0)}${r.way === 'guards' ? 'g' : ' '}${opts.taken ? `/${Math.round(r.taken)}` : ''}${opts.mortal ? ` ${r.wins}w` : ''}`;
const wide = 9 + (opts.taken ? 4 : 0) + (opts.mortal ? 4 : 0);
console.log(`${'seconds'.padEnd(18)}${names.map((n) => n.slice(0, wide - 1).padStart(wide)).join('')}   spread`);
for (const role of bosses.length ? bosses : Object.keys(SURVEY_FROM)) {
  const sectors = opts.sector ? opts.sector.split(',').map(Number) : [SURVEY_FROM[role], 12];
  for (const sector of sectors) {
    for (const order of opts.orders ? killOrders(ROLE_STATS[role].shatter.into) : [null]) {
      const row = names.map((name) => {
        const runs = Array.from({ length: seeds }, (_, k) => quickest(role, name, { sector, order, seed: k + 1, mortal: opts.mortal, share: Number(opts.share ?? 1) }));
        return { ...middle(runs), wins: runs.filter((r) => r.time < Infinity).length };
      });
      const spread = spreadOf(row.filter((_, k) => LOADOUTS[names[k]]).map((r) => r.time));
      console.log(`${`${role} ${sector}${order ? ` ${order.map((r) => r[0].toUpperCase()).join('')}` : ''}`.padEnd(18)}${row.map((r) => cell(r).padStart(wide)).join('')}   ${spread.toFixed(2)}`);
    }
  }
}
