// Allies, part 2: elite allies. An arrival is sometimes one elite in place of two wingmen, carrying a kit from your
// own roster (never the cloak or the drone), and fighting it at its own enemy by the mirror of the enemy elites' rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS } from '../src/sim/arsenal.js';
import { ALLY_KIT, planKit } from '../src/sim/kits.js';
import { eliteCount, eliteOdds, planWing } from '../src/sim/wing.js';

const NONE_TAKEN = { callsigns: [], spots: [] };

// ---- The pure rules ----

test('the elite odds: 1 in 4 in sector 1, rising a twentieth a sector to 1 in 2 by sector 6, and no higher', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} vs ${b}`);
  near(eliteOdds(1), 0.25);
  near(eliteOdds(2), 0.3);
  near(eliteOdds(4), 0.4);
  near(eliteOdds(6), 0.5);
  near(eliteOdds(7), 0.5);
  near(eliteOdds(20), 0.5);
});

test('an elite arrival brings half the wingmen, rounded up, never fewer than one', () => {
  assert.equal(eliteCount(2), 1);
  assert.equal(eliteCount(4), 2);
  assert.equal(eliteCount(3), 2);
  assert.equal(eliteCount(1), 1);
});

test('an arrival is elite as often as the odds say, rolled once from the wing\'s stream', () => {
  for (const sector of [1, 3, 6]) {
    let elite = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const specs = planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, sector, NONE_TAKEN);
      if (specs[0].kit) elite++;
    }
    assert.ok(Math.abs(elite / n - eliteOdds(sector)) < 0.03, `sector ${sector}: ${elite / n}`);
  }
});

test('an elite arrival is half as many wingmen, each with a kit; a plain one is the full count with none', () => {
  let seen = { elite: false, plain: false };
  for (let i = 0; i < 200 && !(seen.elite && seen.plain); i++) {
    const specs = planWing(createRng(i).fork('wing'), createRng(i).fork('wing kits'), 2, 1, NONE_TAKEN);
    if (specs.length === 1) {
      seen.elite = true;
      assert.ok(specs[0].kit, 'the lone wingman of an elite arrival carries a kit');
    } else {
      seen.plain = true;
      assert.equal(specs.length, 2);
      assert.ok(specs.every((s) => s.kit === null), 'a plain arrival carries no kit');
    }
  }
  assert.ok(seen.elite && seen.plain);
});

test('a forced elite or plain arrival still rolls, so it draws from the wing\'s stream as a rolled one does', () => {
  const arrival = (elite) => planWing(createRng(9).fork('wing'), createRng(9).fork('wing kits'), 2, 1, NONE_TAKEN, elite);
  const elite = arrival(true), plain = arrival(false);
  assert.equal(elite.length, 1);
  assert.equal(plain.length, 2);
  const pilot = ({ ship, look, callsign, temper }) => ({ ship, look, callsign, temper });
  assert.deepEqual(pilot(elite[0]), pilot(plain[0]), 'the elite is drawn as the first of a pair would be, after the same roll');
  const rolled = arrival(null);
  assert.deepEqual(rolled.map(pilot), (rolled.length === 1 ? elite : plain).map(pilot));
});

test('a kit draws only from its own stream: the wing\'s draws are the same whatever the kits drew', () => {
  const wing = (kitSeed) => planWing(createRng(4).fork('wing'), createRng(kitSeed).fork('wing kits'), 2, 1, NONE_TAKEN, true)
    .map(({ kit, ...rest }) => rest);
  assert.deepEqual(wing(1), wing(2));
});

test('the ally pool: any primary, secondary and shield of yours, any module but the cloak and the drone', () => {
  assert.deepEqual(ALLY_KIT.primary, PRIMARY_IDS);
  assert.deepEqual(ALLY_KIT.secondaries, SECONDARY_IDS);
  assert.deepEqual(ALLY_KIT.shields, SHIELD_IDS);
  assert.deepEqual(ALLY_KIT.modules, MODULE_IDS.filter((id) => id !== 'cloak' && id !== 'drone'));
});

test('an ally kit always has all four pieces at one level 1–5, never the cloak or the drone, and reaches every item and level', () => {
  const rng = createRng(3).fork('wing kits');
  const seen = { primary: new Set(), secondary: new Set(), module: new Set(), shield: new Set(), level: new Set() };
  for (let i = 0; i < 2000; i++) {
    const kit = planKit(rng, 'wingman');
    assert.ok(PRIMARY_IDS.includes(kit.primary), kit.primary);
    assert.equal(kit.secondaries.length, 1);
    assert.ok(SECONDARY_IDS.includes(kit.secondaries[0]), kit.secondaries[0]);
    assert.ok(MODULE_IDS.includes(kit.module) && kit.module !== 'cloak' && kit.module !== 'drone', kit.module);
    assert.ok(SHIELD_IDS.includes(kit.shield), kit.shield);
    assert.ok(Number.isInteger(kit.level) && kit.level >= 1 && kit.level <= 5, String(kit.level));
    seen.primary.add(kit.primary);
    seen.secondary.add(kit.secondaries[0]);
    seen.module.add(kit.module);
    seen.shield.add(kit.shield);
    seen.level.add(kit.level);
  }
  assert.equal(seen.primary.size, ALLY_KIT.primary.length);
  assert.equal(seen.secondary.size, ALLY_KIT.secondaries.length);
  assert.equal(seen.module.size, ALLY_KIT.modules.length);
  assert.equal(seen.shield.size, ALLY_KIT.shields.length);
  assert.equal(seen.level.size, 5);
});
