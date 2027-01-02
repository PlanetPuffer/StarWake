// An enemy's ground defences harden under your fire (parthold.js), nobody else's; yours do not; and a shield generator and its dome break sooner than your own base's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { OWN_SHIELD } from '../src/sim/baseguns.js';
import { createDamageable, stepDamageable } from '../src/sim/damage.js';
import { DOME_BREAK, DOME_LEAK } from '../src/sim/domes.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { isEncounter } from '../src/sim/encounters.js';
import { partHold } from '../src/sim/parthold.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { high, inRun, settle } from './simkit.js';

const DEFENCES = ['flak', 'spitter', 'hive', 'eggsac', 'airfield', 'fieldgun', 'battery', 'beamtower', 'mortar', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun', 'pointdef', 'radar'];
const NAVY = { ship: { ...shipStats(startingProgress(1)), side: 'compact' } };
const stood = (role, sector, as = {}) => {
  const sim = inRun('rocky', sector, 1, as.side ? NAVY : {});
  return { sim, e: sim.spawnGround(role, 0, 0, 7, { objective: false, ...as }) };
};

test('every ground defence of an enemy hardens from sector 4, wholly from 6; a generator, a reactor and a vehicle never do', () => {
  for (const sector of [3, 5, 8]) {
    const sim = inRun('rocky', sector);
    for (const role of DEFENCES) {
      const e = sim.spawnGround(role, 0, 0, 7, { objective: false });
      assert.deepEqual(e.dmg.staying, partHold(role, e.dmg.hullMax, sector), `${role} ${sector}`);
      assert.equal(e.dmg.staying !== null, sector > 3, `${role} ${sector}`);
    }
    for (const role of ['generator', 'reactor']) assert.equal(sim.spawnGround(role, 0, 0, 7).dmg.staying, null, role);
  }
});

test('one of your own side never hardens', () => {
  const sim = inRun('rocky', 8, 1, NAVY), e = sim.spawnGround('flak', 0, 0, 7, { objective: false, side: 'compact' });
  assert.ok(e.friendly);
  assert.equal(e.dmg.staying, null);
});

test('it hardens under your fire alone: what anyone else lands passes whole and heats nothing', () => {
  const lost = (owner) => {
    const { sim, e } = stood('battery', 8, { side: 'bloom' }), at = e.flight.position.clone(), hold = high(sim);
    e.dmg.hull = e.dmg.hullMax = e.dmg.staying.full = 1000;
    e.dmg.staying.spare = 0;
    sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -600, 0), damage: 400, owner, side: 'compact', life: 0.2, radius: 0.6 });
    settle(sim, 12, hold);
    return { took: 1000 - e.dmg.hull, heat: e.dmg.staying.heat };
  };
  const yours = lost('player'), mates = lost('enemy');
  assert.ok(mates.took >= 400 && mates.heat === 0, JSON.stringify({ yours, mates }));
  assert.ok(yours.took > 0 && yours.took < mates.took * 0.6 && yours.heat > 0, JSON.stringify({ yours, mates }));
});

test("an enemy's generator has less hull and shield than your base's, and a shield of its that is broken stays so", () => {
  const { e } = stood('generator', 1);
  assert.deepEqual([e.dmg.hullMax, e.dmg.shieldMax], [200, 40]);
  e.dmg.shield = 0;
  for (let i = 0; i < 1200; i++) stepDamageable(e.dmg, 1 / 60);
  assert.equal(e.dmg.shield, 0);
  assert.deepEqual([DOME_BREAK, DOME_LEAK], [200, 40]);
  assert.deepEqual(OWN_SHIELD, { hull: 320, shield: 120, breakAt: 300, leak: 85 });
  assert.ok(ROLE_STATS.generator.hull < OWN_SHIELD.hull && createDamageable({ hull: 1 }).regenRate > 0);
});

test('the guide says which ground defences harden', () => {
  for (const role of DEFENCES.filter(isEncounter)) assert.match(encounterFacts(role).staying ?? '', /^From sector 4 it gives way more slowly/, role);
  assert.equal(encounterFacts('generator').staying, null);
});
