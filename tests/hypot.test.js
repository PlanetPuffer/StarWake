import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { hypot2, hypot3 } from '../src/sim/hypot.js';

test("hypot2 and hypot3 give Math.hypot's own number, to the last bit", () => {
  const rng = createRng(3).fork('hypot');
  const odd = [0, -0, 1, -1, 1e-300, 5e-324, 1e300, 1e-9, 3, 4];
  const any = () => (rng.chance(0.1) ? rng.pick(odd) : rng.range(-1, 1) * 10 ** rng.range(-9, 5));
  for (let i = 0; i < 200000; i++) {
    const x = any(), y = any(), z = any();
    if (hypot2(x, y) !== Math.hypot(x, y)) assert.fail(`hypot2(${x}, ${y}): ${hypot2(x, y)}, not ${Math.hypot(x, y)}`);
    if (hypot3(x, y, z) !== Math.hypot(x, y, z)) assert.fail(`hypot3(${x}, ${y}, ${z}): ${hypot3(x, y, z)}, not ${Math.hypot(x, y, z)}`);
  }
});
