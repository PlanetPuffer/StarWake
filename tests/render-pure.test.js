import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePixelRatio } from '../src/render/renderer.js';

test('high quality caps the pixel ratio at 2', () => {
  assert.equal(computePixelRatio(3, 'high'), 2);
  assert.equal(computePixelRatio(1.5, 'high'), 1.5);
});

test('low quality renders at 1x', () => {
  assert.equal(computePixelRatio(3, 'low'), 1);
  assert.equal(computePixelRatio(1, 'low'), 1);
});

test('a drawn rock fills its collision sphere: no invisible walls, little poking out', async () => {
  const { rockGeometry } = await import('../src/render/asteroids.js');
  const { ROCK_EXTENT } = await import('../src/gen/scene.js');
  for (const seed of [1, 7, 11, 157, 2024]) {
    const pos = rockGeometry(seed).attributes.position;
    const r = [];
    for (let i = 0; i < pos.count; i++) r.push(Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)));
    r.sort((a, b) => a - b);
    const median = r[Math.floor(r.length / 2)];
    assert.ok(median >= 0.88, `seed ${seed}: median surface at ${median.toFixed(2)} of the collider`);
    assert.ok(r[0] >= 0.68, `seed ${seed}: deepest point at ${r[0].toFixed(2)}`);
    assert.ok(r.at(-1) <= ROCK_EXTENT, `seed ${seed}: a bump reaches ${r.at(-1).toFixed(2)}, past the planner's ${ROCK_EXTENT}`);
  }
});

test('bolt shapes by kind: bolts as before, short pellets, long violet slugs', async () => {
  const { boltShape } = await import('../src/render/effects.js');
  const player = boltShape('bolt', 'player'), enemy = boltShape('bolt', 'enemy');
  assert.deepEqual(player.scale, [1, 1, 7]);
  assert.deepEqual(enemy.scale, [1, 1, 7]);
  const { Color } = await import('three');
  assert.deepEqual(player.color.toArray(), new Color(0x7fe6ff).multiplyScalar(3).toArray(), 'the player bolt colour is unchanged');
  assert.deepEqual(enemy.color.toArray(), new Color(0xff6a3a).multiplyScalar(3).toArray(), 'the enemy bolt colour is unchanged');
  assert.deepEqual(boltShape('pellet', 'player').scale, [0.8, 0.8, 4]);
  const slug = boltShape('slug', 'player');
  assert.deepEqual(slug.scale, [1.6, 1.6, 22]);
  assert.ok(slug.color.b > slug.color.g && slug.color.r > slug.color.g, 'violet-white');
  assert.equal(boltShape('pellet', 'player'), boltShape('pellet', 'player'), 'one shared record per look: nothing is built per bolt each frame');
});

test('the cloak shimmer stays faint', async () => {
  const { cloakOpacity } = await import('../src/render/ships.js');
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 200; i++) {
    const o = cloakOpacity(i * 0.037);
    lo = Math.min(lo, o);
    hi = Math.max(hi, o);
  }
  assert.ok(lo >= 0.08 && hi <= 0.2, `${lo}..${hi}`);
  assert.ok(hi - lo > 0.05, 'it shimmers');
});
