// The ways out of the Gate's attacks (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks"): each hits whoever
// does nothing about it and misses whoever takes its way out at once, in every stock ship, from every side. The rest of what is asked of
// them is gateattacks.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIRE } from '../src/sim/gateshapes.js';
import { bossGrowth, difficulty } from '../src/sim/run.js';
import { ATTACKS, SHIPS, SIDES, attacked, gate } from './gateways.js';
import { DT } from './simkit.js';

const stageOf = (what) => ATTACKS[what].likes.findIndex((l) => l > 0) + 1;
const far = ({ near, far: most }) => (near + most) / 2;
/** The game's scale of a boss's damage where it is greatest (these fights are at a scale of 1). */
const HARDEST = difficulty(60).damage * bossGrowth(60);

for (const what of Object.keys(ATTACKS)) {
  test(`the ${what}: it hits whoever flies on, and misses whoever goes the right way at once with no boost, in every stock ship and from every side`, () => {
    let on = 0, came = 0;
    Object.keys(SHIPS).forEach((ship, k) => SIDES.forEach((side, i) => {
      const throttle = (i + k) % 2, from = `${ship}, side ${i}, throttle ${throttle}`;
      const go = (out) => attacked(gate({ ship, stage: stageOf(what), at: side.clone().multiplyScalar(far(ATTACKS[what])), seed: 5 + i }), what, { throttle, out });
      const held = go(false), gone = go(true);
      if (gone.began !== null) assert.ok(!gone.landed, `${from}: ${(100 * gone.lost).toFixed(0)}% lost, taking the way out`);
      if (held.began === null) return;
      came++;
      on += held.landed;
      if (held.landed) assert.ok(held.warned >= ATTACKS[what].tell - 2 * DT, `${from}: harm ${held.warned.toFixed(2)} s after its sign began`);
      assert.ok(held.most * HARDEST <= 0.4, `${from}: ${(100 * held.most * HARDEST).toFixed(0)}% of its hull and shield in one blow, where they are hardest`);
    }));
    assert.ok(came >= 56, `it came in ${came} of 60`);
    assert.ok(on >= 0.9 * came, `${on} of the ${came} who flew on were hit`);
  });
}

test('the filled barrel, begun with you in its very middle: every stock ship is out of it on boost, and none who stays', () => {
  Object.keys(SHIPS).forEach((ship, k) => SIDES.forEach((side, i) => {
    const go = (out) => attacked(gate({ ship, stage: 2, at: side.clone().multiplyScalar(far(ATTACKS.barrel)), seed: 5 + i }), 'barrel', { form: 'filled', throttle: (i + k) % 2, out, boost: true });
    const held = go(false), gone = go(true);
    assert.ok(held.landed && held.warned >= FIRE.filled.warns - 2 * DT, `${ship}, side ${i}: it burns whoever stays, ${held.warned} s after its sign began`);
    assert.ok(!gone.landed, `${ship}, side ${i}: ${(100 * gone.lost).toFixed(0)}% lost on boost`);
  }));
});

test('…and the slowest ship of all, turned any way: 96 tries, and it is out in every one', () => {
  for (let k = 0; k < 96; k++) {
    const r = attacked(gate({ ship: 'mattock', stage: 2, at: SIDES[k % 6].clone().multiplyScalar(far(ATTACKS.barrel) + 40 * ((k >> 2) % 5 - 2)), seed: 20 + k }), 'barrel', { form: 'filled', throttle: (k >> 1) % 2, out: true, boost: true });
    assert.ok(r.began !== null && !r.landed, `try ${k}: ${(100 * r.lost).toFixed(0)}% lost`);
  }
});

test('the pinwheel, as its arms go out, does not come along with who got out of them: the slowest ship, from above', () => {
  for (const throttle of [0, 1]) {
    const r = attacked(gate({ ship: 'mattock', at: SIDES[4].clone().multiplyScalar(far(ATTACKS.pinwheel)), seed: 9 }), 'pinwheel', { throttle, out: true });
    assert.ok(r.began !== null && !r.landed, `throttle ${throttle}: ${(100 * r.lost).toFixed(0)}% lost`);
  }
});
