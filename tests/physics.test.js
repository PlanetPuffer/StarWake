import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { GRAVITY, gravityAt } from '../src/sim/gravity.js';
import { FLIGHT_DEFAULTS as P, KNOCK, createFlightState, knockFlight, stepFlight, steerTo, forwardOf } from '../src/sim/flight.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls } from './simkit.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const idle = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false };
const fly = (s, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) stepFlight(s, idle, P, DT); };
/** Angle in degrees between the velocity and the nose. */
const offNose = (s) => (s.velocity.angleTo(forwardOf(s.quaternion, new Vector3())) * 180) / Math.PI;
/** A rotation whose forward (-Z) points along `dir`. */
const facingAlong = (dir) => new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), dir.clone().normalize());

// ---------- gravity ----------

test('gravity points at the body and is its surface pull at the surface, a quarter of it at twice the radius', () => {
  const body = { pos: new Vector3(100, 0, 0), radius: 50 };
  const surface = gravityAt([body], new Vector3(50, 0, 0), new Vector3());
  assert.ok(near(surface.x, GRAVITY.perRadius * 50) && near(surface.y, 0) && near(surface.z, 0));
  const twice = gravityAt([body], new Vector3(0, 0, 0), new Vector3());
  assert.ok(near(twice.x, GRAVITY.perRadius * 50 / 4));
});

test('a bigger body pulls harder at the same relative distance', () => {
  const small = gravityAt([{ pos: new Vector3(), radius: 100 }], new Vector3(200, 0, 0), new Vector3()).length();
  const big = gravityAt([{ pos: new Vector3(), radius: 500 }], new Vector3(1000, 0, 0), new Vector3()).length();
  assert.ok(near(big, small * 5, 1e-9), `${big} vs ${small}`);
});

test('the pull fades between 2 and 3 radii and is gone past 3', () => {
  const body = [{ pos: new Vector3(), radius: 100 }];
  const at = (d) => gravityAt(body, new Vector3(d, 0, 0), new Vector3()).length();
  const unfaded = (d) => GRAVITY.perRadius * 100 * (100 / d) ** 2;
  assert.ok(near(at(199), unfaded(199)), 'full strength inside 2 radii');
  assert.ok(at(250) > 0 && at(250) < unfaded(250), 'fading');
  assert.equal(at(300), 0);
  assert.equal(at(900), 0);
});

test('pulls from several bodies add up, and a ship inside a body is pulled at surface strength, not more', () => {
  const pair = [{ pos: new Vector3(-100, 0, 0), radius: 40 }, { pos: new Vector3(100, 0, 0), radius: 40 }];
  assert.ok(gravityAt(pair, new Vector3(), new Vector3()).length() < 1e-12, 'equal and opposite cancel');
  const inside = gravityAt([{ pos: new Vector3(), radius: 40 }], new Vector3(10, 0, 0), new Vector3()).length();
  assert.ok(near(inside, GRAVITY.perRadius * 40));
});

// ---------- the knock ----------

/** A ship moving along +X at 60 with its nose on its velocity, as if it had just been shoved sideways. */
function sideways() {
  const s = createFlightState({ quaternion: facingAlong(new Vector3(0, 0, -1)) });
  s.velocity.set(60, 0, 0);
  return s;
}

test('a knock keeps the velocity off the nose for a moment, then it lines up again', () => {
  const plain = sideways();
  const knocked = sideways();
  knockFlight(knocked, new Vector3(0, 0, 1), 1);
  fly(plain, 0.2); fly(knocked, 0.2);
  assert.ok(offNose(knocked) > offNose(plain) + 15, `knocked ${offNose(knocked)}° vs ${offNose(plain)}°`);
  fly(knocked, 2.8);
  assert.ok(offNose(knocked) < 1, `still ${offNose(knocked)}° off the nose`);
});

test('a knock turns the nose away from the surface it hit', () => {
  const s = createFlightState({ quaternion: facingAlong(new Vector3(1, 0, -1)) });
  const normal = new Vector3(-1, 0, 0); // a wall on the ship's right, facing back at it
  const before = forwardOf(s.quaternion, new Vector3()).dot(normal);
  knockFlight(s, normal, 1);
  fly(s, 0.3);
  assert.ok(forwardOf(s.quaternion, new Vector3()).dot(normal) > before + 0.2, 'the nose did not turn away');
});

test('a head-on knock still tumbles the ship', () => {
  const s = createFlightState({ quaternion: facingAlong(new Vector3(0, 0, -1)) });
  knockFlight(s, new Vector3(0, 0, 1), 1);
  fly(s, 0.3);
  assert.ok(forwardOf(s.quaternion, new Vector3()).angleTo(new Vector3(0, 0, -1)) > 0.2);
});

test('grinding into a surface does not wind the tumble up past one kick', () => {
  const once = createFlightState();
  knockFlight(once, new Vector3(0, 1, 0), 0.1);
  const grind = createFlightState();
  for (let i = 0; i < 60; i++) knockFlight(grind, new Vector3(0, 1, 0), 0.1);
  assert.ok(near(grind.spin.length(), once.spin.length(), 1e-9));
});

const AHEAD = new Vector3(0, 0, -1);
const UP = new Vector3(0, 1, 0);
/** One step as the game flies it: the pilot holds the aim on `aim` and steers the nose to it. */
const hold = (s, aim, throttle = 0) => stepFlight(s, { ...steerTo(s, aim, UP), throttle, boost: false }, P, DT);
const noseOffAim = (s, aim) => (forwardOf(s.quaternion, new Vector3()).angleTo(aim) * 180) / Math.PI;

test('after a head-on bounce the ship never speeds up tail-first, and is flying on its nose again', () => {
  const s = createFlightState({ quaternion: facingAlong(AHEAD) });
  s.velocity.set(0, 0, 6); // what a head-on crash leaves: a little speed straight back off the rock
  knockFlight(s, new Vector3(0, 0, 1), 1);
  let back = 0;
  for (let i = 0; i < 3 / DT; i++) {
    hold(s, AHEAD, 1);
    back = Math.max(back, s.velocity.z);
  }
  assert.ok(back <= 6 + 1e-9, `backed away at ${back}`);
  assert.ok(offNose(s) < 2, `still ${offNose(s)}° off the nose`);
  assert.ok(s.velocity.length() > 40, `only ${s.velocity.length()} u/s`);
});

test('a hard knock swings the nose visibly even while the pilot holds the aim, then the nose comes back', () => {
  const s = createFlightState({ quaternion: facingAlong(AHEAD) });
  knockFlight(s, new Vector3(1, 0, 0), 1); // a wall on the left
  let swing = 0;
  for (let i = 0; i < 0.6 / DT; i++) {
    hold(s, AHEAD);
    swing = Math.max(swing, noseOffAim(s, AHEAD));
  }
  assert.ok(swing > 15, `the nose only swung ${swing}°`);
  for (let i = 0; i < 1.5 / DT; i++) hold(s, AHEAD);
  assert.ok(noseOffAim(s, AHEAD) < 2, `still ${noseOffAim(s, AHEAD)}° off the aim`);
});

test('a knock and its tumble run out completely', () => {
  const s = createFlightState();
  knockFlight(s, new Vector3(0, 1, 0), 1);
  fly(s, KNOCK.base + KNOCK.perSeverity + 0.1);
  assert.equal(s.knock, 0);
  fly(s, 3);
  assert.equal(s.spin.length(), 0);
});

// ---------- in the sim ----------

const largestRock = (sim) => sim.asteroids.filter((a) => !a.satellite).reduce((a, b) => (b.radius > a.radius ? b : a)); // not a derelict

/** The player `gap` units off the surface of a sphere, moving at it at `speed` along `dir`, nose on its velocity. */
function approach(sim, center, radius, dir, speed, gap = 1) {
  const p = sim.player.flight;
  const out = new Vector3(0, 0, 1);
  p.position.copy(center).addScaledVector(out, radius + sim.player.plan.radius * 0.8 + gap);
  p.velocity.copy(dir).setLength(speed);
  p.quaternion.copy(facingAlong(dir));
  return out;
}

test('a head-on crash into a rock keeps little of its speed and knocks the ship', () => {
  const sim = createSim({ seed: 2 });
  sim.invincible = true;
  const rock = largestRock(sim);
  const n = approach(sim, rock.pos, rock.radius, new Vector3(0, 0, -1), 60, 0.5);
  sim.step(DT, controls(sim, { throttle: 1 }));
  const v = sim.player.flight.velocity;
  assert.ok(v.dot(n) >= 0 && v.dot(n) <= 0.11 * 60, `rebound ${v.dot(n)}`);
  assert.ok(sim.player.flight.knock > 0, 'no knock');
});

test('a crash scrapes off speed along the surface, more the harder it hits', () => {
  const scrape = (closing) => {
    const sim = createSim({ seed: 2 });
    sim.invincible = true;
    const rock = largestRock(sim);
    approach(sim, rock.pos, rock.radius, new Vector3(30, 0, -closing), Math.hypot(30, closing), 0.3);
    sim.player.flight.throttle = 0;
    sim.step(DT, controls(sim));
    return Math.abs(sim.player.flight.velocity.x);
  };
  const soft = scrape(3);
  const hard = scrape(40);
  assert.ok(hard < soft - 5, `along the surface: ${hard} after a hard hit, ${soft} after a soft one`);
});

test('a glancing touch slides along the rock with no knock', () => {
  const sim = createSim({ seed: 2 });
  sim.invincible = true;
  const rock = largestRock(sim);
  approach(sim, rock.pos, rock.radius, new Vector3(1, 0, -0.02), 50, 0.2);
  sim.step(DT, controls(sim, { throttle: 1 }));
  assert.equal(sim.player.flight.knock, 0);
  assert.ok(sim.player.flight.velocity.length() > 45, 'it lost its speed');
});

test('a ship flying past a planet is pulled toward it', () => {
  const sim = arena();
  const planet = sim.bodies.find((b) => b.kind === 'planet');
  assert.ok(planet, 'the arena has a planet');
  const toward = planet.pos.clone().normalize(); // approaching from the middle's side, inside the boundary
  const p = sim.player.flight;
  p.position.copy(planet.pos).addScaledVector(toward, -1.4 * planet.radius);
  const tangent = new Vector3().crossVectors(toward, new Vector3(0, 1, 0)).normalize();
  p.quaternion.copy(facingAlong(tangent));
  p.velocity.copy(tangent).setLength(P.minSpeed);
  for (let i = 0; i < 1 / DT; i++) sim.step(DT, controls(sim));
  assert.ok(p.velocity.dot(toward) > 1, `pull ${p.velocity.dot(toward)}`);
});

test('enemies feel the pull too', () => {
  const sim = arena();
  const planet = sim.bodies.find((b) => b.kind === 'planet');
  const toward = planet.pos.clone().normalize();
  const tangent = new Vector3().crossVectors(toward, new Vector3(0, 1, 0)).normalize();
  const e = sim.spawnEnemy('dart', planet.pos.clone().addScaledVector(toward, -1.3 * planet.radius));
  e.stun = 100; // drifting, so its own steering does not hide the pull
  e.flight.quaternion.copy(facingAlong(tangent));
  e.flight.velocity.copy(tangent).setLength(20);
  for (let i = 0; i < 1 / DT; i++) sim.step(DT, controls(sim));
  assert.ok(e.flight.velocity.dot(toward) > 0.5, `pull ${e.flight.velocity.dot(toward)}`);
});

test('a ship at a planet surface climbs out at full throttle', () => {
  const sim = arena();
  const planet = sim.bodies.find((b) => b.kind === 'planet');
  const out = planet.pos.clone().negate().normalize(); // the side facing the middle, inside the boundary
  const p = sim.player.flight;
  p.position.copy(planet.pos).addScaledVector(out, planet.radius + 20);
  p.quaternion.copy(facingAlong(out));
  p.velocity.set(0, 0, 0);
  const start = p.position.distanceTo(planet.pos);
  for (let i = 0; i < 3 / DT; i++) sim.step(DT, controls(sim, { throttle: 1 }));
  assert.ok(p.position.distanceTo(planet.pos) > start + 50);
});
