// What a space event does to a sector (docs/superpowers/specs/2026-12-23-space-events-design.md), and how often a run
// meets one, or a dead ship. Sectors that drew one, flown by scripted hands (tests/spacekit.js) with it and without it, paired seed by
// seed: a pilot who fights on (`on`); with a flare, one who keeps out of it (`out`) and one who sits in it from start to
// end (`in`); with a comet, one who boosts in its trail when it is near (`use`), one who runs along it with the shield
// gone (`run`) and one who rides it all along (`ride`). Only flights that met it count.
//   node tests/tools/spaceevents.mjs [--kind flare|comet] [--hands average,good] [--sectors 4,8,12] [--styles on,out,in] [--wing 0,3] [--seeds 12] [--boss carrier] [--set '{"tail":1000}']
//   node tests/tools/spaceevents.mjs --meet [--runs 400] [--seed 1]     ordinary runs to sector 10, routed at random
import { createRng } from '../../src/core/rng.js';
import { castFor, lineFor, newWar } from '../../src/sim/campaign.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { advanceRun, createRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { createSim } from '../../src/sim/world.js';
import { COMET, FLARE } from '../../src/sim/spaceevents.js';
import { fly, pilot, stage } from '../spacekit.js';
import { quiet } from '../flightkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);

const KINDS = { flare: { in: ['corona', 'belt', 'wrecks', 'ringed'], styles: 'on,out,in', numbers: FLARE }, comet: { in: ['belt', 'wrecks', 'ringed'], styles: 'on,use,run,ride', numbers: COMET } };

if (args.includes('--meet')) meet(+opt('runs', 400), +opt('seed', 1));
else table(opt('kind', 'flare'), +opt('seeds', 12));

function table(kind, count) {
  const { in: environments, styles, numbers } = KINDS[kind];
  Object.assign(numbers, JSON.parse(opt('set', '{}')));
  console.log(`a ${kind}; shares of your full shield and hull; taken and clear: without it -> with it`);
  for (const hands of list('hands', 'average,good')) for (const wing of list('wing', '0,3').map(Number)) for (const number of list('sectors', '4,8,12').map(Number)) {
    const seeds = [], open = (seed) => stage({ seed, number, hands, wing, boss: opt('boss', null), environment: environments[seed % environments.length] });
    for (let seed = 1; seeds.length < count; seed++) if (open(seed).space?.kind === kind) seeds.push(seed);
    const flown = (seed, style, there) => {
      const sim = open(seed);
      if (!there) sim.space = null;
      return fly(sim, pilot(style, hands, seed));
    };
    const without = seeds.map((seed) => flown(seed, 'on', false));
    for (const style of list('styles', styles)) {
      const pairs = seeds.map((seed, i) => [without[i], flown(seed, style, true)]).filter(([, w]) => w.met); // a slow pilot's flight may end before its wave
      const withIt = pairs.map(([, w]) => w), both = pairs.filter(([a, b]) => a.clear && b.clear);
      const max = Math.max(...withIt.map((r) => r.burned)), of = (k) => mean(withIt.map((r) => r[k]));
      console.log(`${hands.padEnd(8)}wing ${wing} s${String(number).padEnd(3)}${style.padEnd(5)}`
        + (kind === 'flare' ? ` the flare took ${(100 * of('burned')).toFixed(1)}% (worst ${(100 * max).toFixed(1)}%),` : ` boosting free ${of('free').toFixed(1)} s,`)
        + ` in it ${of('inside').toFixed(1)} s (never: ${withIt.filter((r) => !r.inside).length}), raiders ${(100 * of('foes')).toFixed(0)}% of their time;`
        + ` taken ${mean(pairs.map(([a]) => a.taken)).toFixed(2)} -> ${of('taken').toFixed(2)}, clear ${mean(both.map(([a]) => a.clear)).toFixed(0)} -> ${mean(both.map(([, b]) => b.clear)).toFixed(0)} s (${both.length}), met in ${pairs.length} of ${count}`);
    }
  }
}

/**
 * `runs` ordinary runs to the end of sector 10 for each kind of pilot, over 20 wars, nobody fighting: how many of them drew
 * a flare and a comet, and had a dead ship (src/sim/deadship.js).
 */
function meet(runs, seed) {
  for (const side of ['compact', 'hegemony', null, 'bloom']) {
    const rng = createRng(seed).fork('space event meet'), wars = Array.from({ length: 20 }, (_, i) => newWar(seed + i).campaign);
    const drew = { flare: 0, comet: 0 }, met = { flare: 0, comet: 0, any: 0 };
    let sectors = 0, wrecks = 0, wrecked = 0;
    for (let r = 0; r < runs; r++) {
      const campaign = wars[r % wars.length], seen = new Set();
      let wreck = 0;
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, side ? lineFor(campaign, side) : 0, castFor(campaign, side));
      for (;;) {
        const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }, run.ship) });
        if (run.sector >= 3) sectors++;
        if (run.deadShip) wreck++;
        if (sim.space) {
          drew[sim.space.kind]++;
          seen.add(sim.space.kind);
        }
        if (run.sector >= 10) break;
        run = advanceRun(run, { cleared: true, pilotLog: {}, flight: sim.flight, space: sim.space, ...quiet() }, rng.pick(routeCards(run)));
      }
      for (const kind of seen) met[kind]++;
      if (seen.size) met.any++;
      wrecks += wreck;
      if (wreck) wrecked++;
    }
    const share = (n) => `${(100 * n / runs).toFixed(1)}%`;
    console.log(`${(side ?? 'no side').padEnd(9)} of ${runs} runs to sector 10, ${share(met.flare)} met a flare, ${share(met.comet)} a comet, ${share(met.any)} either; ${((drew.flare + drew.comet) / runs).toFixed(2)} events a run, in ${(100 * (drew.flare + drew.comet) / sectors).toFixed(0)}% of the sectors from 3 on; ${share(wrecked)} a dead ship, ${(wrecks / runs).toFixed(2)} a run`);
  }
}
