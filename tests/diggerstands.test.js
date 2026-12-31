// Where the Bloom's digger drills, held to the drawing: src/sim/diggerstands.js is made from that by tests/tools/diggerstands.mjs, and is made anew when the look of what it drills has changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DIGGER } from '../src/sim/digger.js';
import { MEETS, drawnFor, drillPlaces, facesAt } from './diggerkit.js';
import { BASES, withLoad } from './basefightkit.js';

const double = (d) => { d.object.traverse((m) => { if (m.isMesh) m.material.side = THREE.DoubleSide; }); return d; };
const full = withLoad(BASES.full, 'light'), at = (level) => ({ ...full, lots: Object.fromEntries(Object.entries(full.lots).map(([k, v]) => [k, { ...v, level }])), walls: Object.fromEntries(Object.entries(full.walls).map(([k, v]) => [k, { ...v, level }])) });

for (const level of [3, 2, 1]) test(`at every place it drills from its blades meet the thing as that is drawn, and no more than they are through it (level ${level})`, () => {
  const base = at(level), { places } = drillPlaces(base), drawn = double(drawnFor(base)), off = [], names = new Set(places.map(({ name }) => name));
  assert.ok(names.size >= 25, [...names].join());
  assert.ok(places.length > 90, `${places.length} places`);
  for (const p of places) {
    const { all, ring } = facesAt(p, drawn), near = Math.min(...all), met = ring.filter((v) => v <= MEETS).length;
    if (!(near >= DIGGER.close - 0.5 && near <= MEETS && met >= 3)) off.push(`${p.name} ${p.way}: nearest ${near.toFixed(1)}, ${met} of ${ring.length} meet it`);
  }
  assert.deepEqual(off, [], `${off.length} of ${places.length}`);
});
