// Every vehicle of both navies' makes over the whole of its way out and home, round the outside of the wall too, against all that is drawn, its trees and boulders among it (src/sim/garageways.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDINGS } from '../src/gen/baseplan.js';
import { garagePlaces } from '../src/gen/garageplan.js';
import { HEAVY, MAKES, VEHICLES } from '../src/sim/base.js';
import { atOnce, offRoads, postFor, wayHome, wayOut } from '../src/sim/garageways.js';
import { drawn, struck, vehicleShape, yard } from './garagewayskit.js';

const near = (x, z, r) => yard(x, z, r) || offRoads(x, z) < 26 + r, base = drawn(3, near), places = garagePlaces(3);
for (const make of MAKES) for (const id of Object.keys(VEHICLES)) test(`the ${make} ${id}: from every place it may stand to a post on every side, and back`, () => {
  const shape = vehicleShape(make, id), wrong = [];
  places[HEAVY.includes(id) ? 'heavy' : 'light'].filter(Boolean).forEach((stand, i) => {
    const { id: side } = LANDINGS[i % LANDINGS.length], post = postFor(side, i % 6, id);
    for (const [to, way] of [['out', atOnce(wayOut(3, stand, post, id))], ['home', atOnce(wayHome(3, stand, post, id))]]) { const why = struck(base, way, shape, stand.on === 'lift', 0.3, near); if (why) wrong.push(`${stand.on} ${stand.at[0]}, ${side}, ${to}: ${why}`); }
  });
  assert.deepEqual(wrong, []);
});
