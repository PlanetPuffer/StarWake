// How near each band every brood comes (tests/broodbands-*.test.js hold them and stay the authority), in a few minutes,
// for tuning the brood's numbers (src/sim/brood.js). Over every size and mix of stages, in every kind of sector a Bloom
// pilot meets (a report a kind), on each flight the test holds: the worst of each band's figures (not the two orderings holdsShapes also checks: sector 12 over
// sector 6, and a boss-less sector over its boss one), its limit, and the brood, sector and fit it
// came on.
//
//   node tests/tools/broodmargins.mjs [--held rival1,rival2,border,open,home-compact,home-hegemony] [--mixes all|uniform] [--each]
//
// --each adds a line a brood: its worst share of each ceiling, its lowest gunned figure and its wave size.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { abilitiesOf } from '../../src/sim/arsenal.js';
import { broodWave } from '../../src/sim/brood.js';
import { rankPerks } from '../../src/sim/ranks.js';
import { KINDS_HELD, MIXES, heldAt } from '../broodbands.js';
import { BANDS, BOSSLESS_FROM, BOSSLESS_OVER, GEAR_FITS, LAST, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, finaleOf, flownBy, flying, overBoss, pilot, rankFor, sectorWaves } from '../curvekit.js';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const slots = option('--held', KINDS_HELD.join(',')).split(',');
// One kind of sector a process: every mix plans its own waves, and all four kinds' do not fit one heap.
if (slots.length > 1) {
  for (const slot of slots) {
    console.log(`--- ${slot}`);
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), ...args.filter((a, i) => a !== '--held' && args[i - 1] !== '--held'), '--held', slot], { stdio: 'inherit' });
  }
  process.exit(0);
}
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });
const mixes = MIXES.filter((m) => option('--mixes', 'all') === 'all' || new Set(m).size === 1);

/** Each figure: its limit, whether the worst is the most ('max') or the least, and the worst met `{ v, at }`. */
const figure = (limit, way) => ({ limit, way, v: way === 'max' ? -Infinity : Infinity, at: '' });
const worst = {
  'attrition, % of its ceiling': figure(100, 'max'),
  'kill time, % of its ceiling': figure(100, 'max'),
  'step between like sectors': figure(BANDS.step, 'max'),
  'step into a boss-less sector': figure(BANDS.kinds, 'max'),
  'boss-less clear over its boss sector': figure(BOSSLESS_OVER, 'max'),
  'gun tracks: sector 12, all maxed': figure(BANDS.gunned, 'min'),
  'upgrades: stock sector 8': figure(BANDS.upgrades, 'min'),
};
const each = new Map(mixes.map((m) => [m.map((b) => b[0]).join(''), { attrition: 0, kill: 0, gunned: Infinity, wave: broodWave(m) }]));
const note = (name, v, at) => {
  const e = each.get(at.match(/\[(\w+)\]/)[1]);
  if (name.startsWith('attrition')) e.attrition = Math.max(e.attrition, v);
  if (name.startsWith('kill')) e.kill = Math.max(e.kill, v);
  if (name.startsWith('gun')) e.gunned = Math.min(e.gunned, v);
  const f = worst[name];
  if (f.way === 'max' ? v > f.v : v < f.v) Object.assign(f, { v, at });
};

function measure(of, gunned, ref_, at) {
  for (const { s, maxed, stock } of of) {
    const band = s <= BANDS.clear.last ? BANDS.clear : BANDS.deep;
    if (at.boss) {
      note('attrition, % of its ceiling', (100 * maxed.attrition) / ref_.attrition / band.attrition, `${at.name} s${s}`);
      note('kill time, % of its ceiling', (100 * maxed.killTime) / ref_.killTime / band.killTime, `${at.name} s${s}`);
    }
    if (s >= 7) note('step between like sectors', maxed.attrition / of[s - 2].maxed.attrition, `${at.name} s${s}`);
    if (s === 8) note('upgrades: stock sector 8', stock.attrition / ref_.attrition, at.name);
  }
  note('gun tracks: sector 12, all maxed', gunned.attrition / ref_.attrition, at.name);
}

for (const [slot, held] of slots.flatMap((k) => heldAt(k).map((h) => [h.mix.capital ? `${k}+ark` : k, h]))) {
  const flights = [
    ...flownBy('bloom').map((ship) => ({ fit: ship, stock: flying(ship, 1, 1, 'bloom'), maxed: flying(ship, 5, 1, 'bloom'), gunned: flying(ship, 5, 5, 'bloom'), lift: 0, ref: ref.stock ?? ref })),
    ...abilitiesOf('bloom').map((ability) => ['pulse', { ability }, [ability]]).concat([...GEAR_FITS.bloom, ...PRIMARY_FITS.bloom.map((id) => [id, {}])]
      .map(([primary, fit]) => [primary, fit, [primary, fit.shield, fit.secondary].filter(Boolean)])).map(([primary, fit, ids]) => ({
      fit: [primary, fit.shield, fit.secondary, fit.ability].filter(Boolean).join('+'), lift: rankPerks(rankFor(ids)).allyElites, ref,
      stock: pilot(1, 1, 'bloom', primary, fit), maxed: pilot(5, 1, 'bloom', primary, fit), gunned: pilot(5, 5, 'bloom', primary, fit),
    })),
  ];
  for (const fl of flights) {
    for (const brood of mixes) {
      const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, fl.stock, h, fl.lift, false, [], brood), maxed: armedCost(s, fl.maxed, h, fl.lift, false, [], brood) }));
      const of = shaped(held), fin = shaped(finaleOf(held)), name = `${slot} ${fl.fit} [${brood.map((b) => b[0]).join('')}]`;
      measure(of, armedCost(12, fl.gunned, held, fl.lift, false, [], brood), fl.ref, { boss: true, name });
      measure(fin, armedCost(12, fl.gunned, finaleOf(held), fl.lift, false, [], brood), fl.ref, { boss: false, name: `${name} boss-less` });
      for (let s = BOSSLESS_FROM; s <= LAST; s++) note('boss-less clear over its boss sector', overBoss(of[s - 1], fin[s - 1]).killTime, `${name} s${s}`);
      for (let s = 7; s <= LAST; s++) {
        note('step into a boss-less sector', fin[s - 1].maxed.attrition / of[s - 2].maxed.attrition, `${name} s${s}`);
        note('step between like sectors', of[s - 1].maxed.attrition / fin[s - 2].maxed.attrition, `${name} from boss-less, s${s}`);
      }
    }
  }
}
for (const [name, f] of Object.entries(worst)) console.log(`${name.padEnd(38)} ${f.v.toFixed(4).padStart(9)}  (${f.way === 'max' ? 'at most' : 'at least'} ${f.limit})  ${f.at}`);
if (args.includes('--each')) for (const [mix, e] of each) console.log(`[${mix}]`.padEnd(7), `waves +${(100 * e.wave).toFixed(1)}%`, ` attrition ${e.attrition.toFixed(1)}%  kill time ${e.kill.toFixed(1)}%  gunned ${e.gunned.toFixed(4)}`);
