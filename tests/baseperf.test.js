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
const ATTACKS = 8, FILLS = 480; // how many attacks are held to it, and how long one may take to fill (s)

/** A gun for every spot, in turn those its zone takes; a dome, a rig and a smoke gun inside. */
const IN_ZONE = { inside: ['battery', 'flakbattery', 'mortar'], wall: ['fieldgun', 'flak', 'beamtower', 'pointdef'], outside: ['popup', 'rocketcarrier'], strip: ['flak'] };
const every = {
  ...Object.fromEntries(SPOTS.map(({ id, zone }, i) => [id, [IN_ZONE[zone][i % IN_ZONE[zone].length], 3]])),
  i1: ['generator', 3], i2: ['repairrig', 3], i3: ['smokegun', 3],
};

/** The attack of `seed` at its fullest: eight fliers, two dropships still on their way down or just down, and vehicles; null if it never fills in FILLS seconds. */
function fullAttack(seed) {
  const sim = baseSim({ seed, sector: 16, base: { ...baseWith(every, { wall: 3 }), lots: { l1: { id: 'gunnery', level: 3 }, l2: { id: 'beacon', level: 3 } } } });
  const full = ({ fliers, landings, vehicles }) => fliers.length >= 7 && landings.some((k) => k.ship.alive && k.phase === 'glide') && vehicles.length > 0;
  for (let i = 0; !full(sim.baseFight); i++) {
    if (i > FILLS / DT) return null;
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

/**
 * The attacks of the first ATTACKS seeds that fill, each `() => sim`, the one it was found by first: how much is up in one as it does (three to
 * eight dropships) is chance, and what it costs with it; in some there are never more than six fliers as a dropship comes down.
 */
function attacks() {
  const out = [];
  for (let seed = 1; out.length < ATTACKS; seed++) {
    if (seed > 2 * ATTACKS) throw new Error(`only ${out.length} of ${2 * ATTACKS} attacks filled`);
    let found = fullAttack(seed);
    if (found) out.push(() => { const sim = found ?? fullAttack(seed); found = null; return sim; });
  }
  return out;
}

test(`the attack on your base at its fullest steps within ${MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, the dearest of ${ATTACKS} attacks`, () => {
  benchHeld([yardstick, ...attacks()], ({ ms: [b, ...all] }) => {
    assert.ok(Math.max(...all) <= b * (1 + MARGIN), `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});
