// The Meridian carrier's plan (see src/gen/capitalplan.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md):
// about 550 long, a spine through three rings, hangar slots along the spine a ship can fly into.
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

test('the Meridian carrier is 550 long, the Compact\'s, over twice the Ironmaw (about 240) and four times the carrier boss', () => {
  assert.equal(CAPITAL_PLANS.meridian, MERIDIAN);
  assert.equal(MERIDIAN.side, 'compact');
  const length = hull.max.z - hull.min.z;
  assert.ok(Math.abs(length - 550) < 1e-9, `length ${length}`);
  assert.equal(MERIDIAN.length, 550);
  assert.ok(length >= 2 * 240 && length >= 4 * 130);
  assert.ok(hull.max.y - hull.min.y >= 200 && hull.max.x - hull.min.x >= 200, 'its rings make it as tall and wide as a boss is long');
  assert.ok(hull.solids.length <= 48, `${hull.solids.length} solids`);
});

test('its spine is solid down its length', () => {
  for (let z = -274; z <= 274; z += 2) assert.ok(gapAt(new Vector3(0, 0, z)) <= 0, `the spine at z ${z}`);
});

test('each of its three rings leaves wide gaps round the spine to fly through, above, below and on both sides', () => {
  assert.equal(MERIDIAN.rings.length, 3);
  for (const r of MERIDIAN.rings) {
    for (const p of [[0, 57], [0, -57], [65, 0], [-65, 0]]) {
      const at = new Vector3(p[0], p[1], r.z);
      assert.ok(gapAt(at) >= 20, `ring at z ${r.z}: ${p} is clear by ${gapAt(at).toFixed(1)}`);
    }
    assert.ok(gapAt(new Vector3(0, (r.inner + r.outer) / 2, r.z)) < 0, 'the ring itself is solid');
  }
});

test('its hangar slots along both flanks are real openings a player ship flies straight into', () => {
  assert.ok(MERIDIAN.bays.length >= 8);
  assert.ok(MERIDIAN.bays.some((b) => b.open[0] > 0) && MERIDIAN.bays.some((b) => b.open[0] < 0), 'on both flanks');
  for (const bay of MERIDIAN.bays) {
    const c = new Vector3(...bay.center), open = new Vector3(...bay.open);
    assert.ok(Math.min(...bay.half) - PLAYER_BUMP >= 12, 'room to fly in');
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
