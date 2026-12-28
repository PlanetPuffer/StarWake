// The system Cairn lies in (src/gen/homesystem.js), read by the sky over the base, its light and the space over it; and its hours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Color, DirectionalLight, Matrix4, Vector3 } from 'three';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createDayClock } from '../src/core/dayclock.js';
import { LEVEL, brink } from '../src/gen/baseplan.js';
import { HOME, RINGS, fromBase, hourAt, sunAt } from '../src/gen/homesystem.js';
import { SHADOW, SHADOW_MID, createDaylight } from '../src/render/base/daylight.js';
import { createHours } from '../src/render/base/hours.js';
import { BELOW, SPACE_OVER, spaceOver } from '../src/sim/takeoff.js';
import { createSim } from '../src/sim/world.js';

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('the sun stands at noon where the base plan has it, rises over the strip and is down at midnight', () => {
  const { azimuth, elevation } = HOME.star.noon, noon = sunAt(12);
  [Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)].forEach((v, i) => near(noon[i], v));
  for (let h = 0; h < 24; h += 0.5) { near(dot(sunAt(h), sunAt(h)), 1); assert.ok(sunAt(h)[1] <= noon[1] + 1e-9); }
  assert.ok(sunAt(6)[0] > 0.7 && sunAt(18)[0] < -0.7 && sunAt(0)[1] < -0.8);
  near(hourAt(HOME.day * 3.5), 12);
});

test('a day is twelve minutes, the sun up for about seven of them', () => {
  assert.equal(HOME.day, 12 * 60);
  let up = 0;
  for (let s = 0; s < HOME.day; s++) if (sunAt(hourAt(s))[1] > 0) up++;
  assert.ok(up >= 410 && up <= 430, `the sun is up for ${up} s`);
});

test('the clock goes on with the game, stands still with it, and can be held', () => {
  const clock = createDayClock(HOME.day * 7.5 - 30);
  near(clock.hour, 11);
  clock.pass(30);
  near(clock.hour, 12);
  near(clock.hour, 12);
  clock.pass(HOME.day);
  near(clock.hour, 12, 1e-6);
  clock.set(23.5);
  clock.pass(60);
  near(clock.hour, 23.5);
  clock.set(23.5, true);
  clock.pass(30);
  near(clock.hour, 0.5);
});

test('what is seen from the base lies the same way round in the space over it', () => {
  const below = [-700, -2250, -1300], ways = [HOME.giant.way, sunAt(9), sunAt(20), RINGS, [0, 1, 0]], there = ways.map((w) => fromBase(w, below)), l = Math.hypot(...below);
  for (const [i, a] of ways.entries()) for (const [j, b] of ways.entries()) near(dot(there[i], there[j]), dot(a, b));
  near(dot(there.at(-1), below) / l, -1);
});

test('the space over Cairn is that system at its hour', () => {
  for (const hour of [0, 9, 12]) {
    const { star, planets } = spaceOver(createSim({ seed: SPACE_OVER, tuning: { ...TUNING_DEFAULTS }, bare: { rocks: [] } }), hour).plan, way = new Vector3(...star.pos).normalize().toArray();
    fromBase(sunAt(hour), BELOW.pos).forEach((v, i) => near(way[i], v));
    assert.deepEqual(planets.map((p) => p.type), ['ocean', 'gas'], 'Cairn and the giant');
  }
});

test('nothing the sim steps knows the hour', () => {
  const src = new URL('../src/', import.meta.url), reads = (dir) => readdirSync(new URL(dir, src), { recursive: true }).filter((f) => f.endsWith('.js') && /dayclock|hourAt|sunAt|base\/hours/.test(readFileSync(new URL(`${dir}${f}`, src), 'utf8')));
  assert.deepEqual(reads('sim/'), [], 'the space over it is laid out by gen/homesystem.js homePlan, for a take-off (spaceOver) at the hour it is, for a fight at noon, its sun then drawn where it stands (basespace.js underHour)');
  assert.deepEqual(reads('gen/'), ['homesystem.js']);
});

const day = { horizon: new Color(0.4, 0.4, 0.6), zenith: new Color(0.1, 0.2, 0.7), sky: new Color(0.5, 0.6, 1), key: new Color(1, 0.9, 0.8), clouds: { lit: new Color(0.9, 0.8, 0.7), shade: new Color(0.3, 0.3, 0.5), under: new Color(0.3, 0.3, 0.5) } };
const same = (a, b) => a.toArray().forEach((v, i) => near(v, b.toArray()[i]));

test("by day the light is the plan's own, by night it is never dark, and it goes over without a jump", () => {
  const hours = createHours(day), noon = hours.at(12);
  for (const c of ['horizon', 'zenith', 'sky', 'key']) same(noon[c], day[c]);
  for (const c of ['lit', 'shade', 'under']) same(noon.clouds[c], day.clouds[c]);
  same(noon.smoke, new Color(1, 1, 1));
  assert.ok(noon.power === 1.7 && noon.hemi === 0.75 && noon.lamps === 0 && noon.stars === 0 && noon.foes.dark === 0 && noon.foes.pale === 0);
  const night = hours.at(0);
  assert.ok(night.lamps === 1 && night.stars === 1 && night.foes.dark === 1 && night.foes.pale === 1 && night.up === 0);
  let last = null;
  for (let h = 0; h <= 24; h += 0.01) { // 0.3 s of the game
    const l = hours.at(h), now = [l.power, l.hemi, l.lamps, l.stars, l.foes.dark, l.foes.pale, ...l.horizon.toArray(), ...l.top.toArray(), ...l.clouds.lit.toArray()], way = l.way.clone();
    assert.ok(l.hemi + l.power > 0.6, `dark at ${h}`);
    if (last) { now.forEach((v, i) => assert.ok(Math.abs(v - last.now[i]) < 0.03, `jumps at ${h}: ${i}`)); if (way.distanceTo(last.way) > 0.01) assert.ok(l.power < 0.02, `the light turns at ${h} while it is out`); }
    last = { now, way };
  }
});

test('as the day goes by the shadows are drawn again a few frames apart, never far behind the sun', () => {
  const shadowMap = {}, sun = new DirectionalLight(), hours = createHours(day), daylight = createDaylight(sun), clock = createDayClock();
  const now = new Vector3(), mid = new Vector3(...SHADOW_MID);
  for (const hour of [7, 9, 12, 17]) {
    clock.set(hour, true);
    let drawn = 0, behind = 0;
    for (let i = 0; i < 120; i++) {
      clock.pass(1 / 60);
      shadowMap.needsUpdate = false;
      const l = hours.at(clock.hour);
      daylight.update({ shadowMap }, l);
      if (shadowMap.needsUpdate) drawn++;
      behind = Math.max(behind, now.copy(sun.position).sub(mid).normalize().angleTo(l.way));
    }
    assert.ok(drawn >= 30 && drawn <= 60, `${drawn} of 120 frames at ${hour}`); // 15 to 30 a second: fewer and each jump shows
    assert.ok(behind < 2.5e-4, `${behind} rad behind at ${hour}`); // the end of a shadow 200 long moves by 0.05: a sixth of what a point of the picture covers
  }
});
test('the picture of the shadows takes in all of the top at every hour', () => {
  const hours = createHours(day), mid = new Vector3(...SHADOW_MID), up = new Vector3(0, 1, 0), p = new Vector3(), most = [0, 0], deep = [Infinity, 0];
  for (let h = 0; h < 24; h += 0.25) {
    const { way, power } = hours.at(h);
    if (power === 0) continue;
    const into = new Matrix4().lookAt(way, new Vector3(), up).invert();
    for (let a = 0; a < 6.28; a += 0.05) for (const y of [LEVEL - 5, LEVEL + 10]) {
      p.set(Math.cos(a) * brink(a), y, Math.sin(a) * brink(a)).sub(mid).applyMatrix4(into);
      most[0] = Math.max(most[0], Math.abs(p.x)); most[1] = Math.max(most[1], Math.abs(p.y));
      deep[0] = Math.min(deep[0], SHADOW.off - p.z); deep[1] = Math.max(deep[1], SHADOW.off - p.z);
    }
  }
  assert.ok(most[0] <= SHADOW.half[0] && most[1] <= SHADOW.half[1], `${most} is past ${SHADOW.half}`);
  assert.ok(deep[0] >= SHADOW.near && deep[1] <= SHADOW.far, `${deep}`);
});
