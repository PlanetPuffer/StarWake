// The difficulty model's figures for a capital raid (tests/curvekit.js raidCost, tests/curve.test.js), for tuning a
// capital's fire intervals (its plan's `fireEvery`) in seconds rather than the whole curve.
//
//   node tests/tools/raidband.mjs [--tests <folder>] ['{"meridian":{"pdturret":1.9},"bastion":{"pdturret":2.4,"terracegun":0.55}}']
//
// For each pilot who meets one: the gunned pilot's sector 12 attrition (at least BANDS.gunned), the worst step from the
// rival's space the sector before (at most BANDS.step), the worst step between raids, the most a maxed pilot's sector
// takes over the reference (at most its clear or deep band) and a stock pilot's sector 8 (at least BANDS.upgrades).
// `--tests` is another checkout's `tests`, to compare. `tests/curve.test.js` stays the authority.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), json = args.find((a) => a.startsWith('{'));
const at = args.indexOf('--tests'), tests = resolve(at >= 0 ? args[at + 1] : join(import.meta.dirname, '..'));
const load = (path) => import(pathToFileURL(join(tests, path)));
const k = await load('curvekit.js');
const { fillTerritory } = await load('../src/sim/territory.js'), { SOLO } = await load('../src/sim/sectormix.js');
const tries = JSON.parse(json ?? '{}');
const ref = k.cost(k.REFERENCE_SECTOR, k.STOCK);

for (const [side, holder] of [['hegemony', 'compact'], [null, 'compact'], ['bloom', 'compact'], ['compact', 'hegemony'], ['compact', 'bloom'], ['hegemony', 'bloom']]) {
  const design = { compact: 'meridian', hegemony: 'bastion', bloom: 'hiveark' }[holder];
  const opts = { side, ...(tries[design] ? { fireEvery: tries[design] } : {}) };
  const held = { territory: holder === 'bloom' ? { kind: 'rival', sides: ['bloom'] } : fillTerritory('rival1', side, holder), mix: SOLO }; // the Hive-ark's card holds the Bloom's space
  const stock = k.pilot(1, 1, side), maxed = k.pilot(5, 1, side);
  let step = 0, raidStep = 0, most = 0, prev = null;
  for (let s = 8; s <= k.LAST; s++) {
    const m = k.raidCost(s, maxed, holder, opts);
    // the step into an incursion is not held (see the incursion design, §2): the Hive-ark's step is taken from these
    const from = holder === 'bloom' ? ['rival1', 'open'].map((slot) => ({ territory: fillTerritory(slot, side, side === 'compact' ? 'hegemony' : 'compact'), mix: SOLO })) : [held];
    const before = Math.min(...from.map((h) => k.cost(s - 1, maxed, { waves: k.sectorWaves(s - 1, { held: h, you: side }), boss: 0 }).attrition));
    step = Math.max(step, m.attrition / before);
    if (prev) raidStep = Math.max(raidStep, m.attrition / prev);
    prev = m.attrition;
    most = Math.max(most, m.attrition / ref.attrition / (s <= k.BANDS.clear.last ? k.BANDS.clear.attrition : k.BANDS.deep.attrition));
  }
  const gunned = k.raidCost(12, k.pilot(5, 5, side), holder, opts).attrition / ref.attrition;
  const eight = k.raidCost(8, stock, holder, opts).attrition / ref.attrition;
  console.log(`${design.padEnd(9)} ${(side ?? 'unaligned').padEnd(9)} gunned ${gunned.toFixed(3)} (>= ${k.BANDS.gunned})  step in ${((step - 1) * 100).toFixed(1)}% (<= 8)  raid to raid ${((raidStep - 1) * 100).toFixed(1)}%  most ${(100 * most).toFixed(0)}% of its band  stock 8 ${eight.toFixed(2)}x (>= ${k.BANDS.upgrades})`);
}
