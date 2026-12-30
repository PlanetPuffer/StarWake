// The boss weights (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md §10): how often each boss comes up, one
// weighted draw where there was one plain draw, and the difficulty model averaging by the same table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DRAW, bossMean, bossPool, drawBoss, routeCards, createRun, difficulty } from '../src/sim/run.js';
import { ROGUE_BOSS } from '../src/sim/roguecard.js';
import { rogueHeld } from '../src/sim/territory.js';
import { createRng } from '../src/core/rng.js';
import { NO_PERKS } from '../src/sim/ranks.js';
import { bossPay } from '../src/sim/bosspay.js';
import { STOCK, bossSeconds, bossSoak, cost } from './curvekit.js';
import { sectorCredits } from './economykit.js';

const ALL_BOSSES = bossPool(Infinity);
const DRAWS = 20000;

/** How often each of `pool` comes in DRAWS draws by `weights`, as shares. */
function sharesOf(pool, weights) {
  const rng = createRng(7), count = Object.fromEntries(pool.map((b) => [b, 0]));
  for (let i = 0; i < DRAWS; i++) count[drawBoss(rng, pool, weights)]++;
  return Object.fromEntries(pool.map((b) => [b, count[b] / DRAWS]));
}

test("each boss has its weight: the warships and the Ghost 3, the Storm Fort, the Swarm, the Organ and the Ironmaw 2, the odd ones 1", () => {
  assert.deepEqual(BOSS_DRAW, { carrier: 3, dreadnought: 3, devilfish: 1, arsenal: 3, stormfort: 2, maelstrom: 1, ghost: 3, droneswarm: 2, ovarch: 1, organ: 2, prism: 1, ironmaw: 2 });
  assert.deepEqual(Object.keys(BOSS_DRAW).sort(), [...ALL_BOSSES].sort());
});

test('20,000 draws land on the weights', () => {
  for (const sector of [1, 4, 8]) {
    const pool = bossPool(sector), total = pool.reduce((n, b) => n + BOSS_DRAW[b], 0);
    const shares = sharesOf(pool);
    for (const b of pool) assert.ok(Math.abs(shares[b] - BOSS_DRAW[b] / total) < 0.01, `sector ${sector}: ${b} ${shares[b]}`);
  }
});

test('one draw takes one number, as the plain draw did, so nothing drawn after it shifts', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const weighted = createRng(seed), plain = createRng(seed);
    drawBoss(weighted, bossPool(8));
    plain.pick(bossPool(8));
    assert.equal(weighted.next(), plain.next());
  }
});

test('a weight of 0 is known but never drawn', () => {
  const weights = { carrier: 3, dreadnought: 0, devilfish: 1 };
  const shares = sharesOf(['carrier', 'dreadnought', 'devilfish'], weights);
  assert.equal(shares.dreadnought, 0);
  assert.ok(Math.abs(shares.carrier - 0.75) < 0.01);
  assert.equal(sharesOf(['dreadnought', 'carrier'], weights).dreadnought, 0, 'first in the pool');
  assert.equal(sharesOf(['carrier', 'dreadnought'], weights).dreadnought, 0, 'last in the pool');
  assert.equal(bossMean(['carrier', 'dreadnought'], (b) => (b === 'carrier' ? 5 : 100), weights), 5, 'and it is no part of an average');
});

test("the route's cards draw by the weights, never the boss just flown; rogue space's has its own, met nowhere else", () => {
  const count = {};
  let n = 0, rogue = 0;
  for (let seed = 1; seed <= 6000; seed++) {
    const run = { ...createRun(seed), sector: 7, bossless: 2, boss: 'prism' }; // every ordinary card's boss kept
    for (const c of routeCards(run)) {
      assert.equal(c.boss === ROGUE_BOSS, rogueHeld(c.territory), `seed ${seed}: ${c.boss}`);
      if (rogueHeld(c.territory)) rogue++;
      if (!c.boss || rogueHeld(c.territory)) continue;
      count[c.boss] = (count[c.boss] ?? 0) + 1;
      n++;
    }
  }
  assert.ok(rogue > 100, `${rogue} rogue cards`);
  assert.equal(count.prism, undefined);
  const pool = bossPool(8).filter((b) => b !== 'prism'), total = pool.reduce((s, b) => s + BOSS_DRAW[b], 0);
  for (const b of pool) assert.ok(Math.abs((count[b] ?? 0) / n - BOSS_DRAW[b] / total) < 0.015, `${b}: ${count[b] / n}`);
});

test("a rank's extra card draws by the weights too", () => {
  const count = {};
  let n = 0;
  for (let seed = 1; seed <= 12000; seed++) {
    const run = { ...createRun(seed), sector: 7, bossless: 2, boss: null, territory: { kind: 'yours', sides: [] } };
    const plain = routeCards(run).length;
    const cards = routeCards(run, { ...NO_PERKS, routeExtra: 1 });
    assert.equal(cards.length, plain + 1);
    const { boss } = cards[plain];
    if (!boss) continue;
    count[boss] = (count[boss] ?? 0) + 1;
    n++;
  }
  const pool = bossPool(8), total = pool.reduce((s, b) => s + BOSS_DRAW[b], 0);
  for (const b of pool) assert.ok(Math.abs((count[b] ?? 0) / n - BOSS_DRAW[b] / total) < 0.015, `${b}: ${count[b] / n}`);
});

test("the difficulty model and the economy average the bosses by the same weights", () => {
  for (const s of [1, 4, 8, 12]) {
    const boss = bossSoak(s);
    const mean = (value) => boss.pool.reduce((n, b) => n + BOSS_DRAW[b.role] * value(b), 0) / boss.pool.reduce((n, b) => n + BOSS_DRAW[b.role], 0);
    assert.ok(Math.abs(boss.work - mean((b) => b.work)) < 1e-9, `sector ${s}: work`);
    const c = cost(s, STOCK, { boss });
    assert.ok(Math.abs(c.bossTime - mean((b) => bossSeconds(b, difficulty(s).hull, STOCK.bossDps ?? STOCK.dps))) < 1e-9, `sector ${s}: time`);
    assert.ok(Math.abs(sectorCredits(s).boss - mean((b) => bossPay(b.role, s))) < 1e-9, `sector ${s}: pay`);
  }
});
