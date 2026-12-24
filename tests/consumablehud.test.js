// The consumables on the HUD: the panel, the messages a use and a refusal show, and what a scan marks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSUMABLE_ICONS, supplyTiles } from '../src/ui/deckmodel.js';
import { scanMark } from '../src/ui/hud.js';
import { consumableText, supplyText } from '../src/ui/messages.js';
import { CONSUMABLE_IDS } from '../src/sim/arsenal.js';
import { pickupNote } from '../src/ui/messages.js';

test('one small tile per kind carried with its count, out at 0, the chosen one picked', () => {
  const player = { consumables: [{ id: 'repairkit', count: 0 }, { id: 'scanner', count: 1 }], pick: 1 };
  assert.deepEqual(supplyTiles(player), [
    { id: 'repairkit', word: 'KIT', name: 'REPAIR KIT', count: 0, picked: false, state: 'out' },
    { id: 'scanner', word: 'SCAN', name: 'SCANNER PULSE', count: 1, picked: true, state: 'ready' },
  ]);
  assert.deepEqual(supplyTiles({ consumables: [], pick: 0 }), []);
});

test('every consumable has an icon', () => {
  for (const id of CONSUMABLE_IDS) assert.match(CONSUMABLE_ICONS[id] ?? '', /^M/, id);
});

test('a use and a refusal each say what happened in a short line', () => {
  assert.equal(consumableText({ type: 'consumable', id: 'repairkit', amount: 39.6 }), 'REPAIR KIT · +40 HULL');
  assert.equal(consumableText({ type: 'consumable', id: 'shieldcell', amount: 50 }), 'SHIELD CELL · +50 SHIELD');
  assert.equal(consumableText({ type: 'consumable', id: 'overcharge', amount: 8 }), 'OVERCHARGE CELL · 8 S');
  assert.equal(consumableText({ type: 'consumable', id: 'scanner', amount: 10 }), 'SCANNER PULSE · 10 S');
  assert.equal(consumableText({ type: 'consumable', id: 'beacon', amount: 40 }), 'WING ON STATION · 40 S');
  assert.equal(consumableText({ type: 'consumable', id: 'decoy', amount: 6 }), 'DECOY · 6 S');
  const refused = (id, reason) => consumableText({ type: 'consumableRefused', id, reason });
  assert.equal(refused(null, 'none'), 'NO CONSUMABLES CARRIED');
  assert.equal(refused('repairkit', 'hull'), 'HULL FULL');
  assert.equal(refused('shieldcell', 'shield'), 'SHIELD FULL');
  assert.equal(refused('overcharge', 'overcharge'), 'OVERCHARGE RUNNING');
  assert.equal(refused('scanner', 'scan'), 'SCAN RUNNING');
  assert.equal(refused('decoy', 'decoy'), 'DECOY OUT');
  assert.equal(refused('beacon', 'wing'), 'WING ALREADY OUT');
  assert.equal(refused('beacon', 'full'), 'WING FULL · NO ROOM');
  assert.equal(refused('beacon', 'phase'), 'NO WING NOW');
});

test("a scan marks every free enemy, a hidden one dashed; a boss's parts and the surface's objectives keep their own", () => {
  const e = (over) => ({ alive: true, mount: null, grounded: false, objective: false, hidden: false, ...over });
  assert.equal(scanMark(e({})), 'shown');
  assert.equal(scanMark(e({ hidden: true })), 'hidden', 'a dormant mimic or a veiled veilwing');
  assert.equal(scanMark(e({ grounded: true })), 'shown', 'a ground gun on a surface');
  assert.equal(scanMark(e({ mount: {} })), null, "a boss's part rides a boss you can see");
  assert.equal(scanMark(e({ mount: {}, hidden: true })), null, "a part hidden in a boss stays hidden");
  assert.equal(scanMark(e({ grounded: true, objective: true })), null, 'an objective has its own marker');
  assert.equal(scanMark(e({ alive: false })), null);
});

test('a consumable dropped or delivered says which, and when the carry had no room that it went to the stock', () => {
  assert.equal(supplyText('repairkit', false), '+1 REPAIR KIT');
  assert.equal(supplyText('scanner', true), '+1 SCANNER PULSE · TO STOCK');
});

test('a pickup says what it was: a chip what it paid, a patch, or a consumable', () => {
  assert.equal(pickupNote({ kind: 'credits', credits: 40 }).text, '+40 CREDITS');
  assert.equal(pickupNote({ kind: 'credits', credits: 15 }).text, '+15 CREDITS');
  assert.equal(pickupNote({ kind: 'hull' }).text, 'HULL PATCHED');
  assert.equal(pickupNote({ kind: 'consumable', item: 'scanner', stowed: true }).text, supplyText('scanner', true));
});
