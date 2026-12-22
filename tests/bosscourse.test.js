// The course a boss flies (the boss presence design, §2 and §5): straight legs past the player at arm's length, a surge
// on each and an ease for its turn, side-on to them, clear of bodies, of the arena's edge and of the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, shipGap } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { createSim } from '../src/sim/world.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { DT, controls, landed } from './simkit.js';

/** The bosses that fly a course. */
const COURSED = Object.keys(BOSS_PHASES).filter((role) => ROLE_STATS[role].course);
const SEEDS = [1, 2, 3];
// Where it arrives in open space, by seed: ahead, above to starboard, below astern, near overhead.
const START = [new Vector3(0, 0, -600), new Vector3(420, 300, -300), new Vector3(-250, -420, 350), new Vector3(60, 580, 90)];
const SIDE_ON = Math.cos(Math.PI / 4); // side-on: the player within 45° of straight off its flank
const DEG = 180 / Math.PI;
const UP = new Vector3(0, 1, 0);

const still = (sim) => {
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim, { throttle: -1 });
};
/** Round the boss at cruise, 400 off, one way or the other. */
const circle = (way) => (sim, boss) => {
  const out = sim.player.flight.position.clone().sub(boss.flight.position), d = out.length();
  out.divideScalar(d);
  return controls(sim, { aimDir: new Vector3(0.3, 1, 0.2).multiplyScalar(way).normalize().cross(out).normalize().addScaledVector(out, (400 - d) / 100).normalize(), throttle: 1 });
};
const circling = circle(1);

/** `seconds` of a `role` boss unhurt about `pilot`, in open space or, with `sector`, among a real one's bodies, arriving where it would: what it did. */
function fly(role, pilot, { seed, seconds = 90, options = { environment: 'belt', bare: {} } }) {
  const sim = createSim({ seed, ...options });
  sim.invincible = true;
  const boss = landed(sim.spawnBoss(options.sector ? undefined : START[seed % START.length].clone(), role)), f = boss.flight, me = sim.player.flight;
  const to = new Vector3(), was = me.position.clone().sub(f.position).normalize(), nose = new Vector3();
  const out = { sim, boss, round: 0, sideOn: 0, legs: [], near: Infinity, body: Infinity, edge: Infinity, speeds: [], turning: 0 };
  let leg = null;
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
    sim.step(DT, pilot(sim, boss));
    sim.drainEvents();
    const speed = f.velocity.length();
    if (boss.ai.course.legs !== leg?.n) out.legs.push(leg = { n: boss.ai.course.legs, low: Infinity, high: 0 });
    leg.low = Math.min(leg.low, speed);
    leg.high = Math.max(leg.high, speed);
    out.speeds.push(speed);
    to.copy(me.position).sub(f.position).normalize();
    out.round += to.angleTo(was) * DEG;
    was.copy(to);
    if (Math.abs(forwardOf(f.quaternion, nose).dot(to)) < SIDE_ON) out.sideOn += DT / seconds;
    out.near = Math.min(out.near, shipGap(boss, me.position, 1));
    for (const b of sim.bodies) out.body = Math.min(out.body, b.pos.distanceTo(f.position) - b.harm - boss.radius);
    out.edge = Math.min(out.edge, sim.plan.arena - f.position.length());
  }
  out.round *= 60 / seconds;
  return out;
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the carrier flies a course', () => assert.ok(COURSED.includes('carrier')));

for (const role of COURSED) {
  test(`the ${role} surges onto each leg and eases for its turn, its speed rising and falling by a third`, (t) => {
    for (const seed of SEEDS) {
      const { legs, speeds } = fly(role, still, { seed });
      const whole = legs.slice(1, -1); // the first is its arrival, the last cut short
      t.diagnostic(`seed ${seed}: ${legs.length} legs, ${mean(speeds).toFixed(0)} on average, ${whole.map((l) => `${l.low.toFixed(0)}–${l.high.toFixed(0)}`).join(', ')}`);
      assert.ok(whole.length >= 2, `seed ${seed}: ${legs.length} legs`);
      for (const l of whole) assert.ok(l.low <= (2 / 3) * l.high, `seed ${seed}: ${l.low.toFixed(1)} to ${l.high.toFixed(1)}`);
    }
  });

  test(`the ${role} goes at least 200° round a still pilot a minute, side-on to one at least half of phase 1`, (t) => {
    for (const [name, pilot] of [['still', still], ['circling', circling], ['circling back', circle(-1)]]) for (const seed of SEEDS) {
      const r = fly(role, pilot, { seed });
      t.diagnostic(`${name}, seed ${seed}: ${r.round.toFixed(0)}° a minute, side-on ${(100 * r.sideOn).toFixed(0)}%, never nearer than ${r.near.toFixed(0)}`);
      if (name === 'still') assert.ok(r.round >= 200, `seed ${seed}: ${r.round.toFixed(0)}° a minute`);
      assert.ok(r.sideOn >= 0.5, `${name}, seed ${seed}: side-on ${(100 * r.sideOn).toFixed(0)}% of the time`);
    }
  });

  test(`the ${role} parades level: its nose within 25° of the horizon nine tenths of the time, however it arrived`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const nose = new Vector3();
      let steep = 0, n = 0;
      fly(role, (sim, boss) => {
        if (sim.time > 10) { n++; if (Math.abs(Math.asin(forwardOf(boss.flight.quaternion, nose).y)) * DEG > 25) steep++; }
        return still(sim);
      }, { seed, seconds: 60 });
      assert.ok(steep / n < 0.1, `seed ${seed}: steep ${((100 * steep) / n).toFixed(0)}% of the time`);
    }
  });

  test(`the ${role} never rams: one parked on its bow, or come close, is left standing`, (t) => {
    for (const seed of SEEDS) for (const ahead of [200, 300, 450]) {
      let parked = null;
      const r = fly(role, (sim, boss) => {
        const p = sim.player.flight;
        if (!parked && sim.time > 12) { // on its bow, once it is under way
          parked = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(ahead).add(boss.flight.position);
          p.position.copy(parked);
        }
        return still(sim);
      }, { seed, seconds: 45 });
      t.diagnostic(`seed ${seed}, parked ${ahead} ahead: came to ${r.near.toFixed(0)}`);
      assert.ok(r.near > 20, `seed ${seed}, parked ${ahead} ahead: came to ${r.near.toFixed(0)}`);
    }
  });

  test(`the ${role} never flies into a body or out of the arena`, () => {
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) {
      const r = fly(role, circling, { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(r.body > 0, `${environment}, seed ${seed}: ${(-r.body).toFixed(0)} into a body`);
      assert.ok(r.edge > 0, `${environment}, seed ${seed}: ${(-r.edge).toFixed(0)} past the edge`);
    }
  });

  test(`the ${role} gives a pilot parked on the arena's edge room, whatever else it is short of`, () => {
    for (const environment of ENVIRONMENTS) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { near } = fly(role, (sim) => {
        sim.player.flight.position.set(Math.cos(2 * seed), 0, Math.sin(2 * seed)).multiplyScalar(sim.plan.arena - 20);
        return still(sim);
      }, { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(near > 90, `${environment}, seed ${seed}: came to ${near.toFixed(0)}`);
    }
  });

  test(`the ${role} never puts its middle in a body's harm about a pilot who cruises to and fro by one`, () => {
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) {
      let body = null, r = 0;
      const out = fly(role, (sim) => {
        const me = sim.player.flight;
        if (!body && sim.bodies.length) {
          body = sim.bodies.reduce((a, c) => (a.pos.length() - a.harm < c.pos.length() - c.harm ? a : c));
          r = body.harm + 250;
        }
        if (body) { // along an arc on the arena's side of it, at cruise
          const at = (t) => body.pos.clone().negate().setY(0).normalize().applyAxisAngle(UP, (Math.abs(((60 * t) % (2.4 * r)) - 1.2 * r) - 0.6 * r) / r).multiplyScalar(r).add(body.pos);
          me.position.copy(at(sim.time));
          me.velocity.copy(at(sim.time + 0.05)).sub(me.position).multiplyScalar(20);
        }
        return controls(sim, { throttle: 0 });
      }, { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(out.body > -out.boss.radius, `${environment}, seed ${seed}: ${(-out.body).toFixed(0)} into a body`); // what a ship's middle is out of does not hurt it
    }
  });

  test(`the ${role} keeps out of the bodies' harm about a pilot who hides by one`, (t) => {
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) for (const off of [60, 200]) {
      let spot = null;
      const r = fly(role, (sim) => {
        const me = sim.player.flight.position;
        if (!spot && sim.bodies.length) { // beside the nearest body, on the arena's inside of it
          const b = sim.bodies.reduce((a, c) => (a.pos.distanceTo(me) - a.harm < c.pos.distanceTo(me) - c.harm ? a : c));
          spot = b.pos.clone().negate().normalize().multiplyScalar(b.harm + off).add(b.pos);
        }
        if (spot) me.copy(spot);
        return still(sim);
      }, { seed, seconds: 150, options: { environment, sector: { number: 1, boss: role } } });
      if (r.body < 40 || r.edge < 40) t.diagnostic(`${environment}, seed ${seed}, ${off} off a body: ${r.body.toFixed(0)} from a body, ${r.edge.toFixed(0)} from the edge`);
      assert.ok(r.body > 0, `${environment}, seed ${seed}, ${off} off a body: ${(-r.body).toFixed(0)} into a body`);
      assert.ok(r.edge > 0, `${environment}, seed ${seed}, ${off} off a body: ${(-r.edge).toFixed(0)} past the edge`);
    }
  });
}
