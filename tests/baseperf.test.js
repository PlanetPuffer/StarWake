// The attack on your base on the ground must step no dearer than a full fleet battle may (tests/fleetperf.test.js): within
// MARGIN of the busiest boss sector's fight, with every defence a base can hold bought, the Gunnery school and the Beacon at III and its three
// ships come, eight fliers over it, dropships coming down and vehicles on the ground, all of it firing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, yardstick } from './benchkit.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';
import { SPOTS } from '../src/gen/baseplan.js';
import { GUNS } from '../src/sim/baseguns.js';

const MARGIN = 1; // the fleet battle's own

/** A gun for every spot, in turn those its zone takes; a dome, a rig and a smoke gun inside. */
const IN_ZONE = { inside: ['battery', 'flakbattery', 'mortar'], wall: ['fieldgun', 'flak', 'beamtower', 'pointdef'], outside: ['popup', 'rocketcarrier'], strip: ['flak'] };
const every = {
  ...Object.fromEntries(SPOTS.map(({ id, zone }, i) => [id, [IN_ZONE[zone][i % IN_ZONE[zone].length], 3]])),
  i1: ['generator', 3], i2: ['repairrig', 3], i3: ['smokegun', 3],
};

/** The attack at its fullest: eight fliers, two dropships still on their way down or just down, and vehicles. */
function fullAttack() {
  const sim = baseSim({ seed: 3, sector: 16, base: { ...baseWith(every, { wall: 3 }), lots: { l1: { id: 'gunnery', level: 3 }, l2: { id: 'beacon', level: 3 } } } });
  const full = ({ fliers, landings, vehicles }) => fliers.length >= 7 && landings.some((k) => k.ship.alive && k.phase === 'glide') && vehicles.length > 0;
  for (let i = 0; !full(sim.baseFight); i++) {
    if (i > 480 / DT) throw new Error('the attack never filled');
    for (const e of [...sim.baseFight.fliers, ...sim.baseFight.landings.map((k) => k.ship), ...sim.baseFight.vehicles.map((v) => v.ship)]) { e.dmg.hull = e.dmg.hullMax; e.dmg.shield = e.dmg.shieldMax; }
    const { guns, vehicles } = sim.baseFight; // it is neither lost nor worn down before it fills, and there is room for the next lot's vehicles
    for (const { dmg } of [...sim.standing, ...guns.guns.map((g) => g.ship)]) dmg.hull = dmg.hullMax;
    for (const v of vehicles.slice(6)) v.ship.alive = false;
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  sim.baseFight.stands.tower.dmg.hull *= 0.49;
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim));
  sim.drainEvents();
  assert.equal(sim.baseFight.ships.ships.length, 3);
  assert.equal(sim.baseFight.guns.guns.length, SPOTS.length);
  assert.ok(sim.baseFight.guns.guns.filter((g) => GUNS[g.ship.role] && g.ship.ai.quarry).length > 10, 'the guns are at work');
  return sim;
}

test(`the attack on your base at its fullest steps within ${MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight`, () => {
  benchHeld([yardstick, fullAttack], ({ ms: [b, t] }) => {
    assert.ok(t <= b * (1 + MARGIN), `the attack: ${t.toFixed(3)} ms a step against ${b.toFixed(3)}`);
  });
});
