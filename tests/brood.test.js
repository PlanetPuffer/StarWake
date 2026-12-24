import test from 'node:test';
import assert from 'node:assert/strict';
import { BROOD_GUNS, BROOD_KINDS, BROOD_SIZE, BROOD_WAVE, REGROW_SECTORS, SEEDS, STAGES, STAGE_FIRE, broodWave, broodCapacity, broodFlies, createSeedDrops, hatch, mergeBrood, settleBrood, sectorBrood, stageOf, starterBrood, togglePick } from '../src/sim/brood.js';
import { waveCount, waveSize } from '../src/sim/run.js';

/** A brood of three as the first build started one: two picked, one waiting. */
const three = (seed) => ['veilwing', 'needlefin'].reduce((b, kind) => hatch(b, kind, seed, { capacity: 3, slots: 2 }), starterBrood(seed));

test('a new brood is one picked skimmer hatchling, the same from the same seed', () => {
  const b = starterBrood(7);
  assert.equal(b.length, 1);
  assert.deepEqual([b[0].kind, stageOf(b[0]), b[0].picked, b[0].regrow], ['skimmer', 'hatchling', true, 0]);
  assert.deepEqual(starterBrood(7), b);
});

test('a seed hatches a named hatchling into a place, picked while a slot is free, and none past the capacity', () => {
  const b = three(7);
  assert.deepEqual(b.map((m) => [m.id, m.kind, m.picked]), [['brood1', 'skimmer', true], ['brood2', 'veilwing', true], ['brood3', 'needlefin', false]]);
  assert.equal(new Set(b.map((m) => m.name)).size, 3);
  assert.equal(hatch(b, 'mimic', 7, { capacity: 3, slots: 2 }), null);
  assert.deepEqual(three(7), b);
  assert.deepEqual([1, 2, 3, 8, 9].map(broodCapacity), [3, 3, 4, 4, 5]);
});

test('a kill leaves a seed pod rarely, once a sector at most, of a kind open at your rank', () => {
  let pods = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const drops = createSeedDrops(seed, 3), got = [];
    for (let kill = 0; kill < 120; kill++) {
      const kind = drops.drop();
      if (kind) got.push(kind);
    }
    assert.ok(got.length <= 1);
    assert.ok(got.every((k) => BROOD_KINDS.includes(k) && SEEDS[k].rank <= 3));
    pods += got.length;
  }
  assert.ok(pods > 40 && pods < 120, `${pods} of 300 sectors`);
});

test('the picked fly, up to the slots, and a regrowing one does not', () => {
  const b = three(7);
  assert.deepEqual(broodFlies(b, 2).map((m) => m.id), [b[0].id, b[1].id]);
  const down = b.map((m, i) => (i === 0 ? { ...m, regrow: 2 } : m));
  assert.deepEqual(broodFlies(down, 2).map((m) => m.id), [b[1].id]);
});

test('picking: out frees a place, in takes it, and a full brood takes no more', () => {
  const b = three(7);
  assert.equal(togglePick(b, b[2].id, 2), b, 'full');
  const out = togglePick(b, b[0].id, 2);
  assert.equal(out[0].picked, false);
  assert.equal(togglePick(out, b[2].id, 2)[2].picked, true);
});

test('a sector flown feeds (more if it killed), and it grows at 4 and 12', () => {
  let b = three(7);
  const id = b[0].id;
  b = settleBrood(b, { flew: [id], fed: [id], fell: [], regrown: [], kills: { [id]: 3 } }, true);
  assert.equal(b[0].xp, 2);
  assert.equal(b[0].kills, 3);
  assert.equal(b[0].sectors, 1);
  b = settleBrood(b, { flew: [id], fed: [id], fell: [], regrown: [], kills: {} }, true);
  assert.equal(stageOf(b[0]), 'grown');
  for (let i = 0; i < 4; i++) b = settleBrood(b, { flew: [id], fed: [id], fell: [], regrown: [], kills: {} }, true);
  assert.equal(stageOf(b[0]), 'elder');
  assert.equal(b[1].xp, 0, 'one that stayed home is not fed');
});

test('a fallen creature regrows a hatchling after three sectors, the one it fell in not counted', () => {
  let b = three(7);
  const id = b[0].id;
  b = [{ ...b[0], xp: 12 }, ...b.slice(1)];
  b = settleBrood(b, { flew: [id], fed: [], fell: [id], regrown: [], kills: {} }, false); // a leg
  b = settleBrood(b, null, true); // its sector's end
  assert.equal(b[0].regrow, REGROW_SECTORS);
  assert.equal(b[0].xp, 0);
  assert.equal(b[0].fallen, 1);
  for (let i = 0; i < REGROW_SECTORS; i++) b = settleBrood(b, null, true);
  assert.equal(b[0].regrow, 0);
});

test('a save keeps a good brood, repairs a bad one, and an old save has none', () => {
  const b = three(7);
  assert.deepEqual(mergeBrood(JSON.parse(JSON.stringify(b)), 7), b);
  assert.equal(mergeBrood(undefined, 7), null);
  assert.equal(mergeBrood('x', 7), null);
  const bad = mergeBrood([{ ...b[0], xp: -3, regrow: 99 }, null, { kind: 'dragon' }], 7);
  assert.equal(bad.length, 1);
  assert.equal(bad[0].xp, 0);
  assert.equal(bad[0].regrow, REGROW_SECTORS);
});

test('the sector takes each flying member with its stage', () => {
  assert.deepEqual(sectorBrood(three(7), 2).map((m) => m.stage), ['hatchling', 'hatchling']);
});

test("a first-build save keeps its three creatures and their records, whatever your rank", () => {
  const saved = three(7).map((m, i) => ({ ...m, xp: 5 + i, kills: 9, sectors: 3, fallen: 1 }));
  assert.deepEqual(mergeBrood(JSON.parse(JSON.stringify(saved)), 7), saved);
});

test('regrowth bought brings a fallen one back sooner, and a fall keeps it and the hide', () => {
  let b = starterBrood(7);
  const id = b[0].id;
  b = [{ ...b[0], xp: 12, hide: 3, regrowth: 2 }];
  b = settleBrood(b, { flew: [id], fed: [], fell: [id], regrown: [], kills: {} }, true);
  assert.deepEqual([b[0].regrow, b[0].xp, b[0].hide, b[0].regrowth], [REGROW_SECTORS - 1, 0, 3, 2]);
  assert.deepEqual(mergeBrood(JSON.parse(JSON.stringify(b)), 7), b);
});

test('an elder clearly outfights a hatchling, and a hatchling spits what it did', () => {
  assert.equal(STAGE_FIRE.hatchling, 0.86);
  assert.ok(STAGE_FIRE.grown > STAGE_FIRE.hatchling && STAGE_FIRE.elder > STAGE_FIRE.grown);
  for (const gun of Object.values(BROOD_GUNS)) { // damage a second, kind for kind
    const dps = (stage) => gun.rate * gun.damage * STAGE_FIRE[stage];
    assert.ok(dps('elder') >= 1.4 * dps('hatchling'));
  }
});

test("a brood's waves go by what it is worth: its number and, past one creature, its stages", () => {
  assert.equal(broodWave([]), 0);
  for (let n = 1; n <= BROOD_SIZE; n++) {
    assert.equal(broodWave(Array(n).fill('hatchling')), BROOD_WAVE[n]);
    const [hatched, grown, elder] = STAGES.map((stage) => broodWave(Array(n).fill(stage)));
    assert.ok(n === 1 ? grown === hatched && elder === hatched : grown > hatched && elder > grown, `${n}: ${hatched}, ${grown}, ${elder}`);
  }
  assert.equal(broodWave(['elder', 'hatchling']), broodWave(['hatchling', 'elder']));
});

test('two or more elders bring more ships than as many hatchlings; one brings the same, the bands having no room', () => {
  const ships = (stages) => Array.from({ length: 15 }, (_, i) => Array.from({ length: waveCount(i + 1) }, (_, w) => Math.round((1 + broodWave(stages)) * waveSize(i + 1, w))))
    .flat().reduce((a, b) => a + b, 0);
  assert.equal(ships(['elder']), ships(['hatchling']));
  for (let n = 2; n <= BROOD_SIZE; n++) assert.ok(ships(Array(n).fill('elder')) > ships(Array(n).fill('hatchling')), `${n}`);
});
