// That there is no safe spot round the gantry (walkerlimits.js), whatever of it is shot out, and that shooting its beam gun out pays: walkergantry.js. A good
// pilot's fights by that plan: walkergantrygoodplan.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { heldAt, shootsFrom } from './walkerkit.js';
import { heldEverywhere, heldPlan } from './walkerlimits.js';

heldEverywhere('gantry');

const places = [[0], [0, 1], [1, 2], [0, 1, 2]].flatMap((guns) => [[60, 150], [70, 100], [150, 40], [300, 120], [600, 200], [1200, 300]].flatMap(([out, up]) => [0, 1, 2, 3].map((side) => ({ guns, out, up, side }))));
const shot = sample('its guns shot out', places, ({ guns, out, up, side }) => {
  const at = { walker: 'gantry', out, up, round: (side * Math.PI) / 2 };
  return shootsFrom(at) ? heldAt({ ...at, guns }) : null; // (behind a hill)
});
test('its guns shot out, any of them or all, there is still no safe spot', () => {
  shot().forEach((lost, i) => {
    const { guns, out, up, side } = places[i];
    assert.ok(lost === null || lost >= 0.5, `guns ${guns} gone, ${out} out, ${up} up, ${side * 90} degrees round: ${lost?.toFixed(2)}`);
  });
});

const found = [[1, 180, 110, 4, [0, 1]], [1, 160, 130, 4, [0, 1]], [1, 160, 130, 4, [0, 1, 2]], [2, 180, 110, 5, [0, 1]], [2, 200, 90, 0, [0, 1]], [2, 200, 90, 5, [0, 1]], [2, 240, 110, 2, [0, 1, 2]]];
const between = sample('between its spread rockets', found, ([seed, out, up, round, guns]) => heldAt({ walker: 'gantry', seed, out, up, round: (round * Math.PI) / 4, guns }));
test('nor about where its spread rockets pass over you and under you, in any of the fights they were found in', () => {
  between().forEach((lost, i) => {
    const [seed, out, up, round, guns] = found[i];
    assert.ok(lost >= 0.5, `seed ${seed}, guns ${guns} gone, ${out} out, ${up} up, ${round * 45} degrees round: ${lost.toFixed(2)}`);
  });
});

heldPlan('gantry', 'its beam gun first, then the turret at the end that went with it, flown by an average pilot,', { average: 128 });
