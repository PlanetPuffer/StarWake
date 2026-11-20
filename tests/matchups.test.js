import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, KINDS, classOf, effectOf, kindOf, multiplier, structureClass } from '../src/sim/matchups.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { STRUCTURES } from '../src/gen/sites.js';
import { applyDamage, createDamageable } from '../src/sim/damage.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('every weapon names its kind, and nothing else does', () => {
  const want = {
    pulse: 'energy', lance: 'energy', drone: 'energy', nova: 'energy',
    scatter: 'kinetic', rail: 'kinetic',
    seeker: 'explosive', swarm: 'explosive', flak: 'explosive', mines: 'explosive',
  };
  for (const id of Object.keys(ITEMS)) assert.equal(kindOf(id), want[id] ?? null, id);
  for (const k of Object.values(want)) assert.ok(KINDS.includes(k));
});

test('every role has a class, and every breakable structure', () => {
  const want = {
    light: ['dart', 'strafer', 'sniper', 'minelayer', 'frigate', 'shielder', 'rammer'],
    armoured: ['gunboat', 'carrier', 'dreadnought', 'turret', 'hangar', 'vent'],
    creature: ['leech', 'jelly', 'spore', 'mimic', 'hive', 'leviathan', 'coil', 'node'],
    structure: ['generator', 'flak'],
  };
  const named = Object.values(want).flat();
  assert.deepEqual([...named].sort(), Object.keys(ROLE_STATS).sort(), 'the table covers every role');
  for (const [cls, roles] of Object.entries(want)) for (const role of roles) assert.equal(classOf(role), cls, role);
  for (const c of Object.keys(want)) assert.ok(CLASSES.includes(c));
  assert.deepEqual(Object.fromEntries(Object.keys(STRUCTURES).map((k) => [k, structureClass(k)])),
    { tank: 'structure', pod: 'creature', mast: 'structure', silo: 'structure', wall: null, bunker: null, spire: null });
});

test('the table', () => {
  const rows = {
    energy: [1.5, 1.25, 1, 1, 1],
    kinetic: [0.75, 1, 1.25, 1.5, 1],
    explosive: [1, 0.75, 1.5, 1, 1.5],
  };
  const layers = ['shield', 'light', 'armoured', 'creature', 'structure'];
  for (const [kind, row] of Object.entries(rows)) layers.forEach((l, i) => assert.equal(multiplier(kind, l), row[i], `${kind} vs ${l}`));
  assert.equal(multiplier(null, 'light'), 1);
  assert.equal(multiplier('kinetic', null), 1);
  assert.equal(effectOf(1.5), 'strong');
  assert.equal(effectOf(0.75), 'weak');
  assert.equal(effectOf(1), null);
});

test('the starting loadout meets nothing below ×1 on a required target, a boss or its parts', () => {
  const required = ['generator', 'flak', 'hive', 'carrier', 'dreadnought', 'leviathan', 'turret', 'hangar', 'vent', 'node'];
  for (const kind of [kindOf('pulse'), kindOf('seeker')]) {
    assert.ok(multiplier(kind, 'shield') >= 1, `${kind} vs shield`);
    for (const role of required) assert.ok(multiplier(kind, classOf(role)) >= 1, `${kind} vs ${role}`);
  }
});

test('a hit that breaks a shield carries its raw remainder into the hull at the hull\'s multiplier', () => {
  const d = createDamageable({ hull: 100, shield: 10 });
  const r = applyDamage(d, 40, { shield: 0.75, hull: 1.25 });
  close(r.shieldDamage, 10);
  close(r.hullDamage, (40 - 10 / 0.75) * 1.25);
  close(d.hull, 100 - (40 - 10 / 0.75) * 1.25);
  assert.equal(r.shieldBroken, true);
});

test('a hit that stops in the shield scales by the shield entry only', () => {
  const d = createDamageable({ hull: 100, shield: 50 });
  const r = applyDamage(d, 20, { shield: 1.5, hull: 0.75 });
  close(r.shieldDamage, 30);
  assert.equal(r.hullDamage, 0);
});

test('a hit the shield soaks whole leaves the hull exactly as it was', () => {
  for (const [amount, m] of [[0.0137, 0.75], [0.3699, 0.75], [0.0274, 1.5]]) {
    const d = createDamageable({ hull: 100, shield: 50 });
    const r = applyDamage(d, amount, { shield: m, hull: 1.25 });
    assert.equal(r.hullDamage, 0, `${amount} at ×${m}`);
    assert.equal(d.hull, 100);
  }
});

test('without multipliers applyDamage deals what it did', () => {
  const d = createDamageable({ hull: 100, shield: 10 });
  const r = applyDamage(d, 40);
  assert.deepEqual(r, { shieldDamage: 10, hullDamage: 30, destroyed: false, shieldBroken: true });
  const e = createDamageable({ hull: 20 });
  assert.equal(applyDamage(e, 30, { shield: 1, hull: 1.5 }).hullDamage, 20, 'capped at the hull left');
  assert.equal(e.dead, true);
});
