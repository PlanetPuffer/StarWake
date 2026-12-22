// The engine flames' rule (see render/flames.js): length from real speed and its change, width from the nozzle and
// the radius (the brake and flames design, §4 and §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLAME, GLOW_FLOOR, easeFlame, flameBase, flameLength, flameStretch, glowBright, glowSize, nozzleBright } from '../src/render/flames.js';
import { FLIGHT_DEFAULTS } from '../src/sim/flight.js';
import { STATION_FLIGHT } from '../src/sim/defend.js';

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what ?? ''} ${a} is not ${b}`);
const P = FLIGHT_DEFAULTS; // 8 least, 60 top, 150 boost, accel 40

test('its length at a steady speed: 0.3 at the least, 2.1 at the top, 5.6 at the boost speed, flat past either end', () => {
  near(flameLength(P.minSpeed, 0, P), 0.3);
  near(flameLength(P.maxSpeed, 0, P), 2.1);
  near(flameLength(P.boostSpeed, 0, P), 5.6);
  near(flameLength(0, 0, P), 0.3, 'below the least');
  near(flameLength(400, 0, P), 5.6, 'past the boost');
  near(flameLength((P.minSpeed + P.maxSpeed) / 2, 0, P), 1.2, 'a straight line');
  near(flameLength((P.maxSpeed + P.boostSpeed) / 2, 0, P), 3.85, 'and another');
});

test('a ship whose boost is no faster than its top has no boost part; one that cannot move has no flame', () => {
  const noBoost = { ...P, boostSpeed: P.maxSpeed };
  near(flameLength(P.maxSpeed, 0, noBoost), 2.1);
  near(flameLength(300, 0, noBoost), 2.1);
  near(flameLength(300, 0, { ...P, boostSpeed: 30 }), 2.1, 'a slower boost too');
  near(flameLength(0, 0, STATION_FLIGHT), 0);
  near(flameLength(10, 40, STATION_FLIGHT), 0);
});

test('gaining at its ordinary rate or more it is a third longer; losing at it or more, drawn in to the least', () => {
  const cruise = flameLength(P.maxSpeed, 0, P);
  near(flameLength(P.maxSpeed, P.accel, P), cruise * (4 / 3));
  near(flameLength(P.maxSpeed, P.accel * 3, P), cruise * (4 / 3), 'no longer than that');
  near(flameLength(P.maxSpeed, -P.accel, P), FLAME.least);
  near(flameLength(P.boostSpeed, -P.accel * 2, P), FLAME.least, 'a braking boost at once');
  near(flameLength(P.maxSpeed, P.accel / 2, P), cruise * (7 / 6), 'in step between');
  near(flameLength(P.maxSpeed, -P.accel / 2, P), (cruise + FLAME.least) / 2);
});

test('always growing with speed, at any change in it', () => {
  for (const change of [-P.accel, -P.accel / 2, 0, P.accel / 2, P.accel]) {
    let last = -1;
    for (let speed = 0; speed <= 160; speed += 2) {
      const l = flameLength(speed, change, P);
      assert.ok(l >= last - 1e-12, `${speed} at ${change}`);
      last = l;
    }
  }
});

test('width: the larger of 0.38 of the radius and 1.7 nozzle widths; bigger ships burn longer, by the fifth root', () => {
  near(flameBase(4, 0.5), 0.38 * 4);
  near(flameBase(2, 1), 1.7);
  near(flameStretch(2.7), 1);
  assert.ok(Math.abs(flameStretch(3.94) - 1.1) < 0.03, 'a Mattock');
  assert.ok(Math.abs(flameStretch(67) - 1.9) < 0.03, 'a carrier');
  for (const radius of [1, 2, 3, 6, 70, 500]) {
    assert.ok(flameStretch(radius * 1.1) > flameStretch(radius));
    assert.ok(flameBase(radius * 1.1, 0) > flameBase(radius, 0));
    assert.ok(flameBase(radius, radius) > flameBase(radius, 0.5 * radius));
  }
});

test('it eases over about 0.15 s, and is where it was after no time', () => {
  near(easeFlame(1, 5, 0), 1);
  const after = easeFlame(0, 1, FLAME.ease);
  assert.ok(after > 0.55 && after < 0.75, String(after));
  assert.ok(easeFlame(0, 1, 1) > 0.99);
  assert.ok(easeFlame(0, 1, 1 / 60) < 0.15, 'a knock does not flash');
});

test('the glow: its floor at the least speed, today’s size and brightness at the top and boost speeds', () => {
  const at = (speed) => flameLength(speed, 0, P);
  near(glowSize(at(P.minSpeed)), (1 + 0.9 * 0.35) * GLOW_FLOOR.size);
  near(glowBright(at(P.minSpeed)), GLOW_FLOOR.bright);
  near(nozzleBright(at(P.minSpeed)), GLOW_FLOOR.nozzle);
  near(nozzleBright(at(P.maxSpeed)), 1);
  near(nozzleBright(at(P.boostSpeed)), 1);
  near(glowSize(at(P.maxSpeed)), 1.9);
  near(glowSize(at(P.boostSpeed)), 1 + 0.9 * 1.8);
  near(glowBright(at(P.maxSpeed)), 1);
  near(glowBright(at(P.boostSpeed)), 1);
  near(glowBright(0), GLOW_FLOOR.bright);
  near(glowBright(10), 1);
});
