// The gas giant (render/gasgiant/, gen/gasworks.js): a debug planet. No planet of a run is one, every other planet is as it
// was, its cloud is flown through freely, and its works are laid out so that targets can be stood on them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { BIOMES, GAS, SURFACE, WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { nextBiome, planSector } from '../src/gen/scene.js';
import { APART, DECK, SEATS, SOLIDS, TOPS, UNIT, planWorks, worksAt } from '../src/gen/gasworks.js';
import { drawWorks } from '../src/gen/shipkit/gasworks.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { createSim } from '../src/sim/world.js';
import { controls } from './simkit.js';
import { debugCommand } from '../src/input/debugkeys.js';

/** A digest of the seven planets of 12 seeds: what each is planned as, and its ground. */
function planets() {
  const h = createHash('sha1');
  for (const biome of BIOMES) for (let s = 1; s <= 12; s++) {
    const plan = planSurface(s * 7919, biome), t = createTerrain(plan);
    h.update(JSON.stringify(plan));
    for (let i = 0; i < 40; i++) h.update(t.surfaceAt(Math.sin(i * 2.4) * i * 45, Math.cos(i * 2.4) * i * 45).toFixed(6));
  }
  for (let s = 1; s <= 300; s++) h.update(JSON.stringify(planSector(s * 104729, null, { descent: true, sector: 9 }).planets ?? null));
  return h.digest('hex');
}

test('no planet of a run is a gas giant to land on, and every other planet is as it was before there was one', () => {
  assert.ok(!BIOMES.includes(GAS) && !WILDS.includes(GAS));
  for (let b = BIOMES[0], k = 0; k < 20; k++, b = nextBiome(b, 9)) assert.notEqual(b, GAS);
  assert.equal(planets(), '47c2fb4924347937ee4b42ece968a9013e1ec884');
});

test('Tab+Enter brings you over it, and L goes on to a planet of the sector', () => {
  assert.deepEqual(debugCommand({ code: 'Enter' }, 'playing', true), ['gasGiant']);
  assert.equal(debugCommand({ code: 'Enter' }, 'playing', false), null);
  assert.equal(nextBiome(GAS, 9), BIOMES[0]);
});

test('its cloud is flown through freely: down past the deepest the design lets you, unhurt, and nothing comes', () => {
  const sim = createSim({ seed: 7, surface: { biome: GAS }, bare: {} }), f = sim.player.flight, { mean } = sim.terrain;
  f.position.set(0, mean + 250, 0);
  const { shield, hull } = sim.player.dmg;
  let low = Infinity;
  for (let k = 0; k < 60 * 16; k++) { sim.step(1 / 60, controls(sim, { aimDir: new Vector3(0, -1, 0) })); low = Math.min(low, f.position.y); }
  assert.ok(low < mean - 220 && low > mean - 1200, `as low as ${low}`);
  assert.deepEqual([sim.player.dmg.shield, sim.player.dmg.hull], [shield, hull]);
  assert.equal(sim.enemies.length, 0);
});

test('its works: three or four a planet, the same for a seed, each within 900 of the last and none nearer another than 500', () => {
  for (let s = 1; s <= 400; s++) {
    const works = planWorks(s * 131);
    assert.deepEqual(works, planWorks(s * 131));
    assert.ok(works.length === 3 || works.length === 4, `${works.length} on seed ${s * 131}`);
    works.forEach((w, i) => {
      assert.ok(Math.hypot(w.x, w.z) < SURFACE.half - 600 && w.y > 100 && w.y < 260);
      if (i) assert.ok(Math.hypot(w.x - works[i - 1].x, w.z - works[i - 1].z) <= 900);
      for (const o of works) if (o !== w) assert.ok(Math.hypot(w.x - o.x, w.z - o.z) >= 500);
    });
    assert.equal(new Set(works.map((w) => w.top)).size, 3);
  }
  assert.ok(APART[0] >= 500 && APART[1] <= 900);
});

test('they sway a little and slowly', () => {
  const [w] = planWorks(7), a = {}, b = {};
  for (let t = 0; t < 600; t += 0.5) {
    worksAt(w, t, a); worksAt(w, t + 0.1, b);
    assert.ok(Math.hypot(a.x - w.x, a.y - w.y, a.z - w.z) < 9 && Math.abs(a.pitch) < 0.04 && Math.abs(a.roll) < 0.04);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.25, 'over 2.5 units a second');
  }
});

/** The nearest a rod with round ends comes to `p`, less than 0 inside it. */
const off = ({ a, b, r }, p) => {
  const d = b.map((v, i) => v - a[i]), q = p.map((v, i) => v - a[i]), t = Math.min(1, Math.max(0, (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return Math.hypot(...q.map((v, i) => v - d[i] * t)) - r;
};

test('every top leaves each seat flat and empty, a target high; and the great shapes of a works are in its solids', () => {
  for (const top of TOPS) {
    const k = createKit();
    drawWorks(k, top);
    const p = k.finish({ shade: false }).attributes.position.array;
    for (const { at: [x, y, z], r } of SEATS) {
      assert.ok(Math.abs(x) + r < DECK.half[0] && Math.abs(z) + r < DECK.half[1]);
      // Whole triangles, so a long one lying across is seen too.
      for (let i = 0; i < p.length; i += 9) for (const [u, v] of [[0.33, 0.33], [0.1, 0.1], [0.8, 0.1], [0.1, 0.8], [0.45, 0.45]]) {
        const c = [0, 1, 2].map((q) => p[i + q] * (1 - u - v) + p[i + 3 + q] * u + p[i + 6 + q] * v);
        assert.ok(!(Math.hypot(c[0] - x, c[2] - z) < r && c[1] > y + 0.12 && c[1] < y + 2.4), `${top}: ${c.map((q) => q.toFixed(1))} over the seat at ${x}, ${z}`);
      }
    }
    // No solid juts out of what is drawn by more than a ship's width, nor a cell out of its solid.
    for (let i = 0; i < p.length; i += 3) {
      const at = [p[i], p[i + 1], p[i + 2]];
      if (Math.abs(at[0]) > DECK.half[0] + 0.6 && at[1] > 1 && at[1] < 4.4) assert.ok(SOLIDS.some((s) => off(s, at) < 0.6), `${top}: ${at.map((q) => q.toFixed(1))} is in no solid`);
    }
  }
  assert.equal(UNIT, 10);
});
