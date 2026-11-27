// Refitting and changing ship aboard your side's capital, the sim's part (see world.js refit and changeShip, and the
// landing design's §2): the player re-armed in place while the fight runs on, its look rebuilt for the view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { playerLook } from '../src/gen/playerlook.js';
import { aboard, approach, flyIn, typed } from './landingkit.js';
import { controls, run } from './simkit.js';

const SEEKER_AND_SWARM = { secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, { id: 'swarm', level: 1 }], modules: [{ id: 'repair', level: 1 }] };
const gunship = () => shipStats({ ...startingProgress(1), side: 'compact' }, 'gunship');

test('a refit aboard re-arms in place: what stays in its slot keeps its state, what is newly fitted arrives spent', () => {
  const { sim } = aboard(); // the default loadout: a seeker, a cloak
  const p = sim.player;
  p.secondaries[0].charges = 1;
  p.secondaries[0].rechargeT = 0.5;
  p.dmg.hull = p.dmg.hullMax - 25;
  const before = p.dmg.hull, id = p.id;
  sim.drainEvents();
  const loadout = mergeLoadout(SEEKER_AND_SWARM);
  assert.equal(sim.refit(loadout, [{ id: 'scanner', count: 0 }]), true);
  assert.equal(sim.loadout, loadout);
  assert.deepEqual(p.secondaries.map((s) => [s.id, s.slot, s.charges, s.rechargeT]), [['seeker', 0, 1, 0.5], ['swarm', 1, 0, 0]], 'the seeker as it was; the swarm empty');
  assert.deepEqual(p.modules.map((m) => [m.id, m.cooldown]), [['repair', p.modules[0].stats.cooldown]], 'the repair cooling down from the start');
  assert.equal(p.dmg.hull, before, 'the hull as it was: a refit mends nothing');
  assert.deepEqual(p.consumables, [{ id: 'scanner', count: 0 }]);
  assert.equal(sim.ship.id, 'wayfarer');
  const events = sim.drainEvents();
  assert.deepEqual(events.filter((e) => ['despawn', 'spawn', 'refit'].includes(e.type)).map((e) => [e.type, e.id]), [['refit', id]],
    'the view rebuilds the look in place: no despawn, no spawn');
  assert.deepEqual(p.plan, playerLook(sim.ship, loadout).plan, 'its look carries what it is armed with now');
});

test('a refit that takes out a running module ends it, said as any end is', () => {
  const { sim } = aboard();
  const p = sim.player;
  p.modules[0].active = 3; // the cloak, running
  sim.drainEvents();
  sim.refit(mergeLoadout(SEEKER_AND_SWARM), []);
  assert.deepEqual(typed(sim.drainEvents(), 'module').map((e) => [e.id, e.on]), [['cloak', false]]);
  const kept = aboard().sim;
  kept.player.modules[0].active = 3;
  kept.refit(mergeLoadout({}), []);
  assert.equal(kept.player.modules[0].active, 3, 'a module left in its slot runs on');
});

const BLINK = { abilities: { compact: { id: 'phaseblink', level: 1 } } };

test('a refit keeps the ability left in its slot as it is, ends one taken out while running, and fits a new one cooling down', () => {
  const kept = aboard('compact', BLINK).sim;
  const a = kept.player.ability;
  Object.assign(a, { active: 0.5, cooldown: 2, strike: { mark: 1 } });
  kept.refit(mergeLoadout(BLINK), []);
  assert.equal(kept.player.ability, a, 'the same ability');
  assert.deepEqual([a.active, a.cooldown, a.strike], [0.5, 2, { mark: 1 }], 'running on, its strike in flight kept');

  const out = aboard('compact', BLINK).sim;
  out.player.ability.active = 0.5;
  out.drainEvents();
  out.refit(mergeLoadout({}), []);
  assert.equal(out.player.ability, null);
  assert.deepEqual(typed(out.drainEvents(), 'ability').map((e) => [e.id, e.on]), [['phaseblink', false]], 'ended, said as any end is');

  const fresh = aboard().sim;
  fresh.refit(mergeLoadout(BLINK), []);
  assert.equal(fresh.player.ability.cooldown, fresh.player.ability.stats.cooldown, 'newly fitted: cooling down from the start');
});

test('a refit fills nothing: the shield and the boost no fuller than they were, a Shade window kept', () => {
  const { sim } = aboard();
  const p = sim.player;
  p.dmg.shield = 3;
  p.flight.boost = 0.25;
  p.shade = 1.5;
  sim.refit(mergeLoadout({}), []);
  assert.equal(p.dmg.shield, 3);
  assert.equal(p.flight.boost, 0.25);
  assert.equal(p.shade, 1.5);
});

test('a refit keeps the secondary selected while it is fitted, and the consumable kind picked while it is carried', () => {
  const { sim } = aboard('compact', SEEKER_AND_SWARM);
  const p = sim.player;
  p.selected = 1; // the swarm
  sim.refit(mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'pulse', level: 1 }, { id: 'swarm', level: 1 }] }), [{ id: 'scanner', count: 1 }, { id: 'repairkit', count: 1 }]);
  assert.equal(p.secondaries[p.selected].id, 'swarm', 'the swarm still selected');
  p.pick = 1; // the repair kit
  sim.refit(sim.loadout, [{ id: 'repairkit', count: 1 }, { id: 'scanner', count: 1 }]);
  assert.equal(p.consumables[p.pick].id, 'repairkit', 'the repair kit still picked, moved to the front');
});

test('a change of ship ends what was running on the ship left', () => {
  const { sim } = aboard();
  sim.player.modules[0].active = 3; // the cloak, running
  sim.drainEvents();
  sim.changeShip(gunship(), mergeLoadout({}), []);
  assert.deepEqual(typed(sim.drainEvents(), 'module').map((e) => [e.id, e.on]), [['cloak', false]]);
  assert.equal(sim.player.cloaked, false);
});

test('a change of ship aboard flies the new ship at once, fully armed at full hull and shield, once per landing', () => {
  const { sim } = aboard();
  const p = sim.player;
  p.dmg.hull = 40;
  p.secondaries[0].charges = 0;
  p.flight.boost = 0;
  const speed = sim.playerParams.maxSpeed, next = gunship();
  assert.equal(sim.changeShip(next, mergeLoadout(SEEKER_AND_SWARM), []), true);
  assert.equal(sim.ship, next);
  assert.equal(p.dmg.hullMax, sim.tuning.playerHull * next.hull);
  assert.equal(p.dmg.hull, p.dmg.hullMax, 'full hull');
  assert.equal(p.dmg.shield, p.dmg.shieldMax, 'full shield');
  assert.ok(p.secondaries.every((s) => s.charges === s.stats.charges), 'fully armed');
  assert.equal(p.flight.boost, sim.playerParams.boostMax);
  assert.ok(sim.playerParams.maxSpeed < speed, "the gunship's own flight numbers");
  assert.equal(p.radius, p.plan.radius);
  assert.equal(sim.changeShip(shipStats({ ...startingProgress(1), side: 'compact' }), mergeLoadout({}), []), false, 'once per landing');
  assert.equal(sim.ship, next);
});

test('the ship you left stays aboard: change back to it later in the sector and its hull is as you left it', () => {
  const { sim, cap } = aboard();
  const wayfarer = sim.ship;
  sim.player.dmg.hull = 37;
  sim.changeShip(gunship(), mergeLoadout({}), []);
  assert.deepEqual(sim.leftAboard, { wayfarer: 37 });
  sim.launch();
  run(sim, 3, () => controls(sim)); // out, clear of the bay
  approach(sim, cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard', 'landed again');
  assert.equal(sim.changeShip(wayfarer, mergeLoadout({}), []), true, 'a new landing, a new change');
  assert.equal(sim.player.dmg.hull, 37, 'its hull as you left it');
  assert.equal(sim.player.dmg.shield, sim.player.dmg.shieldMax, 'its shield full');
  assert.equal(sim.leftAboard.gunship, sim.tuning.playerHull * gunship().hull, 'the gunship left in its turn, as it was: unhurt');
});

test('nothing is refitted or changed except aboard', () => {
  const { sim } = aboard();
  sim.launch();
  assert.equal(sim.refit(mergeLoadout({}), []), false);
  assert.equal(sim.changeShip(gunship(), mergeLoadout({}), []), false);
  assert.equal(sim.ship.id, 'wayfarer');
});
