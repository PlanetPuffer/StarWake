// A boss's parts, planned outside the sim: the same parts, plans and mounts the sim pins on. And a hull of turned boxes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { hullGap, hullOf, shipHit, solidContact } from '../src/sim/boss.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createRng } from '../src/core/rng.js';
import { TURRET_SHARE, planShip } from '../src/gen/shipplan.js';
import { arena } from './simkit.js';

const BOSSES = ['carrier', 'dreadnought', 'arsenal', 'leviathan', 'stormfort', 'ovarch', 'maelstrom', 'prism'];

test('the parts are the ones the sim pins on, with their plans and mounts', () => {
  for (const role of BOSSES) for (let seed = 0; seed < 5; seed++) {
    const sim = arena({}, {}, seed);
    const boss = sim.spawnBoss(new Vector3(0, 0, -600), role);
    const parts = bossParts(boss.plan, boss.look);
    const at = `${role} seed ${seed}`;
    assert.deepEqual(parts.map((p) => p.role), boss.parts.map((p) => p.role), at);
    parts.forEach((p, i) => {
      const real = boss.parts[i], m = real.mount;
      assert.deepEqual(p.plan, real.plan, `${at}: part ${i}'s plan`);
      assert.equal(p.mount.kind, m.kind, at);
      assert.equal(p.mount.dist ?? 0, m.dist, at);
      assert.deepEqual(p.mount.pos ?? [0, 0, 0], m.offset.toArray(), at);
      assert.deepEqual(p.mount.normal ?? [0, 0, -1], m.normal.toArray(), at);
      assert.equal(p.mount.on ?? null, m.on ? boss.parts.indexOf(m.on) : null, at);
      assert.equal(p.mount.under ?? null, m.under ? boss.parts.indexOf(m.under) : null, at);
    });
  }
});

test("a carrier's turrets are planned at the share of its radius they stood at before it grew", () => {
  assert.equal(TURRET_SHARE, 0.0625); // 2.6 of a 41.5 carrier
  for (let seed = 0; seed < 10; seed++) {
    const host = planShip(createRng(seed), 'carrier'), turrets = bossParts(host, seed).filter((p) => p.role === 'turret');
    assert.equal(turrets.length, 4);
    for (const t of turrets) assert.ok(Math.abs(t.plan.radius - TURRET_SHARE * host.radius) < 1e-9, `seed ${seed}: turret ${t.plan.radius}`);
  }
});

/** A ship at the origin, unturned, whose hull is `boxes`. */
const boxed = (boxes) => ({ hull: hullOf({ boxes }), radius: 10, flight: { position: new Vector3(), quaternion: new Quaternion() } });

test('a hull box may be turned about the upright axis: it is hit, measured and pushed out along its own axes', () => {
  const ship = boxed([[0, 0, 0, 4, 1, 1, Math.PI / 4]]); // a long box laid along the diagonal x = -z
  const along = new Vector3(-1, 0, 1).normalize().multiplyScalar(3.5); // inside it, near one end
  const across = new Vector3(1, 0, 1).normalize().multiplyScalar(3.5); // outside it, beside its middle
  assert.ok(hullGap(ship, along) < 0, 'inside, along its length');
  assert.ok(hullGap(ship, across) > 2, `outside, across it (${hullGap(ship, across)})`);
  assert.ok(Math.abs(hullGap(ship, new Vector3(1, 0, 1).normalize().multiplyScalar(2)) - 1) < 1e-9, "1 out from its face, which is 1 out across it");
  assert.notEqual(shipHit(ship, along.clone().setY(5), along.clone().setY(-5), 0, 1), null, 'a shot down through one end hits');
  assert.equal(shipHit(ship, across.clone().setY(5), across.clone().setY(-5), 0, 1), null, 'one beside it misses');
  const n = new Vector3();
  solidContact(ship, ship.hull.solids[0], new Vector3(1, 0, 1).normalize().multiplyScalar(0.9), n);
  assert.ok(n.distanceTo(new Vector3(1, 0, 1).normalize()) < 1e-9, `out through its own face: ${n.toArray()}`);
});

test('a box with no turn is as before', () => {
  const ship = boxed([[0, 0, 0, 4, 1, 1]]);
  assert.ok(Math.abs(hullGap(ship, new Vector3(0, 0, 2)) - 1) < 1e-9);
  assert.ok(hullGap(ship, new Vector3(3.5, 0, 0)) < 0);
});
