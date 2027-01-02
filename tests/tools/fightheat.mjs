// How hot ordinary fights run for their music (src/audio/heat.js): flights by a scripted hand, and for each how full every part of the number is, and the share of the fight every level
// is asked for and played. `node tests/tools/fightheat.mjs [--sectors 1,3,6,9,12] [--seeds 1,2] [--hand average|good] [--most 240] [--json <file>]` (`--json`: every look too).
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { holdSlot } from '../../scripts/test-slots.mjs';
import { FULL } from '../../src/audio/heat.js';
import { flownHeat, heatShares } from '../heatkit.js';

const { values: { sectors, seeds, hand, most, json } } = parseArgs({ options: { sectors: { type: 'string', default: '1,3,6,9,12' }, seeds: { type: 'string', default: '1,2' }, hand: { type: 'string', default: 'average' }, most: { type: 'string', default: '240' }, json: { type: 'string' } } });
await holdSlot();
const all = [], pc = (x) => String(Math.round(100 * x)).padStart(3), list = (text) => text.split(',').map(Number);
console.log('sector seed    s waves (- not over, x fell) | mean % of full: missiles firing lost shooting hits | mean sum | % asked 1 2 3 4 | % played 0 1 2 3 4 | steps');
for (const sector of list(sectors)) for (const seed of list(seeds)) {
  const flight = await flownHeat({ sector, seed, hand, most: Number(most) }), { fought, full, mean, asked, played, steps } = heatShares(flight);
  all.push({ sector, seed, hand, ...flight });
  console.log(`${String(sector).padStart(6)} ${String(seed).padStart(4)} ${String(Math.round(fought)).padStart(4)} ${flight.looks.at(-1).wave + 1}/${flight.waves}${flight.cleared ? ' ' : flight.fell ? 'x' : '-'}  | ${Object.keys(FULL).map((k) => pc(full[k])).join('   ')} | ${mean.toFixed(2)} | ${asked.slice(1).map(pc).join(' ')} | ${played.map(pc).join(' ')} | ${steps}`);
}
if (json) writeFileSync(json, JSON.stringify(all));
