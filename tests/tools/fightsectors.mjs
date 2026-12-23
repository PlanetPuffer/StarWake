// What a boss's fight pilots (tests/fightkit.js) lose to it a minute, phase by phase, at sectors of your choosing:
// the strafer who never dodges, the far one at 500 and the ace who reads every tell, each in a stock ship with a hull
// that never runs out. For a change to a boss's attacks, at the sectors its spec names.
//
//   node tests/tools/fightsectors.mjs [<boss>] [--sectors 6,10,14] [--pilots strafer,far,ace] [--root <checkout>]
//
// `--root` is another checkout (its `tests/fightkit.js` flies its own `src`), to compare before and after. About two
// minutes a sector.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opts = {};
let boss = 'ovarch';
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opts[args[i].slice(2)] = args[++i];
  else boss = args[i];
}
const root = resolve(opts.root ?? join(import.meta.dirname, '../..'));
const load = (path) => import(pathToFileURL(join(root, path)));
const { averaged } = await load('tests/fightkit.js');
const { difficulty } = await load('src/sim/run.js');
const sectors = (opts.sectors ?? '6,10,14').split(',').map(Number), pilots = (opts.pilots ?? 'strafer,far,ace').split(',');

console.log(`${boss}, a minute a phase: hull lost (damage taken)`);
for (const sector of sectors) {
  for (const pilot of pilots) {
    const runs = [1, 2, 3].map((phase) => averaged(boss, phase, pilot, (sim) => { sim.difficulty = difficulty(sector); sim.curve = sector; }));
    const cells = runs.map((r) => `${r.hull.toFixed(0).padStart(4)} (${r.taken.toFixed(0)})`);
    const mean = runs.reduce((n, r) => n + r.hull, 0) / runs.length;
    console.log(`sector ${String(sector).padStart(2)}  ${pilot.padEnd(7)}  ${cells.join('  ')}   mean ${mean.toFixed(0)}`);
  }
}
