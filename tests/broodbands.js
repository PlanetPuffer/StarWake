// The bands with a brood (docs/superpowers/specs/2026-12-07-brood-design.md §7): every size and mix of stages, in one
// kind of sector a Bloom pilot meets, boss and boss-less, plain, with each of the Bloom's abilities and each gear fit,
// holds what the pilot alone holds. Kinds are alike to the model (each deals the same a second), so the stages are the
// whole mix. Shared by tests/broodbands-*.test.js, one a kind of sector, so they run side by side and no one process
// keeps every brood's waves (a brood's waves go by its worth, so each mix plans its own).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilitiesOf } from '../src/sim/arsenal.js';
import { BROOD_SIZE, STAGES } from '../src/sim/brood.js';
import { SOLO } from '../src/sim/sectormix.js';
import { rankPerks } from '../src/sim/ranks.js';
import { fillTerritory } from '../src/sim/territory.js';
import { GEAR_FITS, LAST, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, finaleOf, flownBy, flying, holdsShapes, pilot, rankFor, sectorWaves } from './curvekit.js';

const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const boss = sectors.map((s) => bossSoak(s));
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: boss[REFERENCE_SECTOR - 1] });
/** Every multiset of stages, 1 to BROOD_SIZE flying. */
export const MIXES = (function mixes(from, left) {
  return left === 0 ? [] : STAGES.slice(from).flatMap((stage, i) => [[stage], ...mixes(from + i, left - 1).map((rest) => [stage, ...rest])]);
}(0, BROOD_SIZE));
/** The kind of sector at territory `slot`, as a Bloom pilot meets it. */
export const heldAt = (slot) => ({ territory: fillTerritory(slot, 'bloom', 'compact'), mix: SOLO });
const name = (held) => `${held.territory.kind} (${held.territory.sides.join(' and ')})`;

/** Every band with every brood in the kind of sector at `slot`. */
export function broodBands(slot) {
  const held = heldAt(slot);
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
