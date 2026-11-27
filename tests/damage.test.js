import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDamageable, applyDamage, stepDamageable } from '../src/sim/damage.js';

const DT = 1 / 60;
const wait = (d, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) stepDamageable(d, DT); };

test('shields absorb first and overflow reaches the hull', () => {
  const d = createDamageable({ hull: 100, shield: 10 });
  const r = applyDamage(d, 25);
  assert.equal(d.shield, 0);
  assert.equal(d.hull, 85);
  assert.deepEqual(r, { shieldDamage: 10, fleshDamage: 0, hullDamage: 15, destroyed: false, shieldBroken: true });
});

test('destroyed is reported once and a dead target ignores damage', () => {
  const d = createDamageable({ hull: 20 });
  assert.equal(applyDamage(d, 30).destroyed, true);
  assert.equal(d.dead, true);
  const again = applyDamage(d, 10);
  assert.equal(again.destroyed, false);
  assert.equal(again.hullDamage, 0);
});

test('a hit restarts a shorter wait but never shortens a longer hold (an EMP holds shields past its stun)', () => {
  const d = createDamageable({ hull: 100, shield: 50, regenDelay: 3, regenRate: 25 });
  d.shield = 0;
  d.regenTimer = 7;
  applyDamage(d, 5);
  assert.equal(d.regenTimer, 7);
  d.regenTimer = 1;
  applyDamage(d, 5);
  assert.equal(d.regenTimer, 3);
});

test('shields wait regenDelay, then regen at regenRate up to max', () => {
  const d = createDamageable({ hull: 100, shield: 50, regenDelay: 3, regenRate: 25 });
  applyDamage(d, 30);
  wait(d, 2.9);
  assert.equal(d.shield, 20);
  wait(d, 1.0);
  assert.ok(Math.abs(d.shield - (20 + 25 * 0.9)) <= 0.5, `shield ${d.shield}`);
  wait(d, 10);
  assert.equal(d.shield, 50);
});

test('damage resets the regen timer', () => {
  const d = createDamageable({ hull: 100, shield: 50, regenDelay: 3 });
  applyDamage(d, 30);
  wait(d, 2.5);
  applyDamage(d, 1);
  wait(d, 2.9);
  assert.equal(d.shield, 19);
});
