// What landing costs and gives (see src/sim/landing.js and the landing design's §2 and §3): one Repair, to full or as
// far as the credits go, priced per hull point at the warp shop's repair kit's rate; one Rearm at a small flat price,
// restocking the consumables from your own stock for nothing; both on a gentle sector curve and dearer each landing in
// a sector; paid from the run on the warp shop's terms, saved progress untouched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { statsFor } from '../src/sim/arsenal.js';
import { walletOf, warpPrice } from '../src/sim/warpshop.js';
import {
  REARM_PRICE, bayModel, hullPointPrice, hurryPrice, landingFactor, rearmAboard, rearmPrice, repairAboard, repairQuote,
} from '../src/sim/landing.js';
import { aboard } from './landingkit.js';
import { controls, run } from './simkit.js';

const bank = (credits, stock = {}) => ({ ...startingProgress(1), side: 'compact', credits, stock });
const runOf = (consumables = []) => createRun(7, consumables, 'wayfarer', 'compact');

test('the price climbs gently with the sector and by half again each landing in it', () => {
  assert.equal(landingFactor(1, 1), 1);
  assert.equal(landingFactor(1, 2), 1.5, 'the second landing: half as much again');
  assert.equal(landingFactor(1, 3), 2, 'the third: double');
  assert.ok(Math.abs(landingFactor(12, 1) - 1.88) < 1e-9, 'sector 12: under twice sector 1\'s');
  for (let s = 2; s <= 20; s++) assert.ok(landingFactor(s, 1) > landingFactor(s - 1, 1));
});

test('a hull point costs what a warp-shop repair kit costs per point it restores, scaled', () => {
  const { sim } = aboard();
  const kit = warpPrice('repairkit') / (statsFor('repairkit').heal * sim.player.dmg.hullMax);
  assert.ok(Math.abs(hullPointPrice(sim) - kit) < 1e-9, 'the first landing in sector 1: the kit\'s rate');
  sim.sector = 6;
  sim.landings = 2;
  assert.ok(Math.abs(hullPointPrice(sim) - kit * landingFactor(6, 2)) < 1e-9);
});

test('Repair mends to full when the wallet holds its price, paid into what the run spent, progress untouched', () => {
  const { sim } = aboard();
  const d = sim.player.dmg;
  d.hull = d.hullMax - 30;
  const run = runOf(), progress = bank(5000), saved = structuredClone(progress);
  const quote = repairQuote(run, sim, progress);
  assert.equal(quote.toFull, Math.ceil(30 * hullPointPrice(sim)));
  assert.equal(quote.price, quote.toFull);
  const r = repairAboard(run, sim, progress);
  assert.equal(r.ok, true);
  assert.equal(r.hull, d.hullMax);
  assert.equal(r.run.spent, run.spent + quote.toFull);
  assert.deepEqual(progress, saved, 'saved progress untouched');
  assert.equal(d.hull, d.hullMax - 30, 'nothing passed in is changed');
});

test('short of the price, Repair mends as far as the credits go, never past the wallet; refused only with nothing to mend or no point affordable', () => {
  const { sim } = aboard();
  const d = sim.player.dmg;
  d.hull = d.hullMax - 50;
  const pp = hullPointPrice(sim), run = runOf();
  const progress = bank(Math.floor(20 * pp) + 1);
  const wallet = walletOf(run, sim, progress).total;
  const r = repairAboard(run, sim, progress);
  assert.equal(r.ok, true);
  assert.equal(r.hull, d.hull + Math.floor(wallet / pp));
  assert.ok(r.run.spent - run.spent <= wallet, 'within the wallet');
  assert.ok(r.run.spent > run.spent);
  assert.deepEqual(repairAboard(run, sim, bank(0)), { ok: false, reason: 'credits' });
  d.hull = d.hullMax;
  assert.deepEqual(repairAboard(run, sim, progress), { ok: false, reason: 'full' });
});

test('the second landing in a sector costs half as much again to mend the same', () => {
  const { sim } = aboard();
  const d = sim.player.dmg;
  d.hull = d.hullMax - 40;
  const first = repairQuote(runOf(), sim, bank(5000)).toFull;
  sim.landings = 2;
  const second = repairQuote(runOf(), sim, bank(5000)).toFull;
  assert.ok(Math.abs(second - 1.5 * first) <= 1, `${first} then ${second}`);
});

test('Rearm refills secondaries, modules and boost, restocks the carry from your stock for nothing, and adds it to what the run took', () => {
  const { sim } = aboard(); // the default loadout: a seeker and a cloak
  const p = sim.player;
  p.secondaries[0].charges = 0;
  p.secondaries[0].rechargeT = 1;
  p.modules[0].cooldown = 20;
  p.flight.boost = 3;
  const { each } = sim.ship.carry;
  p.consumables = [{ id: 'repairkit', count: 0 }, { id: 'scanner', count: 1 }];
  const run = runOf([{ id: 'repairkit', count: 2 }, { id: 'scanner', count: 2 }]);
  const progress = bank(1000, { repairkit: 3, scanner: 30 }), saved = structuredClone(progress);
  const r = rearmAboard(run, sim, progress);
  assert.equal(r.ok, true);
  assert.equal(r.price, rearmPrice(sim));
  assert.equal(r.run.spent, run.spent + rearmPrice(sim));
  assert.deepEqual(r.consumables, [{ id: 'repairkit', count: 1 }, { id: 'scanner', count: each }], 'from the stock less what the run took, up to the ship\'s carry');
  assert.deepEqual(r.run.took, { repairkit: 3, scanner: 2 + each - 1 });
  assert.deepEqual(progress, saved);
  assert.equal(p.consumables[0].count, 0, 'nothing passed in is changed');
  p.pick = 0;
  assert.equal(sim.rearm(r.consumables), true);
  assert.deepEqual(p.consumables, r.consumables, 'the restock is carried');
  assert.notEqual(p.consumables, r.consumables, 'a copy of it');
  assert.equal(p.pick, 0, 'the selection kept: its kind has one again');
  assert.equal(p.secondaries[0].charges, p.secondaries[0].stats.charges);
  assert.equal(p.secondaries[0].rechargeT, 0);
  assert.equal(p.modules[0].cooldown, 0);
  assert.equal(p.flight.boost, sim.playerParams.boostMax);
});

test('Rearm\'s flat price scales as repair does, and short of it takes what the wallet holds: nothing aboard but a ship change is refused', () => {
  const { sim } = aboard();
  sim.player.flight.boost = 0; // something to refill
  assert.equal(rearmPrice(sim), REARM_PRICE);
  sim.sector = 6;
  sim.landings = 3;
  assert.equal(rearmPrice(sim), Math.round(REARM_PRICE * landingFactor(6, 3)));
  const run = runOf(), progress = bank(25);
  const r = rearmAboard(run, sim, progress);
  assert.equal(r.ok, true);
  assert.equal(r.price, walletOf(run, sim, progress).total);
  assert.equal(walletOf(r.run, sim, progress).total, 0);
});

test('a module still running as you land: Rearm is not refused, and leaves it ready, not cooling down once its run ends', () => {
  const { sim } = aboard(); // the default loadout: a cloak in its module slot
  const p = sim.player, m = p.modules[0];
  p.flight.boost = sim.playerParams.boostMax;
  for (const s of p.secondaries) { s.charges = s.stats.charges; s.rechargeT = 0; }
  p.consumables = [];
  m.active = 3; // still running
  m.cooldown = 0;
  const r = rearmAboard(runOf(), sim, bank(1000));
  assert.equal(r.ok, true, 'a running module is not armed');
  assert.equal(sim.rearm(r.consumables), true);
  assert.equal(m.active, 0, 'its run ended');
  assert.equal(m.cooldown, 0);
  const after = run(sim, 4, () => controls(sim));
  assert.equal(m.cooldown, 0, 'ready, not cooling down');
  assert.equal(p.cloaked, false);
  assert.ok(after.every((e) => e.type !== 'module' || e.on !== true), 'nothing started again');
});

test('Rearm readies your side ability as it does a module, and a cooling one is something to rearm', () => {
  const { sim } = aboard('compact', { abilities: { compact: { id: 'arcburst', level: 1 } } });
  const p = sim.player, a = p.ability;
  p.flight.boost = sim.playerParams.boostMax;
  for (const s of p.secondaries) { s.charges = s.stats.charges; s.rechargeT = 0; }
  for (const m of p.modules) m.cooldown = 0;
  p.consumables = [];
  assert.deepEqual(rearmAboard(runOf(), sim, bank(1000)), { ok: false, reason: 'full' }, 'all ready');
  a.cooldown = 12;
  const r = rearmAboard(runOf(), sim, bank(1000));
  assert.equal(r.ok, true, 'the ability cooling down');
  assert.equal(sim.rearm(r.consumables), true);
  assert.equal(a.cooldown, 0);
  assert.equal(a.active, 0);
});

test('the rearm refills only aboard', () => {
  const { sim } = aboard();
  sim.launch();
  const carry = sim.player.consumables;
  assert.equal(sim.rearm([{ id: 'scanner', count: 3 }]), false);
  assert.equal(sim.player.consumables, carry, 'the carry untouched');
});

test('Rearm is refused with nothing to refill or restock, and its button says so', () => {
  const { sim } = aboard();
  const p = sim.player;
  p.flight.boost = sim.playerParams.boostMax;
  for (const m of p.modules) m.cooldown = 0;
  for (const s of p.secondaries) { s.charges = s.stats.charges; s.rechargeT = 0; }
  p.consumables = [{ id: 'scanner', count: sim.ship.carry.each }];
  const run = runOf(), progress = bank(1000, { scanner: 30 });
  assert.deepEqual(rearmAboard(run, sim, progress), { ok: false, reason: 'full' });
  const m = bayModel(run, sim, progress);
  assert.deepEqual(m.rearm, { price: 'Fully armed', note: '', disabled: true });
  p.consumables = [{ id: 'scanner', count: 0 }];
  assert.equal(rearmAboard(run, sim, progress).ok, true, 'a restock to take');
  assert.equal(bayModel(run, sim, progress).rearm.disabled, false);
  assert.equal(rearmAboard(run, sim, bank(1000, { scanner: 0 })).ok, false, 'none in the stock to take');
  p.flight.boost = 0;
  assert.equal(rearmAboard(run, sim, bank(1000, { scanner: 0 })).ok, true, 'the boost to refill');
});

test('the bay panel\'s model: Repair and Rearm with what goes in the price\'s place, the fight\'s strip', () => {
  const { sim } = aboard();
  sim.player.flight.boost = 0; // something to refill
  const d = sim.player.dmg;
  d.hull = d.hullMax - 10;
  const run = runOf(), progress = bank(5000);
  const m = bayModel(run, sim, progress);
  const toFull = repairQuote(run, sim, progress).toFull;
  assert.deepEqual(m.repair, { price: `${toFull}`, note: '', disabled: false });
  assert.deepEqual(m.rearm, { price: `${rearmPrice(sim)}`, note: '', disabled: false });
  assert.equal(m.home, null, 'no capital of yours in this arena with a berth');
  assert.equal(m.wallet, walletOf(run, sim, progress).total, 'all of it, while it is not below nothing');
  const over = { ...run, spent: run.spent + 6000 };
  assert.ok(walletOf(over, sim, progress).total < 0);
  assert.equal(bayModel(over, sim, progress).wallet, 0, 'what can be spent, never below nothing');
  assert.deepEqual(m.strip, { enemies: 0, allies: 0, battle: null });
  sim.spawnEnemy('dart');
  assert.equal(bayModel(run, sim, progress).strip.enemies, 1);
  d.hull = d.hullMax;
  assert.deepEqual(bayModel(run, sim, progress).repair, { price: 'Hull full', note: '', disabled: true }, 'nothing to mend');
  d.hull = d.hullMax - 10;
  const broke = bayModel(run, sim, bank(0));
  assert.deepEqual(broke.repair, { price: `${toFull}, short`, note: '', disabled: true }, 'not a point affordable');
  assert.deepEqual(broke.rearm, { price: '0', note: `of ${rearmPrice(sim)}`, disabled: false }, 'what the rearm takes: all the wallet holds');
  const short = bank(Math.ceil(4.5 * hullPointPrice(sim)));
  const q = repairQuote(run, sim, short);
  assert.equal(q.points, 4);
  assert.deepEqual(bayModel(run, sim, short).repair, { price: `${q.price}`, note: 'Mends 4 of 10', disabled: false });
});

test('hurrying the crews is 100 on the sector\'s curve less your rank\'s share, to the ten, whatever the landing', () => {
  const at = (sector, aboard = 0) => hurryPrice({ sector, landings: 3, ship: { perks: { aboard } } });
  assert.deepEqual([at(1), at(4), at(8), at(12)], [100, 120, 160, 190]);
  assert.equal(at(8, 0.25), 120);
});
