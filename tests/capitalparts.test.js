// A capital ship's parts (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §1 and "Built: PR 2"): its
// point-defence mounts become aimed guns, its hangar slots breakable bays, its nozzles engines, and the Meridian
// carrier's rings carry shield emitters; each breaks on its own, on the system bosses use for theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { bossParts, hostsParts } from '../src/sim/bossparts.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { POINTS } from '../src/sim/world.js';

const of = (kind) => MERIDIAN.partMounts.filter((p) => p.kind === kind);

test('every point-defence mount carries a turret, at its spot and facing out of the hull, each in a ring section', () => {
  const pds = MERIDIAN.mounts.filter((m) => m.kind === 'pd'), turrets = of('pdturret');
  assert.equal(turrets.length, pds.length);
  assert.equal(turrets.length, 18);
  for (const m of pds) {
    const t = turrets.find((p) => p.mount === m.name);
    assert.ok(t, m.name);
    assert.deepEqual(t.pos, m.pos);
    assert.deepEqual(t.normal, m.up);
    assert.ok([0, 1, 2].includes(t.section), `${m.name}: section ${t.section}`);
  }
  for (const section of [0, 1, 2]) assert.equal(turrets.filter((t) => t.section === section).length, 6, `section ${section}`);
  assert.equal(MERIDIAN.mounts.filter((m) => m.kind === 'main').every((m) => !MERIDIAN.partMounts.some((p) => p.mount === m.name)), true, 'the main batteries stay the fleet battle\'s');
});

test('every hangar slot has its bay at its back, facing out of its mouth, naming the slot it is', () => {
  const bays = of('bay');
  assert.equal(bays.length, MERIDIAN.bays.length);
  bays.forEach((b, i) => {
    const slot = MERIDIAN.bays[b.bay];
    assert.equal(b.bay, i);
    assert.deepEqual(b.normal, slot.open);
    const back = slot.center[0] - slot.open[0] * slot.half[0];
    assert.equal(b.pos[0], back, 'on the core wall at its back');
    assert.equal(b.pos[2], slot.center[2]);
    assert.ok([0, 1, 2].includes(b.section));
  });
  // The fore bays under ring 1, the middle four between, the aft two under ring 3.
  assert.deepEqual(bays.map((b) => b.section), MERIDIAN.bays.map((s) => (s.center[2] < -135 ? 0 : s.center[2] > 135 ? 2 : 1)));
});

test('its engines sit in its nozzles\' mouths, facing aft; two shield emitters stand on each ring, abeam', () => {
  const engines = of('engine');
  assert.equal(engines.length, MERIDIAN.engines.length);
  engines.forEach((e, i) => {
    assert.deepEqual(e.pos, MERIDIAN.engines[i].pos);
    assert.deepEqual(e.normal, [0, 0, 1]);
  });
  const emitters = of('emitter');
  assert.equal(emitters.length, 6);
  MERIDIAN.rings.forEach((r, k) => {
    const mine = emitters.filter((e) => e.shields === k);
    assert.equal(mine.length, 2, `ring ${k}`);
    for (const e of mine) {
      assert.equal(Math.abs(e.pos[0]), r.outer);
      assert.equal(e.pos[2], r.z);
      assert.deepEqual(e.normal, [Math.sign(e.pos[0]), 0, 0]);
    }
  });
});

test('its parts are planned as a boss\'s are, from its part mounts (its gun mounts stay drawn), each a role with stats and pay', () => {
  assert.equal(hostsParts(MERIDIAN), true);
  const parts = bossParts(MERIDIAN, 7);
  assert.deepEqual(parts.map((p) => p.role), MERIDIAN.partMounts.map((m) => m.kind));
  for (const role of ['pdturret', 'bay', 'engine', 'emitter', 'firenode']) {
    assert.ok(ROLE_STATS[role], role);
    assert.ok(POINTS[role] > 0, role);
  }
  const turrets = parts.filter((p) => p.role === 'pdturret');
  assert.ok(turrets.every((p) => p.plan === turrets[0].plan || p.plan.design === turrets[0].plan.design), 'its turrets share one design');
  assert.ok(turrets[0].plan.radius >= 6.4 && turrets[0].plan.radius <= 7.2, `a turret ${turrets[0].plan.radius} round: half again as big as it was`);
  assert.ok(turrets[0].plan.pivots?.length > 0, 'an aimed gun');
  assert.deepEqual(bossParts(MERIDIAN, 7).map((p) => p.plan.radius), parts.map((p) => p.plan.radius), 'from its look alone');
});
