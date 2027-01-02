// Parts that harden by their size (sim/parthold.js), and the world giving each its hold where it is given its hull. The rule itself is staying.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/world.js';
import { FADES, PART_HOLDS, SIZES, partHold } from '../src/sim/parthold.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { controls, DT } from './simkit.js';
import { geared } from './gearkit.js';

test('the hold fades in by sector, none up to one and whole from another, and only for a role of the table', () => {
  for (const [role, size] of Object.entries(SIZES)) {
    const [knee, free] = PART_HOLDS[size], at = (sector) => partHold(role, 100, sector);
    for (const s of [1, 2, FADES.none]) assert.equal(at(s), null, `${role} ${s}`);
    for (const s of [FADES.whole, 8, 20]) assert.deepEqual([at(s).knee, at(s).free, at(s).full, at(s).marks], [knee, free, 100, []], `${role} ${s}`);
    assert.ok(at(4).knee > at(5).knee && at(5).knee > knee, role);
  }
  assert.equal(partHold('deckgun', 100, 10), null);
});

/** The rogues' cruiser come in sector `sector`. */
function met(sector) {
  const sim = createSim({ seed: 3, sector: { number: sector, curve: sector, boss: null, stage: 'space', planet: false, hull: null, score: 0, slot: 0 }, environment: 'belt', tuning: { ...TUNING_DEFAULTS }, ...geared('full'), raiders: 'rogue' });
  sim.callRogueCruiser(sector);
  return { sim, parts: sim.waveCruiser.parts };
}

test('a part whose host sets its hull keeps a hold of that hull', () => {
  const { parts } = met(8);
  assert.ok(parts.length > 5);
  for (const p of parts) {
    assert.ok(p.dmg.staying, p.role);
    assert.equal(p.dmg.staying.full, p.dmg.hullMax, p.role);
    assert.equal(p.dmg.hull, p.dmg.hullMax, p.role);
  }
  for (const p of met(3).parts) assert.equal(p.dmg.staying, null, p.role);
});

test('a part cools with the world\'s steps, in the record it has', () => {
  const { sim, parts } = met(8), [p] = parts, s = p.dmg.staying;
  s.heat = 1000; s.spare = 0;
  sim.step(DT, controls(sim));
  assert.equal(p.dmg.staying, s);
  assert.ok(s.heat < 1000 && s.spare > 0);
});
