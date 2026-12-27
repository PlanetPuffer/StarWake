// Bloom incursions against their bands, in a few minutes, for tuning their sizes (INCURSION_WAVES in src/sim/run.js):
// for each pilot (unaligned, Compact, Hegemony), each ship it flies and, with --gear, each gear fit, new primary,
// the penetration missile and each ability, sectors 1-15 as boss sectors and boss-less ones: the most attrition and boss-sector kill time against the
// incursion's ceilings and where, the stock sector 8, the gunned sector 12 (both shapes) and the boss-less clear over
// the boss sector's. --brief: each pilot's worst of each over all its loadouts, and who. tests/curve.test.js stays the
// authority.
//   node tests/tools/incursion.mjs ['{"compact":{"bodies":0.8}}'] [unaligned|compact|hegemony ...] [--gear] [--brief]
import { BLOOM_FROM } from '../../src/sim/territory.js';
import { BLOOM_BODIES, INCURSION_WAVES } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { ITEMS, abilitiesOf } from '../../src/sim/arsenal.js';
import { rankPerks } from '../../src/sim/ranks.js';
import {
  GEAR_FITS, INCURSION, LAST, PRIMARY_FITS, REFERENCE_SECTOR, armedCost, bossSoak, cost, finaleOf, flownBy, flying, overBoss, pilot, rankFor, sectorWaves,
} from '../curvekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const gear = args.includes('--gear'), brief = args.includes('--brief');
const json = args.find((a) => a.startsWith('{'));
if (json) for (const [id, over] of Object.entries(JSON.parse(json))) Object.assign(INCURSION_WAVES[id], over);
const asked = args.filter((a) => ['unaligned', 'compact', 'hegemony'].includes(a));
const names = asked.length ? asked : ['unaligned', 'compact', 'hegemony'];

const ref = cost(REFERENCE_SECTOR, pilot(1));
const held = { territory: { kind: 'rival', sides: ['bloom'] }, mix: SOLO };
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const boss = sectors.map((s) => bossSoak(s));
const f = (v) => v.toFixed(3);

/** A pilot's loadouts: `[name, stock, maxed, gunned, costAt(s, pilot, held)]`. */
function loadouts(side) {
  const plain = (s, p, h) => cost(s, p, { waves: sectorWaves(s, { held: h, you: side }), boss: h.finale ? 0 : boss[s - 1] });
  const armed = (rank) => (s, p, h) => armedCost(s, p, h, rankPerks(rank).allyElites);
  const loads = flownBy(side).map((ship) => [ship, flying(ship, 1, 1, side), flying(ship, 5, 1, side), flying(ship, 5, 5, side), plain]);
  if (!gear || !side) return loads;
  const fitted = (name, primary, fit) => loads.push([name, pilot(1, 1, side, primary, fit), pilot(5, 1, side, primary, fit), pilot(5, 5, side, primary, fit),
    armed(rankFor([primary, fit.shield, fit.secondary, fit.ability].filter(Boolean)))]);
  for (const [primary, fit] of GEAR_FITS[side]) fitted([primary, ...Object.values(fit)].join(' + '), primary, fit);
  for (const primary of PRIMARY_FITS[side]) fitted(primary, primary, {});
  fitted('penetrator', 'pulse', { secondary: 'penetrator' });
  for (const ability of abilitiesOf(side)) fitted(ITEMS[ability].name, 'pulse', { ability });
  return loads;
}

function figures(stock, maxed, gunned, costAt) {
  const rows = (h) => sectors.map((s) => ({ s, stock: costAt(s, stock, h), maxed: costAt(s, maxed, h) }));
  const of = rows(held), fin = rows(finaleOf(held));
  const worst = (list, key) => list.filter((r) => r.s >= BLOOM_FROM).reduce((m, r) => {
    const x = r.maxed[key] / ref[key], v = x / (r.s <= 12 ? INCURSION.clear : INCURSION.deep)[key];
    return v > m.v ? { v, s: r.s, x } : m;
  }, { v: 0 });
  const g = costAt(12, gunned, held).attrition / ref.attrition, gf = costAt(12, gunned, finaleOf(held)).attrition / ref.attrition;
  return {
    attr: worst(of, 'attrition'), finAttr: worst(fin, 'attrition'), kill: worst(of, 'killTime'),
    stock8: of[7].stock.attrition / ref.attrition, gunned: Math.min(g, gf),
    over: Math.max(...sectors.slice(2).map((s) => overBoss(of[s - 1], fin[s - 1]).killTime)),
  };
}

const show = (w) => `${f(w.x)}x=${(100 * w.v).toFixed(1)}% s${w.s}`;
for (const name of names) {
  const side = name === 'unaligned' ? null : name;
  const { bodies, fusions } = INCURSION_WAVES[name];
  console.log(`\n${name}: bodies x${f(bodies * BLOOM_BODIES)} of an ordinary sector's, fusions ${fusions}`);
  const all = loadouts(side).map(([what, ...of]) => [what, figures(...of)]);
  for (const [what, r] of brief ? [] : all) {
    console.log(`  ${what}: attr ${show(r.attr)} | boss-less attr ${show(r.finAttr)} | kill ${show(r.kill)} | stock8 ${f(r.stock8)} gunned ${f(r.gunned)} over x${f(r.over)}`);
  }
  if (!brief) continue;
  const most = (key, of = (r) => r[key].v) => all.reduce((m, [what, r]) => (of(r) > m[0] ? [of(r), what, r] : m), [-Infinity]);
  for (const key of ['attr', 'finAttr', 'kill']) { const [, what, r] = most(key); console.log(`  most ${key} ${show(r[key])} (${what})`); }
  for (const key of ['stock8', 'gunned']) { const [, what, r] = most(key, (x) => -x[key]); console.log(`  least ${key} ${f(r[key])} (${what})`); }
  console.log(`  most boss-less clear x${f(most('over', (r) => r.over)[0])}`);
}
