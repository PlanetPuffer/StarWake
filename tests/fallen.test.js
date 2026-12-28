// The big ships a fleet battle leaves burning where they fell (see src/render/fallen.js and the fleet war design, §3):
// scenery, the last twelve of them, nothing solid; everywhere else a wreck is as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANDINGS } from '../src/gen/baseplan.js';
import { Box3, BoxGeometry, BufferAttribute, Group, Quaternion, Vector3 } from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { buildSlices, pending, wantRaiders } = await import('../src/render/kitbuild.js');
const { MAX_FALLEN, createFallen } = await import('../src/render/fallen.js');
const { forwardOf } = await import('../src/sim/flight.js');
const { HULK_FADE } = await import('../src/sim/wreck.js');
const { DT, arena, controls } = await import('./simkit.js');
const { baseSim } = await import('./basefightkit.js');
const { battleSector, capitalsOf, fly, launched } = await import('./battlekit.js');

const named = (root, name) => { const out = []; root.traverse((o) => { if (o.name === name && o.visible) out.push(o); }); return out; };

/** A battle some seconds in, drawn, nobody left in it but the capitals; `draw(s)` that long drawn, the sim still. */
function drawn() {
  const sim = battleSector({ seed: 3, side: 'compact', rival: 'hegemony' });
  launched(sim);
  fly(sim, 5);
  wantRaiders(['dart', 'frigate', 'gunboat'].map((role) => ({ role })), sim.raiders); // built, as they are in the jump
  while (pending() > 0) buildSlices(100);
  const root = new Group(), actors = createActors(sim, root);
  let time = 0;
  const draw = (s) => { for (let t = 0; t < s; t += 1 / 30) actors.sync(1 / 30, 1, (time += 1 / 30)); };
  draw(0.1);
  return { sim, root, actors, draw };
}
/** A rival `role` at `pos`, flying nose on at `speed` if given, drawn, then destroyed and drawn again. */
function fell({ sim, draw }, role, pos, speed = 0) {
  const e = sim.spawnEnemy(role, pos);
  if (speed) forwardOf(e.flight.quaternion, e.flight.velocity).multiplyScalar(speed);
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

test('it burns with flames and smoke of its own, one draw for all, whatever the effects have room for; the bigger the ship the more, and on Low the trails are shorter', () => {
  const b = drawn(), { sim, root, actors, draw } = b;
  const fire = () => root.getObjectByName('wreckfire'), g = () => fire().geometry;
  /** What burns now: each instance's kind (0 a flame, 1 a trail) and how long it is. */
  const burning = () => Array.from({ length: g().instanceCount }, (_, i) => ({ kind: g().attributes.iLook.getY(i), long: new Vector3().fromBufferAttribute(g().attributes.iWay, i).length() }));
  assert.equal(fire().visible, false, 'nothing yet');
  actors.effects.room = () => false;
  fell(b, 'frigate', new Vector3(200, 900, 300));
  draw(8);
  const small = burning();
  assert.ok(small.filter((p) => p.kind === 0).length >= 8 && small.some((p) => p.kind === 1));
  const long = Math.max(...small.map((p) => p.long));
  assert.ok(long > 100, `its smoke ${long.toFixed(0)} long`);
  actors.sync(1 / 30, 1, 0, 'low');
  const low = Math.max(...burning().map((p) => p.long));
  assert.ok(low > 60 && low < 0.8 * long, `${low.toFixed(0)} on Low`);
  fell(b, 'gunboat', new Vector3(-200, 900, 300)); // the bigger of the two (see gen/shipplan.js ROLE_RADIUS)
  draw(8);
  const more = burning();
  assert.ok(more.length - small.length > small.length, `${small.length}, then ${more.length - small.length} more`);
  let count = 0;
  root.traverse((o) => { if (o.name === 'wreckfire') count++; });
  assert.equal(count, 1);
  for (const w of named(root, 'fallen')) assert.ok(w.geometry.attributes.heat.array.some((h) => h > 0.9), 'its plate lit by its fire');
  assert.ok([...g().attributes.iAt.array].every(Number.isFinite));
  sim.drainEvents();
});

test('it comes to rest across the way it flew and stays so, never nose on, so its fire does not pass for an engine\'s', () => {
  const b = drawn(), { root, draw } = b;
  const ways = Array.from({ length: 6 }, (_, i) => fell(b, i % 2 ? 'gunboat' : 'frigate', new Vector3(200 * i, 900, 300), 60).flight.quaternion.clone());
  const fallen = named(root, 'fallen');
  assert.equal(fallen.length, 6);
  for (let t = 0; t < 4; t++) {
    draw(t ? 40 : 8);
    for (const [i, m] of fallen.entries()) {
      const off = forwardOf(m.quaternion, new Vector3()).angleTo(forwardOf(ways[i], new Vector3()));
      assert.ok(off > 0.9 && off < 2.2, `${off.toFixed(2)} rad off the way it flew, ${8 + 40 * t} s on`);
    }
  }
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

test('one a capital flies into goes; one your Raise raises goes with it', () => {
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

test("an attacker's vehicle is left burning where it was shot, down on the ground, and is gone before the next squad comes by; its models were built ahead", () => {
  for (const [side, by] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    const sim = baseSim({ side, by, quiet: true }), root = new Group(), actors = createActors(sim, root);
    let time = 0;
    const draw = (s) => { for (let t = 0; t < s; t += 1 / 30) actors.sync(1 / 30, 1, (time += 1 / 30)); };
    draw(1 / 30);
    while (pending() > 0) buildSlices(100);
    sim.baseFight.driven.setDown('east', LANDINGS[0]);
    draw(1 / 30);
    assert.equal(pending(), 0, 'nothing is built as they come');
    for (const { ship } of [...sim.baseFight.vehicles]) {
      const were = named(root, 'fallen').length;
      sim.projectiles.spawn({ pos: ship.flight.position.clone(), vel: new Vector3(0, 0, 1), damage: 1e7, owner: 'player', life: 1, radius: 3 });
      for (let i = 0; i < 6 && ship.alive; i++) sim.step(DT, controls(sim));
      draw(1);
      const all = named(root, 'fallen'), wreck = all.at(-1), low = new Box3().setFromObject(wreck).min.y, p = ship.flight.position;
      assert.equal(all.length, were + 1, ship.plan.design);
      assert.ok(Math.hypot(wreck.position.x - p.x, wreck.position.z - p.z) < 1, 'where it stood');
      assert.ok(Math.abs(low - sim.terrain.surfaceAt(p.x, p.z)) < 1, `${ship.plan.design}: ${low - sim.terrain.surfaceAt(p.x, p.z)} off the ground`);
    }
    draw(60);
    assert.equal(named(root, 'fallen').length, 0);
    actors.dispose?.();
  }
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

test("a command crawler's wreck stays to the end, past the time of a vehicle's and past those that fall after it", () => {
  const group = new Group(), fallen = createFallen(group, new Vector3(0, 1, 0)), quaternion = new Quaternion(), velocity = new Vector3();
  const lies = (id, lasting) => {
    const geometry = new BoxGeometry(4, 4, 4).toNonIndexed();
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3));
    fallen.add(id, [{ geometry, center: new Vector3(), reach: 4 }], { quaternion, velocity, lies: 2, stays: true, cells: [], ...(lasting && { lasting }) }, new Vector3(id * 50, 2, 0), 10);
  };
  const on = (s) => { for (let t = 0; t < s; t += 0.1) fallen.update(0.1, [], 'high', () => 0); };
  lies(1, true);
  for (let id = 2; id <= MAX_FALLEN + 3; id++) lies(id, false);
  on(3);
  assert.equal(fallen.count, MAX_FALLEN);
  on(60);
  assert.equal(fallen.count, 1, 'it alone');
  fallen.dispose();
});
