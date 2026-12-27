// That there is no safe spot round the gantry (walkerlimits.js), whatever of it is shot out, and that shooting its beam gun out pays: walkergantry.js. A good
// pilot's fights by that plan: walkergantrygoodplan.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldAt, shootsFrom } from './walkerkit.js';
import { heldEverywhere, heldPlan } from './walkerlimits.js';

heldEverywhere('gantry');

test('its guns shot out, any of them or all, there is still no safe spot', () => {
  for (const guns of [[0], [0, 1], [1, 2], [0, 1, 2]]) for (const [out, up] of [[60, 150], [70, 100], [150, 40], [300, 120], [600, 200], [1200, 300]]) for (const side of [0, 1, 2, 3]) {
    const at = { walker: 'gantry', out, up, round: (side * Math.PI) / 2 };
    if (!shootsFrom(at)) continue;
    const lost = heldAt({ ...at, guns });
    assert.ok(lost >= 0.5, `guns ${guns} gone, ${out} out, ${up} up, ${side * 90} degrees round: ${lost.toFixed(2)}`);
  }
});

test('nor about where its spread rockets pass over you and under you, in any of the fights they were found in', () => {
  for (const [seed, out, up, round, guns] of [[1, 180, 110, 4, [0, 1]], [1, 160, 130, 4, [0, 1]], [1, 160, 130, 4, [0, 1, 2]], [2, 180, 110, 5, [0, 1]], [2, 200, 90, 0, [0, 1]], [2, 200, 90, 5, [0, 1]], [2, 240, 110, 2, [0, 1, 2]]]) {
    const lost = heldAt({ walker: 'gantry', seed, out, up, round: (round * Math.PI) / 4, guns });
    assert.ok(lost >= 0.5, `seed ${seed}, guns ${guns} gone, ${out} out, ${up} up, ${round * 45} degrees round: ${lost.toFixed(2)}`);
  }
});

heldPlan('gantry', 'its beam gun first, then the turret at the end that went with it, flown by an average pilot,', { average: 128 });
