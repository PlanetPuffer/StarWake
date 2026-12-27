// How much sooner a boss falls with the old guard beside you (src/sim/guardhelp.js): each boss fought by the scripted pilot of
// tests/bosstimekit.js on the same seeds, without him and with him called at the first shot, so that his whole minute falls in the
// fight: the most he can be worth. The seconds are the mean of the seeds, each fight the quicker of straight at the hull and guards first, as
// tests/bosstime.test.js has it. For a change to his guns: he may bring a boss's end 10% sooner at the most.
//
//   node tests/tools/guardboss.mjs [<boss> ...] [--sector N] [--seeds 3] [--loadout half,rail,...]
import { LOADOUTS, SURVEY_FROM, loadFights } from '../bosstimekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opts = {}, bosses = [];
for (let i = 0; i < args.length; i++) args[i].startsWith('--') ? (opts[args[i].slice(2)] = args[++i]) : bosses.push(args[i]);
const { quickest } = await loadFights((path) => import(`../../src/${path}`));
const names = opts.loadout?.split(',') ?? ['half', ...Object.keys(LOADOUTS)], seeds = +(opts.seeds ?? 3);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
for (const role of bosses.length ? bosses : Object.keys(SURVEY_FROM)) {
  const sector = +(opts.sector ?? Math.max(6, SURVEY_FROM[role])), sums = [[], []]; // (his lamp is won at sector 6 at the soonest)
  const row = names.map((name) => {
    const [alone, helped] = [false, true].map((amos, k) => {
      const t = mean(Array.from({ length: seeds }, (_, i) => quickest(role, name, { sector, seed: i + 1, amos }).time));
      sums[k].push(t);
      return t;
    });
    return `${name} ${alone.toFixed(0)}>${helped.toFixed(0)}`;
  });
  const [alone, helped] = sums.map(mean);
  console.log(`${role} ${sector}: ${(100 * (1 - helped / alone)).toFixed(1)}% sooner (${alone.toFixed(1)} s, ${helped.toFixed(1)} with him); ${row.join(', ')}`);
}
