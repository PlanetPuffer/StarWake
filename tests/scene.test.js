import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSandbox, FIELD_RADIUS, CLEAR_RADIUS, ROCK_EXTENT } from '../src/gen/scene.js';

const len = (p) => Math.hypot(p[0], p[1], p[2]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('planSandbox is deterministic', () => {
  assert.deepEqual(planSandbox(3), planSandbox(3));
  assert.notDeepEqual(planSandbox(3).asteroids.slice(0, 5), planSandbox(4).asteroids.slice(0, 5));
});

test('field constants match the plan', () => {
  assert.equal(FIELD_RADIUS, 900);
  assert.equal(CLEAR_RADIUS, 60);
});

for (const seed of [1, 2, 3]) {
  test(`asteroid field is well formed (seed ${seed})`, () => {
    const { asteroids } = planSandbox(seed);
    assert.ok(asteroids.length >= 247, `only ${asteroids.length} asteroids`);
    for (const a of asteroids) {
      assert.ok(len(a.pos) - a.radius >= CLEAR_RADIUS, 'asteroid inside the spawn clearing');
      assert.ok(len(a.pos) <= FIELD_RADIUS, 'asteroid outside the field');
      assert.ok(a.radius >= 3 && a.radius <= 45, `radius ${a.radius}`);
      assert.equal(a.destructible, a.radius < 12);
      assert.ok(Number.isInteger(a.variant) && a.variant >= 0 && a.variant <= 5);
      assert.ok(Math.abs(len(a.axis) - 1) < 1e-9, 'axis not unit length');
    }
    for (let i = 0; i < asteroids.length; i++) for (let j = i + 1; j < asteroids.length; j++) {
      const a = asteroids[i], b = asteroids[j];
      assert.ok(dist(a.pos, b.pos) >= (a.radius + b.radius) * ROCK_EXTENT, `asteroids ${i} and ${j} overlap as drawn`);
    }
    const small = asteroids.filter((a) => a.radius < 12).length;
    assert.ok(small > asteroids.length - small, 'field should be mostly small rocks');
  });

  test(`planet and star sit outside the field and apart (seed ${seed})`, () => {
    const { planet, star, nebula } = planSandbox(seed);
    assert.ok(['rocky', 'ice', 'gas'].includes(planet.type));
    assert.equal(planet.colors.length, 3);
    assert.equal(typeof planet.rings, 'boolean');
    assert.ok(len(planet.pos) > FIELD_RADIUS + planet.radius);
    assert.ok(len(star.pos) > FIELD_RADIUS + star.radius);
    assert.ok(dist(planet.pos, star.pos) > planet.radius + star.radius);
    assert.equal(nebula.colors.length, 2);
    assert.ok(nebula.density > 0 && nebula.density <= 1);
  });
}
