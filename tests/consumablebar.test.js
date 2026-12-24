// The consumables bar stays in play: a kind used up keeps its place at 0, in this sector and the next; the selection
// skips the kinds that are out, and a kind that gets stock back is selectable again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DROP_LIFE, createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { launchCarry, shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { addOne, carryRefusal, cleanPick, nextPick, spendOne } from '../src/sim/consumables.js';
import { buyOffer, warpOffers } from '../src/sim/warpshop.js';
import { SUPPLY_FLASH, supplyTiles } from '../src/ui/deckmodel.js';
import { consumableText } from '../src/ui/messages.js';
import { DT, controls, run } from './simkit.js';

const carry = (...kinds) => kinds.map(([id, count]) => ({ id, count }));
const counts = (sim) => sim.player.consumables.map(({ id, count }) => [id, count]);
const useOne = (sim) => run(sim, DT, () => controls(sim, { useConsumable: true }));
const nextOne = (sim) => run(sim, DT, () => controls(sim, { nextConsumable: true }));
const used = (events) => events.filter((e) => e.type === 'consumable' || e.type === 'consumableRefused');
const caps = { kinds: 3, each: 3 };
/** A consumable pickup of `item` on the ship, collected this step. */
function pickUp(sim, item) {
  const p = sim.pickups.find((x) => !x.alive);
  Object.assign(p, { kind: 'consumable', item, alive: true, life: DROP_LIFE, salvage: false });
  p.pos.copy(sim.player.flight.position);
  p.vel.set(0, 0, 0);
  sim.step(DT, controls(sim));
}

/** A sector sim of `run`, as main.js builds one. */
const sectorSim = (r, progress) => createSim({ loadout: mergeLoadout(null), ship: shipStats(progress), ...sectorOptions(r) });

test('the bug: a kind used up in one sector is still on the bar, at 0, in the next', () => {
  const progress = { ...startingProgress(1), stock: { repairkit: 1, scanner: 1 } };
  const r = createRun(9, launchCarry(progress, mergeLoadout({ consumables: ['repairkit', 'scanner', null] })));
  const sim = sectorSim(r, progress);
  sim.player.dmg.hull = 10;
  useOne(sim); // the repair kit
  nextOne(sim);
  useOne(sim); // the scanner
  assert.deepEqual(counts(sim), [['repairkit', 0], ['scanner', 0]], 'used up, each kind keeps its place');
  const next = sectorSim(advanceRun(r, sim, routeCards(r)[0]), progress);
  assert.deepEqual(supplyTiles(next.player).map(({ id, count }) => [id, count]), [['repairkit', 0], ['scanner', 0]]);
});

test('the carry at launch takes every chosen kind, one you hold none of at 0', () => {
  const progress = { ...startingProgress(1), stock: { repairkit: 5 } };
  const l = mergeLoadout({ consumables: ['scanner', 'repairkit', null] });
  assert.deepEqual(launchCarry(progress, l), carry(['scanner', 0], ['repairkit', 3]));
  const r = createRun(4, launchCarry(progress, l));
  assert.equal(sectorSim(r, progress).player.pick, 1, 'a run starts on the first kind with one left');
});

test('a row says when its kind is out', () => {
  assert.deepEqual(supplyTiles({ consumables: carry(['repairkit', 0], ['scanner', 2]), pick: 1 }).map((r) => r.state), ['out', 'ready']);
});

test('R skips the kinds that are out, and stays put when every kind is out', () => {
  const c = carry(['repairkit', 1], ['shieldcell', 0], ['scanner', 2]);
  assert.equal(nextPick(c, 0), 2, 'past the empty shield cell');
  assert.equal(nextPick(c, 2), 0, 'round to the first');
  assert.equal(nextPick(carry(['repairkit', 0], ['scanner', 1]), 1), 1, 'the only kind left stays selected');
  assert.equal(nextPick(carry(['repairkit', 0], ['scanner', 0]), 1), 1, 'all out: the selection stays put');
  assert.equal(nextPick([], 0), 0);
});

test('using the last of a kind leaves it at 0 and moves the selection to the next kind with one left', () => {
  const c = carry(['repairkit', 1], ['shieldcell', 0], ['scanner', 1]);
  assert.equal(spendOne(c, 2), 0, 'the scanner out: on round, past nothing, to the repair kit');
  assert.deepEqual(c, carry(['repairkit', 1], ['shieldcell', 0], ['scanner', 0]));
  assert.equal(spendOne(c, 0), 0, 'the last one out: the selection stays put');
  assert.deepEqual(c, carry(['repairkit', 0], ['shieldcell', 0], ['scanner', 0]));
});

test('in the sim: every kind out, R and F do nothing harmful, and F says the kind is out', () => {
  const sim = createSim({ seed: 5, loadout: mergeLoadout(null), ship: shipStats(startingProgress(1)) });
  sim.player.consumables = carry(['repairkit', 0], ['scanner', 0]);
  sim.player.pick = 1;
  nextOne(sim);
  assert.equal(sim.player.pick, 1);
  const events = used(useOne(sim));
  assert.deepEqual(events, [{ type: 'consumableRefused', id: 'scanner', reason: 'out' }]);
  assert.equal(consumableText(events[0]), 'SCANNER PULSE · NONE LEFT');
  assert.deepEqual(counts(sim), [['repairkit', 0], ['scanner', 0]], 'nothing spent');
});

test('the selection falls on a kind with one left, else stays where it was', () => {
  assert.equal(cleanPick(carry(['repairkit', 0], ['scanner', 2]), 0), 1);
  assert.equal(cleanPick(carry(['repairkit', 1], ['scanner', 2]), 1), 1);
  assert.equal(cleanPick(carry(['repairkit', 1], ['scanner', 2]), 7), 0);
  assert.equal(cleanPick(carry(['repairkit', 0], ['scanner', 0]), 1), 1, 'all out: it stays');
  assert.equal(cleanPick(carry(['repairkit', 0], ['scanner', 0]), 7), 0);
  assert.equal(cleanPick([], 3), 0);
});

test('a kind picked up again is back in its place, and with every kind out it is selected', () => {
  const sim = createSim({ seed: 5, loadout: mergeLoadout(null), ship: shipStats(startingProgress(1)) });
  sim.player.consumables = carry(['repairkit', 0], ['scanner', 0]);
  sim.player.pick = 0;
  pickUp(sim, 'scanner');
  assert.deepEqual(counts(sim), [['repairkit', 0], ['scanner', 1]]);
  assert.equal(sim.player.pick, 1, 'the selection moves off the empty kind onto the arrival');
  pickUp(sim, 'repairkit');
  assert.equal(sim.player.pick, 1, 'a selection with one left stays');
  nextOne(sim);
  assert.equal(sim.player.pick, 0, 'the repair kit is selectable again');
});

test('a kind not carried fills a free kind slot, else takes the place of the first kind that is out', () => {
  const c = carry(['repairkit', 0], ['scanner', 2]);
  assert.equal(carryRefusal(c, 'overcharge', caps), null);
  addOne(c, 'overcharge', caps);
  assert.deepEqual(c, carry(['repairkit', 0], ['scanner', 2], ['overcharge', 1]), 'a free slot first');
  assert.equal(carryRefusal(c, 'shieldcell', caps), null, 'the empty repair kit makes room');
  addOne(c, 'shieldcell', caps);
  assert.deepEqual(c, carry(['shieldcell', 1], ['scanner', 2], ['overcharge', 1]));
  assert.equal(carryRefusal(c, 'beacon', caps), 'slots', 'every kind has one left: no room');
});

test('a warp-shop purchase brings a kind back from 0', () => {
  const id = warpOffers(createRun(4))[0].id;
  const progress = { ...startingProgress(1), credits: 5000, stock: { [id]: 1 } };
  const r = createRun(4, launchCarry(progress, mergeLoadout({ consumables: [id, null, null] })));
  const sim = sectorSim(r, progress);
  sim.player.consumables = carry([id, 0]);
  const bought = buyOffer(r, sim, progress, id);
  assert.ok(bought.ok, bought.reason);
  assert.deepEqual(bought.consumables, carry([id, 1]));
});

test('banking a run that took none of a kind and picked one up returns it to the stock', () => {
  const progress = { ...startingProgress(1), stock: { repairkit: 2 } };
  const r = createRun(9, launchCarry(progress, mergeLoadout({ consumables: ['repairkit', 'scanner', null] })));
  assert.deepEqual(r.took, { repairkit: 2, scanner: 0 });
  const sim = sectorSim(r, progress);
  sim.player.consumables = carry(['repairkit', 0], ['scanner', 1]);
  assert.deepEqual(endRun(r, sim, progress).progress.stock, { scanner: 1 });
});

test("the row's flash for a use is styled only on the row, so no other rule (a hit flash's opacity 0) hides it", () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const selectors = [...css.matchAll(/^([^{}@\n][^{}\n]*)\{/gm)].flatMap((m) => m[1].split(',').map((s) => s.trim()));
  const styling = selectors.filter((s) => new RegExp(`\\.${SUPPLY_FLASH}(?![\\w-])`).test(s));
  assert.ok(styling.length > 0, 'the flash is styled');
  assert.deepEqual(styling.filter((s) => s !== `.supplies.${SUPPLY_FLASH}`), []);
});

test('a three-kind ship drops a fourth kind at launch; the Tender takes four kinds of up to 4', () => {
  const stock = { repairkit: 9, scanner: 9, decoy: 9, shieldcell: 9 };
  const l = mergeLoadout({ consumables: ['repairkit', 'scanner', 'decoy', 'shieldcell'] });
  const flying = (ship) => launchCarry({ ...startingProgress(1), stock, ship }, l);
  assert.deepEqual(flying('wayfarer'), carry(['repairkit', 3], ['scanner', 3], ['decoy', 3]));
  assert.deepEqual(flying('tendership'), carry(['repairkit', 4], ['scanner', 4], ['decoy', 4], ['shieldcell', 4]));
});
