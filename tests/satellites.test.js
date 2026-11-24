// Derelict satellites: planned from the sector seed, clear of everything, per environment; broken open for one drop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENVIRONMENTS, STAR_HEAT_RANGE, planSector } from '../src/gen/scene.js';
import { CLEAR_RADIUS, FIELD_RADIUS, ROCK_EXTENT } from '../src/gen/field.js';
import { hulkSpheres } from '../src/gen/hulks.js';
import { SATELLITE_COUNTS, SATELLITE_DESIGNS } from '../src/gen/satellites.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const len = (a) => Math.hypot(...a);

test('three designs, and a count range for every environment', () => {
  assert.deepEqual(SATELLITE_DESIGNS, ['bus', 'dish', 'boom']);
  assert.deepEqual(SATELLITE_COUNTS, { wrecks: [6, 9], ringed: [4, 6], belt: [3, 5], nebula: [2, 4], corona: [2, 3] });
  assert.deepEqual(Object.keys(SATELLITE_COUNTS).sort(), [...ENVIRONMENTS].sort());
});

test('each environment holds its count of derelicts (all of them, nearly always), twice that in a salvage field', () => {
  for (const env of ENVIRONMENTS) {
    const [lo, hi] = SATELLITE_COUNTS[env];
    let placed = 0, wanted = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const n = planSector(seed, env).satellites.length;
      const m = planSector(seed, env, { salvage: true }).satellites.length;
      assert.ok(n <= hi, `${env} ${seed}: ${n}`);
      assert.ok(m <= 2 * hi && m >= n, `${env} ${seed}: salvage ${m} against ${n}`);
      placed += n;
      wanted += lo;
    }
    assert.ok(placed >= wanted, `${env}: too few placed`);
    const salvage = Array.from({ length: 40 }, (_, i) => planSector(i + 1, env, { salvage: true }).satellites.length);
    assert.ok(Math.min(...salvage) >= 2 * lo - 1, `${env}: a salvage field ${Math.min(...salvage)}`);
  }
});

test('every derelict is one of the designs, radius 4 to 10, inside the field and clear of the spawn, the rocks, the hulks and each other', () => {
  for (const env of ENVIRONMENTS) {
    for (let seed = 1; seed <= 30; seed++) {
      const plan = planSector(seed, env, { salvage: true });
      const hulks = hulkSpheres(plan.wrecks);
      for (const [i, s] of plan.satellites.entries()) {
        assert.ok(SATELLITE_DESIGNS.includes(s.design));
        assert.ok(s.radius >= 4 && s.radius <= 10, `${s.radius}`);
        assert.ok(len(s.pos) <= FIELD_RADIUS && len(s.pos) - s.radius >= CLEAR_RADIUS, `${env} ${seed}: out of place`);
        for (const o of [...plan.asteroids, ...hulks, ...plan.satellites.slice(i + 1)]) {
          assert.ok(dist(o.pos, s.pos) >= (o.radius + s.radius) * ROCK_EXTENT, `${env} ${seed}: a derelict touches something`);
        }
        assert.equal(s.axis.length, 3);
        assert.ok(s.spin > 0 && s.spin <= 0.25, 'a derelict tumbles slowly');
      }
    }
  }
});

test('each environment places them its own way: near hulks, in the ring plane, in the clouds, out of the heat', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const wrecks = planSector(seed, 'wrecks');
    const hulks = hulkSpheres(wrecks.wrecks);
    for (const s of wrecks.satellites) assert.ok(hulks.some((h) => dist(h.pos, s.pos) - h.radius < 250), 'a wreck-field derelict far from every hulk');
    const ringed = planSector(seed, 'ringed');
    const n = ringed.planets[0].axis; // the ringed giant's: its rings lie in the field's plane
    for (const s of ringed.satellites) assert.ok(Math.abs(s.pos[0] * n[0] + s.pos[1] * n[1] + s.pos[2] * n[2]) <= 45, 'off the ring plane');
    const nebula = planSector(seed, 'nebula');
    for (const s of nebula.satellites) assert.ok(nebula.clouds.some((c) => dist(c.pos, s.pos) <= c.radius), 'a nebula derelict outside every cloud');
    const corona = planSector(seed, 'corona');
    for (const s of corona.satellites) assert.ok(dist(corona.star.pos, s.pos) - s.radius > corona.star.radius * STAR_HEAT_RANGE, 'a corona derelict in the heat');
  }
});

test("derelicts come from their own stream: a seed's rocks, hulks, bodies and clouds are unchanged by them", () => {
  for (const env of ENVIRONMENTS) {
    for (const seed of [3, 17]) {
      const { satellites, ...plain } = planSector(seed, env);
      const { satellites: more, ...salvage } = planSector(seed, env, { salvage: true });
      assert.deepEqual(salvage, plain);
      assert.deepEqual(planSector(seed, env).satellites, satellites, 'not reproducible');
    }
  }
});
