// The Bloom's sky guard as it is drawn (gen/shipkit/skyguard.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKit } from '../src/gen/shipkit/kit.js';
import { GUARD_AXLE, GUARD_BORE, GUARD_DRUM, GUARD_MOUTH, GUARD_WIDE, SKYGUARD, SKYGUARD_FAR } from '../src/gen/shipkit/skyguard.js';

const made = (bodies) => Object.fromEntries(Object.entries(bodies).map(([name, draw]) => { const k = createKit(); draw(k); const g = k.finish(); g.computeBoundingBox(); return [name, g]; }));
const NEAR = made(SKYGUARD), FAR = made(SKYGUARD_FAR), count = (all) => Object.values(all).reduce((n, g) => n + (g.index ?? g.attributes.position).count / 3, 0);
/** The room all of it takes, stood on the ground with its gun level. */
const room = (all) => {
  const high = (name) => (/^(drum|rind)/.test(name) ? GUARD_DRUM : GUARD_AXLE), of = (f, pick) => f(...Object.entries(all).map(([name, g]) => pick(g.boundingBox, high(name))));
  return { wide: of(Math.max, (b) => b.max.x) - of(Math.min, (b) => b.min.x), top: of(Math.max, (b, y) => b.max.y + y), foot: of(Math.min, (b, y) => b.min.y + y), long: of(Math.max, (b) => b.max.z) - of(Math.min, (b) => b.min.z) };
};

test('it is few enough triangles, far fewer far off, and the same bodies', () => {
  assert.ok(count(NEAR) <= 2500, `${count(NEAR)} near`);
  assert.ok(count(FAR) <= 750, `${count(FAR)} far`);
  assert.deepEqual(Object.keys(FAR), Object.keys(NEAR));
});

test('it is as big as it was drawn, near and far, and stands on its drum', () => { // (the drawing's own bounds, measured)
  for (const all of [NEAR, FAR]) {
    const { wide, top, foot, long } = room(all);
    for (const [is, drawn] of [[wide, 12.26], [top, 13.8], [long, 21.74]]) assert.ok(Math.abs(is / drawn - 1) < 0.05, `${is.toFixed(2)} for ${drawn}`);
    assert.ok(Math.abs(foot) < 0.15, `its foot ${foot.toFixed(2)} over the ground`);
  }
});

test('its gun points ahead, and its mouth is where its shots leave it', () => {
  const { min, max } = NEAR.gun.boundingBox;
  assert.ok(-min.z > 1.5 * max.z, 'longer before its axle than behind it');
  assert.ok(Math.abs(-min.z - GUARD_MOUTH) < 0.8, `${-min.z} for ${GUARD_MOUTH}`);
  assert.ok(GUARD_BORE < max.x);
});

test('its drum is round enough to roll: nothing of it stands out past that', () => {
  for (const all of [NEAR, FAR]) for (const [name, g] of Object.entries(all)) {
    if (!/^(drum|rind)/.test(name)) continue;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) assert.ok(Math.hypot(p.getY(i), p.getZ(i)) < GUARD_DRUM + 0.02 && Math.abs(p.getX(i)) < GUARD_WIDE + 0.6, name);
  }
});
