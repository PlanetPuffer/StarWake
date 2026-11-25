// Manoeuvring thrusters (docs/superpowers/specs/2026-11-27-thrusters-design.md): where a plan's jets sit, which fire
// for what the flight does, and the pool that draws them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { BIG_RADIUS } from '../src/gen/thrusters.js';

const SEEDS = Array.from({ length: 12 }, (_, i) => i);
const near = (a, b) => Math.abs(a - b) < 1e-9;
/** The jets of `plan` exhausting along `dir`, with `where` true of their position. */
const jets = (plan, dir, where = () => true) =>
  plan.thrusters.map((t, k) => ({ ...t, k })).filter((t) => t.dir.every((v, i) => near(v, dir[i])) && where(t.at));

test('every design with engines plans thrusters, those without plan none, and the same plan always gets the same jets', () => {
  for (const role of Object.keys(ROLE_RADIUS)) {
    for (const seed of SEEDS) {
      const plan = planShip(createRng(seed), role), at = `${role} (${plan.design}) seed ${seed}`;
      const want = plan.engines.length === 0 ? 0 : plan.radius >= BIG_RADIUS ? 10 : 14;
      assert.equal(plan.thrusters.length, want, `${at}: ${plan.thrusters.length} jets`);
      for (const t of plan.thrusters) {
        assert.ok(near(Math.hypot(...t.dir), 1), `${at}: a jet's exhaust is not a unit direction`);
        assert.ok(Math.hypot(...t.at) <= plan.radius * 1.1, `${at}: a jet sits off the ship at ${t.at}`);
        assert.ok(t.size > 0 && t.size < plan.radius * 0.1, `${at}: a jet's size ${t.size}`);
      }
      assert.deepEqual(planShip(createRng(seed), role).thrusters, plan.thrusters, `${at}: planned differently twice`);
    }
  }
});

test("a fighter's jets: a side, top and bottom jet at its nose and its tail, two retros, and a pair on each wingtip", () => {
  for (const seed of SEEDS) {
    const plan = planShip(createRng(seed), 'dart'), fore = (at) => at[2] < 0, aft = (at) => at[2] > 0;
    for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) {
      assert.equal(jets(plan, dir, fore).length >= 1, true, `${plan.design}: no nose jet exhausting ${dir}`);
      assert.equal(jets(plan, dir, aft).length >= 1, true, `${plan.design}: no tail jet exhausting ${dir}`);
    }
    assert.equal(jets(plan, [0, 0, -1]).length, 2, `${plan.design}: retros`);
    const span = Math.max(...plan.thrusters.map((t) => Math.abs(t.at[0])));
    const tips = plan.thrusters.filter((t) => near(Math.abs(t.at[0]), span) && t.dir[0] === 0 && t.dir[2] === 0);
    assert.equal(tips.length, 4, `${plan.design}: wingtip jets`);
  }
});

test('a big ship plans fewer jets: no wingtip set', () => {
  const plan = planShip(createRng(1), 'dreadnought');
  assert.equal(plan.thrusters.length, 10);
  assert.equal(jets(plan, [0, 0, -1]).length, 2, 'retros');
});
