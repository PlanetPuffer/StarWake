// Where an airfield stands (src/gen/airfieldplan.js) and what a planet with one is: one of its generators fewer, all else as it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIRFIELD_BIOMES, LANE, PLACE, RUNWAY, spotAt } from '../src/gen/airfieldplan.js';
import { surfaceSim } from './surfacekit.js';

const wanted = (sim) => sim.enemies.filter((e) => e.required && e.objective).map((e) => e.role).sort();
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('about half the planets of rock, sand and ice have one, from sector 4, and no other ever', () => {
  for (const biome of AIRFIELD_BIOMES) {
    const n = Array.from({ length: 24 }, (_, i) => surfaceSim({ biome, number: 9, seed: i + 1 })).filter((s) => s.airfield).length;
    assert.ok(n >= 6 && n <= 18, `${biome}: ${n} of 24`);
  }
  for (const over of [{ biome: 'desert', number: 3 }, { biome: 'lava', number: 9 }, { biome: 'ocean', number: 9 }, { biome: 'alien', number: 9 }, { biome: 'gas', number: 9 }, { biome: 'desert', number: 9, held: 'rival2' }]) {
    for (let seed = 1; seed < 4; seed++) assert.ok(!surfaceSim({ ...over, seed, airfield: true }).airfield, JSON.stringify(over));
  }
});

test('it stands in place of one generator, all the other targets as they were, and the surface pays the same', () => {
  let some = 0;
  for (const biome of AIRFIELD_BIOMES) for (const number of [4, 8, 12]) for (let seed = 1; seed < 4; seed++) {
    const one = surfaceSim({ biome, number, seed, airfield: true }), none = surfaceSim({ biome, number, seed, airfield: false });
    if (!one.airfield) { assert.deepEqual(wanted(one), wanted(none)); continue; }
    some++;
    const had = wanted(none), has = wanted(one);
    assert.equal(has.length, had.length, `${biome} ${number} ${seed}`);
    if (none.convoy) continue; // (it takes the place of three of what is left)
    has.splice(has.indexOf('airfield'), 1, 'generator');
    assert.deepEqual(has.sort(), had, `${biome} ${number} ${seed}`);
  }
  assert.ok(some >= 14, `${some} of 27`);
});

test('its ground is level, clear of the other sites, the start and the edge, and its fighters\' way out over open ground', () => {
  for (const biome of AIRFIELD_BIOMES) for (let seed = 1; seed < 7; seed++) {
    const sim = surfaceSim({ biome, number: 10, seed, airfield: true }), field = sim.airfield;
    if (!field) continue;
    const { at, lane } = field.site, label = `${biome} ${seed}`;
    for (let x = -38; x <= 32; x += 7) for (let z = -52; z <= 85; z += 9) {
      const p = spotAt(at, x, 0, z);
      assert.ok(Math.abs(sim.terrain.surfaceAt(p.x, p.z) - at.level) < 1.5, `${label}: ${(sim.terrain.surfaceAt(p.x, p.z) - at.level).toFixed(1)} at ${x}, ${z}`);
    }
    for (const e of sim.enemies) if (e.grounded && e !== field.e && !field.guns.includes(e)) assert.ok(flat(e.flight.position, field.e.flight.position) > PLACE.wide, `${label}: a ${e.role} on it`);
    assert.ok(flat(sim.player.flight.position, field.e.flight.position) > 380, label);
    for (let k = 1; k < lane.length; k++) {
      const p = spotAt(at, RUNWAY.x, 0, RUNWAY.lip - LANE.step * k);
      assert.ok(lane[k] - sim.terrain.surfaceAt(p.x, p.z) > 6, `${label}: the ground comes up its way out`);
    }
    for (const prop of sim.props ?? []) assert.ok(flat(prop.pos ?? prop, field.e.flight.position) > 60, `${label}: a rock on it`);
  }
});

test('a great walker keeps its planet beside one: never put out on sand or ice, now and then on rock', () => {
  let kept = 0, out = 0;
  for (const biome of AIRFIELD_BIOMES) for (let seed = 1; seed <= 24; seed++) {
    const both = surfaceSim({ biome, number: 8, seed, walker: true });
    if (!both.airfield || !surfaceSim({ biome, number: 8, seed, walker: true, airfield: false }).walker) continue;
    if (both.walker) kept++;
    else { out++; assert.equal(biome, 'rocky', `seed ${seed}`); }
  }
  assert.ok(kept >= 8 && out <= 3, `${kept} kept, ${out} out`);
});
