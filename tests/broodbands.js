// The bands with a brood (docs/superpowers/specs/2026-12-07-brood-design.md §7): every size and mix of stages, in one
// kind of sector a Bloom pilot meets (its home included), boss and boss-less, plain, with each of the Bloom's abilities and each gear fit,
// holds what the pilot alone holds. The model takes the kinds alike, so the stages are the whole
// mix. Shared by tests/broodbands-*.test.js, one a kind of sector, so they run side by side and no one process
// keeps every brood's waves (a brood's waves go by its worth, so each mix plans its own).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilitiesOf } from '../src/sim/arsenal.js';
import { BROOD_SIZE, STAGES } from '../src/sim/brood.js';
import { SOLO } from '../src/sim/sectormix.js';
import { rankPerks } from '../src/sim/ranks.js';
import { fillTerritory } from '../src/sim/territory.js';
import { BANDS, GEAR_FITS, LAST, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, finaleOf, flownBy, flying, forget, racksOf, holdsBands, holdsShapes, pilot, rankFor, regrownIn, sectorWaves } from './curvekit.js';

const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const boss = sectors.map((s) => bossSoak(s));
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: boss[REFERENCE_SECTOR - 1] });
/** Every multiset of stages, 1 to BROOD_SIZE flying. */
export const MIXES = (function mixes(from, left) {
  return left === 0 ? [] : STAGES.slice(from).flatMap((stage, i) => [[stage], ...mixes(from + i, left - 1).map((rest) => [stage, ...rest])]);
}(0, BROOD_SIZE));
/** Its home sector (see hivehome.js), attacked by either navy, with the Hive-ark there and without. */
const HOME = { kind: 'squadron', role: 'defence', wing: 0 };
/** The sectors of a kind as a Bloom pilot meets it: one at territory `slot`, or both at home under `attacker` (`'home-<side>'`). */
export const heldAt = (slot) => (slot.startsWith('home-')
  ? [{ ...HOME, capital: 'hiveark' }, HOME].map((mix) => ({ territory: fillTerritory('yours', 'bloom', slot.slice(5)), mix }))
  : [{ territory: fillTerritory(slot, 'bloom', 'compact'), mix: SOLO }]);
/** Every kind of sector the brood's bands are held in, a test file each. */
export const KINDS_HELD = Object.freeze(['rival1', 'rival2', 'border', 'open', 'home-compact', 'home-hegemony']);
const name = (held) => `${held.territory.kind} (${held.territory.sides.join(' and ')}${held.mix.capital ? ', with the Hive-ark' : ''})`;

/** Every band with every brood in the kind of sector at `slot`. */
export function broodBands(slot) {
  for (const held of heldAt(slot)) bandsIn(held);
}

/** The Bloom's ships, a Grafter with its usual stolen guns and with the best: `[name, (level, guns) => pilot]`. */
const shipFits = () => flownBy('bloom').flatMap((ship) => racksOf(ship).map((rack, k) => [k ? `${ship} with its ${rack} guns` : ship, (level, guns) => flying(ship, level, guns, 'bloom', [], { rack })]));

/** Every fit the bands are held in for a Bloom pilot: `[name, lift, stock, maxed, gunned]`, their ships, then their abilities, gear and primaries. */
export const fits = () => [
  ...shipFits().map(([label, at]) => [`the ${label}`, 0, at(1, 1), at(5, 1), at(5, 5)]),
  ...[...abilitiesOf('bloom').map((ability) => ['pulse', { ability }]), ...GEAR_FITS.bloom, ...PRIMARY_FITS.bloom.map((id) => [id, {}])].map(([primary, fit]) => {
    const ids = [primary, fit.shield, fit.secondary, fit.ability].filter(Boolean);
    return [ids.join(' + '), rankPerks(rankFor(ids)).allyElites, pilot(1, 1, 'bloom', primary, fit), pilot(5, 1, 'bloom', primary, fit), pilot(5, 5, 'bloom', primary, fit)];
  }),
];

/**
 * Every band on the surface leg of a home sector `attacker`'s navy lands on (a Bloom pilot's own ground: see
 * curvekit.js groundWaves), taken alone as a sector's waves, with every brood and with none, in every fit. It has no
 * boss-less shape: its boss, if any, is up in orbit.
 */
export function groundBands(attacker) {
  const held = { territory: fillTerritory('yours', 'bloom', attacker), mix: HOME, ground: true };
  for (const [fit, lift, stock, maxed, gunned] of fits()) {
    test(`the bands hold on a Bloom pilot's own ground, ${attacker} landing, with ${fit} and any brood`, (t) => {
      const most = { attrition: 0, killTime: 0 }, least = { stock: Infinity, gunned: Infinity };
      for (const brood of [[], ...MIXES]) {
        const of = sectors.map((s) => ({ s, stock: armedCost(s, stock, held, lift, false, [], brood), maxed: armedCost(s, maxed, held, lift, false, [], brood) }));
        const guns = armedCost(12, gunned, held, lift, false, [], brood);
        try {
          holdsBands(of, guns, ref);
        } catch (e) {
          e.message = `${brood.join(' ') || 'no brood'}: ${e.message}`;
          throw e;
        }
        for (const k of Object.keys(most)) most[k] = Math.max(most[k], ...of.map((r) => r.maxed[k] / ref[k] / (r.s <= BANDS.clear.last ? BANDS.clear[k] : BANDS.deep[k])));
        least.stock = Math.min(least.stock, of[7].stock.attrition / ref.attrition);
        least.gunned = Math.min(least.gunned, guns.attrition / ref.attrition);
      }
      t.diagnostic(`attrition at most ${(100 * most.attrition).toFixed(1)}% of its band, kill time ${(100 * most.killTime).toFixed(1)}%; at least ${least.stock.toFixed(2)}× stock at sector 8 (floor ${BANDS.upgrades}), ${least.gunned.toFixed(3)}× gunned at 12 (floor ${BANDS.gunned})`);
    });
  }
}

function bandsIn(held) {
  for (const [label, at] of shipFits()) {
    test(`the bands hold flying the ${label} for the Bloom with any brood in ${name(held)}`, () => {
      const stock = at(1, 1), maxed = at(5, 1), gunned = at(5, 5);
      for (const brood of MIXES) {
        const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, 0, false, [], brood), maxed: armedCost(s, maxed, h, 0, false, [], brood) }));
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

/**
 * The most a creature bought back (bayorders.js SOLD.maw) can lift what a brood lands over what was measured: a sector with
 * a refill keeps it out so much more than the average sector does with nothing bought. By tests/tools/regrowth.mjs, bought
 * the moment one falls, 1.01 to 1.05 for every brood of one stage but a lone elder's 1.09; the model takes 1.1 for all.
 */
export const REGROWN_PRESENCE = 1.1;
/** When one falls and when it is back, `[fell, back]` in waves (see regrownIn): at each wave's start, back at once or by the wave's end. */
export const REGROWN_AT = Object.freeze([0, 1, 2, 3].flatMap((w) => [[w, w], [w, w + 1]]));

/**
 * Every band in a home sector with the Hive-ark that `attacker`'s navy attacks, with every brood, whichever of it falls and is
 * bought back in the wave it fell in, each wave, in every fit, the brood landing what was measured and REGROWN_PRESENCE of it.
 * Back at once, every band holds. Back a wave later, the wave flown short is the fall's own doing: alone, never bought back,
 * it takes a sector past the attrition ceiling with a small brood (the measured fire already counts the falls of an ordinary
 * sector, so a fall on top is a worse one than most). There every other band holds, and each ceiling does or the refill
 * leaves the sector no harder than the same fall without it.
 */
export function regrowBands(attacker) {
  const held = heldAt(`home-${attacker}`).find((h) => h.mix.capital);
  for (const brood of MIXES) {
    test(`at home, ${attacker} attacking, a brood of ${brood.join(' ')}, one fallen: every band holds with it bought back at once, and a wave later all but the ceilings the fall alone breaks, which it eases`, () => {
      forget(); // a brood's plans are its own, and a heap holds only so many
      for (const [fit, lift, stock, maxed, gunned] of fits()) for (const lost of new Set(brood)) for (const presence of [1, REGROWN_PRESENCE]) {
        const [boss, fin] = [held, finaleOf(held)].map((h) => {
          const of = (s, player) => regrownIn(s, player, h, { brood, lost, presence }, lift);
          return { of: sectors.map((s) => ({ s, stock: of(s, stock), maxed: of(s, maxed) })), gunned: of(12, gunned) };
        });
        for (const [fell, back] of REGROWN_AT) {
          const when = ({ of }, till = back) => of.map((r) => ({ s: r.s, stock: r.stock(fell, till), maxed: r.maxed(fell, till) }));
          const late = back > fell;
          try {
            holdsShapes(when(boss), boss.gunned(fell, back), when(fin), fin.gunned(fell, back), ref, 6, { ceilings: late ? false : BANDS });
            if (late) {
              const never = when(boss, Infinity);
              for (const { s, maxed } of when(boss)) for (const of of ['attrition', 'killTime']) {
                const ceiling = (s <= BANDS.clear.last ? BANDS.clear : BANDS.deep)[of] * ref[of];
                assert.ok(maxed[of] <= Math.max(ceiling, never[s - 1].maxed[of]), `sector ${s}: ${of} past its ceiling, and past the fall's own without a refill`);
              }
            }
          } catch (e) {
            e.message = `${fit}, a ${lost} fallen ${fell} waves in, back at ${back}, landing ${presence}: ${e.message}`;
            throw e;
          }
        }
      }
    });
  }
}
