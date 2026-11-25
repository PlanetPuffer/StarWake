// The raiders' guns on their mounts (see the aimed guns design): the gunboat's domes turn and fire on aim from their
// twin barrels, and the frigate's pods launch along themselves and kick. The dreadnought's tubes are in
// dreadnought.test.js, the drone's nose in drone.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ON_AIM, barrel, gunPoint, pivotPoint } from '../src/sim/pivots.js';
import { ROLE_STATS, leadTarget } from '../src/sim/ai.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls } from './simkit.js';

const DEG = Math.PI / 180;
const MONITOR = 0, BASTION = 1; // looks that plan a gunboat of each design (its domes in line, or side by side)

/** A quiet arena with a gunboat of `look` held still at the origin, its bolts unspread; `where()` is the player. */
function boatArena(look, where) {
  const sim = arena({}, { enemySpread: 0 });
  const boat = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300), new Quaternion(), look);
  const at = boat.flight.position.clone(), pose = boat.flight.quaternion.clone();
  /** The world point `[right, up, back]` of the boat's own frame. */
  const local = (v) => new Vector3(...v).applyQuaternion(pose).add(at);
  const hold = () => {
    boat.flight.position.copy(at);
    boat.flight.velocity.set(0, 0, 0);
    boat.flight.quaternion.copy(pose);
    sim.player.flight.position.copy(local(where));
    sim.player.flight.velocity.set(0, 0, 0);
  };
  return { sim, boat, local, hold };
}

/** Step `seconds` holding things still; `each(events, i)` sees every step's events. */
function steps(sim, hold, seconds, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    sim.step(DT, controls(sim));
    each(sim.drainEvents(), i);
  }
}

const toward = (from, at) => at.clone().sub(from).normalize();
const wrapped = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

test("a gunboat's shots leave its domes' turned muzzles along their barrels, stamping each dome's fired time", () => {
  const { sim, boat, hold } = boatArena(MONITOR, [60, 40, -120]);
  assert.equal(boat.plan.guns.length, 4);
  let shots = 0;
  steps(sim, hold, 4, (events) => {
    for (const ev of events) {
      if (ev.type !== 'shot' || ev.id !== boat.id) continue;
      shots++;
      const g = (boat.gunIndex - 1) % boat.plan.guns.length, k = g >> 1;
      assert.ok(ev.pos.distanceTo(gunPoint(boat, g, new Vector3())) < 1e-9, 'from its muzzle as it stands');
      assert.ok(ev.dir.angleTo(barrel(boat, k, new Vector3())) < 1e-9, 'along its barrel');
      assert.equal(boat.pivots[k].fired, sim.time, 'its kick stamped');
    }
  });
  assert.ok(shots >= 6, `${shots} shots`);
  assert.ok(boat.pivots.every((p) => p.fired > 0), 'both domes fired');
});

test('a gunboat turns its domes at their rate, and holds fire until the next barrel is on the player', () => {
  const { sim, boat, local, hold } = boatArena(MONITOR, [40, 30, 160]); // behind it: a half turn for each dome
  const { rate } = boat.plan.pivots[0];
  const start = barrel(boat, 0, new Vector3()).angleTo(toward(pivotPoint(boat, 0, new Vector3()), local([40, 30, 160])));
  assert.ok(start > 120 * DEG, `it starts ${(start / DEG).toFixed(0)}° off`);
  let first = null, was = boat.pivots.map((p) => ({ ...p }));
  steps(sim, hold, 4, (events, i) => {
    boat.pivots.forEach((p, k) => {
      assert.ok(wrapped(p.yaw - was[k].yaw) <= rate[0] * DT + 1e-12 && Math.abs(p.pitch - was[k].pitch) <= rate[1] * DT + 1e-12, `dome ${k} faster than its rates`);
      assert.ok(p.pitch >= -20 * DEG - 1e-12 && p.pitch <= 90 * DEG + 1e-12, `dome ${k} past its limits`);
    });
    was = boat.pivots.map((p) => ({ ...p }));
    for (const ev of events) {
      if (ev.type !== 'shot' || ev.id !== boat.id) continue;
      first ??= (i + 1) * DT;
      const k = ((boat.gunIndex - 1) % boat.plan.guns.length) >> 1;
      assert.ok(barrel(boat, k, new Vector3()).angleTo(toward(pivotPoint(boat, k, new Vector3()), sim.player.flight.position)) < ON_AIM, `dome ${k} fired off the player`);
    }
  });
  const soonest = (start - ON_AIM) / Math.hypot(...rate);
  assert.ok(first !== null && first >= soonest, `first shot at ${first}, the turn takes at least ${soonest.toFixed(2)}`);
});

test("a bastion's two domes, side by side, each turn on their own about their own centre", () => {
  const { sim, boat, local, hold } = boatArena(BASTION, [0, 2, -8]); // close ahead, between its domes
  assert.equal(boat.plan.design, 'bastion');
  steps(sim, hold, 3);
  const [a, b] = boat.pivots;
  assert.ok(wrapped(a.yaw - b.yaw) > 10 * DEG, `both at ${(a.yaw / DEG).toFixed(1)}° and ${(b.yaw / DEG).toFixed(1)}°`);
  for (const k of [0, 1]) {
    const off = barrel(boat, k, new Vector3()).angleTo(toward(pivotPoint(boat, k, new Vector3()), local([0, 2, -8])));
    assert.ok(off < ON_AIM, `dome ${k} ${(off / DEG).toFixed(1)}° off the player`);
  }
});

test("a gunboat's domes aim on its pose as it fires, so its hull turning under them takes nothing off their aim", () => {
  const { sim, boat, hold } = boatArena(MONITOR, [60, 40, -160]);
  let shots = 0, turned = 0, worst = 0;
  for (let i = 0; i < Math.round(5 / DT); i++) {
    hold(); // its steering turns it through each step from here
    const was = boat.flight.quaternion.clone();
    sim.step(DT, controls(sim));
    turned = Math.max(turned, boat.flight.quaternion.angleTo(was));
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'shot' || ev.id !== boat.id || i * DT < 1) continue; // its domes have come round by then
      shots++;
      const k = ((boat.gunIndex - 1) % boat.plan.guns.length) >> 1, from = pivotPoint(boat, k, new Vector3()), p = sim.player.flight;
      const rel = p.velocity.clone().sub(boat.flight.velocity), lead = new Vector3();
      if (!leadTarget(from, p.position, rel, ROLE_STATS.gunboat.boltSpeed ?? sim.tuning.enemyBoltSpeed, lead)) lead.copy(p.position);
      worst = Math.max(worst, ev.dir.angleTo(toward(from, lead))); // its lead on the player, from where it stands as it fires
    }
  }
  assert.ok(turned > 1 * DEG, `its hull turned at most ${(turned / DEG).toFixed(2)}° a step`);
  assert.ok(shots >= 6, `${shots} shots`);
  assert.ok(worst < 0.5 * DEG, `a shot ${(worst / DEG).toFixed(2)}° off its lead`);
});

test("a gunboat holds fire at a player below its domes' floor", () => {
  const { sim, boat, hold } = boatArena(MONITOR, [0, -150, -40]); // well under its belly
  let shots = 0;
  steps(sim, hold, 3, (events) => { shots += events.filter((e) => e.type === 'shot' && e.id === boat.id).length; });
  assert.equal(shots, 0);
  assert.ok(boat.pivots.every((p) => Math.abs(p.pitch + 20 * DEG) < 1e-9), 'each dome down at its floor');
});

test("a frigate's missiles leave each pod's mouth along the pod, the launch flashing there, and the pods kick", () => {
  const sim = arena({}, {});
  const frigate = sim.spawnEnemy('frigate', new Vector3(0, 0, -300), new Quaternion());
  const at = frigate.flight.position.clone(), pose = frigate.flight.quaternion.clone();
  const hold = () => {
    frigate.flight.position.copy(at);
    frigate.flight.velocity.set(0, 0, 0);
    frigate.flight.quaternion.copy(pose);
    sim.player.flight.position.set(120, 40, -100); // off to one side: a fan toward them would leave the pods' line
    sim.player.flight.velocity.set(0, 0, 0);
  };
  frigate.ai.timer = 0;
  let launch = null;
  steps(sim, hold, DT, (events) => { launch = events.find((e) => e.type === 'missile' && e.owner === 'enemy') ?? null; });
  assert.ok(launch, 'it never launched');
  assert.equal(frigate.pivots[0].fired, sim.time, 'its kick stamped');
  assert.ok(frigate.plan.pivots[0].kick > 0, 'the pods kick back');
  assert.equal(launch.mouths.length, 2);
  launch.mouths.forEach((m, g) => assert.ok(m.distanceTo(gunPoint(frigate, g, new Vector3())) < 1e-9, `pod ${g}'s mouth`));
  const pod = barrel(frigate, 0, new Vector3());
  const missiles = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === frigate.id) missiles.push(o); });
  assert.equal(missiles.length, 2);
  for (const o of missiles) assert.ok(o.vel.angleTo(pod) < 4 * DEG + 1.2 * DT + 1e-6, `${(o.vel.angleTo(pod) / DEG).toFixed(1)}° off its pod`);
});

test("two runs of a seed turn and fire the raiders' guns alike", () => {
  const trace = () => {
    const sim = createSim({ seed: 11, environment: 'belt' });
    sim.invincible = true;
    for (const a of sim.asteroids) a.pos.multiplyScalar(50);
    sim.obstacleGrid.clear();
    const ships = [['gunboat', -120, 20, -250, MONITOR], ['gunboat', 140, -10, -280, BASTION], ['frigate', 0, 40, -320, 3]]
      .map(([role, x, y, z, look]) => sim.spawnEnemy(role, new Vector3(x, y, z), new Quaternion(), look));
    const out = [];
    for (let i = 0; i < 60 * 8; i++) {
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      for (const e of sim.drainEvents()) if (e.type === 'shot' || e.type === 'missile') out.push(e.type, ...(e.pos ?? e.mouths[0]).toArray().map((v) => v.toFixed(6)));
      for (const s of ships) for (const p of s.pivots) out.push(p.yaw.toFixed(9), p.pitch.toFixed(9), p.fired);
    }
    return out;
  };
  const a = trace();
  assert.ok(a.filter((x) => x === 'shot').length > 20 && a.includes('missile'), 'the run covers their fire');
  assert.deepEqual(trace(), a);
});
