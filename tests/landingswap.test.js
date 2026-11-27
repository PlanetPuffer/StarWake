// Refitting and changing ship aboard, the run's part (see src/sim/landing.js and the landing design's §2 and §3): a
// refit is free and changes only the run's own loadout; a change of ship, once per landing, costs the full repair of
// the ship you leave at this landing's rates and a flat fee, all of it or nothing; neither touches saved progress.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from '../src/sim/run.js';
import { armedLoadout, buy, shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { SWAP_FEE, bayModel, landingFactor, pendingRefit, refitAboard, repairQuote, swapAboard, swapQuote } from '../src/sim/landing.js';
import { aboard } from './landingkit.js';

/** Your bank for the Compact: `credits`, `stock`, and a gunship besides the Wayfarer. */
function bank(credits, stock = {}) {
  const owner = buy({ ...startingProgress(1), side: 'compact', credits: 1e6 }, { kind: 'ship', id: 'gunship' }).progress;
  return { ...owner, credits, stock };
}
const LOADOUTS = {
  wayfarer: { consumables: ['repairkit', 'scanner', null, null] },
  gunship: { primary: { id: 'scatter', level: 1 }, consumables: ['decoy', null, null, null] },
};
const runOf = (consumables = []) => createRun(7, consumables, 'wayfarer', 'compact', LOADOUTS);

test("a change of ship costs the full repair of the ship you leave at this landing's rates and a flat fee, scaled", () => {
  const { sim } = aboard();
  const d = sim.player.dmg;
  d.hull = d.hullMax - 30;
  const run = runOf(), progress = bank(5000);
  const q = swapQuote(run, sim, progress, 'gunship');
  assert.equal(q.price, repairQuote(run, sim, progress).toFull + SWAP_FEE);
  assert.equal(q.reason, null);
  sim.landings = 2;
  sim.sector = 4;
  const dearer = swapQuote(run, sim, progress, 'gunship');
  assert.equal(dearer.price, repairQuote(run, sim, progress).toFull + Math.round(SWAP_FEE * landingFactor(4, 2)));
  d.hull = d.hullMax;
  assert.equal(swapQuote(run, sim, progress, 'gunship').price, Math.round(SWAP_FEE * landingFactor(4, 2)), 'a whole hull: the fee alone');
});

test('a change of ship needs its whole price, and is refused for a ship not owned, the ship flown, or a second time in a landing', () => {
  const { sim } = aboard();
  sim.player.dmg.hull -= 20;
  const run = runOf(), progress = bank(5000);
  const { price } = swapQuote(run, sim, progress, 'gunship');
  assert.equal(swapQuote(run, sim, bank(price - 1), 'gunship').reason, 'credits', 'one short: no partial change');
  assert.deepEqual(swapAboard(run, sim, bank(price - 1), 'gunship'), { ok: false, reason: 'credits' });
  assert.equal(swapQuote(run, sim, bank(price), 'gunship').reason, null);
  assert.equal(swapQuote(run, sim, progress, 'interceptor').reason, 'ship', 'not owned');
  assert.equal(swapQuote(run, sim, progress, 'wayfarer').reason, 'ship', 'the ship flown');
  sim.player.landing.swapped = true;
  assert.equal(swapQuote(run, sim, progress, 'gunship').reason, 'swapped');
});

test("a change of ship pays its price, flies the new ship in the run's own loadout of it, and rebuilds the carry for its kinds from the stock", () => {
  const { sim } = aboard();
  sim.player.dmg.hull -= 20;
  sim.player.consumables = [{ id: 'repairkit', count: 1 }, { id: 'scanner', count: 2 }];
  const run = { ...runOf([{ id: 'repairkit', count: 2 }, { id: 'scanner', count: 2 }]), loadouts: { ...LOADOUTS, gunship: { ...LOADOUTS.gunship, primary: { id: 'rail', level: 1 } } } };
  const held = bank(5000, { repairkit: 4, scanner: 2, decoy: 9 });
  const progress = { ...held, items: { ...held.items, rail: 1 } }, saved = structuredClone(progress);
  const { price } = swapQuote(run, sim, progress, 'gunship');
  const r = swapAboard(run, sim, progress, 'gunship');
  assert.equal(r.ok, true);
  assert.equal(r.run.spent, run.spent + price);
  assert.equal(r.run.ship, 'gunship', 'the run flies the gunship from here');
  assert.deepEqual(r.ship, shipStats(progress, 'gunship'));
  assert.deepEqual(r.loadout, armedLoadout(progress, run.loadouts.gunship, 'gunship'), "the run's loadout of it, not the saved one");
  assert.equal(r.loadout.primary.id, 'rail');
  const each = r.ship.carry.each;
  assert.deepEqual(r.consumables, [{ id: 'decoy', count: Math.min(each, 9) }], 'its kinds, restocked from the stock as at launch');
  assert.deepEqual(r.run.took, { repairkit: 1, scanner: 0, decoy: Math.min(each, 9) }, 'what the Wayfarer carried goes back to the stock');
  assert.deepEqual(progress, saved, 'saved progress untouched');
  assert.equal(sim.player.consumables.length, 2, 'nothing passed in is changed');
});

test('a refit changes only the run\'s loadout of the ship flown; a kind taken out goes back to the stock, a kind put in comes aboard empty', () => {
  const { sim } = aboard();
  sim.player.consumables = [{ id: 'repairkit', count: 2 }, { id: 'scanner', count: 1 }];
  sim.loadout = armedLoadout(bank(0), LOADOUTS.wayfarer); // as the run armed it
  const run = runOf([{ id: 'repairkit', count: 2 }, { id: 'scanner', count: 2 }]), progress = bank(0, { repairkit: 5, scanner: 5, decoy: 5 });
  const picked = { ...mergeLoadout(LOADOUTS.wayfarer), consumables: ['decoy', 'scanner', null, null] };
  const r = refitAboard(run, sim, progress, picked);
  assert.deepEqual(r.run.loadouts, { ...run.loadouts, wayfarer: picked });
  assert.deepEqual(r.loadout, armedLoadout(progress, picked, 'wayfarer'));
  assert.deepEqual(r.consumables, [{ id: 'decoy', count: 0 }, { id: 'scanner', count: 1 }], 'the new kind empty, for a Rearm to restock');
  assert.deepEqual(r.run.took, { repairkit: 0, scanner: 2 }, 'the repair kits carried go back to the stock');
  assert.equal(r.run.spent, run.spent, 'free');
  const weapons = refitAboard(run, sim, progress, { ...mergeLoadout(LOADOUTS.wayfarer), primary: { id: 'scatter', level: 1 } });
  assert.deepEqual(weapons.consumables, sim.player.consumables, 'the kinds unchanged: the carry as it is');
  assert.equal(weapons.run.took, run.took);
});

test("the bay panel's model offers each other ship you own, with its price, until the ship has changed on this landing", () => {
  const { sim } = aboard();
  const run = runOf(), progress = bank(5000);
  const m = bayModel(run, sim, progress);
  const { price } = swapQuote(run, sim, progress, 'gunship');
  assert.deepEqual(m.ships, [{ id: 'gunship', label: `Change to the Gunship · ${price} cr`, disabled: false }]);
  assert.equal(bayModel(run, sim, bank(price - 1)).ships[0].disabled, true);
  assert.equal(bayModel(run, sim, bank(price - 1)).ships[0].label, `Change to the Gunship · ${price} cr · not enough credits`);
  sim.player.landing.swapped = true;
  assert.deepEqual(bayModel(run, sim, progress).ships, [{ id: 'gunship', label: 'Change to the Gunship · changed on this landing', disabled: true }]);
});

test('a loadout picked on the pause screen in flight waits for the next sector, or for a landing: aboard, it is what is fitted', () => {
  const { sim } = aboard();
  const held = bank(0), progress = { ...held, items: { ...held.items, scatter: 1 } };
  sim.loadout = armedLoadout(progress, LOADOUTS.wayfarer); // as the run armed it
  const run = runOf();
  assert.equal(pendingRefit(run, sim, progress), null, 'nothing picked since: nothing to fit');
  const picked = { ...mergeLoadout(LOADOUTS.wayfarer), primary: { id: 'scatter', level: 1 } };
  const later = { ...run, loadouts: { ...run.loadouts, wayfarer: picked } };
  assert.equal(pendingRefit(later, sim, progress), picked);
});
