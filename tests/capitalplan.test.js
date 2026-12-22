// The Meridian carrier's plan (see src/gen/capitalplan.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md):
// about 900 long and bulky, a spine through three rings 400 across, hangar slots along the spine a ship can fly into,
// big main batteries with solid barrels and many small point-defence mounts at named mount points.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MERIDIAN, CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { hullOf } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { arena } from './simkit.js';

const hull = hullOf(MERIDIAN);
const gapAt = (p) => Math.min(...hull.solids.map((s) => solidGap(s, p)));
const PLAYER_BUMP = arena().player.radius * 0.8; // the player's ship bumps hulls at 80% of its radius (world COLLIDE_SCALE)

test('the Meridian carrier is 900 long, the Compact\'s, nearly four times the Ironmaw (about 240), its rings 400 across', () => {
  assert.equal(CAPITAL_PLANS.meridian, MERIDIAN);
  assert.equal(MERIDIAN.side, 'compact');
  const length = hull.max.z - hull.min.z;
  assert.ok(Math.abs(length - 900) < 1e-9, `length ${length}`);
  assert.equal(MERIDIAN.length, 900);
  for (const r of MERIDIAN.rings) assert.equal(2 * r.outer, 400);
  assert.ok(hull.max.y - hull.min.y >= 400 && hull.max.x - hull.min.x >= 400, 'its rings make it as tall and wide as two Ironmaws are long');
  assert.ok(hull.solids.length <= 48, `${hull.solids.length} solids`);
});

test('its spine is 160 wide and 100 tall and solid down its length', () => {
  for (let z = -448; z <= 448; z += 2) assert.ok(gapAt(new Vector3(0, 0, z)) <= 0, `the spine at z ${z}`);
  const mid = MERIDIAN.rings[1].z + 120; // a bay section
  assert.ok(gapAt(new Vector3(0, 49, mid)) < 0 && gapAt(new Vector3(0, 51, mid)) > 0, 'its back at 50');
  assert.ok(gapAt(new Vector3(0, -49, mid)) < 0 && gapAt(new Vector3(0, -51, mid)) > 0, 'its belly at -50');
  const block = MERIDIAN.rings[0].z - 60; // the fore block, flank to flank
  assert.ok(gapAt(new Vector3(79, 0, block)) < 0 && gapAt(new Vector3(81, 0, block)) > 0, 'its flank at 80');
});

test('each of its three rings leaves wide gaps round the spine to fly through, above, below and on both sides', () => {
  assert.equal(MERIDIAN.rings.length, 3);
  for (const r of MERIDIAN.rings) {
    const up = (50 + r.inner) / 2, side = (80 + r.inner) / 2;
    for (const p of [[0, up], [0, -up], [side, 0], [-side, 0]]) {
      const at = new Vector3(p[0], p[1], r.z);
      assert.ok(gapAt(at) >= 30, `ring at z ${r.z}: ${p} is clear by ${gapAt(at).toFixed(1)}`);
    }
    assert.ok(gapAt(new Vector3(0, (r.inner + r.outer) / 2, r.z)) < 0, 'the ring itself is solid');
  }
});

test('its eight hangar slots, 40 long, 36 tall and 32 deep, are real openings a player ship flies straight into', () => {
  assert.equal(MERIDIAN.bays.length, 8);
  assert.ok(MERIDIAN.bays.some((b) => b.open[0] > 0) && MERIDIAN.bays.some((b) => b.open[0] < 0), 'on both flanks');
  for (const bay of MERIDIAN.bays) {
    assert.deepEqual(bay.half, [16, 18, 20]);
    const c = new Vector3(...bay.center), open = new Vector3(...bay.open);
    assert.ok(Math.abs(c.x) + bay.half[0] === 80, 'open at the flank');
    for (let d = 0; d <= 80; d += 2) { // from deep inside, out through the opening and well clear
      const at = c.clone().addScaledVector(open, d);
      assert.ok(gapAt(at) > PLAYER_BUMP + 8, `bay at ${bay.center}: ${d} out is clear by ${gapAt(at).toFixed(1)}`);
    }
    assert.ok(gapAt(c.clone().addScaledVector(open, -(bay.half[0] + 4))) < 0, 'its back wall is solid');
  }
});

test('its engines sit at its stern, its nose is round, not a wedge', () => {
  assert.equal(MERIDIAN.engines.length, 3);
  for (const e of MERIDIAN.engines) assert.ok(Math.abs(e.pos[2] - hull.max.z) < 1e-9);
  assert.ok(MERIDIAN.solids.some((s) => s.part === 'prow' && s.type === 'cylinder'));
});

test('its main batteries are named mounts, each a solid turret with solid barrels far longer than any boss gun', () => {
  const mains = MERIDIAN.mounts.filter((m) => m.kind === 'main');
  assert.ok(mains.length >= 5, `${mains.length} main batteries`);
  assert.ok(mains.some((m) => m.name.includes('ring')) && mains.some((m) => !m.name.includes('ring')), 'on the spine and on the rings');
  for (const m of mains) {
    const turret = MERIDIAN.solids.find((s) => s.mount === m.name && s.part === 'turret');
    const barrels = MERIDIAN.solids.find((s) => s.mount === m.name && s.part === 'barrels');
    assert.ok(turret && barrels, `${m.name} has its turret and barrels as solids`);
    assert.ok(m.size >= 14, `${m.name}'s housing is ${m.size} round`);
    assert.ok(2 * barrels.half[2] >= 60, `${m.name}'s barrels are ${2 * barrels.half[2]} long`);
    const up = new Vector3(...m.up), aim = new Vector3(...m.aim);
    assert.ok(Math.abs(up.length() - 1) < 1e-9 && Math.abs(aim.length() - 1) < 1e-9 && Math.abs(up.dot(aim)) < 1e-9);
    const base = new Vector3(...m.pos).addScaledVector(up, -1);
    assert.ok(gapAt(base) < 0, `${m.name} stands on the hull`);
  }
});

test('its point-defence mounts are eighteen, small beside its mains, named, and sit on the hull\'s surface', () => {
  const pds = MERIDIAN.mounts.filter((m) => m.kind === 'pd');
  assert.equal(pds.length, 18, `${pds.length} point-defence mounts`);
  for (const m of pds) {
    assert.ok(m.size <= 7.2, `${m.name} is ${m.size} round`);
    const at = new Vector3(...m.pos);
    assert.ok(Math.abs(gapAt(at)) < 1, `${m.name} at ${m.pos} is ${gapAt(at).toFixed(2)} off the hull`);
  }
  const names = MERIDIAN.mounts.map((m) => m.name);
  assert.equal(new Set(names).size, names.length, 'every mount name unique');
});
