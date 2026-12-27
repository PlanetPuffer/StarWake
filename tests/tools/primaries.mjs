// The new common primaries (docs/superpowers/specs/2026-12-07-new-primaries-design.md, §7), and a side's own primary
// when named (the Beam carbine, §5: for its side only, alone and beside the side's second item), against every band,
// fast, for tuning their numbers.
//
//   node tests/tools/primaries.mjs ['{"needlegun":{"l5.damage":12.6,"l5.rate":16}}'] ['needlegun,scatter'] [--squad]
//
// The first argument overrides item numbers (`<level>.<stat>`, in memory only); the second the primaries to measure
// (default: every common primary with a rank, the new ones). For each and each playable side, at the rank that sells it
// (curvekit.js rankFor: its lift to your wing's elite odds, a Colonel's regulars), over every territory and squadron
// kind tests/curve.test.js holds for that side, both shapes of sector (with its boss and boss-less): the worst of each
// band figure and where (attrition and kill time as shares of their band, over 1 breaks; the step, within a shape and
// between them; a boss-less sector's clear over its boss version's; the gunned and upgrades floors as multiples of the
// reference), whether every band holds, its gain over the pulse blasters in sector 12, and, for a side in
// curvekit.js PRIMARY_ENVELOPE, whether each figure sits no worse than the scatter gun's or the rail driver's. With
// --flat, the scatter gun is measured as it was before its falloff (as the envelope takes it); --landed=<share> rates it
// as if that share of its spread landed (curvekit.js SPREAD_LANDED); --side=<side> measures one side (for --squad, which needs
// `node --max-old-space-size=8192` and a side at a time). With
// --squad, also the worst over squadbands.js's squadron mates (every count of places and mix, with and without your
// capital). tests/curve.test.js and tests/curvesquad-*.test.js stay the authority.
import { ITEMS, PRIMARY_IDS } from '../../src/sim/arsenal.js';
import { rankPerks } from '../../src/sim/ranks.js';
import { PLAYABLE_SIDES, SIDE_IDS } from '../../src/sim/sides.js';
import { BORDER_FROM, fillTerritory } from '../../src/sim/territory.js';
import { SOLO, SQUADRON_WING } from '../../src/sim/sectormix.js';
import { CAPITALS } from '../../src/sim/capitalraid.js';
import {
  BANDS, BOSSLESS_FROM, BOSSLESS_OVER, GEAR_FITS, LAST, PRIMARY_ENVELOPE, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, finaleOf,
  overBoss, pilot, rankFor, sectorWaves,
} from '../curvekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), squads = args.includes('--squad'), flat = args.includes('--flat'), landed = args.find((a) => a.startsWith('--landed='))?.slice(9), oneSide = args.find((a) => a.startsWith('--side='))?.slice(7), fit = { flat, ...(landed ? { landed: Number(landed) } : {}) }, [json, only] = args.filter((a) => !a.startsWith('--'));
for (const [id, o] of Object.entries(JSON.parse(json ?? '{}'))) for (const [k, v] of Object.entries(o)) {
  const [part, key] = k.split('.');
  ITEMS[id][part][key] = v;
}
const guns = only ? only.split(',') : PRIMARY_IDS.filter((id) => ITEMS[id].rank !== undefined && ITEMS[id].side === undefined);
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });

// The kinds of sector tests/curve.test.js holds a side's pilot to (its KINDS), each with your capital or not.
const squad = (role, wing, capital = false) => ({ kind: 'squadron', role, wing, ...(capital ? { capital: true } : {}) });
const KINDS = [
  ['yours', squad('defence', 2)], ['yours', squad('defence', 4)], ['rival1', squad('attack', 2)], ['rival1', squad('attack', 4)],
  ['yours', squad('defence', 2, true)], ['yours', squad('defence', 4, true)], ['rival1', squad('attack', 2, true)], ['rival1', squad('attack', 4, true)],
  ['rival1', SOLO], ['rival2', SOLO], ['border', SOLO], ['open', SOLO],
];
const heldBy = (side, slot, mix) => ({ territory: fillTerritory(slot, side, SIDE_IDS.find((r) => r !== side)), mix: mix.capital ? { ...mix, capital: CAPITALS[side] } : mix });
const territoriesOf = (side) => {
  const all = KINDS.filter(([, mix]) => SIDE_IDS.includes(side) || mix === SOLO).map(([slot, mix]) => heldBy(side, slot, mix));
  return all.filter((t, i) => all.findIndex((u) => JSON.stringify(u) === JSON.stringify(t)) === i);
};
const firstOf = (held) => (held.territory.kind === 'border' ? BORDER_FROM : 6);
const name = (h) => `${h.mix.kind === 'squadron' ? `${h.mix.role} ${h.mix.wing}${h.mix.capital ? ' +capital' : ''}` : 'solo'} ${h.territory.kind}:${h.territory.sides.join('/')}`;

// squadbands.js's mates: every count of places, one tier up to the places, mixed, each with everything bought, its edges.
const EDGES = [['rookie', 'regular+'], ['rookie', 'rookie+'], ['regular+', 'veteran'], ['rookie+', 'veteran'], ['rookie', 'regular+', 'regular+'], ['rookie', 'rookie+', 'rookie+']];
const squadsOf = (wing) => [
  ...['', '+'].flatMap((up) => [
    ...['rookie', 'regular', 'veteran'].flatMap((tier) => Array.from({ length: wing }, (_, i) => Array(i + 1).fill(`${tier}${up}`))),
    Array.from({ length: wing }, (_, i) => `${['veteran', 'rookie', 'regular'][i % 3]}${up}`),
  ]),
  ...EDGES.filter((m) => m.length <= wing),
];

/** The worst of each band figure for `primary` flown for `side` over `places` (`[[label, held, mates]]`), at `rank`. */
function figures(side, primary, rank, places, fit = {}) {
  const lift = rankPerks(rank).allyElites;
  const stock = pilot(1, 1, side, primary, fit), maxed = pilot(5, 1, side, primary, fit), gunned = pilot(5, 5, side, primary, fit);
  const worst = { attrition: [0], killTime: [0], step: [0], into: [0], back: [0], clear: [0] }, least = { gunned: [Infinity], upgrades: [Infinity] };
  const up = (o, k, v, where) => { if (v > o[k][0]) o[k] = [v, where]; };
  const down = (o, k, v, where) => { if (v < o[k][0]) o[k] = [v, where]; };
  for (const [label, held, mates] of places) {
    const regulars = !!held.mix.capital && rankPerks(rank).squadTier === 'regular';
    const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, regulars, mates), maxed: armedCost(s, maxed, h, lift, regulars, mates) }));
    const of = shaped(held), fin = shaped(finaleOf(held));
    for (const r of of) {
      const band = r.s <= BANDS.clear.last ? BANDS.clear : BANDS.deep;
      up(worst, 'attrition', r.maxed.attrition / ref.attrition / band.attrition, `${label} s${r.s}`);
      up(worst, 'killTime', r.maxed.killTime / ref.killTime / band.killTime, `${label} s${r.s}`);
    }
    for (let s = BOSSLESS_FROM; s <= LAST; s++) up(worst, 'clear', overBoss(of[s - 1], fin[s - 1]).killTime / BOSSLESS_OVER, `${label} s${s}`);
    for (let s = Math.max(7, firstOf(held) + 1); s <= LAST; s++) {
      up(worst, 'step', Math.max(of[s - 1].maxed.attrition / of[s - 2].maxed.attrition, fin[s - 1].maxed.attrition / fin[s - 2].maxed.attrition) / BANDS.step, `${label} s${s}`);
      up(worst, 'into', fin[s - 1].maxed.attrition / of[s - 2].maxed.attrition / BANDS.kinds, `${label} s${s}`);
      up(worst, 'back', of[s - 1].maxed.attrition / fin[s - 2].maxed.attrition / BANDS.step, `${label} s${s}`);
    }
    for (const h of [held, finaleOf(held)]) down(least, 'gunned', armedCost(12, gunned, h, lift, regulars, mates).attrition / ref.attrition / BANDS.gunned, label);
    for (const rows of [of, fin]) down(least, 'upgrades', rows[7].stock.attrition / ref.attrition / BANDS.upgrades, label);
  }
  const holds = Object.values(worst).every(([v]) => v <= 1) && Object.values(least).every(([v]) => v >= 1);
  return { worst, least, holds };
}

const line = ({ worst, least }) => [
  ...Object.entries(worst).map(([k, [v, where]]) => `${k} ${v.toFixed(3)} (${where})`),
  ...Object.entries(least).map(([k, [v, where]]) => `${k} ${v.toFixed(3)} (${where})`),
].join('\n    ');
const gainOf = (side, primary, fit) => armedCost(12, pilot(5, 1, side)).attrition / armedCost(12, pilot(5, 1, side, primary, fit)).attrition;

console.log('Each figure a share of its band: a ceiling over 1, or a floor under 1, breaks.');
for (const primary of guns) {
  const own = ITEMS[primary].side;
  const flights = own ? GEAR_FITS[own].filter(([id]) => id === primary).map(([, gear]) => [own, { ...gear, flat }]) : PLAYABLE_SIDES.map((side) => [side, primary === 'scatter' ? fit : { flat }]); // --landed is the scatter gun's
  for (const [side, its] of flights.filter(([s]) => !oneSide || s === oneSide)) {
    const rank = rankFor([primary, its.shield, its.secondary]), label = [primary, its.shield, its.secondary].filter(Boolean).join(' + ');
    const places = territoriesOf(side).map((held) => [name(held), held, []]);
    const solo = figures(side, primary, rank, places, its);
    const held = own || PRIMARY_FITS[side].includes(primary) ? 'held to every band' : PRIMARY_ENVELOPE[side].includes(primary) ? 'held to the envelope' : 'not held';
    console.log(`${label} for the ${side} at rank ${rank} (${held}): gain ×${gainOf(side, primary, its).toFixed(4)}, ${solo.holds ? 'every band holds' : 'a band BREAKS'}\n    ${line(solo)}`);
    if (PRIMARY_ENVELOPE[side].includes(primary)) {
      const a = figures(side, 'scatter', rank, places, { flat: true }), b = figures(side, 'rail', rank, places); // the envelope's scatter: flat, as before its falloff
      const outside = [
        ...Object.keys(solo.worst).filter((k) => solo.worst[k][0] > Math.max(a.worst[k][0], b.worst[k][0]) + 1e-9),
        ...Object.keys(solo.least).filter((k) => solo.least[k][0] < Math.min(a.least[k][0], b.least[k][0]) - 1e-9),
      ];
      console.log(`  envelope (worst over the territories; curve.test.js checks each territory): ${outside.length ? `OUTSIDE on ${outside.join(', ')}` : 'inside'}`
        + ` | scatter: attrition ${a.worst.attrition[0].toFixed(3)}, gunned ${a.least.gunned[0].toFixed(3)}; rail: attrition ${b.worst.attrition[0].toFixed(3)}, gunned ${b.least.gunned[0].toFixed(3)}`);
    }
    if (squads && SIDE_IDS.includes(side)) {
      const rival = SIDE_IDS.find((r) => r !== side), places = [];
      for (const capital of [false, true]) for (let wing = SQUADRON_WING[0]; wing <= SQUADRON_WING[1]; wing++) for (const mates of squadsOf(wing)) {
        const h = { territory: fillTerritory('yours', side, rival), mix: { kind: 'squadron', role: 'defence', wing, ...(capital ? { capital: CAPITALS[side] } : {}) } };
        places.push([`${capital ? '+capital ' : ''}${wing} places, ${mates.join(',')}`, h, mates]);
      }
      const sq = figures(side, primary, rank, places, its);
      console.log(`  with mates: ${sq.holds ? 'every band holds' : 'a band BREAKS'}\n    ${line(sq)}`);
    }
  }
}
