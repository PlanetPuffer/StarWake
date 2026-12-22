// What a capital raid says (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: PR 2"): its route
// card's line, the phase line, the readout of its complement, bays and guns, the docking marks, and its messages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardLines } from '../src/ui/routemodel.js';
import { SOLO } from '../src/sim/sectormix.js';
import { dockingFighters, phaseLabel, raidLine, scoreText } from '../src/ui/hud.js';
import { bossPay } from '../src/sim/bosspay.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { RETREAT_AT } from '../src/sim/capitalraid.js';
import { fightersOf, raidSector, watch } from './capitalkit.js';
import { cardSaid, newsSaid } from './messagekit.js';
import { messageFor } from '../src/ui/messages.js';

const card = { index: 0, environment: 'belt', planet: false, biome: null, boss: 'carrier', twist: null, mix: SOLO, territory: { kind: 'rival', sides: ['compact'] }, capital: 'meridian' };

test('a raid card names its capital ship in the boss\'s place', () => {
  const lines = cardLines(card, 8);
  assert.deepEqual(lines.map((l) => l.kind), ['territory', 'environment', 'capital']);
  assert.equal(lines.at(-1).text, 'CAPITAL SHIP · MERIDIAN CARRIER');
  assert.equal(cardLines({ ...card, capital: null }, 8).at(-1).text, `BOSS · CARRIER · ${scoreText(bossPay('carrier', 8))} CREDITS`);
});

test('the phase line and the readout: its complement aboard, out and in repair, its bays and its guns; crippled, only that', () => {
  const sim = raidSector();
  watch(sim, CAPITAL_ARRIVAL + 1);
  assert.equal(phaseLabel(sim), 'DOWN ITS GUNS AND EVERY BAY');
  const s = sim.raidStatus();
  assert.equal(raidLine(sim), `MERIDIAN CARRIER · FIGHTERS ${s.aboard} ABOARD · ${s.out} OUT · BAYS ${s.bays[0]}/${s.bays[1]} · GUNS ${s.guns[0]}/${s.guns[1]}`);
  const f = fightersOf(sim, sim.capitals[0])[0];
  f.dmg.shield = 0;
  f.dmg.hull = f.dmg.hullMax * (RETREAT_AT - 0.1);
  watch(sim, 0.1);
  assert.deepEqual(dockingFighters(sim), [f], 'marked DOCKING');
  watch(sim, 45, (ev) => ev.type === 'fighterDocked');
  assert.match(raidLine(sim), / · 1 IN REPAIR · /);
  sim.skipWave();
  assert.equal(raidLine(sim), 'MERIDIAN CARRIER CRIPPLED');
});

test('its messages', () => {
  assert.equal(cardSaid({ type: 'capitalRaid', design: 'meridian' }, { sector: 9, plan: { environment: 'belt' } }), 'CAPITAL RAID / MERIDIAN CARRIER');
  assert.match(newsSaid({ type: 'fighterDocked', first: true }), /REPAIRED/);
  assert.equal(messageFor({ type: 'fighterDocked', first: false }, {}), null, 'the first alone');
  assert.equal(newsSaid({ type: 'fightersLost', count: 1 }), 'BAY DOWN · 1 FIGHTER LOST ABOARD');
  assert.equal(newsSaid({ type: 'fightersLost', count: 3 }), 'BAY DOWN · 3 FIGHTERS LOST ABOARD');
  const clear = (ev) => [cardSaid({ type: 'sectorClear', ...ev }), newsSaid({ type: 'sectorClear', ...ev })];
  assert.deepEqual(clear({ role: 'meridian', bonus: 100, boss: 4500, flawless: false }), ['SECTOR CLEAR / +4,600', 'MERIDIAN CARRIER CRIPPLED']);
  assert.deepEqual(clear({ role: 'carrier', bonus: 100, boss: 750, flawless: true }), ['SECTOR CLEAR / +850 · FLAWLESS', 'CARRIER DOWN']);
});
