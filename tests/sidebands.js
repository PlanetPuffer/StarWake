// The wave bands of curve.test.js and squadbands.js for one ship of one side, over every solo and squadron kind of
// sector the side meets (not escort, defence, intercept, raid, the first border or named mates, which those files hold
// with no perks only): the side ships' perk choices are held to them (sideships.test.js), and
// tests/tools/sideships.mjs prints them.
import { bloomHeld, fillTerritory, BORDER_FROM } from '../src/sim/territory.js';
import { PLAYABLE_SIDES, SIDE_IDS } from '../src/sim/sides.js';
import { rankPerks } from '../src/sim/ranks.js';
import { SOLO } from '../src/sim/sectormix.js';
import { CAPITALS } from '../src/sim/capitalraid.js';
import {
  BANDS, BOSSLESS_FROM, BOSSLESS_OVER, LAST, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, ceilingsOf, cost, finaleOf, flying, overBoss, sectorWaves,
} from './curvekit.js';

const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const squad = (role, wing, capital = false) => ({ kind: 'squadron', role, wing, ...(capital ? { capital: true } : {}) });
const KINDS = [
  ['yours', squad('defence', 2)], ['yours', squad('defence', 4)], ['rival1', squad('attack', 2)], ['rival1', squad('attack', 4)],
  ['yours', squad('defence', 2, true)], ['yours', squad('defence', 4, true)], ['rival1', squad('attack', 2, true)], ['rival1', squad('attack', 4, true)],
  ['rival1', SOLO], ['rival2', SOLO], ['border', SOLO], ['open', SOLO],
];
const heldBy = (side, slot, mix) => ({ territory: fillTerritory(slot, side, SIDE_IDS.find((r) => r !== side)), mix: mix.capital ? { ...mix, capital: CAPITALS[side] } : mix });
/** The sectors `side`'s pilot meets: a navy's all of KINDS; the Bloom's and an unaligned one's (null) solo only, the unaligned one's an incursion and each navy's border with the Bloom too, as curve.test.js has them. */
const territoriesOf = (side) => {
  const all = KINDS.filter(([, mix]) => SIDE_IDS.includes(side) || mix === SOLO).map(([slot, mix]) => heldBy(side, slot, mix));
  if (!PLAYABLE_SIDES.includes(side)) all.push(heldBy(side, 'incursion', SOLO), ...SIDE_IDS.map((attacker) => ({ territory: fillTerritory('bloomBorder', side, attacker), mix: SOLO })));
  return all.filter((t, i) => all.findIndex((u) => JSON.stringify(u) === JSON.stringify(t)) === i);
};
const name = (h) => `${h.mix.kind === 'squadron' ? `${h.mix.role} ${h.mix.wing}${h.mix.capital ? ' +capital' : ''}` : 'solo'} ${bloomHeld(h.territory) ? 'incursion' : h.territory.kind}`;
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });
/** The worst of each wave band figure for `ship` flown for `side` at `rank`, over every kind of sector the side meets, its pilots at `held` (level => curvekit.js pilot's `held`) and in `rack`'s stolen guns if given. */
export function figures(side, ship, rank, perks = [], held = () => null, rack = 'usual') {
  const lift = rankPerks(rank).allyElites;
  const at = (level, guns) => flying(ship, level, guns, side, perks, { held: held(level), rack });
  const stock = at(1, 1), maxed = at(5, 1), gunned = at(5, 5);
  const worst = { attrition: [0], killTime: [0], step: [0], into: [0], back: [0], clear: [0] }, least = { upgrades: [Infinity], gunned: [Infinity] };
  const up = (k, v, where) => { if (v > worst[k][0]) worst[k] = [v, where]; };
  const down = (k, v, where) => { if (v < least[k][0]) least[k] = [v, where]; };
  for (const held of territoriesOf(side)) {
    const regulars = !!held.mix.capital && rankPerks(rank).squadTier === 'regular', label = name(held);
    const from = held.territory.kind === 'border' ? BORDER_FROM : 6;
    const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, regulars), maxed: armedCost(s, maxed, h, lift, regulars) }));
    const of = shaped(held), fin = shaped(finaleOf(held));
    for (const r of of) {
      const ceilings = ceilingsOf(held), band = r.s <= BANDS.clear.last ? ceilings.clear : ceilings.deep; // an incursion has its own
      up('attrition', r.maxed.attrition / ref.attrition / band.attrition, `${label} s${r.s}`);
      up('killTime', r.maxed.killTime / ref.killTime / band.killTime, `${label} s${r.s}`);
    }
    for (let s = BOSSLESS_FROM; s <= LAST; s++) up('clear', overBoss(of[s - 1], fin[s - 1]).killTime / BOSSLESS_OVER, `${label} s${s}`);
    for (let s = Math.max(7, from + 1); s <= LAST; s++) {
      up('step', Math.max(of[s - 1].maxed.attrition / of[s - 2].maxed.attrition, fin[s - 1].maxed.attrition / fin[s - 2].maxed.attrition) / BANDS.step, `${label} s${s}`);
      up('into', fin[s - 1].maxed.attrition / of[s - 2].maxed.attrition / BANDS.kinds, `${label} s${s}`);
      up('back', of[s - 1].maxed.attrition / fin[s - 2].maxed.attrition / BANDS.step, `${label} s${s}`);
    }
    for (const h of [held, finaleOf(held)]) down('gunned', armedCost(12, gunned, h, lift, regulars).attrition / ref.attrition / BANDS.gunned, label);
    for (const rows of [of, fin]) down('upgrades', rows[7].stock.attrition / ref.attrition / BANDS.upgrades, label);
  }
  const holds = Object.values(worst).every(([v]) => v <= 1) && Object.values(least).every(([v]) => v >= 1);
  return { worst, least, holds };
}

/** The eight ways to choose a ship's three ranks of perks, 'a' or 'b' each. */
export const PERK_CHOICES = Object.freeze(['a', 'b'].flatMap((x) => ['a', 'b'].flatMap((y) => ['a', 'b'].map((z) => Object.freeze([x, y, z])))));
