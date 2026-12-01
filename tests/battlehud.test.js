// The fleet battle on the HUD (the fleet battles design, §4 and §6, "Built: PR 3"): both hull bars at the top through
// the battle, the bombers on their runs marked, the phase line, and the end said plainly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOMBER_MARKS, battleBars, bombersOnRun, clearText, phaseLabel } from '../src/ui/hud.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { arena } from './simkit.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';

test('both hull bars through the battle, yours and the rival\'s, each with its name and state; none without a battle', () => {
  assert.equal(battleBars(arena()), null);
  const sim = battleSector();
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  const { ours, theirs } = capitalsOf(sim);
  assert.deepEqual(battleBars(sim), {
    ours: { name: 'COMPACT MERIDIAN CARRIER', hull: 1, state: '100%' },
    theirs: { name: 'HEGEMONY BASTION', hull: 1, state: '100%' },
  });
  theirs.hullBar.hp = theirs.hullBar.max / 2;
  ours.hullBar.hp = 1;
  assert.equal(battleBars(sim).theirs.state, '50%');
  assert.equal(battleBars(sim).theirs.hull, 0.5);
  assert.equal(battleBars(sim).ours.state, '1%', 'never 0% while the bar stands');
  ours.crippled = true;
  assert.equal(battleBars(sim).ours.state, 'CRIPPLED · 1%');
  theirs.core = { left: 12.2 };
  assert.equal(battleBars(sim).theirs.state, 'CORE EXPOSED · 13s');
  theirs.finishedBy = 'player';
  assert.equal(battleBars(sim).theirs.state, 'BREAKING UP');
});

test('the phase line says the battle and how it is won', () => {
  const sim = battleSector();
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  assert.equal(phaseLabel(sim), 'FLEET BATTLE · BREAK ITS DEFENCES · FINISH ITS CORE');
});

test(`the bombers on their runs are marked, both sides', nearest first, at most ${BOMBER_MARKS}`, () => {
  const sim = battleSector();
  const sides = new Set();
  let most = 0;
  fly(sim, 90, () => {
    const marked = bombersOnRun(sim);
    most = Math.max(most, marked.length);
    for (const { ship, ours } of marked) {
      assert.ok(ship.bomber && ship.ai.quarry.mount.host === ship.bomber, 'on its run');
      assert.equal(ours, ship.side === sim.ship.side);
      sides.add(ours);
    }
    const d = marked.map((m) => m.ship.flight.position.distanceTo(sim.player.flight.position));
    assert.deepEqual(d, [...d].sort((a, b) => a - b));
  });
  assert.ok(most > 0 && most <= BOMBER_MARKS);
  assert.deepEqual([...sides].sort(), [false, true], "yours and the rival's");
});

test('the end is said plainly as the sector clears: won, or lost with your capital down', () => {
  assert.equal(clearText({ battle: 'won', role: null, bonus: 1200, boss: 0, flawless: false }), 'BATTLE WON · SECTOR CLEAR · +1,200');
  assert.equal(clearText({ battle: 'lost', role: null, bonus: 1200, boss: 0, flawless: false }), 'BATTLE LOST · YOUR CAPITAL IS DOWN · SECTOR CLEAR · +1,200');
  assert.equal(clearText({ battle: null, role: 'meridian', bonus: 1200, boss: 300, flawless: true }), 'MERIDIAN CARRIER CRIPPLED · SECTOR CLEAR · +1,500 · FLAWLESS');
});
