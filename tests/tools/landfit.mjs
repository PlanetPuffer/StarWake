#!/usr/bin/env node
// Whether missions fit a laid out land (src/gen/places/), region by region: sites and targets a landing, and the convoys
// that find a road, of the landings that draw one (a third of seeds do, whatever the land: a share of all landings would
// measure the draw). `today` is the same biome's ground without the layout.
//
//   node tests/tools/landfit.mjs [--to 300] [--kinds today,caldera,rivers,basalt,vents] [--convoys]
//
// `--convoys`: only the seeds that draw a convoy, for a closer figure in less time; those with no road are named.
import { planLava } from '../../src/gen/places/lava.js';
import { planRegion } from '../../src/gen/places/regions.js';
import { planSurface, createTerrain } from '../../src/gen/terrain.js';
import { planSites } from '../../src/gen/sites.js';
import { planConvoySites, convoyKind } from '../../src/gen/convoys.js';

const args = process.argv.slice(2), value = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const to = Number(value('--to', 300)), only = args.includes('--convoys'), start = { x: 0, z: 0 }, SECTORS = [5, 6, 7];
const roles = ['hive', 'generator', 'hive', 'generator', 'hive', 'hive'];

for (const kind of value('--kinds', 'today,caldera,rivers,basalt,vents').split(',')) {
  let landings = 0, sites = 0, targets = 0, drawn = 0, roads = 0;
  const none = [];
  for (let seed = 1; seed <= to; seed++) {
    const draws = convoyKind(seed, SECTORS[0], 'lava') !== null;
    if ((only && !draws) || (kind !== 'today' && planRegion(seed, 'lava').kind !== kind)) continue;
    const terrain = createTerrain(kind === 'today' ? planSurface(seed, 'lava') : planSurface(seed, 'lava', null, planLava(seed)));
    landings++;
    for (const site of planSites(terrain, seed, { roles, sector: 6, start })) { sites++; targets += site.targets?.length ?? 0; }
    if (!draws) continue;
    const found = SECTORS.filter((sector) => planConvoySites(terrain, seed, { roles, sector, start }).convoy).length;
    drawn += SECTORS.length; roads += found;
    if (found < SECTORS.length) none.push(seed);
  }
  console.log(`${kind}: ${landings} landings, sites ${(sites / landings).toFixed(2)}, targets ${(targets / landings).toFixed(2)}, a convoy's road in ${(roads / drawn).toFixed(2)} of ${drawn}${none.length ? `, not on all of ${none.join(' ')}` : ''}`);
}
