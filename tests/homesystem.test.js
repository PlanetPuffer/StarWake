// The system Cairn lies in (src/gen/homesystem.js), read by the sky over the base, its light and the space over it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME, RINGS, fromBase, hourAt, sunAt } from '../src/gen/homesystem.js';
import { createHours } from '../src/render/base/hours.js';
import { Color } from 'three';

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('the sun stands at noon where the base plan has it, rises over the strip and is down at midnight', () => {
  const { azimuth, elevation } = HOME.star.noon, noon = sunAt(12);
  [Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)].forEach((v, i) => near(noon[i], v));
  for (let h = 0; h < 24; h += 0.5) { near(dot(sunAt(h), sunAt(h)), 1); assert.ok(sunAt(h)[1] <= noon[1] + 1e-9); }
  assert.ok(sunAt(7)[0] > 0.8 && sunAt(17)[0] < -0.8 && sunAt(0)[1] < -0.5);
  near(hourAt(HOME.day * 3.5), 12);
});

test('what is seen from the base lies the same way round in the space over it', () => {
  const below = [-700, -2250, -1300], ways = [HOME.giant.way, sunAt(9), sunAt(20), RINGS, [0, 1, 0]], there = ways.map((w) => fromBase(w, below)), l = Math.hypot(...below);
  for (const [i, a] of ways.entries()) for (const [j, b] of ways.entries()) near(dot(there[i], there[j]), dot(a, b));
  near(dot(there.at(-1), below) / l, -1);
});

test('by day the light is the plan\'s own, by night it is never dark, and it goes over without a jump', () => {
  const day = { horizon: new Color(0.4, 0.4, 0.6), sky: new Color(0.5, 0.6, 1), key: new Color(1, 0.9, 0.8) }, hours = createHours(day), noon = hours.at(12);
  assert.ok(noon.horizon.equals(day.horizon) && noon.key.equals(day.key) && noon.power === 1.7 && noon.hemi === 0.75 && noon.lamps === 0 && noon.stars === 0);
  let last = null;
  for (let h = 0; h <= 24; h += 0.01) {
    const l = hours.at(h), now = [l.power, l.hemi, l.lamps, l.stars, ...l.horizon.toArray(), ...l.top.toArray()], way = l.way.clone(); // 0.3 s of the game
    assert.ok(l.hemi + l.power > 0.6, `dark at ${h}`);
    if (last) { now.forEach((v, i) => assert.ok(Math.abs(v - last.now[i]) < 0.03, `jumps at ${h}: ${i}`)); if (way.distanceTo(last.way) > 0.01) assert.ok(l.power < 0.02, `the light turns at ${h} while it is out`); }
    last = { now, way };
  }
});
