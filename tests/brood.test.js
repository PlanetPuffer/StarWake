import test from 'node:test';
import assert from 'node:assert/strict';
import { BROOD_KINDS, BROOD_SIZE, REGROW_SECTORS, broodFlies, mergeBrood, settleBrood, sectorBrood, stageOf, starterBrood, togglePick } from '../src/sim/brood.js';

test('a new brood is one hatchling of each kind, named apart, the same from the same seed', () => {
  const b = starterBrood(7);
  assert.deepEqual(b.map((m) => m.kind), [...BROOD_KINDS]);
  assert.equal(new Set(b.map((m) => m.name)).size, BROOD_SIZE);
  assert.ok(b.every((m) => stageOf(m) === 'hatchling' && m.regrow === 0));
  assert.deepEqual(starterBrood(7), b);
});

test('the picked fly, up to the slots, and a regrowing one does not', () => {
  const b = starterBrood(7);
  assert.deepEqual(broodFlies(b, 2).map((m) => m.id), [b[0].id, b[1].id]);
  const down = b.map((m, i) => (i === 0 ? { ...m, regrow: 2 } : m));
  assert.deepEqual(broodFlies(down, 2).map((m) => m.id), [b[1].id]);
});

test('picking: out frees a place, in takes it, and a full brood takes no more', () => {
  const b = starterBrood(7);
  assert.equal(togglePick(b, b[2].id, 2), b, 'full');
  const out = togglePick(b, b[0].id, 2);
  assert.equal(out[0].picked, false);
  assert.equal(togglePick(out, b[2].id, 2)[2].picked, true);
});

test('a sector flown feeds (more if it killed), and it grows at 4 and 12', () => {
  let b = starterBrood(7);
  const id = b[0].id;
  b = settleBrood(b, { flew: [id], fed: [id], fell: [], kills: { [id]: 3 } }, true);
  assert.equal(b[0].xp, 2);
  assert.equal(b[0].kills, 3);
  assert.equal(b[0].sectors, 1);
  b = settleBrood(b, { flew: [id], fed: [id], fell: [], kills: {} }, true);
  assert.equal(stageOf(b[0]), 'grown');
  for (let i = 0; i < 4; i++) b = settleBrood(b, { flew: [id], fed: [id], fell: [], kills: {} }, true);
  assert.equal(stageOf(b[0]), 'elder');
  assert.equal(b[1].xp, 0, 'one that stayed home is not fed');
});

test('a fallen creature regrows a hatchling after three sectors, the one it fell in not counted', () => {
  let b = starterBrood(7);
  const id = b[0].id;
  b = [{ ...b[0], xp: 12 }, ...b.slice(1)];
  b = settleBrood(b, { flew: [id], fed: [], fell: [id], kills: {} }, false); // a leg
  b = settleBrood(b, null, true); // its sector's end
  assert.equal(b[0].regrow, REGROW_SECTORS);
  assert.equal(b[0].xp, 0);
  assert.equal(b[0].fallen, 1);
  for (let i = 0; i < REGROW_SECTORS; i++) b = settleBrood(b, null, true);
  assert.equal(b[0].regrow, 0);
});

test('a save keeps a good brood, repairs a bad one, and an old save has none', () => {
  const b = starterBrood(7);
  assert.deepEqual(mergeBrood(JSON.parse(JSON.stringify(b)), 7), b);
  assert.equal(mergeBrood(undefined, 7), null);
  assert.equal(mergeBrood('x', 7), null);
  const bad = mergeBrood([{ ...b[0], xp: -3, regrow: 99 }, null, { kind: 'dragon' }], 7);
  assert.equal(bad.length, BROOD_SIZE);
  assert.equal(bad[0].xp, 0);
  assert.equal(bad[0].regrow, REGROW_SECTORS);
});

test('the sector takes each flying member with its stage', () => {
  assert.deepEqual(sectorBrood(starterBrood(7), 2).map((m) => m.stage), ['hatchling', 'hatchling']);
});
