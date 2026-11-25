// The Ironmaw (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md): its plan and parts, then its fight's rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { pickPalette } from '../src/gen/palettes.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { bossParts } from '../src/sim/bossparts.js';
import { POINTS } from '../src/sim/world.js';

const plans = [1, 2, 3, 4, 5].map((seed) => planShip(createRng(seed), 'ironmaw'));

test('the Ironmaw is the biggest boss: radius 115 to 125, past the ringfort\'s widest', () => {
  assert.deepEqual(ROLE_RADIUS.ironmaw, [115, 125]);
  const biggest = Math.max(...Object.entries(ROLE_RADIUS).filter(([role]) => role !== 'ironmaw').map(([, [, hi]]) => hi));
  assert.ok(ROLE_RADIUS.ironmaw[0] > biggest, `${biggest}`);
  for (const p of plans) assert.ok(p.radius >= 115 && p.radius <= 125, `${p.radius}`);
});

test('its parts: two belly vents, six capacitor banks lighting stern first in turn across the spine, three detaching machines', () => {
  for (const [i, p] of plans.entries()) {
    const parts = bossParts(p, i + 1);
    assert.deepEqual(parts.map((x) => x.role), ['vent', 'vent', 'capacitor', 'capacitor', 'capacitor', 'capacitor', 'capacitor', 'capacitor', 'pulser', 'pulser', 'pulser']);
    const banks = parts.filter((x) => x.role === 'capacitor');
    assert.deepEqual(banks.map((b) => b.mount.order), [0, 1, 2, 3, 4, 5]);
    for (let k = 0; k + 1 < banks.length; k++) {
      assert.ok(Math.sign(banks[k].mount.pos[0]) !== Math.sign(banks[k + 1].mount.pos[0]), 'alternating sides');
      if (k % 2 === 1) assert.ok(banks[k + 1].mount.pos[2] < banks[k].mount.pos[2], 'stern (+z) first');
    }
    for (const v of parts.filter((x) => x.role === 'vent')) assert.ok(v.mount.normal[1] < 0, 'on its belly');
    assert.ok(parts.filter((x) => x.role === 'pulser').every((m) => m.mount.detach === true));
    assert.ok(parts.length + 1 <= 17, 'within the draw cost');
  }
});

test('its plan: hit boxes, and the railgun on a turning mount on its back, its muzzle ahead of the mount', () => {
  for (const p of plans) {
    assert.ok(p.boxes.length > 0);
    assert.equal(p.pivots.length, 1);
    assert.deepEqual(p.pivots[0].guns, [0]);
    assert.equal(p.pivots[0].yaw, null, 'it turns all the way round');
    assert.ok(p.pivots[0].at[1] > 0, 'on its back');
    assert.ok(p.guns[0][2] < p.pivots[0].at[2], 'its muzzle forward of the mount at rest');
    assert.ok(p.parts.some((x) => x.material === 'heat'), 'a furnace that glows');
  }
});

test('its roles\' numbers', () => {
  assert.equal(ROLE_STATS.ironmaw.hull, 2000);
  assert.equal(ROLE_STATS.ironmaw.shield, 200);
  assert.equal(ROLE_STATS.ironmaw.class, 'armoured');
  assert.equal(ROLE_STATS.capacitor.hull, 110);
  assert.equal(ROLE_STATS.capacitor.guard, undefined, 'a bank is no guard');
  assert.equal(ROLE_STATS.pulser.hull, 45);
  assert.equal(ROLE_STATS.pulser.wave.discharge, true);
  assert.equal(ROLE_STATS.pulser.rebuild, 15);
  assert.deepEqual([POINTS.ironmaw, POINTS.capacitor, POINTS.pulser], [4500, 200, 100]);
});

test('its paint is gunmetal and rust whatever its look; its lights a boss\'s', () => {
  const a = pickPalette(createRng(1), 'raider', 'ironmaw'), b = pickPalette(createRng(9), 'raider', 'ironmaw');
  assert.equal(a.body, b.body);
  assert.equal(a.accent, b.accent);
  assert.equal(a.glow, pickPalette(createRng(1), 'raider', 'ovarch').glow);
});
