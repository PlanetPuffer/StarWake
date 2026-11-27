// Territory on the route (the sides design, §3): who holds each sector, drawn as "yours / rival 1 / rival 2 / border /
// open" and filled in from your side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BORDER_FROM, FRONT_FIELD, FRONT_FIELD_BASE, FRONT_WING, TERRITORY_MAP, drawTerritory, fieldRoom } from '../src/sim/territory.js';

const draws = (side, n = 4000, sector = BORDER_FROM) => Array.from({ length: n }, (_, seed) => drawTerritory(createRng(seed), side, sector));

test("the map's slots and their odds sum to one", () => {
  assert.deepEqual(TERRITORY_MAP.map(([slot]) => slot), ['yours', 'rival1', 'rival2', 'border', 'open']);
  assert.ok(Math.abs(TERRITORY_MAP.reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test('flying for a side: your territory is a front line against the other side, with a wing of two to four', () => {
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    const fronts = draws(side).filter((t) => t.kind === 'yours');
    assert.ok(fronts.length > 0);
    for (const t of fronts) {
      assert.deepEqual(t.sides, [rival], 'the attacker is the one rival there is');
      assert.ok(t.wing >= FRONT_WING[0] && t.wing <= FRONT_WING[1] && Number.isInteger(t.wing), `wing ${t.wing}`);
    }
    assert.deepEqual([...new Set(fronts.map((t) => t.wing))].sort(), [2, 3, 4]);
  }
});

test("with one rival human side, rival 2's slot falls to the rogues: its sector is open space, and a border is the rival and the rogues", () => {
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    const all = draws(side);
    const kinds = new Set(all.map((t) => t.kind));
    assert.deepEqual([...kinds].sort(), ['border', 'open', 'rival', 'yours']);
    for (const t of all) {
      if (t.kind === 'rival') assert.deepEqual(t.sides, [rival]);
      if (t.kind === 'border') assert.deepEqual(t.sides, [rival, 'rogue']);
      if (t.kind === 'open') assert.deepEqual(t.sides, ['rogue']);
      if (t.kind !== 'yours') assert.equal(t.wing, 0);
    }
    const share = (k) => all.filter((t) => t.kind === k).length / all.length;
    const odds = Object.fromEntries(TERRITORY_MAP);
    assert.ok(Math.abs(share('yours') - odds.yours) < 0.03, `yours ${share('yours')}`);
    assert.ok(Math.abs(share('open') - (odds.rival2 + odds.open)) < 0.03, `open ${share('open')}`);
  }
});

test('unaligned there is no territory of yours: that slot is open space, and the two rivals are the two playable sides', () => {
  const all = draws(null);
  assert.ok(!all.some((t) => t.kind === 'yours'));
  assert.ok(all.some((t) => t.kind === 'rival' && t.sides[0] === 'compact'));
  assert.ok(all.some((t) => t.kind === 'rival' && t.sides[0] === 'hegemony'));
  for (const t of all.filter((u) => u.kind === 'border')) assert.deepEqual(t.sides, ['compact', 'hegemony']);
});

test('a territory is always three draws, whatever the side, the sector or the slot, so one card never shifts the next', () => {
  for (const side of [null, 'compact', 'hegemony']) {
    for (const sector of [BORDER_FROM - 1, BORDER_FROM]) {
      for (let seed = 0; seed < 200; seed++) {
        const rng = createRng(seed), ref = createRng(seed);
        drawTerritory(rng, side, sector);
        for (let i = 0; i < 3; i++) ref.next();
        assert.equal(rng.next(), ref.next(), `${side} sector ${sector} seed ${seed}`);
      }
    }
  }
});

test("before BORDER_FROM a border's slot is rival 1's space; the rest of the draw is the same", () => {
  for (let seed = 0; seed < 400; seed++) {
    const late = drawTerritory(createRng(seed), 'compact', BORDER_FROM), early = drawTerritory(createRng(seed), 'compact', BORDER_FROM - 1);
    if (late.kind === 'border') assert.deepEqual(early, { kind: 'rival', sides: ['hegemony'], wing: 0 });
    else assert.deepEqual(early, late);
  }
});

test("a front line's field holds FRONT_FIELD_BASE more and FRONT_FIELD a wingman, a border's BORDER_FIELD more, any other sector's none", () => {
  assert.equal(fieldRoom({ kind: 'yours', sides: ['hegemony'], wing: 3 }), FRONT_FIELD_BASE + 3 * FRONT_FIELD);
  assert.ok(fieldRoom({ kind: 'border', sides: ['hegemony', 'rogue'], wing: 0 }) > 0);
  assert.equal(fieldRoom({ kind: 'rival', sides: ['hegemony'], wing: 0 }), 0);
  assert.equal(fieldRoom({ kind: 'open', sides: ['rogue'], wing: 0 }), 0);
  assert.equal(fieldRoom(null), 0);
});
