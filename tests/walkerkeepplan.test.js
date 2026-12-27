// That there is no safe spot round the Keep (walkerlimits.js), and that shooting its guns out pays: walkerkeep.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldAt } from './walkerkit.js';
import { flown, heldEverywhere, middle } from './walkerlimits.js';

heldEverywhere('keep');

const fights = Object.fromEntries(['average', 'good'].map((who) => [who, [0, 2].map((guns) => flown('keep', who, 8, 32, { plan: guns }))]));
test('two guns side by side shot out first pay for themselves: the fight is shorter, and neither way is the only one', () => {
  for (const who of ['average', 'good']) {
    const [straight, plan] = fights[who].map((runs) => runs()), time = (runs) => middle(runs.map((r) => r.time)), won = (runs) => runs.filter((r) => r.won).length / runs.length;
    const low = (runs) => middle(runs.filter((r) => r.won).map((r) => r.low)), said = `${who}: straight ${time(straight).toFixed(0)} s, lowest ${low(straight).toFixed(2)}, wins ${won(straight)}; its guns first ${time(plan).toFixed(0)} s, lowest ${low(plan).toFixed(2)}, wins ${won(plan)}`;
    assert.ok(time(plan) < 0.92 * time(straight) && low(plan) > low(straight) - 0.03 && won(plan) >= won(straight) - 0.03, said);
    assert.ok(won(straight) >= 0.6, said);
  }
});

test('a side made quiet is quiet for a while and not for good', () => {
  const at = { walker: 'keep', out: 350, up: 110, round: -0.3 - (2 * Math.PI) / 5, guns: [0, 1] }, first = heldAt({ ...at, seconds: 10 }), whole = heldAt({ ...at, guns: [], seconds: 10 }), long = heldAt({ ...at, seconds: 60 });
  assert.ok(first < 0.05 && whole > 0.3, `the first ten seconds cost ${first.toFixed(2)} there, ${whole.toFixed(2)} with its guns standing`);
  assert.ok(long > 0.5, `a minute costs ${long.toFixed(2)}`);
});
