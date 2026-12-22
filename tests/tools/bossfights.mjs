// How long each boss lasts, flown in the sim by a scripted pilot (tests/bosstimekit.js) with the boss presence survey's
// eight fully upgraded loadouts, a half-upgraded one and the stock ship: seconds from the first shot to the kill, the
// quicker of straight at the hull and guards first (marked g), the median of the seeds.
//
//   node tests/tools/bossfights.mjs [<boss> …] [--src <folder>] [--sector N[,N]] [--seeds N] [--loadout a,b] [--taken]
//                                   [--set '{"knee":{"carrier":0.03},"hull":{"carrier":1300}}']
//
// With no boss named, all eight, at the first of sectors 1, 4, 8 and 12 each can come at, then 12 (the table of the
// spec's §1), 3 seeds. `--src` is another checkout's `src`, to compare; `--set` tries a boss's knee or hull before the
// source is changed; `--taken` adds the damage the pilot, who never dodges, took. One boss takes about a minute.
// The last columns are the poorest loadout over the best of the eight. tests/bosstime.test.js holds the limits.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LIGHTER, LOADOUTS, SURVEY_FROM, loadFights, spreadOf } from '../bosstimekit.js';

const args = process.argv.slice(2), bosses = [], opts = {};
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) bosses.push(args[i]);
  else if (args[i] === '--taken') opts.taken = true;
  else opts[args[i].slice(2)] = args[++i];
}
const src = resolve(opts.src ?? join(import.meta.dirname, '../../src'));
const load = (path) => import(pathToFileURL(join(src, path)));
const tries = JSON.parse(opts.set ?? '{}');
const { ROLE_STATS } = await load('sim/ai.js');
for (const [key, by] of Object.entries(tries)) for (const [role, value] of Object.entries(by)) ROLE_STATS[role][key] = value;

const { quickest } = await loadFights(load);
const names = opts.loadout?.split(',') ?? [...Object.keys(LOADOUTS), ...Object.keys(LIGHTER)], seeds = Number(opts.seeds ?? 3);
const middle = (list) => [...list].sort((a, b) => a.time - b.time)[list.length >> 1];
const cell = (r) => `${r.time === Infinity ? '240+' : r.time.toFixed(0)}${r.way === 'guards' ? 'g' : ' '}${opts.taken ? `/${Math.round(r.taken)}` : ''}`;
const wide = opts.taken ? 13 : 9;
console.log(`${'seconds'.padEnd(18)}${names.map((n) => n.slice(0, wide - 1).padStart(wide)).join('')}   spread`);
for (const role of bosses.length ? bosses : Object.keys(SURVEY_FROM)) {
  const sectors = opts.sector ? opts.sector.split(',').map(Number) : [SURVEY_FROM[role], 12];
  for (const sector of sectors) {
    const row = names.map((name) => middle(Array.from({ length: seeds }, (_, k) => quickest(role, name, { sector, seed: k + 1 }))));
    const spread = spreadOf(row.filter((_, k) => LOADOUTS[names[k]]).map((r) => r.time));
    console.log(`${`${role} ${sector}`.padEnd(18)}${row.map((r) => cell(r).padStart(wide)).join('')}   ${spread.toFixed(2)}`);
  }
}
