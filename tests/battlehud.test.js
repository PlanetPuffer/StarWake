// The fleet battle on the HUD (the fleet battles design, §4 and §6, "Built: PR 3"): both hull bars at the top through
// the battle, the bombers on their runs marked, the phase line, and the end said plainly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOMBER_MARKS, THROWN_OUT_TEXT, battleBars, battleOpenText, battleOverText, bombersOnRun, clearText, gateText, gateOpenText, phaseLabel } from '../src/ui/hud.js';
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

test('the battle opening says who fights whom, how it is won, and, as it opens in your bay, how to launch at once', () => {
  assert.equal(battleOpenText({ rival: 'hegemony' }, 'compact'), 'FLEET BATTLE · COMPACT AGAINST HEGEMONY · BREAK ITS DEFENCES · FIRE TO LAUNCH');
  assert.equal(battleOpenText({ rival: 'compact' }, 'hegemony'), 'FLEET BATTLE · HEGEMONY AGAINST COMPACT · BREAK ITS DEFENCES · FIRE TO LAUNCH');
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

test('the end is said plainly: won as the sector clears, with the pay and whether you finished it; lost as your capital goes, with no clear', () => {
  assert.equal(clearText({ battle: 'won', finished: false, role: null, bonus: 1200, boss: 6750, flawless: false }), 'BATTLE WON · SECTOR CLEAR · +7,950');
  assert.equal(clearText({ battle: 'won', finished: true, role: null, bonus: 1200, boss: 10125, flawless: true }), 'BATTLE WON · YOU FINISHED IT · SECTOR CLEAR · +11,325 · FLAWLESS');
  assert.equal(clearText({ battle: null, role: 'meridian', bonus: 1200, boss: 300, flawless: true }), 'MERIDIAN CARRIER CRIPPLED · SECTOR CLEAR · +1,500 · FLAWLESS');
  assert.equal(battleOverText({ won: false }), 'BATTLE LOST · YOUR CAPITAL IS DOWN · NO CLEAR BONUS');
  assert.equal(battleOverText({ won: true }), null, 'won, the clear says it');
});

test('your capital fallen: the phase line points to the warp hole or the rival to cripple; its marker says WARP HOLE; the crippled clear says half', () => {
  assert.equal(phaseLabel({ phase: 'battle', battleOver: 'lost' }), 'BATTLE LOST · LEAVE BY THE WARP HOLE · OR CRIPPLE THEIR CAPITAL');
  assert.equal(phaseLabel({ phase: 'battle', battleOver: null }), 'FLEET BATTLE · BREAK ITS DEFENCES · FINISH ITS CORE');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: true } }), 'WARP HOLE OPEN');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: false } }), 'GATE OPEN');
  assert.equal(gateText(399.6, true), 'WARP HOLE 400');
  assert.equal(gateText(399.6, false), 'GATE 400');
  assert.equal(clearText({ battle: 'lost', crippled: true, role: 'bastion', bonus: 2000, boss: 2250, flawless: false }), 'BASTION CRIPPLED · HALF CLEAR BONUS · +4,250');
  assert.equal(gateOpenText({ hole: true }), 'WARP HOLE OPEN · FLY THROUGH TO LEAVE · OR STAY AND FIGHT');
  assert.equal(gateOpenText({ hole: false }), 'WARP GATE OPEN · FLY THROUGH IT');
  // Launched as your capital falls, in the same frame as the loss: the one message says both (the break-up is 20 s off).
  assert.equal(THROWN_OUT_TEXT, 'BATTLE LOST · YOUR CAPITAL IS DOWN · LAUNCHED');
});
