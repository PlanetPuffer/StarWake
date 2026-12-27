// How often what you guard is kept: the escort's convoy and the story's beacon tender beside each other, the defend's
// station (alone, in your own space) and the story's living hull likewise, as the escort's and defend's own tests measure it (tests/escortkit.js): with you idle, and with a stand-in who does a share of the model
// pilot's damage to whatever is nearest it; alone, in open space, for each side and none. For a change to either.
//   node tests/tools/escorts.mjs [--kinds escort,beacon,defend,wound] [--sides compact,hegemony,bloom,none] [--shares 0,0.25,0.5]
//     [--sectors 4,8,12] [--seeds 8] [--tough 2] (the tender's TENDER_TOUGH's stand-in, or the hull's HULL_TOUGH's)
import { pilot } from '../curvekit.js';
import { flyDefend, flyEscort } from '../escortkit.js';
import { TENDER_TOUGH } from '../../src/sim/beacon.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { SIDE_IDS } from '../../src/sim/sides.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { HULL_TOUGH } from '../../src/sim/wound.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const SEEDS = +opt('seeds', 8), TOUGH = +opt('tough', 0);

function sectorOf(kind, side, number, seed) {
  const run = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, boss: null, territory: fillTerritory(kind === 'defend' ? 'yours' : 'open', side, ...(kind === 'defend' ? [SIDE_IDS.find((id) => id !== side)] : [])), mix: { kind, wing: 0 } };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }) });
  sim.invincible = true;
  const [guarded, now] = kind === 'beacon' ? [sim.freighters, TENDER_TOUGH] : kind === 'wound' ? [[sim.station], HULL_TOUGH] : [[], 1];
  if (TOUGH) for (const f of guarded) for (const at of ['hull', 'hullMax', 'shield', 'shieldMax']) f.dmg[at] *= TOUGH / now;
  return sim;
}

for (const share of list('shares', '0,0.25,0.5').map(Number)) for (const kind of list('kinds', 'escort,beacon')) for (const name of list('sides', 'compact,hegemony,bloom,none')) {
  const side = name === 'none' ? null : name;
  if ((kind === 'escort' || kind === 'defend') && !SIDE_IDS.includes(side)) continue; // the navies' alone
  const by = list('sectors', '4,8,12').map(Number).map((number) => {
    let won = 0;
    for (let seed = 1; seed <= SEEDS; seed++) if ((kind === 'defend' || kind === 'wound' ? flyDefend : flyEscort)(sectorOf(kind, side, number, seed), share ? pilot(number <= 4 ? 3 : 5, 1, side ?? undefined) : null, share) > 0) won++;
    return [number, won];
  });
  console.log(`${share ? `defended at ${share}` : 'idle'}  ${kind.padEnd(6)} ${name.padEnd(8)} ${by.map(([n, w]) => `sector ${n}: ${w}/${SEEDS}`).join('  ')}  all ${by.reduce((n, [, w]) => n + w, 0)}/${by.length * SEEDS}`);
}
