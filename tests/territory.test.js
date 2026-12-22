// Territory on the route (the sides design, §3): who holds each sector. A squadron's attack or defence decides it (see
// tests/sectormix.test.js); a solo sector's is drawn as "rival 1 / rival 2 / border / open" and filled in from your side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import {
  BLOOM_FIELD, BLOOM_FROM, BLOOM_SPACE, BORDER_FIELD, BORDER_FROM, TERRITORY_MAP, bloomHeld, bloomIn, drawTerritory, fillTerritory, raiderSide,
} from '../src/sim/territory.js';
import { CAPITAL_FIELD, MATE_CAPITAL_ROOM, MATE_OBJECTIVE_ROOM, MATE_ROOM, MAX_FIELD_ROOM, PAIR, SOLO, SQUADRON_FIELD, SQUADRON_WING, UNNAMED_ROOM, fieldRoom } from '../src/sim/sectormix.js';

const draws = (side, n = 4000, sector = BORDER_FROM, mix = SOLO) => Array.from({ length: n }, (_, seed) => drawTerritory(createRng(seed), side, sector, mix));
const DEFENCE = Object.freeze({ kind: 'squadron', role: 'defence', wing: 3 });
const ATTACK = Object.freeze({ kind: 'squadron', role: 'attack', wing: 3 });

test("a solo sector's map: its slots and their odds sum to one, and your space is not on it", () => {
  assert.deepEqual(TERRITORY_MAP.map(([slot]) => slot), ['rival1', 'rival2', 'border', 'open']);
  assert.ok(Math.abs(TERRITORY_MAP.reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test("a squadron's defence is in your space against the other side; its attack in the other side's space", () => {
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    for (const t of draws(side, 400, BORDER_FROM, DEFENCE)) assert.deepEqual(t, { kind: 'yours', sides: [rival] });
    for (const t of draws(side, 400, BORDER_FROM, ATTACK)) assert.deepEqual(t, { kind: 'rival', sides: [rival] });
  }
});

test("solo, flying for a side, rival 2 is the Bloom: a border is the rival and the Bloom, and its own space is open space while BLOOM_SPACE is off", () => {
  assert.equal(BLOOM_SPACE, false, 'Bloom space is off the route (see territory.js BLOOM_SPACE)');
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    const all = draws(side);
    assert.deepEqual([...new Set(all.map((t) => t.kind))].sort(), ['border', 'open', 'rival']);
    for (const t of all) {
      if (t.kind === 'rival') assert.deepEqual(t.sides, [rival]);
      if (t.kind === 'border') assert.deepEqual(t.sides, [rival, 'bloom']);
      if (t.kind === 'open') assert.deepEqual(t.sides, ['rogue']);
    }
    const share = (k) => all.filter((t) => t.kind === k).length / all.length;
    const odds = Object.fromEntries(TERRITORY_MAP);
    assert.ok(!all.some(bloomHeld), 'no Bloom space on the route');
    assert.ok(Math.abs(share('rival') - odds.rival1) < 0.03, `rival ${share('rival')}`);
    assert.ok(Math.abs(share('open') - (odds.rival2 + odds.open)) < 0.03, `open ${share('open')}`);
  }
});

test("before BLOOM_FROM the Bloom holds nothing (its borders open only later still): rival 2's slot is open space, the rest of the draw the same", () => {
  assert.ok(BLOOM_FROM > 1 && BLOOM_FROM < BORDER_FROM);
  for (const side of ['compact', 'hegemony']) {
    for (let seed = 0; seed < 400; seed++) {
      const late = drawTerritory(createRng(seed), side, BLOOM_FROM, SOLO), early = drawTerritory(createRng(seed), side, BLOOM_FROM - 1, SOLO);
      assert.ok(!bloomIn(early), JSON.stringify(early));
      if (bloomHeld(late)) assert.deepEqual(early, { kind: 'open', sides: ['rogue'] });
      else assert.deepEqual(early, late);
    }
  }
  // With Bloom space on, rival 2's slot is the Bloom's from BLOOM_FROM, the rogues' open space before it.
  const at = (bloom) => fillTerritory('rival2', 'compact', 'hegemony', { bloom, bloomSpace: true });
  assert.deepEqual(at(true), { kind: 'rival', sides: ['bloom'] });
  assert.deepEqual(at(false), { kind: 'open', sides: ['rogue'] });
});

test("Bloom space is the Bloom's alone: bloomHeld, bloomIn its space and its borders, and its raider roles built by the rogues (raiderSide)", () => {
  const bloom = fillTerritory('rival2', 'compact', 'hegemony', { bloomSpace: true });
  assert.deepEqual(bloom, { kind: 'rival', sides: ['bloom'] });
  assert.ok(bloomHeld(bloom) && bloomIn(bloom));
  const border = fillTerritory('border', 'compact', 'hegemony');
  assert.ok(!bloomHeld(border) && bloomIn(border), 'a border with the Bloom is not its space, but the Bloom is in it');
  for (const slot of ['yours', 'rival1', 'open']) assert.ok(!bloomIn(fillTerritory(slot, 'compact', 'hegemony')), slot);
  assert.ok(!bloomIn(fillTerritory('border', null, 'hegemony')), 'unaligned, a border is the two playable sides');
  assert.ok(!bloomHeld(null) && !bloomIn(null));
  assert.equal(raiderSide(bloom), 'rogue');
  assert.equal(raiderSide({ kind: 'rival', sides: ['hegemony'] }), 'hegemony');
  assert.equal(raiderSide({ kind: 'border', sides: ['compact', 'bloom'] }), 'compact');
  assert.equal(raiderSide(null), 'rogue');
  // With the Bloom held back (before BLOOM_FROM) rival 2's slot falls to the rogues, and its border is theirs too.
  assert.deepEqual(fillTerritory('border', 'compact', 'hegemony', { bloom: false }), { kind: 'border', sides: ['hegemony', 'rogue'] });
});

test('unaligned there is no territory of yours, and the two rivals are the two playable sides', () => {
  const all = draws(null);
  assert.ok(!all.some((t) => t.kind === 'yours'));
  assert.ok(all.some((t) => t.kind === 'rival' && t.sides[0] === 'compact'));
  assert.ok(all.some((t) => t.kind === 'rival' && t.sides[0] === 'hegemony'));
  for (const t of all.filter((u) => u.kind === 'border')) assert.deepEqual(t.sides, ['compact', 'hegemony']);
  assert.deepEqual(fillTerritory('yours', null, 'compact'), { kind: 'open', sides: ['rogue'] }, 'your space, unaligned, is no one\'s');
});

test('a territory is always two draws, whatever the side, the sector or the mix, so one card never shifts the next', () => {
  for (const side of [null, 'compact', 'hegemony']) {
    for (const sector of [BLOOM_FROM - 1, BORDER_FROM - 1, BORDER_FROM]) {
      for (const mix of [SOLO, DEFENCE, ATTACK]) {
        for (let seed = 0; seed < 100; seed++) {
          const rng = createRng(seed), ref = createRng(seed);
          drawTerritory(rng, side, sector, mix);
          for (let i = 0; i < 2; i++) ref.next();
          assert.equal(rng.next(), ref.next(), `${side} sector ${sector} seed ${seed}`);
        }
      }
    }
  }
});

test("before BORDER_FROM a border's slot is rival 1's space; the rest of the draw is the same", () => {
  for (let seed = 0; seed < 400; seed++) {
    const late = drawTerritory(createRng(seed), 'compact', BORDER_FROM, SOLO), early = drawTerritory(createRng(seed), 'compact', BORDER_FROM - 1, SOLO);
    if (late.kind === 'border') assert.deepEqual(early, { kind: 'rival', sides: ['hegemony'] });
    else assert.deepEqual(early, late);
  }
});

test("a squadron's field holds SQUADRON_FIELD more a wingman and UNNAMED_ROOM for more than a pair, in your space or the rival's; a border's BORDER_FIELD more; Bloom space BLOOM_FIELD more; any other none", () => {
  for (const mix of [DEFENCE, ATTACK]) assert.equal(fieldRoom({ kind: mix === DEFENCE ? 'yours' : 'rival', sides: ['hegemony'] }, mix), 3 * SQUADRON_FIELD + UNNAMED_ROOM);
  assert.equal(fieldRoom({ kind: 'yours', sides: ['hegemony'] }, { ...DEFENCE, wing: PAIR }), PAIR * SQUADRON_FIELD, 'a pair brings its own alone');
  assert.equal(fieldRoom({ kind: 'border', sides: ['hegemony', 'rogue'] }, SOLO), BORDER_FIELD);
  assert.equal(fieldRoom({ kind: 'rival', sides: ['hegemony'] }, SOLO), 0);
  assert.equal(fieldRoom({ kind: 'rival', sides: ['bloom'] }, SOLO), BLOOM_FIELD, 'Bloom space holds more bodies at once');
  assert.ok(BLOOM_FIELD > 0 && BLOOM_FIELD <= MAX_FIELD_ROOM);
  assert.equal(fieldRoom({ kind: 'open', sides: ['rogue'] }, SOLO), 0);
  assert.equal(fieldRoom(null, null), 0);
});

test("your squadron's mates bring one more onto a squadron's field for every MATE_ROOM of them, rounded up, never more than its places hold; elsewhere none", () => {
  const yours = { kind: 'yours', sides: ['hegemony'] };
  assert.equal(MATE_ROOM, 2);
  assert.deepEqual([0, 1, 2, 3, 4].map((mates) => fieldRoom(yours, DEFENCE, mates) - 3 * SQUADRON_FIELD), [UNNAMED_ROOM, 1, 1, 2, 2], 'three places: no more than three mates count, and none bring what one does');
  assert.deepEqual([0, 1, 2].map((mates) => fieldRoom(yours, { ...DEFENCE, wing: PAIR }, mates) - PAIR * SQUADRON_FIELD), [0, 1, 1], 'a pair with no mates brings none');
  assert.equal(fieldRoom({ kind: 'rival', sides: ['hegemony'] }, SOLO, 2), 0, 'mates fly only in a squadron sector');
  assert.ok(MAX_FIELD_ROOM >= fieldRoom(yours, { ...DEFENCE, wing: SQUADRON_WING[1] }, SQUADRON_WING[1]), 'the most room counts a squadron of the biggest wing, all mates');
  for (const capital of ['meridian', 'bastion']) {
    const mix = { ...DEFENCE, capital }, bare = fieldRoom(yours, mix, 0);
    const unnamed = MATE_CAPITAL_ROOM[capital] ? UNNAMED_ROOM : 0;
    assert.equal(bare, 3 * SQUADRON_FIELD + CAPITAL_FIELD[capital] + unnamed);
    assert.equal(fieldRoom(yours, mix, 3) - bare + unnamed, MATE_CAPITAL_ROOM[capital] ? 2 : 0, `${capital}: the mates' room is the design's`);
    assert.ok(MAX_FIELD_ROOM >= fieldRoom(yours, { ...mix, wing: SQUADRON_WING[1] }, SQUADRON_WING[1]));
  }
  assert.deepEqual(MATE_CAPITAL_ROOM, { meridian: true, bastion: false });
  const escort = { kind: 'escort', wing: 2 }, open = { kind: 'open', sides: ['rogue'] };
  assert.equal(fieldRoom(open, escort, 2) - fieldRoom(open, escort, 0), 1, "an escort's two mates bring one more");
  assert.ok(MAX_FIELD_ROOM >= fieldRoom(open, escort, 2));
  const defend = { kind: 'defend', wing: 2 }, against = (side) => ({ kind: 'yours', sides: [side] });
  assert.equal(fieldRoom(against('hegemony'), defend, 2) - fieldRoom(against('hegemony'), defend, 0), 1, "a defend's two mates bring one more against the Hegemony");
  assert.equal(fieldRoom(against('compact'), defend, 2), fieldRoom(against('compact'), defend, 0), 'and none against the Compact');
  assert.deepEqual(MATE_OBJECTIVE_ROOM, { escort: true, defend: { hegemony: true, compact: false }, intercept: true });
  assert.ok(MAX_FIELD_ROOM >= fieldRoom(against('hegemony'), defend, 2));
  const intercept = { kind: 'intercept', wing: 2 };
  for (const space of [open, { kind: 'rival', sides: ['hegemony'] }, { kind: 'border', sides: ['compact', 'bloom'] }]) {
    assert.equal(fieldRoom(space, intercept, 2) - fieldRoom(space, intercept, 0), 1, `an intercept's two mates bring one more in ${space.kind} space`);
    assert.equal(fieldRoom(space, intercept, 1) - fieldRoom(space, intercept, 0), 1, 'and one alone');
    assert.ok(MAX_FIELD_ROOM >= fieldRoom(space, intercept, 2));
  }
});
