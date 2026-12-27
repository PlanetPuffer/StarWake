// That there is no safe spot round the Keep (walkerlimits.js), and that shooting its guns out pays: walkerkeep.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldAt } from './walkerkit.js';
import { heldEverywhere, heldPlan } from './walkerlimits.js';

heldEverywhere('keep');

heldPlan('keep', 'two guns side by side shot out first', { average: 32, good: 32 });

test('a side made quiet is quiet for a while and not for good', () => {
  const at = { walker: 'keep', out: 350, up: 110, round: -0.3 - (2 * Math.PI) / 5, guns: [0, 1] }, first = heldAt({ ...at, seconds: 10 }), whole = heldAt({ ...at, guns: [], seconds: 10 }), long = heldAt({ ...at, seconds: 60 });
  assert.ok(first < 0.05 && whole > 0.3, `the first ten seconds cost ${first.toFixed(2)} there, ${whole.toFixed(2)} with its guns standing`);
  assert.ok(long > 0.5, `a minute costs ${long.toFixed(2)}`);
});
