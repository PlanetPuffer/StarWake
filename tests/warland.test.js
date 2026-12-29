// What a war makes of each kind of ground (src/render/warland.js): torn ground of its own colours, and plates round its great pits where nobody drives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { FRONT_GROUNDS } from '../src/sim/fronts.js';
import { WAR_LANDS, platesOn, warEarth } from '../src/render/warland.js';
import { groundPatch } from '../src/render/surface.js';
import { warSim } from './groundwarkit.js';

const NEW = ['lava', 'ice', 'rocky'];
const luma = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('every ground a battle is fought on has its dust, and the three with colours of their own are told apart by them', () => {
  for (const biome of FRONT_GROUNDS) assert.ok(WAR_LANDS[biome]?.dust, biome);
  const { terrain } = warSim({ biome: 'desert' });
  assert.equal(warEarth(terrain.plan), null, 'a desert keeps its own steep tone');
  const [lava, ice, rocky] = NEW.map((biome) => warEarth(warSim({ biome }).terrain.plan));
  assert.ok(ice.high.b > ice.high.r * 1.1, 'blue in the snow');
  assert.ok(rocky.high.r > rocky.high.b * 1.05, 'warm stone');
  assert.ok(lava.molten && !ice.molten && !rocky.molten);
  for (const earth of [lava, ice, rocky]) assert.ok(luma(earth.high) > 0.35 && luma(earth.black) < 0.05, 'bright ground, dark pits');
});

/** The mean colour of the torn ground drawn at the middle of a battle's strip, and the least whole any of its corners is in a great pit and out of one. */
function drawn(biome) {
  const { terrain, groundFight: { field } } = warSim({ biome, seed: 3 }), soil = {}, sum = { r: 0, g: 0, b: 0, n: 0 }, deep = [], flat = [];
  for (const g of groundPatch(terrain, field.at.x(600, 0), field.at.z(600, 0), 700)) {
    const { position: p, color: c } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      if (!field.torn(p.getX(i), p.getZ(i), -60)) continue;
      field.soil(p.getX(i), p.getZ(i), soil);
      (soil.deep > 0.95 ? deep : flat).push(c.getW(i));
      if (soil.black < 0.05) { sum.r += c.getX(i); sum.g += c.getY(i); sum.b += c.getZ(i); sum.n++; }
    }
    g.dispose();
  }
  return { r: sum.r / sum.n, g: sum.g / sum.n, b: sum.b / sum.n, deep, flat };
}

test('drawn, torn ice is bluer than torn rock and torn ash is grey; and only a lava world’s great pits are open at the bottom, for its glow', () => {
  const [lava, ice, rocky] = NEW.map(drawn);
  assert.ok(ice.b / ice.r > 1.15 && rocky.b / rocky.r < 1 && Math.abs(lava.b / lava.r - 1) < 0.25, [lava, ice, rocky].map(({ r, g, b }) => [r, g, b].map((x) => x.toFixed(2)).join()).join(' '));
  for (const { deep, flat } of [lava, ice, rocky]) assert.ok(deep.length > 4 && flat.every((whole) => whole < 0.96));
  assert.ok(lava.deep.every((whole) => whole > 0.9));
  for (const { deep } of [ice, rocky]) assert.ok(deep.every((whole) => whole < 0.05));
});

test('plates lie round the great pits of the three, within them, where nobody drives; a desert and a forest have none', () => {
  for (const biome of FRONT_GROUNDS) {
    const { terrain, groundFight: { field } } = warSim({ biome, seed: 3 }), g = platesOn(field, biome, terrain.surfaceAt, createRng(3));
    if (!NEW.includes(biome)) { assert.equal(g, null, biome); continue; }
    const p = g.attributes.position;
    assert.ok(p.count > 2000, `${biome}: ${p.count}`);
    for (let i = 0; i < p.count; i += 7) {
      const u = field.at.u(p.getX(i), p.getZ(i)), v = field.at.v(p.getX(i), p.getZ(i));
      assert.ok(field.pits.some((pit) => Math.hypot(pit.u - u, pit.v - v) < pit.r * 1.3), `${biome}: a plate out on the open ground`);
    }
    g.dispose();
  }
});
