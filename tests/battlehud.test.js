// The fleet battle on the HUD (the fleet battles design, §4 and §6, "Built: PR 3"): both hull bars at the top through
// the battle, the bombers on their runs marked, the phase line, and the end said plainly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOMBER_MARKS, battleBars, bombersOnRun, gateText, phaseLabel } from '../src/ui/hud.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { arena } from './simkit.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
import { cardSaid, newsSaid } from './messagekit.js';
import { launchWarning, messageFor } from '../src/ui/messages.js';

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
  const opens = (rival, side) => cardSaid({ type: 'battleOpen', rival }, { sector: 9, plan: { environment: 'belt' }, ship: { side } });
  assert.equal(opens('hegemony', 'compact'), 'FLEET BATTLE / Compact against Hegemony');
  assert.equal(opens('compact', 'hegemony'), 'FLEET BATTLE / Hegemony against Compact');
  assert.equal(launchWarning({ opening: { phase: 'bay' } }), 'FIRE TO LAUNCH'); // how it is won is the status line's
});

test('the phase line says the battle and how it is won', () => {
  const sim = battleSector();
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  assert.equal(phaseLabel(sim), 'BREAK ITS DEFENCES');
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
  const clear = (ev) => [cardSaid({ type: 'sectorClear', ...ev }), newsSaid({ type: 'sectorClear', ...ev })];
  assert.deepEqual(clear({ battle: 'won', finished: false, role: null, bonus: 1200, boss: 6750, flawless: false }), ['SECTOR CLEAR / +7,950', 'BATTLE WON']);
  assert.deepEqual(clear({ battle: 'won', finished: true, role: null, bonus: 1200, boss: 10125, flawless: true }), ['SECTOR CLEAR / +11,325 · FLAWLESS', 'BATTLE WON · YOU FINISHED IT']);
  assert.deepEqual(clear({ battle: null, role: 'meridian', bonus: 1200, boss: 300, flawless: true }), ['SECTOR CLEAR / +1,500 · FLAWLESS', 'MERIDIAN CARRIER CRIPPLED']);
  assert.equal(cardSaid({ type: 'battleOver', won: false }), 'BATTLE LOST / Your capital is down');
  assert.equal(newsSaid({ type: 'battleOver', won: false }), 'NO CLEAR BONUS');
  assert.equal(messageFor({ type: 'battleOver', won: true }, {}), null, 'won, the clear says it');
});

test('your capital fallen: the phase line points to the warp hole; its marker says WARP HOLE; the crippled clear says half', () => {
  assert.equal(phaseLabel({ phase: 'battle', battleOver: 'lost' }), 'LEAVE BY THE WARP HOLE');
  assert.equal(phaseLabel({ phase: 'battle', battleOver: null }), 'BREAK ITS DEFENCES');
  assert.equal(phaseLabel({ phase: 'battle', battleOver: null, battleStatus: () => ({ theirs: { core: 12 } }) }), 'FINISH ITS CORE', 'its core exposed');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: true } }), 'WARP HOLE OPEN');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: false } }), 'GATE OPEN');
  assert.equal(gateText(399.6, true), 'WARP HOLE 400');
  assert.equal(gateText(399.6, false), 'GATE 400');
  const half = { type: 'sectorClear', battle: 'lost', crippled: true, role: 'bastion', bonus: 2000, boss: 2250, flawless: false };
  assert.deepEqual([cardSaid(half), newsSaid(half)], ['CAPITAL CRIPPLED / Half clear bonus · +4,250', 'BASTION CRIPPLED']);
  assert.equal(cardSaid({ type: 'gateOpen', hole: true }), 'WARP HOLE OPEN / or stay and fight');
  assert.equal(cardSaid({ type: 'gateOpen', hole: false }), 'WARP GATE OPEN');
  // Launched as your capital falls, in the same frame as the loss (the card says that), its news that you are out.
  assert.equal(newsSaid({ type: 'launch', forced: true }), 'YOUR CAPITAL IS DOWN · LAUNCHED');
});
