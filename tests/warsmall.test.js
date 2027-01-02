// The vehicles of a battle between two armies: smaller than their dropships, twice as many a squad, and each squad as strong as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { placesIn } from '../src/gen/shipkit/dropships.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { LARGER, WAR_SIZE } from '../src/sim/groundwar.js';
import { BURSTS, MISSED, SMALLER, sharedOf, partOf, warShareOf, warSquadOf } from '../src/sim/smallforce.js';
import { PLACES_OF, squadOf } from '../src/sim/vehicles.js';
import { ARMS, YOUR_ARMS } from '../src/sim/warexchange.js';
import { SQUAD } from '../src/sim/warforces.js';
import { warSim } from './groundwarkit.js';

const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${text}: ${a}, not ${b}`);

test('a squad is twice as many, a heavy one still one, with the places and the hull it had and fewer, harder shots', () => {
  for (const third of ['flaktank', 'siegegun', 'rack', 'shield', 'greatrockets', 'arcgun']) {
    const few = squadOf(0, [third]), all = warSquadOf(few), sum = (kinds, of) => kinds.reduce((n, kind) => n + of(kind), 0);
    assert.equal(all.length, PLACES_OF[third] ? 3 : 6);
    near(sum(all, (kind) => warShareOf(kind) * (PLACES_OF[kind] ?? 1)), SQUAD, third);
    for (const arms of [ARMS, YOUR_ARMS]) near(sum(all, (kind) => sharedOf(arms[kind], warShareOf(kind)).hull), sum(few, (kind) => arms[kind].hull), third);
  }
  const { tank } = ARMS, half = sharedOf(tank, warShareOf('tank'));
  near((2 * half.damage) / half.every, tank.damage / tank.every, 'its gun');
  const rate = ({ damage, shots, gap }) => (damage * shots) / gap[0];
  near(2 * rate(half.light.rakes), rate(tank.light.rakes), 'what rakes the ground');
  const harder = sharedOf(tank, warShareOf('tank'), { harder: MISSED }), flak = ARMS.flaktank;
  near(harder.damage, half.damage * MISSED, 'its gun in a battle');
  near(harder.light.rakes.damage, half.light.rakes.damage * MISSED, '…and what rakes the ground');
  for (const k of ['damage', 'every']) near(harder.light[k], half.light[k], `its light gun at whoever flies: ${k}`);
  const small = sharedOf(flak, warShareOf('flaktank'), { harder: MISSED, bursts: BURSTS });
  near(2 * small.burst, flak.burst, 'the shells two flak tanks burst in the sky');
  near(2 * small.burst * small.damage, flak.burst * flak.damage, '…and what those do');
  assert.ok(half.every > tank.every && half.light.rakes.gap[0] > tank.light.rakes.gap[0]);
});

test('each is drawn and solid at one size, and an army has no more places than it had', () => {
  near(WAR_SIZE, LARGER * SMALLER, 'size');
  const sim = warSim();
  for (const a of sim.groundFight.armies) {
    assert.ok(a.driven.list.length >= 9, `${a.driven.list.length}`);
    for (const { ship, kind, counts } of a.driven.list) {
      near(ship.sized, WAR_SIZE, kind);
      near(ship.plan.radius, ATTACKERS[ship.plan.design].reach * WAR_SIZE, kind);
      near(counts, PLACES_OF[kind] ?? 0.5, kind);
    }
  }
});

test('a bunker is built as it was and shoots, flashes and bursts at a battle\'s full size; a crawler and its guard are as large', () => {
  const sim = warSim({ sector: 8 }), { places, crawlers } = sim.groundFight, bunkers = places.flatMap((p) => p.bunker ?? []);
  assert.ok(bunkers.length > 0 && crawlers.length === 2);
  for (const ship of bunkers) {
    near(ship.plan.radius, ATTACKERS[ship.plan.design].reach, 'as built');
    near(ship.sized, LARGER, 'as drawn');
  }
  for (const ship of crawlers.flatMap((c) => [c.ship, ...c.guard.map((g) => g.ship)])) near(ship.sized, LARGER, ship.plan.design);
});

test('one of two that stand for one counts for half of a kill: of the combo, and of the chance of a pickup and what its parts pay', () => {
  const sim = warSim(), theirs = sim.groundFight.armies[1].driven.list;
  const two = theirs.filter((v) => warShareOf(v.kind) < 1).slice(0, 2);
  sim.comboTimer = 0;
  for (const v of two) {
    sim.projectiles.spawn({ pos: v.ship.flight.position.clone().setY(v.ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, owner: 'player', life: 1, radius: 2 });
    for (let i = 0; i < 0.5 / DT && v.ship.alive; i++) sim.step(DT, controls(sim));
  }
  assert.deepEqual(two.map((v) => [v.ship.alive, partOf(v.ship)]), [[false, 0.5], [false, 0.5]]);
  assert.equal(sim.combo, 1);
});

test('six ride down in one dropship, each at a place of its own', () => {
  for (const side of ['compact', 'hegemony']) assert.equal(new Set(placesIn(side, 6).map(String)).size, 6, side);
});
