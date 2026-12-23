// The creatures drawn as animals (src/render/creature.js): within their radius, one mesh, stages apart, and alive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { pickPalette } from '../src/gen/palettes.js';
import { BROOD_PALETTE } from '../src/sim/broodwing.js';

// Any canvas call the hull textures make, doing nothing.
const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { BROOD_CREATURES, creatureGeometry, warmCreatures } = await import('../src/render/creature.js');
const { buildShipMesh, rimSwatches } = await import('../src/render/ships.js');
const { liveCreature } = await import('../src/render/actors.js');

const STAGES = ['hatchling', 'grown', 'elder'];
const plan = (kind) => planShip(createRng(5), kind, 4);
const meshesOf = (o) => { const out = []; o.traverse((m) => m.isMesh && out.push(m)); return out; };

test('every kind at every stage reaches its radius and no further, and the stages differ', () => {
  for (const kind of BROOD_CREATURES) {
    const counts = STAGES.map((stage) => {
      const g = creatureGeometry(plan(kind), BROOD_PALETTE, { stage, own: true }), p = g.attributes.position;
      let far = 0;
      for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
      assert.ok(Math.abs(far - 1) < 1e-4, `${kind} ${stage}: reaches ${far}`);
      for (const name of ['position', 'normal', 'color']) assert.ok(g.attributes[name].array.every(Number.isFinite), `${kind} ${name}`);
      return p.count;
    });
    assert.ok(counts[2] > counts[1], `${kind}: an elder has no more to it than a grown one`);
  }
});

test('a creature is one mesh scaled to its radius, sharing its geometry with its like and never freeing it', () => {
  for (const [kind, own] of [...BROOD_CREATURES.map((k) => [k, true]), ...['skimmer', 'veilwing'].map((k) => [k, false])]) {
    const p = plan(kind), palette = pickPalette(createRng(3), 'creature', kind);
    const a = buildShipMesh(p, palette, { own }), b = buildShipMesh(p, palette, { own });
    const [mesh, ...more] = meshesOf(a).filter((m) => m.material.name === 'creature');
    assert.equal(more.length, 0);
    assert.equal(meshesOf(a).length, 1, `${kind}: parts drawn besides`);
    assert.equal(mesh.scale.x, p.radius);
    assert.equal(mesh.geometry, meshesOf(b)[0].geometry, 'built twice');
    let freed = 0;
    mesh.geometry.addEventListener('dispose', () => freed++);
    a.userData.dispose();
    assert.equal(freed, 0, 'a ship freed the shared geometry');
    b.userData.dispose();
  }
});

test('a creature moves by the sim clock: it beats, flinches when hurt, swallows when fed, and holds still paused', () => {
  const mesh = buildShipMesh(plan('skimmer'), BROOD_PALETTE, { own: true, stage: 'grown' });
  const { uGait, uLife } = meshesOf(mesh)[0].material.userData.creature;
  const ship = { plan: plan('skimmer'), dmg: { hull: 100 }, flight: { velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const entry = { ship, mesh, prevQuat: new THREE.Quaternion() };
  liveCreature(entry, 1, 1 / 60, 7);
  const still = uGait.value.x;
  liveCreature(entry, 1, 1 / 60, 7);
  assert.equal(uGait.value.x, still, 'it beat while the sim stood still');
  liveCreature(entry, 1.1, 1 / 60, 7);
  const slow = (uGait.value.x - still + Math.PI * 2) % (Math.PI * 2);
  assert.ok(slow > 0);
  ship.flight.velocity.set(0, 0, -140);
  const from = uGait.value.x;
  ship.dmg.hull = 60;
  entry.life.gulp = 0;
  liveCreature(entry, 1.2, 1 / 60, 7);
  assert.ok((uGait.value.x - from + Math.PI * 2) % (Math.PI * 2) > slow * 2, 'no faster under thrust');
  assert.equal(uLife.value.y, 1, 'no flinch');
  assert.ok(uLife.value.z > 0, 'no swallow');
  liveCreature(entry, 3, 1 / 60, 7);
  liveCreature(entry, 3.1, 1 / 60, 7);
  assert.equal(uLife.value.y, 0);
  assert.equal(uLife.value.z, -1, 'still swallowing');
  liveCreature(entry, 3.2, 1 / 60, 7, 1);
  assert.ok(uLife.value.z >= 0, 'no swallow for a kill of its own');
});

test("the swatches hold the creatures' program, so no first creature compiles mid-fight", () => {
  const hides = meshesOf(rimSwatches().object).map((m) => m.material).filter((m) => m.customProgramCacheKey() === 'creature');
  assert.deepEqual(hides.map((m) => m.transparent), [false, true], 'solid, and veiled');
  for (const m of hides) assert.ok(m.forceSinglePass, 'a veiled creature is drawn twice');
});

test('no wild creature builds its geometry as it arrives: all are built with the sector', () => {
  const built = new Set(warmCreatures());
  for (const kind of ['skimmer', 'veilwing', 'needlefin']) {
    for (let seed = 1; seed <= 60; seed++) {
      const g = creatureGeometry(planShip(createRng(seed), kind, 4), pickPalette(createRng(seed), 'creature', kind));
      assert.ok(built.has(g), `${kind} ${seed}`);
    }
  }
});

test('a mimic and a jelly are animals only as your own: wild ones are their parts still', () => {
  for (const kind of ['mimic', 'jelly']) {
    const wild = buildShipMesh(plan(kind), pickPalette(createRng(3), 'creature', kind));
    assert.ok(!meshesOf(wild).some((m) => m.material.name === 'creature'), kind);
  }
});

test('your mimic lies shut, then opens as it springs', () => {
  const mesh = buildShipMesh(plan('mimic'), BROOD_PALETTE, { own: true, stage: 'grown' });
  const { uShape } = meshesOf(mesh)[0].material.userData.creature;
  const ship = { plan: plan('mimic'), dmg: { hull: 100 }, brood: { shut: true }, flight: { velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const entry = { ship, mesh, prevQuat: new THREE.Quaternion() };
  liveCreature(entry, 1, 1 / 60, 7);
  assert.equal(uShape.value.y, 0);
  ship.brood.shut = false;
  liveCreature(entry, 1.1, 1 / 60, 7);
  assert.ok(uShape.value.y > 0 && uShape.value.y < 1, 'it snapped open');
  liveCreature(entry, 3, 1 / 60, 7);
  assert.equal(uShape.value.y, 1);
});
