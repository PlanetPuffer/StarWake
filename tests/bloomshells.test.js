// The Bloom's rooted creatures in shell (gen/shipkit/bloomshells.js): drawn inside what the sim hits them by, parting before they act,
// falling open once dead, their husks not kept for ever; and the spore as bright from afar as a thing to dodge must be.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHusks } from '../src/render/husks.js';
import { STATES, shells } from './tools/shellreach.mjs';

const made = [...shells()], { dead: _, ...alive } = STATES;

test('nothing of a living one is drawn past the shape it is hit by (a structure of a nest: but the thin ends of its claws and thorns), nor all of it far inside', () => {
  for (const { name, reach } of made) {
    assert.ok(reach({}).proud < 0.05, `${name}: ${(100 * reach({}).proud).toFixed(1)}% of it stands out past it`);
    const rooms = Object.entries(alive).map(([state, asked]) => [state, reach(asked).past]), structure = name === 'pod' || name === 'spire';
    for (const [state, past] of rooms) assert.ok(past < (structure ? 1 : 0.01), `${name} ${state}: ${past.toFixed(3)} past it`);
    if (name !== 'mimic') assert.ok(Math.max(...rooms.map(([, past]) => past)) > -0.11, `${name}: a shot is met well clear of all that is drawn`); // (a mimic's outside is its stone: geodestone.test.js)
  }
});

test('its plates part as its act comes due: the light in it stands in wider gaps', () => {
  for (const { name, parts } of made.filter((m) => ['spitter', 'hive', 'tallhive', 'eggsac'].includes(m.name))) {
    const stand = (charge) => parts.map((p) => { const { turn = [0, 0, 0], size } = p.pose({ charge, dead: 0, time: 0, turrets: [{ yaw: 0, pitch: 0.6, kick: 0 }] }); return [...turn, ...(size ?? [1, 1, 1])]; });
    const [shut, half, open] = [0, 0.5, 1].map(stand), far = (a, b) => a.reduce((sum, p, i) => sum + Math.hypot(...p.map((v, j) => v - b[i][j])), 0);
    assert.ok(far(shut, half) > 0.05 && far(shut, open) > far(shut, half), `${name}: ${far(shut, half)}, ${far(shut, open)}`);
  }
});

test('a husk falls open once, stands, sinks and is let go of; no more than a few stand at once', () => {
  const group = new THREE.Group(), husks = createHusks(group, { damageSmoke() {} }), told = [];
  let freed = 0;
  const body = () => { const mesh = new THREE.Group(); mesh.userData = { setDead: (to) => told.push(to), setEngines() {}, dispose: () => freed++ }; group.add(mesh); return mesh; };
  husks.take({ radius: 10 }, body());
  for (let t = 0; t < 10; t += 0.1) husks.update(0.1);
  assert.equal(told.at(-1), 1);
  assert.ok(told.length < 12, 'it is stood again long after it has fallen');
  assert.equal(husks.count, 1);
  for (let t = 0; t < 25; t += 0.1) husks.update(0.1);
  assert.deepEqual([husks.count, group.children.length, freed], [0, 0, 1]);
  for (let i = 0; i < 20; i++) husks.take({ radius: 10 }, body());
  assert.ok(husks.count <= 8 && group.children.length === husks.count);
  husks.dispose();
  assert.equal(group.children.length, 0);
});

test('its beacon stands clear over it with its head up', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const { buildShipMesh, BEACON_COLOR } = await import('../src/render/ships.js');
  const { planShip } = await import('../src/gen/shipplan.js');
  const { pickPalette } = await import('../src/gen/palettes.js');
  const { createRng } = await import('../src/core/rng.js');
  for (const role of ['spitter', 'eggsac', 'hive']) for (let seed = 1; seed <= 4; seed++) {
    const plan = planShip(createRng(seed), role), mesh = buildShipMesh(plan, pickPalette(createRng(2), 'creature', role), { beacon: BEACON_COLOR, ground: true });
    const beacon = mesh.children.find((c) => c.name === 'beacon'), { top } = mesh.userData;
    assert.ok(beacon.position.y - beacon.scale.y / 2 > top, `${role} ${plan.design}: its glow reaches into it`);
    const group = new THREE.Group(), husks = createHusks(group, { damageSmoke() {} });
    group.add(mesh);
    husks.take({ radius: plan.radius }, mesh);
    assert.equal(beacon.visible, false, `${role}: a dead thing still marked as one to kill`);
    mesh.remove(beacon);
    const flat = new THREE.Box3().setFromObject(mesh).max.y; // (its corners as they are stored, its head level)
    if (role === 'spitter') assert.ok(top > flat + 0.5, `its head is up: ${top.toFixed(2)} high, ${flat.toFixed(2)} with it level`);
  }
});
