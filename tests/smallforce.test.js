// What a dropship lands at Cairn: smaller, more of them, as strong in all as the three they stand for (sim/smallforce.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DROPSHIPS, placesIn } from '../src/gen/shipkit/dropships.js';
import { LANDS, SMALLER, landingOf, shareOf, sharedOf } from '../src/sim/smallforce.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { outlineOf, overlap } from './vehiclekit.js';

const SQUADS = [['tank', 'tank', 'siegegun'], ['tank', 'tank', 'flaktank'], ['shield', 'siegegun'], ['shield', 'flaktank']];
const harm = (g) => (g?.damage ? (g.damage * (g.burst ?? 1)) / (g.every ?? 1) : 0);
const totals = (list) => list.reduce(([h, d, l], st) => [h + st.hull, d + harm(st), l + harm(st.light)], [0, 0, 0]);

test('a landing has the hull and does the harm a second of those it stands for, and none fires oftener', () => {
  for (const few of SQUADS) {
    const kinds = landingOf(few), now = kinds.map((k) => sharedOf(VEHICLES[k], shareOf(few, k)));
    assert.equal(kinds.length, few[0] === 'shield' ? 5 : LANDS);
    totals(now).forEach((n, i) => assert.ok(Math.abs(n - totals(few.map((k) => VEHICLES[k]))[i]) < 1e-9, `${few} ${i}: ${n}`));
    now.forEach((st, i) => assert.ok(!((st.every ?? 1) < (VEHICLES[kinds[i]].every ?? 1)) && !(st.damage > VEHICLES[kinds[i]].damage)));
  }
});

for (const side of ['hegemony', 'compact']) test(`they stand in the ${side}'s hold clear of each other and of its walls`, () => {
  const { wide } = DROPSHIPS[side].hold;
  for (const few of SQUADS) {
    const kinds = landingOf(few), spots = placesIn(side, kinds.length), plots = kinds.map((k, i) => outlineOf(`${side} ${k}`, 1).map(([x, z]) => [spots[i][0] + x * SMALLER, spots[i][2] + z * SMALLER]));
    plots.forEach((a, i) => {
      for (const [x] of a) assert.ok(Math.abs(x) < wide / 2 - 0.3, `${few} ${i} at ${x} of ${wide / 2}`);
      for (let j = 0; j < i; j++) assert.equal(overlap(a, plots[j]), 0, `${few}: ${j} and ${i}`);
    });
  }
});
