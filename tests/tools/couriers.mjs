// How often a courier is caught: an intercept's one and the two of the story's split (sim/split.js) beside each other, by
// stock ship, flown as the intercept's own tests fly it (tests/escortkit.js): a stand-in goes after the nearer courier and
// then the other, doing a share of the model pilot's damage while within reach. Each row: how many were won, how many had
// both stopped, when the first and the second went down (the median, seconds of the clock's 75), and the latest second.
//   node tests/tools/couriers.mjs [--kinds intercept,split] [--ships wayfarer,...] [--sides compact,hegemony,bloom,none]
//     [--shares 0.5] [--sectors 5,8,12] [--seeds 6] [--level 0] (your tracks, 0 stock; unset, the test's: 3, then 5 past sector 4)
import { pilot } from '../curvekit.js';
import { flyIntercept } from '../escortkit.js';
import { SHIP_IDS, shipStats, startingProgress } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { SIDE_IDS } from '../../src/sim/sides.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { createSim } from '../../src/sim/world.js';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const SEEDS = +opt('seeds', 6), LEVEL = opt('level', null);

function sectorOf(kind, side, number, seed, id) {
  const run = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, boss: null, territory: fillTerritory('open', side), mix: { kind, wing: 0 } };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }, id) });
  sim.invincible = true;
  return sim;
}
const mid = (xs) => (xs.length ? xs.sort((a, b) => a - b)[xs.length >> 1].toFixed(0) : '-');

for (const share of list('shares', '0.5').map(Number)) for (const kind of list('kinds', 'intercept,split')) for (const id of list('ships', SHIP_IDS.join(','))) {
  let flown = 0, won = 0, both = 0;
  const first = [], second = [];
  for (const name of list('sides', 'compact,hegemony,bloom,none')) {
    const side = name === 'none' ? null : name;
    if (kind === 'intercept' && !SIDE_IDS.includes(side)) continue; // the navies' alone
    for (const number of list('sectors', '5,8,12').map(Number)) for (let seed = 1; seed <= SEEDS; seed++) {
      const level = LEVEL === null ? (number <= 4 ? 3 : 5) : Number(LEVEL);
      const out = flyIntercept(sectorOf(kind, side, number, seed, id), share ? pilot(level, 1, side ?? undefined, 'pulse', { ship: id }) : null, share);
      flown++;
      if (out.won) won++;
      if (out.saved === 2) both++;
      if (out.downs[0]) first.push(out.downs[0]);
      if (out.downs[1]) second.push(out.downs[1]);
    }
  }
  console.log(`${share ? `at ${share}` : 'idle'}  ${kind.padEnd(9)} ${id.padEnd(12)} won ${won}/${flown}  both ${both}/${flown}  first ${mid(first)} s  second ${mid(second)} s, latest ${second.length ? Math.max(...second).toFixed(0) : '-'} s`);
}
