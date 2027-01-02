// The start of a run, flown over your base (src/sim/takeoff.js, src/sim/basesolids.js): hands off, steered, dived and boosted, among
// everything that can stand there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { inOneGo } from '../src/core/steps.js';
import { brink, BASE_PLAN, LEVEL, LOTS, STANDS, STAND_X, STRIP, STRIP_DECK, STRIP_END, bare, topAt } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { handsOff } from '../src/input/input.js';
import { buildSolids } from '../src/sim/basesolids.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { FLIGHT_DEFAULTS, createFlightState, forwardOf, upOf } from '../src/sim/flight.js';
import { BELOW, COMING, SPACE_OVER, TAKEOFF, createTakeoff, spaceOver } from '../src/sim/takeoff.js';
import { createRng } from '../src/core/rng.js';
import { createSim } from '../src/sim/world.js';
import { hullGap } from '../src/sim/boss.js';
import { SAT_PLANS } from '../src/gen/satplan.js';
import { BASE_FOV } from '../src/render/camera.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

const DT = 1 / 60, UP = new Vector3(0, 1, 0);
const terrain = createTerrain(BASE_PLAN);
const pointsOf = (state) => Object.entries(piecesOf(state)).map(([name, part]) => Float32Array.from(drawPiece(name, part, bare).s.pos));
const solids = Object.fromEntries(['start', 'full', 'broken'].map((name) => [name, inOneGo(buildSolids(terrain, pointsOf(BASE_STATES[name])))]));

const onStrip = () => createFlightState({ position: new Vector3(285, STANDS, STRIP.z), quaternion: new Quaternion().setFromAxisAngle(UP, -Math.PI / 2) });
/** A take-off flown: `hand(t, flight, phase)` gives what is held, over hands off, with `steering` when it steers. */
function start({ ground = solids.full, params = FLIGHT_DEFAULTS, over = null } = {}) {
  let flight = onStrip();
  const take = createTakeoff({ flight, params, solids: () => ground }), log = [];
  let time = 0;
  return {
    take, log,
    get time() { return time; },
    get flight() { return flight; },
    step(held = {}) {
      time += DT;
      for (const e of take.step(DT, { ...handsOff(flight), aimUp: UP.clone(), ...held }, Boolean(held.steering))) log.push([e.type, time]);
      if (take.overcast) {
        flight = createFlightState({ params });
        take.rise(flight, over?.solid);
        log.push(['space', time]);
      }
    },
  };
}
const until = (s, done, hand = () => ({}), most = 400) => { while (!done(s)) { assert.ok(s.time < most, `still ${s.take.phase} after ${most} s at ${s.flight.position.toArray().map(Math.round)}`); s.step(hand(s)); } };
const gone = (s) => s.take.phase === 'gone', at = (s, what) => s.log.find(([type]) => type === what)?.[1];
const toward = (s, x, y, z) => new Vector3(x, y, z).sub(s.flight.position).normalize();

test('hands off: off the strip, over the city, into the clouds, out in space and away', () => {
  for (const speed of [0.8, 1, 1.25]) {
    const s = start({ params: { ...FLIGHT_DEFAULTS, maxSpeed: 60 * speed, boostSpeed: 150 * speed } });
    let near = Infinity, low = Infinity;
    until(s, gone, () => { if (s.take.phase === 'air') { near = Math.min(near, Math.hypot(s.flight.position.x, s.flight.position.z)); low = Math.min(low, s.flight.position.y); } return {}; });
    const [lift, cloud, space, away] = ['lift', 'cloud', 'space', 'away'].map((e) => at(s, e));
    assert.ok(lift > 3 && lift < 6.5, `${speed}: ${lift.toFixed(1)} s on the strip`);
    assert.ok(cloud - lift > 8 && cloud - lift < 17, `${speed}: ${(cloud - lift).toFixed(1)} s in the sky`);
    assert.ok(near < 300, `it goes back over the land: ${near.toFixed(0)} from the tower`);
    assert.ok(low > STRIP_DECK, 'it never sinks');
    assert.ok(away - space > TAKEOFF.alone && away - space < 12, `${speed}: ${(away - space).toFixed(1)} s in space`);
  }
});

test('Boost held on the strip goes at once; let go too soon it does nothing', () => {
  const s = start();
  until(s, gone, () => ({ boost: true }), 3);
  assert.deepEqual(s.log.map(([e]) => e), ['dash', 'away']);
  assert.ok(s.time < TAKEOFF.hold + TAKEOFF.dash + 0.05);
  assert.ok(s.flight.position.y > STRIP_DECK + 5 && s.flight.position.x > STRIP_END - 60);
  const tap = start();
  until(tap, (x) => x.take.phase !== 'strip', (x) => ({ boost: x.time < 0.2 }));
  assert.equal(tap.take.phase, 'air');
});

test('once lifted, Boost only boosts, till space, where it is pressed afresh and held', () => {
  const s = start();
  until(s, (x) => x.take.phase === 'space', (x) => ({ boost: x.take.phase !== 'strip' }));
  const from = s.time;
  while (s.time < from + 4) s.step({ boost: true, steering: true, aimDir: forwardOf(s.flight.quaternion, new Vector3()) });
  assert.equal(s.take.phase, 'space', 'one held since the cloud is not the one asked for');
  s.step({ steering: true });
  for (let i = 0; i < 60; i++) s.step({ boost: true });
  const half = s.take.gathered;
  assert.ok(half > 0.4 && half < 0.6);
  for (let i = 0; i < 40; i++) s.step({ steering: true });
  assert.equal(s.take.gathered, 0, 'let go, it is lost');
  for (let i = 0; i < 125; i++) s.step({ boost: true });
  assert.equal(s.take.phase, 'gone');
});

test('steered, it is yours: a glide across the land is not taken from you, a hand off for long is', () => {
  const s = start(), ahead = new Vector3();
  until(s, (x) => x.take.phase === 'air');
  for (let i = 0; i < 180; i++) s.step({ steering: true, aimDir: toward(s, -300, 300, 100) });
  forwardOf(s.flight.quaternion, ahead).setY(0).normalize();
  const from = s.time, y = s.flight.position.y;
  while (s.time < from + 20) s.step({ aimDir: ahead });
  assert.ok(Math.abs(s.flight.position.y - y) < 40, `level all along: ${y.toFixed(0)} to ${s.flight.position.y.toFixed(0)}`);
  assert.equal(s.take.lead === null || s.take.phase === 'air', true);
  until(s, (x) => x.take.phase === 'cloud', () => ({ aimDir: ahead }));
  assert.ok(s.time - from > TAKEOFF.idle, 'by itself only after that');
});

test('the throttle and Boost work without taking the first climb from the ship', () => {
  const s = start();
  until(s, (x) => x.take.phase === 'cloud', (x) => ({ throttle: 1, boost: x.take.phase === 'air' && x.time % 5 < 2 }), 25);
  assert.ok(at(s, 'cloud') < 16);
});

test('past the land you are brought round, gently, whatever you hold', () => {
  const s = start();
  let far = 0, sharpest = 0;
  until(s, (x) => x.time > 90, () => {
    const { x, z } = s.flight.position, r = Math.hypot(x, z);
    far = Math.max(far, r);
    const was = s.flight.velocity.clone();
    const held = s.take.phase === 'air' ? { steering: true, aimDir: new Vector3(x, 0, z).normalize() } : {};
    if (r > TAKEOFF.edge[0]) sharpest = Math.max(sharpest, was.angleTo(s.last ?? was) / DT);
    s.last = was;
    return held;
  });
  assert.ok(far > TAKEOFF.edge[0] && far < TAKEOFF.edge[1] + 60, `${far.toFixed(0)} from the tower at the farthest`);
  assert.ok(sharpest < 1.6, `${sharpest.toFixed(2)} rad/s`);
});

test('past the land no aim is turned home through straight down or up: it climbs or dives as it is held, no more', () => {
  const bad = [], DEG = Math.PI / 180, open = { ...solids.full, clear: () => true }; // with nothing to keep clear of, all that turns it is the edge
  for (const ground of [open, solids.full]) for (const pitch of [-80, -30, -6, -1.7, -0.5, 0.5, 1.7, 6]) for (const beside of [-4, -1, 0, 1, 4]) {
    const s = start({ ground });
    until(s, (x) => x.take.phase === 'air');
    s.flight.position.set(brink(0) - 108, 300, 0); // out over the last of the top, with the drop before it
    s.flight.velocity.set(60, 0, 0);
    let sharpest = 0, far = 0, was = null, side = 0, turns = 0;
    const from = s.time;
    until(s, (x) => x.time > from + 60 || x.take.phase !== 'air', () => {
      const { x, y, z } = s.flight.position, r = Math.hypot(x, z), v = s.flight.velocity, a = Math.atan2(z, x) + beside * DEG, up = pitch * DEG;
      far = Math.max(far, r);
      if (r > TAKEOFF.edge[0]) {
        const own = Math.min(pitch, 0) - 4, dive = Math.asin(v.y / v.length()) / DEG;
        if (ground === open && dive < own) bad.push(`held ${pitch} up, ${beside} beside: it dives at ${dive.toFixed(0)}, ${y.toFixed(0)} high`);
        if (ground !== open && y < terrain.surfaceAt(x, z)) bad.push(`held ${pitch} up, ${beside} beside: ${y.toFixed(0)} high, in the ground`);
        if (was && ground === open) sharpest = Math.max(sharpest, was.angleTo(v) / DT);
        const round = Math.sign(x * v.z - z * v.x);
        if (round !== side) turns++;
        side = round;
      }
      was = v.clone();
      return { steering: true, aimDir: new Vector3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)) };
    });
    if (sharpest > 1.6) bad.push(`held ${pitch} up, ${beside} beside: ${sharpest.toFixed(2)} rad/s`);
    if (far > TAKEOFF.edge[1] + 60) bad.push(`held ${pitch} up, ${beside} beside: ${far.toFixed(0)} out`);
    if (turns > 12) bad.push(`held ${pitch} up, ${beside} beside: it cannot settle which way round, ${turns} times`);
  }
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} in all`);
});

test('wedged against the cliff, it is lifted out, whatever is held', () => {
  for (const hand of [() => ({}), (s) => ({ steering: true, aimDir: toward(s, 0, LEVEL, 0) }), (s) => ({ steering: true, aimDir: toward(s, -387, 0, -325) })]) {
    const s = start({ ground: solids.full });
    until(s, (x) => x.take.phase === 'air');
    s.flight.position.set(-387.5, 189.8, -325.6);
    const from = s.time;
    until(s, (x) => x.flight.position.distanceTo(new Vector3(-387.5, 189.8, -325.6)) > 40, hand, 12);
    assert.ok(s.time - from < 12);
  }
});

for (const [name, ground] of Object.entries(solids)) test(`nothing is ever flown into, ${name}: dived at, boosted at, thrown about`, () => {
  const rng = createRng(5).fork(name);
  let stopped = 0, flown = 0;
  for (let flight = 0; flight < 24; flight++) {
    const s = start({ ground }), last = new Vector3();
    const out = flight % 2 ? 330 : 560; // the town, or the whole of the land and the cliffs round it
    let aim = new Vector3(), next = 0, boost = false, slow = 0, steps = 0, spot = new Vector3(), since = 0, longest = 0, inside = 0;
    until(s, (x) => x.take.phase === 'air');
    s.flight.position.y += 12; // off the deck, which it was standing on
    last.copy(s.flight.position);
    while (s.time < 45 && s.take.phase === 'air') {
      if (s.time > next) { // at the tower's foot, a lot, a wall, the strip's cutting or the ground
        next = s.time + rng.range(0.4, 4);
        boost = rng.chance(0.4);
        const a = rng.range(0, Math.PI * 2), r = flight % 6 === 4 ? 12 : rng.range(0, out); // …some at the tower again and again, between its blades
        aim = flight % 6 === 4 ? [Math.cos(a) * r, rng.range(300, 370), Math.sin(a) * r] : [Math.cos(a) * r, LEVEL + rng.range(-20, 90), Math.sin(a) * r];
      }
      s.step({ steering: true, boost, aimDir: toward(s, ...aim) });
      const p = s.flight.position;
      inside = ground.clear(p.x, p.y, p.z) ? 0 : inside + p.distanceTo(last); // taken out of a corner it may clip one, no more
      assert.ok(inside < 3, `in something at ${p.toArray().map((v) => v.toFixed(1))}, ${s.time.toFixed(1)} s`);
      assert.ok(p.distanceTo(last) < 4, `thrown ${p.distanceTo(last).toFixed(1)}`);
      if (p.distanceTo(spot) > 6) { spot = p.clone(); since = s.time; }
      longest = Math.max(longest, s.time - since);
      if (p.distanceTo(last) < 0.15) slow++;
      steps++;
      last.copy(p);
    }
    stopped += slow;
    flown += steps;
    assert.ok(longest < 3, `held in one place for ${longest.toFixed(1)} s, last at ${last.toArray().map((v) => v.toFixed(1))}`);
  }
  assert.ok(stopped < flown * 0.02, `stopped for ${stopped} of ${flown} steps`);
});

test('what is seen is what is solid, and the gaps between can be flown', () => {
  const { clear, floor } = solids.full;
  for (const state of ['full']) for (const p of pointsOf(BASE_STATES[state])) for (let i = 0; i < p.length; i += 9 * 37) assert.ok(!(Math.abs(p[i]) < 560 && Math.abs(p[i + 2]) < 560 && p[i + 1] > LEVEL - 30) || !clear(p[i], p[i + 1], p[i + 2]), 'a drawn corner is solid');
  for (const { x, z } of LOTS) assert.ok(!clear(x, LEVEL + 6, z) && clear(x, LEVEL + 70, z));
  assert.ok(Math.abs(floor(-100, 300) - topAt(-100, 300)) < 2);
  // Straight ways through, that a ship's middle can fly end to end.
  const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); for (let i = 0; i <= n; i++) if (!clear(...a.map((v, k) => v + ((b[k] - v) * i) / n))) return i / n; return 1; };
  assert.equal(line([-180, STRIP_DECK + 6, STRIP.z], [430, STRIP_DECK + 6, STRIP.z]), 1, 'all along the strip, under its bridges');
  // Between the town's steps and the ring of buildings: as wide as is flown round the tower.
  let round = 0, widest = 0;
  for (let deg = 0; deg < 360; deg++) {
    const a = (deg * Math.PI) / 180, free = [];
    for (let r = 100; r < 215; r += 2) if (clear(Math.cos(a) * r, LEVEL + 34, Math.sin(a) * r)) free.push(r);
    if (free.length > 5) round++;
    widest = Math.max(widest, free.length * 2);
  }
  assert.ok(round > 340, `a way round the tower at 34 up: ${round} of 360 degrees open, ${widest} wide at most`);
});

test('a hand that threads a gap keeps it: nothing in the way, nothing is turned', () => {
  const s = start();
  until(s, (x) => x.take.phase === 'air');
  s.flight.position.set(-150, STRIP_DECK + 6, STRIP.z);
  s.flight.velocity.set(50, 0, 0);
  while (s.flight.position.x < 330) {
    s.step({ steering: true, aimDir: toward(s, 600, STRIP_DECK + 6, STRIP.z) });
    assert.ok(Math.abs(s.flight.position.z - STRIP.z) < 1.5 && Math.abs(s.flight.position.y - STRIP_DECK - 6) < 3, `off it at ${s.flight.position.toArray().map(Math.round)}`);
  }
});

test('a minute of flying about, then a climb, gives the same run as hands off, and as Boost', () => {
  const ways = {
    off: () => ({}),
    about: (s) => (s.take.phase !== 'air' ? {} : { steering: true, aimDir: s.time < 65 ? toward(s, 120 * Math.cos(s.time / 5), 270, 120 * Math.sin(s.time / 5)) : new Vector3(0.3, 0.9, 0.2).normalize() }),
    dived: (s) => (s.take.phase !== 'air' ? {} : { steering: true, aimDir: s.time < 15 ? new Vector3(0.2, -1, 0.1).normalize() : new Vector3(0, 0.9, 0.3).normalize() }),
    boost: () => ({ boost: true }),
  };
  const sectors = Object.entries(ways).map(([name, hand]) => {
    const run = createRun(1234), before = JSON.stringify(run), s = start();
    until(s, gone, hand);
    if (name === 'about') assert.ok(at(s, 'cloud') > 62);
    assert.equal(JSON.stringify(run), before, `${name}: the run is untouched`);
    return JSON.stringify(sectorOptions(run));
  });
  assert.ok(sectors.every((o) => o === sectors[0]) && sectors[0].length > 100);
});

test('in space the planet is never flown into, nor space left', () => {
  const s = start();
  until(s, (x) => x.take.phase === 'space');
  const middle = new Vector3(...BELOW.pos);
  for (let i = 0; i < 60 * 40; i++) s.step({ steering: true, aimDir: toward(s, ...BELOW.pos) });
  assert.ok(s.flight.position.distanceTo(middle) > BELOW.radius + 60, `${(s.flight.position.distanceTo(middle) - BELOW.radius).toFixed(0)} over it`);
  let far = 0;
  for (let i = 0; i < 60 * 60; i++) { s.step({ steering: true, aimDir: new Vector3(0, 0, -1) }); far = Math.max(far, s.flight.position.length()); }
  assert.ok(far < TAKEOFF.edge[1] + 100);
  assert.equal(upOf(s.flight.quaternion, new Vector3()).length().toFixed(3), '1.000');
});

// ---------- your satellite, in the space over it ----------

const spaceWith = (sat) => spaceOver(createSim({ seed: SPACE_OVER, tuning: { ...TUNING_DEFAULTS }, bare: { rocks: [] } }), 12, sat).satOver;
const SATS = [1, 2, 3, 4].map((level) => spaceWith({ level }));
const inSpace = (s) => { until(s, (x) => x.take.phase === 'space'); return s; };
/** How near `s` comes to the hull of `over`'s satellite over `n` steps of `hand`, or till it is away; what each step has is given to `each`. */
function nearest(s, over, n, hand = () => ({}), each = () => {}) {
  let near = Infinity;
  for (let i = 0; i < n && !gone(s); i++) { s.step(hand(s)); near = Math.min(near, hullGap(over.body, s.flight.position)); each(s); }
  return near;
}

test('the space over your base has your satellite, its level, whole or broken; without one there is none', () => {
  for (const sat of [{ level: 1 }, { level: 3 }, { level: 4, broken: true }]) {
    const over = spaceWith(sat);
    assert.deepEqual(over.sat, sat);
    assert.equal(over.body.plan, SAT_PLANS[sat.level - 1]);
    assert.ok(!over.solid.clear(...over.stands.place), 'it is solid');
  }
  for (const none of [null, undefined]) assert.equal(spaceWith(none), null);
});

test('it is the first thing you see: all of it before you to the right, a fifth of the view high at I and a third at IV, upright over Cairn, its front to you', () => {
  const up = new Vector3(...BELOW.pos).negate().normalize(), half = Math.tan((BASE_FOV * Math.PI) / 360);
  SATS.forEach(({ stands: { place, up: itsUp, faces } }, n) => {
    const { radius } = SAT_PLANS[n], deep = -place.z, x = place.x / deep / half, y = place.y / deep / half, r = radius / deep / half;
    assert.ok(r > [0.2, 0.22, 0.27, 0.3][n] && r < 0.4, `level ${n + 1} is ${r.toFixed(2)} of the view high`);
    assert.ok(x - r > 0 && x + r < 1.5 && Math.abs(y) + r < 0.8, `level ${n + 1} stands at ${x.toFixed(2)}, ${y.toFixed(2)} of it, all in view`);
    assert.ok(itsUp.distanceTo(up) < 1e-6);
    assert.ok(faces.dot(place.clone().negate().normalize()) > 0.75 && Math.abs(faces.dot(up)) < 1e-6);
  });
});

test('off by itself, or by Boost held as soon as you are there, you never come near it, and nothing turns you', () => {
  SATS.forEach((over, n) => {
    for (const hand of [() => ({}), (s) => ({ boost: s.take.phase === 'space' && s.time > at(s, 'space') + 0.1, aimDir: new Vector3(0, 0, -1) })]) {
      for (const params of [FLIGHT_DEFAULTS, { ...FLIGHT_DEFAULTS, maxSpeed: 90, boostSpeed: 220 }]) {
        const s = inSpace(start({ params, over })), bare = inSpace(start({ params })), near = nearest(s, over, 60 * 20, hand);
        until(bare, gone, hand);
        assert.ok(gone(s) && near > 35, `level ${n + 1}: ${near.toFixed(0)} off it`);
        assert.deepEqual(s.flight.position.toArray(), bare.flight.position.toArray(), 'just as without it');
      }
    }
  });
});

test('flown at, it turns you aside: from every side, at its middle and its edges, boosting too, you are never in it nor held by it', () => {
  SATS.forEach((over, n) => {
    const { radius } = SAT_PLANS[n], { place } = over.stands, rng = createRng(7).fork(`sat${n}`), any = () => new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
    for (let k = 0; k < 12; k++) {
      const s = inSpace(start({ over })), to = k ? any().multiplyScalar(radius * 0.6).add(place) : place;
      if (k > 1) s.flight.position.copy(any().normalize()).multiplyScalar(radius + 120).add(place);
      let still = 0, longest = 0;
      const was = s.flight.position.clone(), on = s.flight.position.clone().sub(to).negate().normalize();
      // At it for 8 s, then straight on the way you came: past it.
      const near = nearest(s, over, 60 * 16, (x) => ({ steering: true, aimDir: k % 2 ? on : x.time - at(x, 'space') < 8 ? toward(x, ...to) : on, boost: k % 3 === 2 }), (x) => {
        still = x.flight.position.distanceTo(was) < 0.02 ? still + 1 : 0;
        longest = Math.max(longest, still);
        was.copy(x.flight.position);
      });
      assert.ok(near > 5, `level ${n + 1}, ${k}: ${near.toFixed(1)} off its hull`);
      assert.ok(longest < 60, `level ${n + 1}, ${k}: held for ${longest} steps`);
      if (k % 2) assert.ok(gone(s) || s.flight.position.clone().sub(place).dot(on) > 0, `level ${n + 1}, ${k}: past it`);
    }
  });
});

// ---------- a visit's way in ----------

/** A visit's way in, flown as `start` flies a take-off. */
function coming({ ground = solids.full, params = FLIGHT_DEFAULTS, radius = 3, at: from = null, to = null } = {}) {
  const flight = createFlightState({ params }), take = createTakeoff({ flight, params, solids: () => ground, coming: radius }), log = [];
  if (from) {
    flight.position.set(...from);
    flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), to);
    flight.velocity.copy(to).multiplyScalar(params.maxSpeed);
  }
  let time = 0;
  return {
    take, log, flight,
    get time() { return time; },
    step(held = {}) {
      time += DT;
      for (const e of take.step(DT, { ...handsOff(flight), aimUp: UP.clone(), ...held }, Boolean(held.steering))) log.push([e.type, time]);
    },
  };
}
const down = (s) => s.take.phase === 'down';
/** Down where a ship stands on the strip, still, nose to the drop: where a take-off starts. */
function stands(s) {
  const { position, quaternion, velocity } = s.flight;
  assert.ok(position.distanceTo(new Vector3(STAND_X, STANDS, STRIP.z)) < 1e-3, position.toArray().join());
  assert.ok(forwardOf(quaternion, new Vector3()).angleTo(new Vector3(1, 0, 0)) < 1e-3);
  assert.equal(velocity.length(), 0);
}

test('coming in with no hand on the controls: down on the strip in 10 to 15 s, for every ship', () => {
  for (const maxSpeed of [48, 60, 83]) {
    const s = coming({ params: { ...FLIGHT_DEFAULTS, maxSpeed, boostSpeed: 150 } });
    until(s, down);
    stands(s);
    assert.ok(s.time > 9 && s.time < 16, `${maxSpeed}: ${s.time.toFixed(1)} s`);
    assert.deepEqual(s.log.map(([type]) => type), ['glide', 'landed']);
  }
});

test('Boost held there is down in under 3 s, from the first step or later', () => {
  for (const wait of [0, 4]) {
    const s = coming();
    until(s, down, () => ({ boost: s.time >= wait }));
    stands(s);
    assert.ok(s.time - wait < 3, `${(s.time - wait).toFixed(1)} s`);
    assert.deepEqual(s.log.map(([type]) => type), ['rush', 'glide', 'landed']);
  }
});

test('flown in by hand, off the middle and askew, the strip\'s end takes you in', () => {
  for (const [y, z, dy, dz] of [[0, 0, 0, 0], [12, 14, 0, 0], [-6, -14, 0, 0], [60, 90, 10, -10], [40, -120, 0, 10]]) {
    const end = new Vector3(STRIP_END, STANDS + 16 + dy, STRIP.z + dz), from = [STRIP_END + 150, STANDS + 16 + y, STRIP.z + z], to = end.clone().sub(new Vector3(...from)).normalize();
    const s = coming({ at: from, to });
    until(s, down, () => ({ steering: true, aimDir: s.take.phase === 'coming' ? end.clone().sub(s.flight.position).normalize() : to }), 15);
    stands(s);
  }
});

test('from anywhere over the base, once let go of, it finds its own way in and goes through nothing', () => {
  for (const [name, ground] of Object.entries(solids)) {
    const rng = createRng(name.length);
    for (let i = 0; i < 25; i++) {
      let from;
      do from = [rng.range(-450, 900), rng.range(LEVEL + 10, LEVEL + 230), rng.range(-450, 500)]; while (!ground.clear(...from));
      const s = coming({ ground, at: from, to: new Vector3(rng.range(-1, 1), rng.range(-0.4, 0.4), rng.range(-1, 1)).normalize() });
      until(s, down, () => { const { x, y, z } = s.flight.position; if (s.take.phase === 'coming') assert.ok(ground.clear(x, y, z), `${name} ${i}: in something at ${[x, y, z].map(Math.round)}`); return {}; }, 90);
      stands(s);
    }
  }
});

test('a hand that never lets go is held by nothing: up to the clouds, out past the edge and into the ground it is turned back', () => {
  for (const aim of [[0, 1, 0], [1, 0.1, 0], [0, -1, 0], [-1, 0.2, 0.3], [0.2, 0, -1]]) {
    const s = coming(), aimDir = new Vector3(...aim).normalize();
    for (let i = 0; i < 60 / DT && !down(s); i++) {
      s.step({ steering: true, aimDir });
      assert.ok(s.flight.position.y < TAKEOFF.haze + 20, 'below the clouds');
      assert.ok(Math.hypot(s.flight.position.x, s.flight.position.z) < COMING.edge[1] + 200);
    }
    until(s, down, undefined, 150);
  }
});
