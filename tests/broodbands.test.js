// The bands with a brood (docs/superpowers/specs/2026-12-07-brood-design.md §7): every size and mix of stages, in every
// kind of sector a Bloom pilot meets, boss and boss-less, plain and with each of the Bloom's abilities, holds what the
// pilot alone holds. Kinds are alike to the model (each deals the same a second), so the stages are the whole mix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilitiesOf } from '../src/sim/arsenal.js';
import { BROOD_SIZE, STAGES } from '../src/sim/brood.js';
import { SOLO } from '../src/sim/sectormix.js';
import { rankPerks } from '../src/sim/ranks.js';
import { fillTerritory } from '../src/sim/territory.js';
import { GEAR_FITS, LAST, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, finaleOf, flownBy, flying, holdsShapes, pilot, rankFor, sectorCredits, sectorWaves } from './curvekit.js';

const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const boss = sectors.map((s) => bossSoak(s));
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: boss[REFERENCE_SECTOR - 1] });
/** Every multiset of stages, 1 to BROOD_SIZE flying. */
const MIXES = (function mixes(from, left) {
  return left === 0 ? [] : STAGES.slice(from).flatMap((stage, i) => [[stage], ...mixes(from + i, left - 1).map((rest) => [stage, ...rest])]);
}(0, BROOD_SIZE));
/** Its home sector (see hivehome.js), attacked by either navy, with the Hive-ark there and without. */
const HOME = { kind: 'squadron', role: 'defence', wing: 0 };
const HELD = [
  ...['rival1', 'rival2', 'border', 'open'].map((slot) => ({ territory: fillTerritory(slot, 'bloom', 'compact'), mix: SOLO })),
  ...['compact', 'hegemony'].flatMap((attacker) => [{ ...HOME, capital: 'hiveark' }, HOME].map((mix) => ({ territory: fillTerritory('yours', 'bloom', attacker), mix }))),
];
const name = (held) => `${held.territory.kind} (${held.territory.sides.join(' and ')}${held.mix.capital ? ', with the Hive-ark' : ''})`;

test('the mixes are every one', () => assert.equal(MIXES.length, 19));

for (const held of HELD) {
  for (const ship of flownBy('bloom')) {
    test(`the bands hold flying the ${ship} for the Bloom with any brood in ${name(held)}`, () => {
      const stock = flying(ship, 1, 1, 'bloom'), maxed = flying(ship, 5, 1, 'bloom'), gunned = flying(ship, 5, 5, 'bloom');
      for (const brood of MIXES) {
        const shaped = (h, b) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, 0, false, [], brood), maxed: armedCost(s, maxed, h, 0, false, [], brood) }));
        const of = shaped(held), fin = shaped(finaleOf(held));
        try {
          holdsShapes(of, armedCost(12, gunned, held, 0, false, [], brood), fin, armedCost(12, gunned, finaleOf(held), 0, false, [], brood), ref.stock ?? ref);
        } catch (e) {
          e.message = `${brood.join(' ')}: ${e.message}`;
          throw e;
        }
      }
    });
  }
  for (const ability of abilitiesOf('bloom')) {
    test(`the bands hold with ${ability} and any brood in ${name(held)}`, () => {
      const fit = { ability }, lift = rankPerks(rankFor([ability])).allyElites;
      const stock = pilot(1, 1, 'bloom', 'pulse', fit), maxed = pilot(5, 1, 'bloom', 'pulse', fit), gunned = pilot(5, 5, 'bloom', 'pulse', fit);
      for (const brood of MIXES) {
        const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, false, [], brood), maxed: armedCost(s, maxed, h, lift, false, [], brood) }));
        try {
          holdsShapes(shaped(held), armedCost(12, gunned, held, lift, false, [], brood), shaped(finaleOf(held)), armedCost(12, gunned, finaleOf(held), lift, false, [], brood), ref);
        } catch (e) {
          e.message = `${brood.join(' ')}: ${e.message}`;
          throw e;
        }
      }
    });
  }
}

for (const held of HELD) {
  for (const [primary, fit] of [...GEAR_FITS.bloom, ...PRIMARY_FITS.bloom.map((id) => [id, {}])]) {
    test(`the bands hold with ${[primary, fit.shield, fit.secondary].filter(Boolean).join(' + ')} and any brood in ${name(held)}`, () => {
      const lift = rankPerks(rankFor([primary, fit.shield, fit.secondary].filter(Boolean))).allyElites;
      const stock = pilot(1, 1, 'bloom', primary, fit), maxed = pilot(5, 1, 'bloom', primary, fit), gunned = pilot(5, 5, 'bloom', primary, fit);
      for (const brood of MIXES) {
        const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, false, [], brood), maxed: armedCost(s, maxed, h, lift, false, [], brood) }));
        try {
          holdsShapes(shaped(held), armedCost(12, gunned, held, lift, false, [], brood), shaped(finaleOf(held)), armedCost(12, gunned, finaleOf(held), lift, false, [], brood), ref);
        } catch (e) {
          e.message = `${brood.join(' ')}: ${e.message}`;
          throw e;
        }
      }
    });
  }
}

/** What a maxed pilot flying for `side` gains in sector 12 from ability `id`, a full elder or grown brood beside a Bloom one. */
const gain = (side, id, finale, brood = []) => {
  const held = { territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), mix: SOLO, finale };
  const at = (fit) => armedCost(12, pilot(5, 1, side, 'pulse', fit), held, 0, false, [], brood).attrition;
  return at({}) / at({ ability: id });
};
test("each of the Bloom's abilities is worth what a navy's rung is, within 5%, with a full brood flying", (t) => {
  for (const finale of [false, true]) {
    for (const stage of STAGES) {
      abilitiesOf('bloom').forEach((id, k) => {
        const bloom = gain('bloom', id, finale, Array(BROOD_SIZE).fill(stage));
        const navies = ['compact', 'hegemony'].map((side) => gain(side, abilitiesOf(side)[k], finale));
        t.diagnostic(`${stage}${finale ? ' boss-less' : ''} rung ${k + 1}: ${id} ×${bloom.toFixed(3)} (${navies.map((n) => n.toFixed(3)).join(', ')})`);
        assert.ok(bloom > 1 && navies.some((n) => Math.abs(bloom / n - 1) <= 0.05), `${stage} rung ${k + 1}: ×${bloom.toFixed(3)} against ${navies.map((n) => n.toFixed(3))}`);
      });
    }
  }
});

test('a brood costs no credits: a sector pays at least what it pays a pilot alone', () => {
  const p = pilot(5, 1, 'bloom');
  for (const s of [3, 8, 12]) {
    const held = HELD[0];
    for (const brood of [['grown', 'grown'], ['elder', 'elder', 'elder']]) {
      const alone = sectorCredits(s, p, held, { you: 'bloom' }), with_ = sectorCredits(s, p, held, { brood });
      assert.ok(with_ >= alone * 0.95 && with_ <= alone * 1.4, `sector ${s}, ${brood.join(' ')}: ${with_} against ${alone}`);
    }
  }
});
