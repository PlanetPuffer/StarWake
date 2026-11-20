import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, SECONDARY_IDS, statsFor } from '../src/sim/arsenal.js';

// The spec's tables (docs/superpowers/specs/2026-11-19-arsenal-design.md), level 1 then level 5.
const SPEC = {
  seeker: [{ lockTime: 0.8, damage: 45, charges: 2, recharge: 5 }, { lockTime: 0.4, damage: 90, charges: 4, recharge: 3 }],
  swarm: [{ targets: 3, damage: 12, charges: 1, recharge: 9, cone: 30, paintInterval: 0.25, perTarget: 2 }, { targets: 6, damage: 20, charges: 2, recharge: 6 }],
  lance: [{ chargeTime: 1.2, damage: 120, charges: 1, recharge: 10 }, { chargeTime: 0.7, damage: 220, charges: 1, recharge: 6 }],
  flak: [{ damage: 30, blast: 30, fuse: 12, charges: 4, recharge: 2.5, range: 400 }, { damage: 55, charges: 6, recharge: 1.5 }],
  mines: [{ damage: 60, blast: 25, fuse: 18, armTime: 0.5, mineLife: 30, maxLive: 6, charges: 3, recharge: 4 }, { damage: 110, charges: 5, recharge: 2.5 }],
  emp: [{ radius: 150, stun: 2, charges: 1, recharge: 18 }, { radius: 250, stun: 4, charges: 1, recharge: 11 }],
};

test("every secondary's level 1 and level 5 stats match the spec", () => {
  assert.deepEqual([...SECONDARY_IDS].sort(), Object.keys(SPEC).sort());
  for (const [id, [l1, l5]] of Object.entries(SPEC)) {
    const a = statsFor(id, 1), b = statsFor(id, 5);
    for (const [k, v] of Object.entries(l1)) assert.equal(a[k], v, `${id} level 1 ${k}`);
    for (const [k, v] of Object.entries(l5)) assert.equal(b[k], v, `${id} level 5 ${k}`);
  }
});

test('levels in between move monotonically from level 1 to level 5', () => {
  for (const id of SECONDARY_IDS) {
    for (const k of Object.keys(ITEMS[id].l1)) {
      const vals = [1, 2, 3, 4, 5].map((lv) => statsFor(id, lv)[k]);
      const up = vals[4] >= vals[0];
      for (let i = 1; i < 5; i++) assert.ok(up ? vals[i] >= vals[i - 1] : vals[i] <= vals[i - 1], `${id} ${k}: ${vals}`);
    }
  }
});

test('counts are whole numbers at every level', () => {
  for (const id of SECONDARY_IDS) {
    for (let lv = 1; lv <= 5; lv++) {
      const s = statsFor(id, lv);
      for (const k of ['charges', 'targets', 'perTarget', 'maxLive']) if (k in s) assert.ok(Number.isInteger(s[k]), `${id} ${k} at ${lv}`);
    }
  }
});

test('statsFor clamps the level and rejects an unknown id', () => {
  assert.deepEqual(statsFor('seeker', 9), statsFor('seeker', 5));
  assert.deepEqual(statsFor('seeker', 0), statsFor('seeker', 1));
  assert.deepEqual(statsFor('seeker', 'x'), statsFor('seeker', 1));
  assert.throws(() => statsFor('railgun', 1), /unknown item/);
});
