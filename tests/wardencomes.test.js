// Where and how often a warden comes, and what stays away for it (src/sim/world.js placeWarden, directSurface; the planet fights
// design, section 2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WARDEN } from '../src/sim/warden.js';
import { WARDENS_FROM } from '../src/sim/run.js';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';
import { wardenOf } from './wardenkit.js';

const seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
/** The gunboats among what comes over `seconds` of `sim`, nothing of it living long; no further than the first with `one`. */
function gunboats(sim, { seconds = 160, one = false } = {}) {
  const seen = new Set(), f = sim.player.flight;
  sim.invincible = true;
  for (let i = 0; i < seconds / DT && !(one && seen.size); i++) {
    f.position.set(0, 220, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.enemies) { if (e.role === 'gunboat') seen.add(e.id); if (!e.grounded && !e.friendly) e.alive = false; }
    sim.drainEvents();
  }
  return seen.size;
}

test('one keeps a site on about six planets in ten from sector 5, one at the most, within its leash of the site and by it as you land', () => {
  let had = 0;
  for (const [k, biome] of ['rocky', 'desert', 'ice', 'lava', 'ocean', 'alien', 'city'].entries()) {
    for (const from of seeds(12)) {
      const seed = 100 * k + from, sim = surfaceSim({ biome, number: WARDENS_FROM, seed }), all = sim.enemies.filter((e) => e.role === 'warden');
      assert.ok(all.length <= 1);
      if (!all.length) continue;
      had++;
      const { site, post } = all[0].ai;
      assert.ok(Math.hypot(site.x - post.x, site.z - post.z) < WARDEN.leash);
    }
  }
  assert.ok(had >= 36 && had <= 63, `on ${had} of 84`);
});

test('none before sector 5, over a gas giant, over ground the Bloom holds, or for a Bloom pilot\'s own ground', () => {
  for (const over of [{ biome: 'desert', number: 4 }, { biome: 'gas', number: 8 }, { biome: 'desert', number: 8, held: 'incursion' }, { biome: 'alien', number: 8, side: 'bloom', held: 'yours' }]) {
    for (const seed of seeds(6)) assert.equal(wardenOf(surfaceSim({ ...over, seed })), undefined, JSON.stringify(over));
  }
});

test('no gunboat comes to a planet from sector 5, warden or none, where before it they do', () => {
  let before = 0, after = 0;
  for (const seed of seeds(3)) {
    if (!before) before += gunboats(surfaceSim({ biome: 'desert', number: 4, seed }), { one: true });
    after += gunboats(surfaceSim({ biome: 'desert', number: 5, seed }));
  }
  assert.ok(before > 0, `${before}`);
  assert.equal(after, 0);
});

test('where a great walker walks or a diving warship sails, and over a gas giant, no warden stands and the gunboats come as they did', () => {
  for (const over of [{ biome: 'desert', walker: true }, { biome: 'ocean', walker: true }, { biome: 'gas' }]) {
    let came = 0, walked = 0;
    for (const seed of seeds(6)) {
      const sim = surfaceSim({ number: 8, seed, ...over });
      if (over.walker && !(sim.walker ?? sim.diver)) continue; // (its beat fitted nowhere)
      walked++;
      assert.equal(wardenOf(sim), undefined);
      if (!came) came += gunboats(sim, { one: true });
    }
    assert.ok(walked >= 3 && came > 0, `${JSON.stringify(over)}: ${came} on ${walked}`);
  }
});
