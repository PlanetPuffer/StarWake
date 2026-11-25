// Consumables in the sim: F uses the selected one, R switches; each one's effect, and the uses it refuses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim, EVENT_TYPES, ION_REGEN } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, arena, controls, run } from './simkit.js';

/** An arena carrying `consumables` (`[[id, count]]`), the first selected. */
function carrying(consumables, loadout = {}) {
  const sim = arena(loadout);
  sim.player.consumables = consumables.map(([id, count]) => ({ id, count }));
  sim.player.pick = 0;
  return sim;
}
const counts = (sim) => sim.player.consumables.map(({ id, count }) => [id, count]);
/** One step with F pressed (handed over once, as the input does); returns the step's events. */
const useOne = (sim) => run(sim, DT, () => controls(sim, { useConsumable: true }));
const used = (events) => events.filter((e) => e.type === 'consumable' || e.type === 'consumableRefused');
const hurt = (sim, hull) => { sim.player.dmg.hull = hull; };

test('the use and refusal events are known', () => {
  assert.ok(EVENT_TYPES.includes('consumable'));
  assert.ok(EVENT_TYPES.includes('consumableRefused'));
});

test('one press is one use: a step with F handed over spends one, steps without it spend none', () => {
  const sim = carrying([['repairkit', 3]]);
  hurt(sim, 10);
  run(sim, 1, () => controls(sim));
  assert.deepEqual(counts(sim), [['repairkit', 3]], 'nothing pressed, nothing used');
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumable', id: 'repairkit', amount: 40 }]);
  assert.deepEqual(counts(sim), [['repairkit', 2]]);
  run(sim, 1, () => controls(sim));
  assert.deepEqual(counts(sim), [['repairkit', 2]], 'the press is used once');
});

test('the repair kit restores 40% of the maximum hull at once, capped at the maximum, and is refused at full hull', () => {
  const sim = carrying([['repairkit', 3]]);
  const max = sim.player.dmg.hullMax;
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumableRefused', id: 'repairkit', reason: 'hull' }]);
  assert.deepEqual(counts(sim), [['repairkit', 3]], 'a refused use spends nothing');
  hurt(sim, max * 0.5);
  useOne(sim);
  assert.ok(Math.abs(sim.player.dmg.hull - max * 0.9) < 1e-9, `hull ${sim.player.dmg.hull}`);
  const ev = used(useOne(sim));
  assert.equal(sim.player.dmg.hull, max, 'capped at the maximum');
  assert.ok(Math.abs(ev[0].amount - max * 0.1) < 1e-9, 'the amount is what it restored');
  assert.deepEqual(counts(sim), [['repairkit', 1]]);
});

test('the shield cell fills the shield and clears its wait, even in an ion storm; refused at a full shield', () => {
  const sim = carrying([['shieldcell', 2]]);
  const d = sim.player.dmg;
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumableRefused', id: 'shieldcell', reason: 'shield' }]);
  d.shield = 0;
  d.regenTimer = 3;
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumable', id: 'shieldcell', amount: d.shieldMax }]);
  assert.equal(d.shield, d.shieldMax);
  assert.equal(d.regenTimer, 0);
  assert.deepEqual(counts(sim), [['shieldcell', 1]]);

  const storm = createSim({ seed: 3, sector: { number: 2, boss: 'carrier', twist: 'ion', hull: null, score: 0, slot: 0, consumables: [{ id: 'shieldcell', count: 1 }], pick: 0 } });
  assert.equal(storm.player.dmg.regenRate < storm.player.shield.regenRate, ION_REGEN < 1, 'the storm slows the regen');
  storm.player.dmg.shield = 1;
  useOne(storm);
  assert.equal(storm.player.dmg.shield, storm.player.dmg.shieldMax, 'a cell, not regen');
});

test('the overcharge doubles the primary damage for 8 s, multiplies with overdrive, and is refused while it runs', () => {
  const damage = (sim) => sim.player.primary.shot.damage;
  const plain = carrying([], { modules: [{ id: 'overdrive', level: 1 }] });
  run(plain, DT, () => controls(plain));
  const base = damage(plain);
  const sim = carrying([['overcharge', 2]], { modules: [{ id: 'overdrive', level: 1 }] });
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumable', id: 'overcharge', amount: 8 }]);
  run(sim, DT, () => controls(sim));
  assert.ok(Math.abs(damage(sim) - base * 2) < 1e-9, `overcharged ${damage(sim)} vs ${base}`);
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumableRefused', id: 'overcharge', reason: 'overcharge' }]);
  assert.deepEqual(counts(sim), [['overcharge', 1]]);
  run(sim, DT, () => controls(sim, { modules: [true, false] })); // overdrive on as well, from the next shot
  run(sim, DT, () => controls(sim));
  assert.ok(Math.abs(damage(sim) - base * 2 * 1.25) < 1e-9, `with overdrive ${damage(sim)}`);
  run(sim, 8, () => controls(sim));
  assert.equal(sim.player.overcharge, 0);
  assert.ok(Math.abs(damage(sim) - base) < 1e-9, 'back to plain once both have run out');
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumable', id: 'overcharge', amount: 8 }], 'usable again once it has run out');
});

test("an overcharge used on a step drives that same step's shot", () => {
  const plain = carrying([]);
  run(plain, DT, () => controls(plain));
  const sim = carrying([['overcharge', 1]]);
  useOne(sim);
  assert.ok(Math.abs(sim.player.primary.shot.damage - plain.player.primary.shot.damage * 2) < 1e-9);
});

test('a use draws from no random stream: a sector flown with a scan and a repair kit plays out as one without', () => {
  const sector = { number: 2, boss: 'carrier', hull: 50, score: 0, slot: 0, consumables: [{ id: 'scanner', count: 1 }, { id: 'repairkit', count: 1 }], pick: 0 };
  const fly = (uses) => {
    const sim = createSim({ seed: 11, loadout: mergeLoadout(null), sector });
    sim.invincible = true;
    run(sim, 12, (i) => controls(sim, { fire: true, useConsumable: uses && (i === 30 || i === 60) }));
    return sim.enemies.map((e) => [e.role, e.flight.position.x.toFixed(6), e.flight.position.z.toFixed(6)]);
  };
  const withUses = fly(true);
  assert.ok(withUses.length > 0, 'the sector has enemies to compare');
  assert.deepEqual(withUses, fly(false));
});

test('the scanner runs 10 s and is refused while it runs; it hides nothing and reveals nothing in the sim', () => {
  const sim = carrying([['scanner', 2]]);
  const mimic = sim.spawnEnemy('mimic');
  assert.equal(mimic.hidden, true);
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumable', id: 'scanner', amount: 10 }]);
  assert.equal(sim.scan, 10, 'a scan started this step runs its full 10 s from here');
  assert.deepEqual(used(useOne(sim)), [{ type: 'consumableRefused', id: 'scanner', reason: 'scan' }]);
  assert.equal(mimic.hidden, true, 'a scanned mimic stays hidden: it cannot be targeted');
  run(sim, 10, () => controls(sim));
  assert.equal(sim.scan, 0);
  assert.deepEqual(counts(sim), [['scanner', 1]]);
});

test('nothing carried: F is refused; dead: F does nothing', () => {
  const none = carrying([]);
  assert.deepEqual(used(useOne(none)), [{ type: 'consumableRefused', id: null, reason: 'none' }]);
  const dead = carrying([['shieldcell', 1]]);
  dead.player.dmg.shield = 0;
  dead.player.alive = false;
  assert.deepEqual(used(useOne(dead)), []);
  assert.deepEqual(counts(dead), [['shieldcell', 1]]);
});

test('R steps through the kinds carried and wraps; one kind, or none, stays put', () => {
  const sim = carrying([['repairkit', 1], ['shieldcell', 1], ['scanner', 1]]);
  const next = () => run(sim, DT, () => controls(sim, { nextConsumable: true }));
  next();
  assert.equal(sim.player.pick, 1);
  next();
  next();
  assert.equal(sim.player.pick, 0, 'wraps round');
  run(sim, 1, () => controls(sim));
  assert.equal(sim.player.pick, 0, 'one press is one step');
  const one = carrying([['scanner', 2]]);
  run(one, DT, () => controls(one, { nextConsumable: true }));
  assert.equal(one.player.pick, 0);
  const none = carrying([]);
  run(none, DT, () => controls(none, { nextConsumable: true }));
  assert.equal(none.player.pick, 0);
});

test('using the last of a kind keeps it at 0, and the selection moves on to the next kind with one left', () => {
  const sim = carrying([['repairkit', 1], ['scanner', 1], ['overcharge', 1]]);
  sim.player.pick = 1;
  useOne(sim);
  assert.deepEqual(counts(sim), [['repairkit', 1], ['scanner', 0], ['overcharge', 1]]);
  assert.equal(sim.player.pick, 2, 'on to the next kind');
  useOne(sim);
  assert.deepEqual(counts(sim), [['repairkit', 1], ['scanner', 0], ['overcharge', 0]]);
  assert.equal(sim.player.pick, 0, 'round to the first, past the empty scanner');
});

test('a sector takes the run carry as its own copy, with its selection; a later leg goes on with what runs', () => {
  const carry = [{ id: 'repairkit', count: 2 }, { id: 'scanner', count: 1 }];
  const sector = { number: 1, boss: 'carrier', hull: null, score: 0, slot: 0, consumables: carry, pick: 1 };
  const sim = createSim({ seed: 2, loadout: mergeLoadout(null), sector });
  assert.deepEqual(sim.player.consumables, carry);
  assert.notEqual(sim.player.consumables[0], carry[0]);
  assert.equal(sim.player.pick, 1);
  assert.equal(sim.player.overcharge, 0);
  assert.equal(sim.scan, 0);
  const out = createSim({ seed: 2, loadout: mergeLoadout(null), sector: { ...sector, pick: 5 } });
  assert.equal(out.player.pick, 0, 'a selection past the carry falls back to the first');

  const legCarry = { shield: 1, boost: 1, combo: 1, comboTimer: 0, flawless: true, novaArmed: true, secondaries: [], modules: [], overcharge: 3, scan: 4 };
  const leg = createSim({ seed: 2, loadout: mergeLoadout(null), sector: { ...sector, number: 3, planet: true, stage: 'orbit', carry: { ...legCarry, loadout: mergeLoadout(null) } } });
  assert.equal(leg.player.overcharge, 3);
  assert.equal(leg.scan, 4);
});

test('a free sim carries nothing', () => {
  const sim = arena();
  assert.deepEqual(sim.player.consumables, []);
  assert.equal(sim.player.pick, 0);
});
