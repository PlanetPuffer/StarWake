// The war round two armies as it is drawn (src/render/groundwar.js, wararound.js), with no GPU: what is kept of who falls, and what is lit.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWarView } from '../src/render/groundwar.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

test('a hulk is left where each vehicle fell, each that lives stands in its navy\'s light, the ground goes up where its shells land, and nothing grows without end', () => {
  const sim = warSim({ seed: 4 }), root = new THREE.Group(), uniform = () => ({ value: new THREE.Vector3(0, 1, 0) });
  sim.invincible = true;
  const view = createWarView(sim, root, new THREE.Vector3(0, 1000, 0), { sheet: null, air: { uSunDir: uniform(), uZenith: uniform(), uHorizon: uniform() } });
  const hulks = root.children.filter((m) => m.name === 'hulks'), lights = root.children.find((m) => m.name === 'war lights'), drawn = root.children.length, old = hulks.map((m) => m.count), fell = new Set();
  const shells = root.children.find((m) => m.material?.uniforms?.uShell).material.uniforms.uShell.value, thrown = () => shells.map((q) => q.toArray());
  let burning = 0, kicked = 0, blown = 0;
  for (let i = 0; i < 200 / DT; i++) {
    for (const a of sim.groundFight.armies) for (const { ship } of a.driven.list) if (!ship.alive) fell.add(ship);
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) { if (ev.type === 'explode') fell.add(ev.id); if (ev.type === 'shellLands') kicked++; const were = thrown(); view.handle(ev); if (ev.type === 'explode' && ev.role === 'vehicle') { blown++; assert.notDeepEqual(thrown(), were, 'earth goes up with a vehicle'); } }
    view.update(DT, i * DT, 'high', [], () => null);
    burning = Math.max(burning, root.children.find((m) => m.name === 'wreckfire').geometry.instanceCount);
  }
  const dust = root.children.find((m) => m.name === 'war smoke').geometry.attributes.aAt.array;
  assert.ok(Array.from(dust).filter((v, i) => i % 4 === 3 && v > 190).length > 5, 'dust behind who drives');
  assert.ok(kicked > 30, `${kicked} tank shells came down`);
  assert.ok(blown > 5, `${blown} vehicles went up`);
  assert.equal(root.children.length, drawn);
  assert.ok(fell.size > 6 && hulks.some((m, k) => m.count > old[k]), 'hulks of this hour');
  assert.ok(burning >= 3);
  for (const m of hulks) for (const v of m.instanceMatrix.array) assert.ok(Number.isFinite(v));
  const { armies, places } = sim.groundFight, alive = armies.reduce((n, a) => n + a.driven.list.filter((v) => v.ship.alive).length, 0) + places.flatMap((p) => [p.gun, p.bunker]).filter((e) => e?.alive).length;
  assert.equal(lights.geometry.instanceCount, alive);
  // As large as what stands in it: a flak tank's the smallest, a heavy one's the largest.
  const sizes = armies.flatMap((a) => a.driven.list.filter((v) => v.ship.alive).map((v) => ({ kind: v.kind, p: v.ship.flight.position }))).map(({ kind, p }) => {
    const { aAt } = lights.geometry.attributes;
    for (let i = 0; i < alive; i++) if (Math.hypot(aAt.getX(i) - p.x, aAt.getZ(i) - p.z) < 0.01) return [kind, aAt.getW(i)];
    return assert.fail(`no light under ${kind}`);
  }), sizeOf = (kind) => sizes.find(([k]) => k === kind)?.[1];
  assert.ok(new Set(sizes.map(([kind]) => kind)).size >= 3);
  for (const [kind, size] of sizes) assert.ok(kind === 'tank' ? size === 1 : kind === 'flaktank' ? size < 0.8 : size > 1.1, `${kind}: ${size}`);
  assert.ok(!(sizeOf('shield') <= sizeOf('siegegun')) && !(sizeOf('siegegun') <= sizeOf('rack')));
  // Each lies under its own, on the ground: whatever stands on the hull is over it.
  const { aAt } = lights.geometry.attributes;
  for (let i = 0; i < alive; i++) assert.ok(Math.abs(aAt.getY(i) - sim.terrain.surfaceAt(aAt.getX(i), aAt.getZ(i))) < 0.01);
});
