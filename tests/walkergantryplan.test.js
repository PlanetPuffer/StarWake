// That there is no safe spot round the gantry (walkerlimits.js), whatever of it is shot out, and that shooting its beam gun out pays: walkergantry.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldAt, shootsFrom } from './walkerkit.js';
import { flown, heldEverywhere, middle } from './walkerlimits.js';

heldEverywhere('gantry');

test('its guns shot out, any of them or all, there is still no safe spot', () => {
  for (const guns of [[0], [0, 1], [1, 2], [0, 1, 2]]) for (const [out, up] of [[150, 40], [300, 120], [600, 200], [1200, 300]]) for (const side of [0, 1, 2, 3]) {
    const at = { walker: 'gantry', out, up, round: (side * Math.PI) / 2 };
    if (!shootsFrom(at)) continue;
    const lost = heldAt({ ...at, guns });
    assert.ok(lost >= 0.5, `guns ${guns} gone, ${out} out, ${up} up, ${side * 90} degrees round: ${lost.toFixed(2)}`);
  }
});

const fights = Object.fromEntries(['average', 'good'].map((who) => [who, [0, 2].map((n) => flown('gantry', who, 8, 32, { plan: n }))]));
test('its beam gun first, then the turret at the end that went with it, pays for itself: the fight is shorter, and neither way is the only one', () => {
  for (const who of ['average', 'good']) {
    const [straight, plan] = fights[who].map((runs) => runs()), time = (runs) => middle(runs.map((r) => r.time)), won = (runs) => runs.filter((r) => r.won).length / runs.length;
    const low = (runs) => middle(runs.filter((r) => r.won).map((r) => r.low)), said = `${who}: straight ${time(straight).toFixed(0)} s, lowest ${low(straight).toFixed(2)}, wins ${won(straight)}; its beam first ${time(plan).toFixed(0)} s, lowest ${low(plan).toFixed(2)}, wins ${won(plan)}`;
    assert.ok(time(plan) < 0.92 * time(straight) && low(plan) > low(straight) - 0.03 && won(plan) >= won(straight) - 0.03, said);
    assert.ok(won(straight) >= 0.6, said);
  }
});
