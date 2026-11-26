// A boss's parts, planned outside the sim: the same parts, plans and mounts the sim pins on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { bossParts } from '../src/sim/bossparts.js';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, TURRET_SHARE, planShip } from '../src/gen/shipplan.js';
import { arena } from './simkit.js';

const BOSSES = ['carrier', 'dreadnought', 'leviathan', 'ringfort', 'ovarch', 'maelstrom', 'prism'];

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

test("a carrier's and a dreadnought's turrets are planned at the share of their host's radius they stood at before it grew; a ringfort's keep their own", () => {
  assert.deepEqual(TURRET_SHARE, { carrier: 0.0625, dreadnought: 0.055 }); // 2.6 of a 41.5 carrier, of a 47 dreadnought
  for (let seed = 0; seed < 10; seed++) {
    for (const role of ['carrier', 'dreadnought']) {
      const host = planShip(createRng(seed), role), turrets = bossParts(host, seed).filter((p) => p.role === 'turret');
      assert.equal(turrets.length, 4, role);
      for (const t of turrets) assert.ok(Math.abs(t.plan.radius - TURRET_SHARE[role] * host.radius) < 1e-9, `${role} seed ${seed}: turret ${t.plan.radius}`);
    }
    const fort = planShip(createRng(seed), 'ringfort'), [lo, hi] = ROLE_RADIUS.turret;
    for (const t of bossParts(fort, seed).filter((p) => p.role === 'turret')) assert.ok(t.plan.radius >= lo && t.plan.radius <= hi, `ringfort turret ${t.plan.radius}`);
  }
});
