// A squadron sector's wave with four wingmen beside you, by itself, steps within WAVE_SHARE of the busiest boss
// sector's step (see tests/benchkit.js and the squadron duel design, Performance): it is most of what a rival flight's
// fight costs, and it grew dearer unseen once (a wing that does less leaves more of the wave flying).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, bossFight } from './benchkit.js';
import { squadronSim } from './handskit.js';
import { pilot } from './bosskit.js';
import { DT } from './simkit.js';
import { createPack } from '../src/sim/pack.js';
import { createBatteries } from '../src/sim/batteries.js';
import { createRng } from '../src/core/rng.js';
import { spreadDirection } from '../src/sim/world.js';

const WAVE_SHARE = 0.65; // it reads 0.45 to 0.58

/** A sector 12 squadron attack with four wingmen, its first waves in; you cannot fall. */
function squadronWave() {
  const sim = squadronSim({ number: 12, wing: 4, level: 5, seed: 7 });
  sim.invincible = true;
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

test(`a squadron sector's wave with four wingmen steps within ${WAVE_SHARE * 100}% of the ${BUSIEST_BOSS}'s fight`, (t) => {
  const { ms: [base, wave] } = benchHeld([() => bossFight(BUSIEST_BOSS), squadronWave], ({ ms: [base, wave], sims }) => {
    assert.equal(sims[1].wing.length, 4, 'the wing flew through the timing');
    assert.ok(wave <= base * WAVE_SHARE, `${wave.toFixed(3)} ms a step against ${base.toFixed(3)}`);
  });
  t.diagnostic(`${wave.toFixed(3)} ms a step against ${base.toFixed(3)}`);
});

// The Shepherd's pack (the side ships design, §8): at most 7 drones, under PACK_MS of a step, timed by itself over a
// squadron wave's shots and ships, the trigger held so they fly at a target and fire; and again with the perks that
// think most (a pick for each drone, and Picket's).
const PACK_MS = 0.05, STEPS = 3000;

for (const perks of [[], ['b', 'b', 'b']]) test(`a full pack${perks.length ? ', taught' : ''} costs under ${PACK_MS} ms a step in a squadron wave`, (t) => {
  const sim = squadronSim({ number: 12, wing: 4, level: 5, seed: 7, hull: 'shepherd', perks });
  sim.invincible = true;
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, { ...pilot(sim), fire: true });
    sim.drainEvents();
  }
  assert.ok(sim.pack.drones.filter((d) => d.alive).length >= 5, 'the pack is out');
  const pack = createPack(sim, { rng: createRng(1), hidden: () => false, params: () => sim.playerParams, floor: null, bolt: { speed: 420, life: 1.6, radius: 0.6 }, emit: () => {} });
  let best = Infinity;
  for (let k = 0; k < 5; k++) {
    const from = performance.now();
    for (let i = 0; i < STEPS; i++) {
      pack.step(DT, true);
      pack.soakBolts();
    }
    best = Math.min(best, (performance.now() - from) / STEPS);
  }
  t.diagnostic(`${best.toFixed(4)} ms a step`);
  assert.ok(best < PACK_MS, `${best.toFixed(3)} ms`);
});

// The Ironclad's batteries (§8): four turrets and both broadsides, under PACK_MS of a step, timed by itself over a
// squadron wave's ships.
test(`four turrets cost under ${PACK_MS} ms a step in a squadron wave`, (t) => {
  const sim = squadronSim({ side: 'hegemony', number: 12, wing: 4, level: 5, seed: 7, hull: 'ironclad', perks: ['a'] }); // Twin mounts
  sim.invincible = true;
  assert.equal(sim.player.plan.pivots.length, 4, 'two mounts a flank');
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  const batteries = createBatteries(sim, {
    rng: createRng(1), spread: spreadDirection, hidden: () => false, reaches: () => true, boltRadius: 0.6, emit: () => {},
  });
  let best = Infinity;
  for (let k = 0; k < 5; k++) {
    const from = performance.now();
    for (let i = 0; i < STEPS; i++) {
      batteries.step(DT);
      sim.projectiles.step(DT); // or the pool fills and later shots are never made
    }
    best = Math.min(best, (performance.now() - from) / STEPS);
  }
  t.diagnostic(`${best.toFixed(4)} ms a step`);
  assert.ok(best < PACK_MS, `${best.toFixed(3)} ms`);
});
