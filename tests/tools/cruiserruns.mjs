// How often a run meets the rogues' cruiser (src/sim/run.js SHEATH_ODDS): the runs that get to a sector that have had it due by then, by who flies, and how it came.
//
//   node tests/tools/cruiserruns.mjs [--runs 500] [--sectors 12] [--sides compact,hegemony,bloom,none]
//
// A card taken at random at every warp, each sector laid out as the game lays it out and nothing flown.
import { advanceRun, createRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { createSim } from '../../src/sim/world.js';

const opts = { runs: '500', sectors: '12', sides: 'compact,hegemony,bloom,none' }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const name = args[i].slice(2);
  if (!Object.hasOwn(opts, name) || args[i + 1] === undefined) throw new Error(`not understood: ${args[i]}`);
  opts[name] = args[i + 1];
}
const RUNS = Number(opts.runs), SECTORS = Number(opts.sectors), how = { raid: 0, edge: 0 };
let all = 0, runs = 0;
for (const name of opts.sides.split(',')) {
  const side = name === 'none' ? null : name, first = Array(SECTORS + 1).fill(0), ship = shipStats({ ...startingProgress(1), side }, 'wayfarer');
  for (let seed = 1; seed <= RUNS; seed++) {
    let run = createRun(seed, [], 'wayfarer', side, {}, 0);
    runs++;
    for (let met = false; ;) {
      const sim = createSim({ ship, ...sectorOptions(run) });
      if (sim.rogueCruiserDue) {
        if (met) throw new Error(`run ${seed} meets it twice`);
        met = true;
        sim.rogueCruiserMet = true; // nothing is flown: a due one is taken to have stood, so the run has met it
        first[run.sector]++;
        how[sim.rogueCruiserDue]++;
      }
      if (run.sector >= SECTORS) break;
      const cards = routeCards(run);
      run = advanceRun(run, sim, cards[(seed * 7919 + run.sector * 104729) % 97 % cards.length]);
    }
  }
  const met = first.reduce((a, b) => a + b, 0);
  all += met;
  console.log(`${name.padEnd(9)} ${Math.round((100 * met) / RUNS)}% by sector ${SECTORS}; first in sector ${first.map((n, k) => (n ? `${k}: ${n}` : '')).filter(Boolean).join(', ')}`);
}
console.log(`all       ${((100 * all) / runs).toFixed(1)}% of ${runs} runs that get to sector ${SECTORS}: with the raid ${how.raid}, on the edge ${how.edge}`);
