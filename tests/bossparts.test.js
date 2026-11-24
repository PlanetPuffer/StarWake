// A boss's parts, planned outside the sim: the same parts, plans and mounts the sim pins on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { bossParts } from '../src/sim/bossparts.js';
import { arena } from './simkit.js';

const BOSSES = ['carrier', 'dreadnought', 'leviathan', 'ringfort', 'ovarch'];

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
