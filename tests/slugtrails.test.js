// What the Ricochet gun's slugs are drawn as (src/render/slugtrails.js): each live slug's tail, the legs they leave and
// the spikes where they turn, in two instanced draws made once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createSlugTrails } from '../src/render/slugtrails.js';
import { createProjectiles } from '../src/sim/projectiles.js';

const eye = new Vector3(0, 10, 50), at = (z) => new Vector3(0, 0, z);
const made = () => {
  const scene = new Scene(), trails = createSlugTrails(scene), pool = createProjectiles(200);
  const edges = scene.getObjectByName('slugTrails'), cores = scene.getObjectByName('slugTrailCores');
  return { scene, trails, pool, edges, cores };
};
const slug = (pool, kind = 'ricochet') => pool.spawn({ pos: at(0), vel: new Vector3(0, 0, -900), damage: 1, owner: 'player', life: 1, radius: 0.6, kind });

test('a shot into empty space leaves no line; one that met something, or had bounced, leaves its leg, which fades', () => {
  const { trails, pool, edges, cores } = made();
  const leg = (more) => ({ from: at(0), to: at(-200), owner: 'player', hit: false, bounced: false, ...more });
  trails.leg(leg());
  trails.draw(0.02, eye, pool);
  assert.equal(edges.count, 0);
  assert.ok(!edges.visible && !cores.visible);
  trails.leg(leg({ hit: true }));
  trails.leg(leg({ bounced: true }));
  trails.draw(0.02, eye, pool);
  assert.deepEqual([edges.count, cores.count], [2, 2]);
  for (let i = 0; i < 20; i++) trails.draw(0.02, eye, pool);
  assert.ok(!edges.visible);
});

test("a live slug has its tail and no other shot does; the draws never outgrow their room; a turn's spikes show", () => {
  const { scene, trails, pool, edges } = made();
  slug(pool, 'bolt');
  slug(pool);
  pool.step(1 / 60);
  trails.draw(0.02, eye, pool);
  assert.equal(edges.count, 1);
  trails.turned(at(-100), 'enemy');
  trails.draw(0.02, eye, pool);
  assert.equal(edges.count, 5);
  for (let i = 0; i < 150; i++) slug(pool);
  pool.step(1 / 60);
  trails.draw(0.02, eye, pool);
  assert.ok(edges.count <= edges.instanceMatrix.count, `${edges.count}`);
  assert.equal(edges.count, edges.instanceMatrix.count);
  trails.dispose();
  assert.equal(scene.children.length, 0);
});
