// What a planet's life leaves behind (planetlife/, living.js `letGo`): one material of each of its programs, so that the next planet need
// not compile them again, and nothing of the planet with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { createWater } from '../src/render/water.js';
import { heldFor } from '../src/render/planetlife/living.js';
import { ONE, alive, landed } from './lifekit.js';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc'), BIOMES = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien', 'forest'];

/** A planet of `biome` landed on, flown over and left: its materials, those freed with it, and a weak hold on its land. */
function visit(biome) {
  const sim = landed(biome, 7919), water = biome === 'ocean' ? createWater({ horizon: ONE, sunDir: ONE, sunColor: ONE }) : null, a = alive(sim, { water }), all = new Set(), freed = new Set();
  a.fly(0, 90, 0, 60, 0, 2);
  a.root.traverse((o) => { if (o.material) all.add(o.material); });
  for (const m of all) m.addEventListener('dispose', () => freed.add(m)); // (a listener on a held material stays: it may see no mesh)
  a.life.dispose();
  return { all, freed, land: new WeakRef(sim.terrain) };
}

// (the first test: the materials held are those of the first planet of each kind this process lands on)
test('what is held for the next planet holds nothing of the one it came from', async () => {
  const lands = BIOMES.map((biome) => [biome, visit(biome).land]);
  const held = () => lands.filter(([, land]) => land.deref()).map(([biome]) => biome);
  // Asked again for two seconds: the engine itself may hold the last planet a moment longer (4 times in 72, let go within 300 ms). One held by the game stays.
  for (let i = 0; i < 40 && (i === 0 || held().length); i++) {
    await new Promise((done) => setTimeout(done, i ? 50 : 0)); // (a WeakRef lets go no sooner than the next turn)
    gc();
  }
  assert.deepEqual(held(), []);
});

test('the next planet of a kind finds its programs still compiled: one material of each is never let go, all the rest are', () => {
  for (const biome of BIOMES) {
    visit(biome);
    const second = visit(biome);
    assert.equal(second.freed.size, second.all.size, `${biome}: a later planet's materials go with it`);
    for (const m of second.all) assert.ok(heldFor(m) && heldFor(m) !== m, `${biome}: no material holds the program of ${m.customProgramCacheKey().slice(0, 40)}`);
  }
});
