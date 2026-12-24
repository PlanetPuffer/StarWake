// What a space event does to a sector (docs/superpowers/specs/2026-12-23-space-events-design.md), and how often a run
// meets one. Star coronas that drew a solar flare, flown by scripted hands (tests/flarekit.js) with it and without it,
// paired seed by seed: a pilot who fights on, one who keeps out of it, and one who sits in it from start to end.
//   node tests/tools/spaceevents.mjs [--hands average,good] [--sectors 4,8,12] [--styles on,out,in] [--wing 0,3] [--seeds 12]
//   node tests/tools/spaceevents.mjs --meet [--runs 400] [--seed 1]     ordinary runs to sector 9, routed at random
import { createRng } from '../../src/core/rng.js';
import { castFor, lineFor, newWar } from '../../src/sim/campaign.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { createSim } from '../../src/sim/world.js';
import { corona, fly, pilot } from '../flarekit.js';
import { quiet } from '../flightkit.js';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);

if (args.includes('--meet')) meet(+opt('runs', 400), +opt('seed', 1));
else table(+opt('seeds', 12));

function table(count) {
  console.log('shares of your full shield and hull; taken and clear: without the flare -> with it');
  for (const hands of list('hands', 'average,good')) for (const wing of list('wing', '0,3').map(Number)) for (const number of list('sectors', '4,8,12').map(Number)) {
    const seeds = [];
    for (let seed = 1; seeds.length < count; seed++) if (corona({ seed, number, hands, wing }).space) seeds.push(seed);
    const flown = (seed, style, flare) => {
      const sim = corona({ seed, number, hands, wing });
      if (!flare) sim.space = null;
      return fly(sim, pilot(style, hands, seed));
    };
    const without = seeds.map((seed) => flown(seed, 'on', false));
    for (const style of list('styles', 'on,out,in')) {
      const withIt = seeds.map((seed) => flown(seed, style, true)), both = withIt.map((w, i) => [without[i], w]).filter(([a, b]) => a.clear && b.clear);
      const max = Math.max(...withIt.map((r) => r.burned));
      console.log(`${hands.padEnd(8)}wing ${wing} s${String(number).padEnd(3)}${style.padEnd(4)} the flare took ${(100 * mean(withIt.map((r) => r.burned))).toFixed(1)}% (worst ${(100 * max).toFixed(1)}%), in it ${mean(withIt.map((r) => r.inside)).toFixed(1)} s, raiders ${(100 * mean(withIt.map((r) => r.foes))).toFixed(0)}% of their time;`
        + ` taken ${mean(without.map((r) => r.taken)).toFixed(2)} -> ${mean(withIt.map((r) => r.taken)).toFixed(2)}, clear ${mean(both.map(([a]) => a.clear)).toFixed(0)} -> ${mean(both.map(([, b]) => b.clear)).toFixed(0)} s (${both.length} of ${count})`);
    }
  }
}

/** `runs` ordinary runs to sector 9 for each kind of pilot, nobody fighting: how many of their sectors drew a flare. */
function meet(runs, seed) {
  for (const side of ['compact', null, 'bloom']) {
    const rng = createRng(seed).fork('space event meet'), { campaign } = newWar(seed);
    let coronas = 0, events = 0, met = 0;
    for (let r = 0; r < runs; r++) {
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, side ? lineFor(campaign, side) : 0, castFor(campaign, side)), n = 0;
      for (;;) {
        const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }, run.ship) });
        if (run.sector >= 3 && sim.plan.environment === 'corona') coronas++;
        if (sim.space) n++;
        if (run.sector >= 9) break;
        run = advanceRun(run, { cleared: true, pilotLog: {}, flight: sim.flight, ...quiet() }, rng.pick(routeCards(run)));
      }
      events += n;
      if (n) met++;
    }
    console.log(`${side ?? 'no side'}: ${events} flares in ${runs} runs to sector 9, ${(events / runs).toFixed(3)} a run, in ${met} of them; ${(100 * events / coronas).toFixed(0)}% of the coronas from sector 3`);
  }
}
