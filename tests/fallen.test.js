// The big ships a fleet battle leaves burning where they fell (see src/render/fallen.js and the fleet war design, §3):
// scenery, the last twelve of them, nothing solid; everywhere else a wreck is as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { MAX_FALLEN } = await import('../src/render/fallen.js');
const { HULK_FADE } = await import('../src/sim/wreck.js');
const { DT, arena, controls } = await import('./simkit.js');
const { battleSector, capitalsOf, fly, launched } = await import('./battlekit.js');

const named = (root, name) => { const out = []; root.traverse((o) => { if (o.name === name && o.visible) out.push(o); }); return out; };

/** A battle some seconds in, drawn, nobody left in it but the capitals; `draw(s)` that long drawn, the sim still. */
function drawn() {
  const sim = battleSector({ seed: 3, side: 'compact', rival: 'hegemony' });
  launched(sim);
  fly(sim, 5);
  const root = new Group(), actors = createActors(sim, root);
  let time = 0;
  const draw = (s) => { for (let t = 0; t < s; t += 1 / 30) actors.sync(1 / 30, 1, (time += 1 / 30)); };
  draw(0.1);
  return { sim, root, actors, draw };
}
/** A rival `role` at `pos`, drawn, then destroyed and drawn again. */
function fell({ sim, draw }, role, pos) {
  const e = sim.spawnEnemy(role, pos);
  draw(1 / 30);
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new Vector3(0, 0, 1), damage: 1e7, owner: 'player', life: 1, radius: 5 });
  for (let i = 0; i < 6 && e.alive; i++) sim.step(DT, controls(sim));
  assert.ok(!e.alive, `the ${role} is down`);
  draw(1 / 30);
  return e;
}

test('a gunboat or a frigate down in a fleet battle burns on where it fell, solid to nothing; a dart leaves nothing', () => {
  const b = drawn(), { sim, root, draw } = b;
  fell(b, 'dart', new Vector3(0, 900, 300));
  assert.equal(named(root, 'fallen').length, 0);
  const at = new Vector3(200, 900, 300);
  fell(b, 'gunboat', at);
  fell(b, 'frigate', at.clone().add(new Vector3(200, 0, 0)));
  const fallen = named(root, 'fallen');
  assert.equal(fallen.length, 2);
  assert.ok(fallen[0].position.distanceTo(at) < 40);
  assert.equal(sim.wreckHulks.length, 0, 'the sim keeps no hulk of them');
  draw(60);
  assert.equal(named(root, 'fallen').length, 2, 'a minute on');
});

test('the last twelve stay: the oldest shrinks away as another falls', () => {
  const b = drawn(), { root, draw } = b;
  for (let i = 0; i <= MAX_FALLEN; i++) fell(b, 'gunboat', new Vector3(-600 + 100 * i, 900, 300));
  const first = named(root, 'fallen')[0];
  assert.equal(named(root, 'fallen').length, MAX_FALLEN + 1);
  draw(HULK_FADE / 2);
  assert.ok(first.scale.x < 0.7 && first.scale.x > 0.2);
  draw(HULK_FADE);
  assert.equal(named(root, 'fallen').length, MAX_FALLEN);
  assert.ok(!named(root, 'fallen').includes(first));
});

test('one a capital flies into goes; one your Wake raises goes with it', () => {
  const b = drawn(), { sim, root, actors, draw } = b;
  fell(b, 'gunboat', new Vector3(0, 900, 300));
  const e = fell(b, 'gunboat', new Vector3(300, 900, 300));
  const { ours } = capitalsOf(sim);
  named(root, 'fallen')[0].position.copy(ours.flight.position);
  draw(HULK_FADE + 0.3);
  assert.equal(named(root, 'fallen').length, 1);
  const drain = sim.drainEvents;
  sim.drainEvents = () => [...drain.call(sim), { type: 'wreckRaised', id: 9999, of: e.id, pos: e.flight.position.clone() }];
  draw(1 / 30);
  assert.equal(named(root, 'fallen').length, 0);
  actors.dispose();
});

test('out of a fleet battle a wreck is as it was: hulks in the sim, nothing left burning', () => {
  const sim = arena(), root = new Group(), actors = createActors(sim, root);
  const e = sim.spawnEnemy('frigate', new Vector3(0, 0, -400));
  actors.sync(DT, 1, 0);
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new Vector3(0, 0, 1), damage: 1e7, owner: 'player', life: 1, radius: 5 });
  for (let i = 0; i < 6 && e.alive; i++) sim.step(DT, controls(sim));
  actors.sync(DT, 1, DT);
  assert.ok(!e.alive);
  assert.equal(named(root, 'fallen').length, 0);
  assert.ok(sim.wreckHulks.length > 0);
  actors.dispose();
});
