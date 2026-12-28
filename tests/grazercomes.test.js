// Where and how often grazers come (src/sim/world.js directSurface, spawnGrazers; docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';

/** Everything that comes over `seconds` of a surface, by role, nothing of it living long and nobody hurt; `spawnless`: no pair of grazers ever finds room. */
function comers({ spawnless = false, ...over }, seconds = 150) {
  const sim = surfaceSim({ airfield: false, ...over }), { spawnGroup } = sim, seen = new Map(), f = sim.player.flight;
  sim.invincible = true;
  if (spawnless) sim.spawnGroup = (role, ...more) => (role === 'grazer' ? [] : spawnGroup(role, ...more));
  for (let i = 0; i < seconds / DT; i++) {
    f.position.set(0, 220, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.enemies) {
      if (e.grounded || e.friendly || seen.has(e.id)) continue;
      seen.set(e.id, e.role);
      e.alive = false; // gone, unscored: the field never fills
    }
    sim.drainEvents();
  }
  const count = {};
  for (const role of seen.values()) count[role] = (count[role] ?? 0) + 1;
  return count;
}
const total = (over, seeds) => {
  const sum = {};
  for (const seed of seeds) for (const [k, n] of Object.entries(comers({ ...over, seed }))) sum[k] = (sum[k] ?? 0) + n;
  return sum;
};

test('about half the strafers of a surface are grazers from sector 3, always two together', () => {
  const n = total({ biome: 'desert', number: 8 }, [1, 2, 3, 4, 5, 6]);
  assert.equal(n.grazer % 2, 0);
  assert.ok(n.grazer / (n.grazer + n.strafer) > 0.3 && n.grazer / (n.grazer + n.strafer) < 0.7, `${n.grazer} grazers, ${n.strafer} strafers`);
});

test('none before sector 3, over a city, over a gas giant, over ground the Bloom holds, or for a Bloom pilot\'s own ground', () => {
  for (const over of [{ biome: 'desert', number: 2 }, { biome: 'city', number: 8 }, { biome: 'gas', number: 8 }, { biome: 'desert', number: 8, held: 'incursion' }, { biome: 'alien', number: 8, side: 'bloom', held: 'yours' }]) {
    const n = total(over, [1, 2, 3]);
    assert.equal(n.grazer ?? 0, 0, JSON.stringify(over));
  }
});

test('where no ground has room for a pair the turn\'s strafer comes after all, and never more ships come than with strafers alone', () => {
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0), seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const now = total({ biome: 'desert', number: 8 }, seeds), before = total({ biome: 'desert', number: 8, spawnless: true }, seeds);
  assert.equal(before.grazer ?? 0, 0);
  assert.ok(before.strafer > now.strafer, `${before.strafer} strafers, ${now.strafer} beside the pairs`);
  assert.ok(sum(now) <= sum(before) * 1.03, `${sum(now)} ships, ${sum(before)} without`);
});
