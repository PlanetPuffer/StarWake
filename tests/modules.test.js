// Shields and modules: their numbers, the module runtime, and what they do in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shieldFor } from '../src/sim/modules.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf } from '../src/sim/flight.js';
import { arena, controls, dartAhead, respawn, run } from './simkit.js';

// --- Shields ---------------------------------------------------------------

test("the standard shield at level 1 is today's shield at default tuning", () => {
  assert.deepEqual(shieldFor({ id: 'standard', level: 1 }, TUNING_DEFAULTS), { capacity: 100, regenDelay: 3, regenRate: 25, novaRadius: 0, novaDamage: 0 });
});

test("every shield keeps the spec's proportions and follows the sliders", () => {
  const bulwark = shieldFor({ id: 'bulwark', level: 5 }, TUNING_DEFAULTS);
  assert.deepEqual([bulwark.capacity, bulwark.regenRate, bulwark.regenDelay], [280, 25, 5]);
  const literal = shieldFor({ id: 'rapid', level: 1 }, { ...TUNING_DEFAULTS, playerShield: 50, shieldRegen: 15 });
  assert.deepEqual([literal.capacity, literal.regenRate, literal.regenDelay], [35, 25, 1.2], 'at 50 and 15 the table reads literally');
  const nova = shieldFor({ id: 'nova', level: 5 }, TUNING_DEFAULTS);
  assert.deepEqual([nova.capacity, nova.novaRadius, nova.novaDamage, nova.regenDelay], [140, 40, 80, 3]);
});

test('the player arms the equipped shield at launch and respawn', () => {
  const sim = arena({ shield: { id: 'bulwark', level: 1 } });
  const d = sim.player.dmg;
  assert.deepEqual([d.shield, d.shieldMax, d.regenDelay, d.regenRate, d.hullMax], [180, 180, 5, 1000 / 60, 100]);
  sim.setLoadout(mergeLoadout({ shield: { id: 'rapid', level: 1 } }));
  respawn(sim);
  const r = sim.player.dmg;
  assert.deepEqual([r.shield, r.shieldMax, r.regenDelay], [70, 70, 1.2]);
  sim.setLoadout(mergeLoadout({ shield: { id: 'nova', level: 2 } }));
  sim.rearm();
  assert.equal(sim.player.dmg.shieldMax, 2 * (45 + (70 - 45) / 4), 'rearm arms the shield too');
});

test('a nova shield that breaks blasts nearby enemies', () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  const near = dartAhead(sim, 20), far = dartAhead(sim, 0, 60);
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  // One enemy bolt for a little more than the shield's 90.
  sim.projectiles.spawn({ pos: p.position.clone().addScaledVector(fwd, -12), vel: fwd.clone().multiplyScalar(300), damage: 95, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, 0.2, () => controls(sim));
  const nova = ev.filter((e) => e.type === 'burst' && e.kind === 'nova');
  assert.equal(nova.length, 1);
  assert.equal(nova[0].radius, 40);
  const lost = 1000 - near.dmg.hull;
  assert.ok(lost >= 20 && lost <= 40, `the near dart lost ${lost}`);
  assert.equal(far.dmg.hull, 1000, 'outside the shockwave');
  assert.ok(sim.player.alive);
});

test('a nova lets out one shockwave, then none until the shield is full again', () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  const d = sim.player.dmg;
  const hitFor = (damage) => {
    const p = sim.player.flight;
    const fwd = forwardOf(p.quaternion, new Vector3());
    sim.projectiles.spawn({ pos: p.position.clone().addScaledVector(fwd, -12), vel: fwd.clone().multiplyScalar(300), damage, owner: 'enemy', life: 1, radius: 0.6 });
    const ev = run(sim, 0.2, () => controls(sim));
    assert.ok(ev.some((e) => e.type === 'playerHit'));
    return ev.filter((e) => e.type === 'burst' && e.kind === 'nova').length;
  };
  assert.equal(hitFor(d.shield + 1), 1, 'the full shield breaks: a shockwave');
  d.hull = d.hullMax;
  d.shield = 5; // a sliver regrown since
  assert.equal(hitFor(6), 0, 'breaking a sliver is not another shockwave');
  d.hull = d.hullMax;
  d.shield = d.shieldMax;
  run(sim, 1 / 60, () => controls(sim));
  assert.equal(hitFor(d.shield + 1), 1, 'full again: armed again');
});
