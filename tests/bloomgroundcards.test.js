// A Bloom pilot's home sector may hold a planet (the Bloom descent design, §2): its cards, and the alien world it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { HOME_GROUND, MIX_FROM } from '../src/sim/sectormix.js';
import { alienWorld, bloomIn } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';

const SEEDS = 400;
const cardsAt = (seed, side, sector) => routeCards({ ...createRun(seed, [], 'wayfarer', side), sector });
const isHome = (c) => c.territory?.kind === 'yours';

test("a Bloom pilot's planet cards are home ground at HOME_GROUND's odds: the alien world, a navy attacking it", () => {
  let planets = 0, home = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    for (const c of cardsAt(seed, 'bloom', 5).filter((x) => x.planet)) {
      planets++;
      if (!isHome(c)) continue;
      home++;
      assert.deepEqual(c.mix, { kind: 'squadron', role: 'defence', wing: 0 }, 'no capital over a planet');
      assert.ok(['compact', 'hegemony'].includes(c.territory.sides[0]));
      assert.equal(c.biome, 'alien');
    }
  }
  assert.ok(Math.abs(home / planets - HOME_GROUND) < 0.08, `${home} of ${planets}`);
});

test('no home ground before the mixes open; a navy pilot in its own space never lands on the alien world', () => {
  for (let seed = 1; seed <= 100; seed++) {
    assert.ok(!cardsAt(seed, 'bloom', MIX_FROM - 2).some(isHome));
    for (const c of cardsAt(seed, 'compact', 5)) if (c.planet) assert.equal(c.biome === 'alien', bloomIn(c.territory));
  }
});

test('the alien world: where the Bloom is, and a Bloom pilot’s own sector', () => {
  const yours = { kind: 'yours', sides: ['compact'] };
  assert.ok(alienWorld(yours, 'bloom'));
  assert.ok(!alienWorld(yours, 'compact') && !alienWorld(yours, null) && !alienWorld(null, 'bloom'));
  assert.ok(!alienWorld({ kind: 'open', sides: [] }, 'bloom'));
  assert.ok(alienWorld({ kind: 'rival', sides: ['bloom'] }, 'compact'));
});

test('the run, its surface and the planet seen from orbit agree', () => {
  const run = { ...createRun(7, [], 'wayfarer', 'bloom'), sector: 5, planet: true, spaceWaves: 1, twist: null, territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 0 } };
  assert.equal(sectorOptions({ ...run, leg: 'surface' }).surface.biome, 'alien');
  const space = createSim({ ...sectorOptions({ ...run, leg: 'space' }), ship: { ...createSim({ seed: 1 }).ship, side: 'bloom' } });
  assert.equal(space.plan.planets[space.plan.descent].type, 'alien');
});
