// Sides in the sim (the sides design, §2): the NPC sides, who fights whom, each side's fire and its lean on its roles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { NPC_SIDES, SHIELD_SHARE, SIDE_IDS, classFor, fireKind, hostile, leanRole, rivalSide } from '../src/sim/sides.js';
import { KINDS, WEAPON_KINDS, layerHits, multiplier } from '../src/sim/matchups.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';

test('four NPC sides, the two playable ones among them', () => {
  assert.deepEqual(NPC_SIDES, ['compact', 'hegemony', 'bloom', 'rogue']);
  for (const id of SIDE_IDS) assert.ok(NPC_SIDES.includes(id));
});

test('every side is hostile to every other and never to itself; the unaligned pilot to all', () => {
  for (const a of NPC_SIDES) {
    for (const b of NPC_SIDES) assert.equal(hostile(a, b), a !== b, `${a} vs ${b}`);
    assert.equal(hostile(a, null), true);
    assert.equal(hostile(null, a), true);
  }
});

test("each side's fire: Compact energy, Hegemony kinetic or explosive by role, Bloom acid, rogues by role", () => {
  for (const role of ['dart', 'strafer', 'gunboat', 'rammer', 'frigate', 'minelayer', 'sniper']) {
    assert.equal(fireKind('compact', role), 'energy', role);
    assert.equal(fireKind('bloom', role), 'acid', role);
  }
  for (const role of ['frigate', 'minelayer', 'rammer']) {
    assert.equal(fireKind('hegemony', role), 'explosive', role);
    assert.equal(fireKind('rogue', role), 'explosive', role);
  }
  for (const role of ['dart', 'strafer', 'gunboat', 'sniper', 'scavenger', 'pulsedrone']) assert.equal(fireKind('hegemony', role), 'kinetic', role);
  assert.equal(fireKind('rogue', 'sniper'), 'energy');
  assert.equal(fireKind('rogue', 'pulsedrone'), 'energy');
  assert.equal(fireKind('rogue', 'dart'), 'kinetic');
});

test("a side's lean keeps a role's toughness: the Compact moves a quarter of its hull to shield, the Hegemony armours its light roles", () => {
  assert.equal(SHIELD_SHARE, 0.25);
  const dart = { class: 'light', hull: 20, shield: 0 }, gunboat = { class: 'armoured', hull: 140, shield: 60 };
  assert.deepEqual(leanRole('compact', dart), { class: 'light', hull: 15, shield: 5 });
  assert.deepEqual(leanRole('compact', gunboat), { class: 'armoured', hull: 105, shield: 95 });
  assert.deepEqual(leanRole('hegemony', dart), { class: 'armoured', hull: 20, shield: 0 });
  assert.deepEqual(leanRole('hegemony', gunboat), gunboat);
  for (const side of ['bloom', 'rogue']) assert.deepEqual(leanRole(side, dart), dart);
});

test('your class under the shield: Compact light, Hegemony armoured, none unaligned', () => {
  assert.equal(classFor('compact'), 'light');
  assert.equal(classFor('hegemony'), 'armoured');
  assert.equal(classFor(null), null);
});

test("a sector's raiders are one rival human side: never yours, either for an unaligned pilot", () => {
  for (const side of SIDE_IDS) {
    for (let seed = 0; seed < 40; seed++) {
      const r = rivalSide(createRng(seed), side);
      assert.ok(SIDE_IDS.includes(r) && r !== side, `${side}: ${r}`);
    }
  }
  const drawn = new Set(Array.from({ length: 40 }, (_, seed) => rivalSide(createRng(seed), null)));
  assert.deepEqual([...drawn].sort(), ['compact', 'hegemony']);
});

test("acid joins the kinds: strong on shields, even on light ships and structures, weak on armour and creatures", () => {
  assert.deepEqual(KINDS, ['energy', 'kinetic', 'explosive', 'acid']);
  assert.deepEqual(['shield', 'light', 'armoured', 'creature', 'structure'].map((l) => multiplier('acid', l)), [1.5, 1, 0.75, 0.75, 1]);
});

test('the kinds a weapon deals: acid not until some weapon deals it', () => {
  assert.deepEqual(WEAPON_KINDS, KINDS.filter((k) => Object.values(ITEMS).some((i) => i.damageKind === k)));
  assert.ok(!WEAPON_KINDS.includes('acid'));
  assert.deepEqual(layerHits('shield').map((h) => h.kind), WEAPON_KINDS);
});

test("the player's lean has every kind, acid at 1", () => {
  const s = shipStats(startingProgress(1));
  assert.deepEqual(Object.keys(s.kinds), KINDS);
  assert.equal(s.kinds.acid, 1);
});
