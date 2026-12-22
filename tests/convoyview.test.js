// A convoy on screen (src/render/convoy.js): its road drawn on the ground (or a bridge's deck) all along it, and what
// stands of it (a rail's sleepers, bridges, the shelter) built once, two meshes. Node has no WebGL: the scene is checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BIOMES } from '../src/gen/terrain.js';
import { CONVOYS, convoyKind } from '../src/gen/convoys.js';
import { createConvoyView, roadGeometry, standingGeometry } from '../src/render/convoy.js';
import { inRun } from './simkit.js';

/** The first run's surface of `biome` at sector 9 with a convoy (of `kind`, if given). */
function convoyRun(biome, kind = null) {
  for (let seed = 1; seed < 300; seed++) {
    if (!convoyKind(seed, 9, biome)) continue;
    const sim = inRun(biome, 9, seed);
    if (sim.convoy && (!kind || sim.convoy.plan.kind === kind)) return sim;
  }
  throw new Error(`no ${kind ?? 'convoy'} on ${biome}`);
}

test('a road is drawn all along its convoy\'s way, on the ground under it or on its bridges\' decks', () => {
  for (const biome of BIOMES.filter((b) => b !== 'ocean')) {
    const sim = convoyRun(biome), { plan } = sim.convoy, { road } = CONVOYS[plan.kind];
    const geo = roadGeometry(plan, sim.terrain, road, biome), pos = geo.attributes.position;
    const n = plan.points.length;
    assert.ok(pos.count % (2 * n) === 0 && pos.count >= 2 * n && geo.index.count > 0, biome); // each strip a pair of corners a point
    // Every corner lies just over the surface under it (or its point's deck), never under it or floating.
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), p = plan.points[Math.floor((i % (2 * n)) / 2)];
      const under = p.y ?? sim.terrain.surfaceAt(x, z);
      assert.ok(y - under > 0.1 && y - under < 1.5, `${biome}: a road corner ${(y - under).toFixed(2)} over what is under it`);
    }
    const normal = geo.attributes.normal; // it faces up, or it is not drawn from above
    for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0, `${biome}: a road corner facing ${normal.getY(i).toFixed(2)} up`);
    geo.dispose();
  }
});

test('what stands of a convoy\'s road is one geometry: a rail\'s sleepers, its bridges, and its shelter at the road\'s end', () => {
  const train = convoyRun('city'), trucks = convoyRun('ice', 'trucks');
  const stood = (sim) => standingGeometry(sim.convoy.plan, sim.terrain, CONVOYS[sim.convoy.plan.kind].road, sim.terrain.plan.biome);
  const rail = stood(train), track = stood(trucks);
  // A city's rail is on its viaduct (see gen/city.js), solid and drawn there: only its sleepers stand here.
  assert.equal(rail.attributes.position.count, train.convoy.plan.points.length * 36, 'not sleepers alone (a box each, 36 corners)');
  rail.dispose();
  for (const [sim, geo] of [[trucks, track]]) {
    const { shelter } = sim.convoy.plan;
    const near = [];
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i) - shelter.x, pos.getZ(i) - shelter.z) <= shelter.length / 2 + shelter.half) near.push(pos.getY(i));
    assert.ok(near.length > 50 && Math.max(...near) - shelter.level >= shelter.height * 0.9, 'no shelter at the road\'s end');
    geo.dispose();
  }
});

test('the view adds the road and what stands as two meshes, built once, and takes them away', () => {
  const sim = convoyRun('desert'), root = new THREE.Group();
  const view = createConvoyView(sim, root);
  assert.deepEqual(root.children.map((m) => m.name).sort(), ['convoyRoad', 'convoyStanding']);
  view.dispose();
  assert.equal(root.children.length, 0);
  assert.equal(createConvoyView(inRun('rocky', 3, 1), root), null, 'none without a convoy');
});
