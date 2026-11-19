import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUNING_DEFAULTS, mergeTuning } from '../src/sim/tuning.js';
import { sliderSpec, TUNING_GROUPS } from '../src/ui/tuning.js';
import { MAX_ENEMIES } from '../src/sim/world.js';

const numericKeys = Object.keys(TUNING_DEFAULTS).filter((k) => typeof TUNING_DEFAULTS[k] === 'number');

test('nothing saved gives a mutable copy of the defaults', () => {
  const t = mergeTuning(null);
  assert.deepEqual(t, { ...TUNING_DEFAULTS });
  t.maxSpeed = 1;
  assert.equal(TUNING_DEFAULTS.maxSpeed, 60);
});

test('saved values override defaults only when the key is known and the type matches', () => {
  const t = mergeTuning({ maxSpeed: 90, invertY: true, fireRate: 'fast', boltLife: null, bogus: 3 });
  assert.equal(t.maxSpeed, 90);
  assert.equal(t.invertY, true);
  assert.equal(t.fireRate, TUNING_DEFAULTS.fireRate);
  assert.equal(t.boltLife, TUNING_DEFAULTS.boltLife);
  assert.equal('bogus' in t, false);
});

test('non-finite or non-positive saved numbers are ignored', () => {
  const t = mergeTuning({ maxSpeed: Number.NaN, fireRate: 0, accel: -5, enemySpread: 0 });
  assert.equal(t.maxSpeed, TUNING_DEFAULTS.maxSpeed);
  assert.equal(t.fireRate, TUNING_DEFAULTS.fireRate);
  assert.equal(t.accel, TUNING_DEFAULTS.accel);
  assert.equal(t.enemySpread, 0, 'spread may legitimately be zero');
});

test('every numeric tuning key gets a slider whose range holds its default', () => {
  for (const key of numericKeys) {
    const s = sliderSpec(key, TUNING_DEFAULTS[key]);
    assert.ok(s.step > 0, key);
    assert.ok(s.min <= TUNING_DEFAULTS[key] && TUNING_DEFAULTS[key] <= s.max, key);
  }
});

test('sliders cannot reach zero where zero would break the game', () => {
  for (const key of ['fireRate', 'maxSpeed', 'boltLife', 'playerHull', 'boostMax']) {
    assert.ok(sliderSpec(key, TUNING_DEFAULTS[key]).min > 0, key);
  }
  assert.equal(sliderSpec('enemySpread', 4).min, 0);
  assert.equal(sliderSpec('aimAssist', TUNING_DEFAULTS.aimAssist).min, 0, 'aim assist can be turned off');
  assert.ok(sliderSpec('mouseSensitivity', TUNING_DEFAULTS.mouseSensitivity).min > 0);
});

test('aim settings default to 0.1°/px, a 2.5° assist cone and a 1.8 rad/s unlocked steer rate', () => {
  assert.equal(TUNING_DEFAULTS.mouseSensitivity, 0.1);
  assert.equal(TUNING_DEFAULTS.aimAssist, 2.5);
  assert.equal(TUNING_DEFAULTS.cursorSteerRate, 1.8);
  assert.equal(mergeTuning({ cursorSteerRate: 3 }).cursorSteerRate, 3);
  assert.equal(mergeTuning({ cursorSteerRate: 0 }).cursorSteerRate, 1.8, 'a zero steer rate would freeze unlocked steering');
  assert.equal(mergeTuning({ aimAssist: 0 }).aimAssist, 0);
});

test('the enemy count slider stops at the enemy cap in whole ships', () => {
  const s = sliderSpec('sandboxEnemies', TUNING_DEFAULTS.sandboxEnemies);
  assert.deepEqual([s.min, s.max, s.step], [0, MAX_ENEMIES, 1]);
});

test('the panel groups list every numeric key exactly once', () => {
  const listed = TUNING_GROUPS.flatMap(([, keys]) => keys);
  assert.deepEqual([...listed].sort(), [...numericKeys].sort());
});
