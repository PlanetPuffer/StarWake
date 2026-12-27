// The Bloom's gear against its bands and parity, fast, for tuning its numbers (the creature expansion, PR 5).
//
//   node tests/tools/bloomgear.mjs ['{"acidsprayer":{"l5.burn":47},"sporepod":{"l5.damage":80}}'] ['[["acidsprayer",{}]]']
//
// The first argument overrides item numbers (`<level>.<stat>`, in memory only); the second the fits to measure
// (default: the pulse blasters, then curvekit.js GEAR_FITS.bloom). For each fit and each territory a Bloom pilot meets
// (the navies' space, their border, open space) it prints sector 12's maxed attrition and kill time and the gunned
// attrition against the reference, and the worst of each band over the sectors ([A] attrition, [K] kill time, over 1
// breaks; the step; [up] stock sector 8), with the pilot's rank lift as tests/curve.test.js has it; then each piece's
// gain and the navies' same pieces (the parity test's numbers). tests/curve.test.js stays the authority.
import { ITEMS } from '../../src/sim/arsenal.js';
import { rankPerks } from '../../src/sim/ranks.js';
import { SIDE_IDS } from '../../src/sim/sides.js';
import { BORDER_FROM, fillTerritory } from '../../src/sim/territory.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { BANDS, GEAR_FITS, LAST, STOCK, armedCost, bossSoak, cost, pilot, rankFor, sectorWaves } from '../curvekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const over = JSON.parse(process.argv[2] ?? '{}');
for (const [id, o] of Object.entries(over)) for (const [k, v] of Object.entries(o)) {
  const [part, key] = k.split('.');
  ITEMS[id][part][key] = v;
}
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const ref = cost(3, STOCK, { waves: sectorWaves(3), boss: bossSoak(3) });
const heldBy = (slot) => ({ territory: fillTerritory(slot, 'bloom', SIDE_IDS.find((r) => r !== 'bloom')), mix: SOLO });
const places = [['Compact', heldBy('rival1')], ['Hegemony', heldBy('rival2')], ['border', heldBy('border')], ['open', heldBy('open')]];
const firstOf = (held) => (held.territory.kind === 'border' ? BORDER_FROM : 6);
const fits = process.argv[3] ? JSON.parse(process.argv[3]) : [['pulse', {}], ...GEAR_FITS.bloom];

for (const [primary, fit] of fits) {
  const ids = [primary, fit.shield, fit.secondary], rank = rankFor(ids);
  const lift = rankPerks(rank).allyElites, regulars = rankPerks(rank).squadTier === 'regular';
  const maxed = pilot(5, 1, 'bloom', primary, fit), gunned = pilot(5, 5, 'bloom', primary, fit), stock = pilot(1, 1, 'bloom', primary, fit);
  const lines = [];
  let holds = true;
  for (const [name, held] of places) {
    const of = sectors.map((s) => ({ stock: armedCost(s, stock, held, lift, regulars), maxed: armedCost(s, maxed, held, lift, regulars) }));
    const g = armedCost(12, gunned, held, lift, regulars).attrition / ref.attrition;
    let a = 0, k = 0, step = 0;
    sectors.forEach((s, i) => {
      const band = s <= 12 ? BANDS.clear : BANDS.deep;
      a = Math.max(a, of[i].maxed.attrition / ref.attrition / band.attrition);
      k = Math.max(k, of[i].maxed.killTime / ref.killTime / band.killTime);
    });
    for (let s = Math.max(7, firstOf(held) + 1); s <= LAST; s++) step = Math.max(step, of[s - 1].maxed.attrition / of[s - 2].maxed.attrition);
    const up = of[7].stock.attrition / ref.attrition;
    if (a > 1 || k > 1 || step > BANDS.step || g < BANDS.gunned || up < BANDS.upgrades) holds = false;
    lines.push(`${name}: a12 ${(of[11].maxed.attrition / ref.attrition).toFixed(3)} k12 ${(of[11].maxed.killTime / ref.killTime).toFixed(3)} gunned ${g.toFixed(3)} [A ${a.toFixed(3)} K ${k.toFixed(3)} step ${step.toFixed(3)} up ${up.toFixed(2)}]`);
  }
  const gain = armedCost(12, pilot(5, 1, 'bloom')).attrition / armedCost(12, maxed).attrition;
  console.log(`${[primary, fit.secondary].filter(Boolean).join(' + ')}: gain ×${gain.toFixed(4)} ${holds ? 'holds' : 'BREAKS'}\n  ${lines.join('\n  ')}`);
}
const gain = (side, p, f = {}) => (armedCost(12, pilot(5, 1, side)).attrition / armedCost(12, pilot(5, 1, side, p, f)).attrition).toFixed(4);
console.log(`navies (Compact, Hegemony): primary ${gain('compact', 'beamcarbine')} ${gain('hegemony', 'massdriver')}; second item ${gain('compact', 'pulse', { shield: 'refractor' })} ${gain('hegemony', 'pulse', { secondary: 'siegemortar' })}; both ${gain('compact', 'beamcarbine', { shield: 'refractor' })} ${gain('hegemony', 'massdriver', { secondary: 'siegemortar' })}`);
