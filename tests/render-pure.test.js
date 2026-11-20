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

test('pickups blink only in their last 4 seconds', async () => {
  const { pickupAlpha } = await import('../src/render/pickups.js');
  assert.equal(pickupAlpha(20), 1);
  assert.equal(pickupAlpha(10), 1);
  assert.equal(pickupAlpha(4), 1);
  let lo = 1, hi = 0;
  for (let i = 1; i <= 240; i++) {
    const a = pickupAlpha(4 - i / 240);
    assert.ok(a >= 0.25 - 1e-9 && a <= 1 + 1e-9, `alpha ${a}`);
    lo = Math.min(lo, a);
    hi = Math.max(hi, a);
  }
  assert.ok(lo < 0.26 && hi > 0.99, `blinks between ${lo} and ${hi}`);
});

test('the gate is hidden until it opens, then sits at its spot facing along its normal', async () => {
  const { createGate } = await import('../src/render/gate.js');
  const { Vector3 } = await import('three');
  const gate = createGate();
  assert.equal(gate.object.visible, false);
  gate.show({ pos: new Vector3(1, 2, 3), normal: new Vector3(1, 0, 0), radius: 30 });
  assert.equal(gate.object.visible, true);
  assert.deepEqual(gate.object.position.toArray(), [1, 2, 3]);
  const axis = new Vector3(0, 0, 1).applyQuaternion(gate.object.quaternion);
  assert.ok(axis.distanceTo(new Vector3(1, 0, 0)) < 1e-9, `faces ${axis.toArray()}`);
  assert.doesNotThrow(() => gate.update(1.5));
});

test('the pickup view shows live pickups only, in their colours', async () => {
  const { createPickups } = await import('../src/render/pickups.js');
  const { Vector3 } = await import('three');
  const view = createPickups(3);
  const pool = [
    { id: 0, kind: 'hull', pos: new Vector3(5, 0, 0), life: 10, alive: true },
    { id: 1, kind: 'credits', pos: new Vector3(0, 5, 0), life: 1, alive: true },
    { id: 2, kind: 'hull', pos: new Vector3(), life: 0, alive: false },
  ];
  view.sync(pool, 0);
  const meshes = view.object.children;
  assert.deepEqual(meshes.map((m) => m.visible), [true, true, false]);
  assert.ok(meshes[0].position.distanceTo(pool[0].pos) < 1, 'drawn where it floats (bobbing a little)');
  assert.notDeepEqual(meshes[0].userData.core.material.color.toArray(), meshes[1].userData.core.material.color.toArray(), 'hull and credits differ');
});

test('every ship builds into clean geometry that stays near its collision sphere', async () => {
  const { shipGeometries } = await import('../src/render/ships.js');
  const { planShip } = await import('../src/gen/shipplan.js');
  const { createRng } = await import('../src/core/rng.js');
  for (const role of ['wayfarer', 'interceptor', 'gunship', 'dart', 'strafer', 'rammer']) for (let seed = 0; seed < 12; seed++) {
    const plan = planShip(createRng(seed), role);
    const geos = shipGeometries(plan);
    assert.ok(Object.keys(geos).length >= 3, `${role}: ${Object.keys(geos)}`);
    let reach = 0;
    for (const [mat, g] of Object.entries(geos)) {
      const pos = g.attributes.position.array;
      assert.ok(g.attributes.normal && g.attributes.uv, `${role} ${mat}: missing normals or uvs`);
      for (const v of pos) assert.ok(Number.isFinite(v), `${role} ${mat}: NaN`);
      for (let i = 0; i < pos.length; i += 3) reach = Math.max(reach, Math.hypot(pos[i], pos[i + 1], pos[i + 2]));
    }
    assert.ok(reach <= plan.radius * 1.25, `${role} seed ${seed}: drawn out to ${(reach / plan.radius).toFixed(2)} of its radius`);
  }
});

test('a mirrored part is a true reflection, still facing outward', async () => {
  const { partGeometries } = await import('../src/render/ships.js');
  const plate = { kind: 'wing', shape: 'plate', size: [1, 0.1, 1], pos: [2, 0, 0], rot: [0, 0.3, 0], mirror: true, material: 'body',
    outline: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]] };
  const [left, right] = partGeometries(plate);
  const key = (x, y, z) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
  const a = left.attributes.position, b = right.attributes.position;
  const mirrored = new Set();
  for (let i = 0; i < a.count; i++) mirrored.add(key(-a.getX(i), a.getY(i), a.getZ(i)));
  for (let i = 0; i < b.count; i++) assert.ok(mirrored.has(key(b.getX(i), b.getY(i), b.getZ(i))), 'not a reflection');
  // every triangle winds the way its normal points (counter-clockwise seen from outside), on both sides
  for (const g of [left, right]) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let t = 0; t < p.count; t += 3) {
      const e1 = [p.getX(t + 1) - p.getX(t), p.getY(t + 1) - p.getY(t), p.getZ(t + 1) - p.getZ(t)];
      const e2 = [p.getX(t + 2) - p.getX(t), p.getY(t + 2) - p.getY(t), p.getZ(t + 2) - p.getZ(t)];
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const area = Math.hypot(...c);
      if (area < 1e-9) continue;
      const dot = (c[0] * n.getX(t) + c[1] * n.getY(t) + c[2] * n.getZ(t)) / area;
      assert.ok(dot > 0, 'a triangle faces inward');
    }
  }
});
