// The raiders' guns on their mounts (see the aimed guns design): the gunboat's domes, two on its deck and one
// under its belly, turn and fire on aim from their twin barrels, and the frigate's pods launch along themselves
// and kick. The dreadnought's tubes are in
// dreadnought.test.js, the drone's nose in drone.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ON_AIM, barrel, gunPoint, pivotPoint } from '../src/sim/pivots.js';
import { ROLE_STATS, leadTarget } from '../src/sim/ai.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls } from './simkit.js';

const DEG = Math.PI / 180;
const DECK = [0, 1], BELLY = 2; // its mounts: the two domes on its deck, and the one under its belly
const MONITOR = 'monitor', BASTION = 'bastion'; // a gunboat's layouts: its deck domes in line, or side by side
/** A gunboat plan's layout. */
const layoutOf = (plan) => (DECK.every((k) => Math.abs(plan.pivots[k].at[0]) > 1e-9) ? BASTION : MONITOR);
/** A bare sim (a rogue's raiders) with nothing in it, its bolts unspread. */
const quietArena = () => arena({}, { enemySpread: 0 }, 5, { bare: {} });
/** The first look its gunboat is laid out in `layout` from. */
const lookOf = (layout) => {
  for (let look = 0; look < 200; look++) if (layoutOf(quietArena().spawnEnemy('gunboat', new Vector3(0, 0, -300), new Quaternion(), look).plan) === layout) return look;
  throw new Error(`no gunboat laid out ${layout} in 200 looks`);
};

/** A quiet arena with a gunboat laid out in `layout` held still at the origin; `where()` is the player. */
function boatArena(layout, where) {
  const sim = quietArena();
  const boat = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300), new Quaternion(), lookOf(layout));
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
  const { sim, boat, hold } = boatArena(MONITOR, [60, 40, -120]); // over its deck: its deck domes' (DECK)
  assert.equal(boat.plan.guns.length, 6);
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
  assert.ok(DECK.every((k) => boat.pivots[k].fired > 0), 'both deck domes fired');
});

test('a gunboat turns its domes at their rate, and holds fire until a barrel is on the player', () => {
  const { sim, boat, local, hold } = boatArena(MONITOR, [40, 30, 160]); // behind it: a half turn for each dome
  const { rate } = boat.plan.pivots[0];
  const start = Math.min(...boat.pivots.map((_, k) => barrel(boat, k, new Vector3()).angleTo(toward(pivotPoint(boat, k, new Vector3()), local([40, 30, 160])))));
  assert.ok(start > 120 * DEG, `its nearest dome starts ${(start / DEG).toFixed(0)}° off`); // whichever comes round first may fire
  let first = null, was = boat.pivots.map((p) => ({ ...p }));
  steps(sim, hold, 4, (events, i) => {
    boat.pivots.forEach((p, k) => {
      const [lo, hi] = boat.plan.pivots[k].pitch;
      assert.ok(wrapped(p.yaw - was[k].yaw) <= rate[0] * DT + 1e-12 && Math.abs(p.pitch - was[k].pitch) <= rate[1] * DT + 1e-12, `dome ${k} faster than its rates`);
      assert.ok(p.pitch >= lo - 1e-12 && p.pitch <= hi + 1e-12, `dome ${k} past its limits`);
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

for (const layout of [MONITOR, BASTION]) {
  test(`a ${layout}'s belly dome fires on a player under its hull, its deck domes holding at their floor`, () => {
    const { sim, boat, hold } = boatArena(layout, [0, -150, -40]); // well under its belly
    let shots = 0;
    steps(sim, hold, 3, (events) => {
      for (const ev of events) {
        if (ev.type !== 'shot' || ev.id !== boat.id) continue;
        shots++;
        const g = (boat.gunIndex - 1) % boat.plan.guns.length;
        assert.equal(g >> 1, BELLY, `gun ${g} fired, not the belly's`);
        assert.ok(ev.dir.angleTo(toward(pivotPoint(boat, BELLY, new Vector3()), sim.player.flight.position)) < ON_AIM, 'off the player');
      }
    });
    assert.ok(shots >= 4, `${shots} shots`); // its deck domes' guns, first in turn, hold none of them back
    assert.ok(DECK.every((k) => Math.abs(boat.pivots[k].pitch - boat.plan.pivots[k].pitch[0]) < 1e-9), 'each deck dome down at its floor');
  });
}

test('a gunboat flying its own course beside a player fires on them from its domes', () => {
  const sim = arena({}, { enemySpread: 0 });
  sim.invincible = false; // so its hits count: on a hull too deep to sink
  Object.assign(sim.player.dmg, { hull: 1e7, hullMax: 1e7 });
  const p = sim.player.flight;
  p.velocity.set(0, 0, -50);
  const boat = sim.spawnEnemy('gunboat', p.position.clone().add(new Vector3(200, -30, 0)), new Quaternion(), 0);
  let shots = 0, hits = 0;
  const from = boat.flight.position.clone();
  for (let i = 0; i < Math.round(10 / DT); i++) {
    p.velocity.set(0, 0, -50); // the player flies straight on; the gunboat keeps station off their side as it will
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'shot' && ev.id === boat.id) shots++;
      if (ev.type === 'playerHit') hits++;
    }
  }
  const moved = boat.flight.position.distanceTo(from);
  assert.ok(moved > 200, `it flew ${moved.toFixed(0)}`);
  assert.ok(shots >= 20, `${shots} shots`); // 27 shots and 24 hits as built
  assert.ok(hits >= 12, `${hits} hits`);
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
  assert.equal(launch.mouths.length, 2);
  const pod = barrel(frigate, 0, new Vector3());
  const missiles = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === frigate.id) missiles.push(o); });
  assert.equal(missiles.length, 2);
  missiles.forEach((o, g) => { // each left its own pod's mouth: a step's flight back, it is there
    const mouth = gunPoint(frigate, g, new Vector3()), off = o.pos.clone().addScaledVector(o.vel, -DT).distanceTo(mouth);
    assert.ok(off < 0.1, `pod ${g}'s missile ${off.toFixed(3)} off its mouth`);
  });
  for (const o of missiles) assert.ok(o.vel.angleTo(pod) < 4 * DEG + 1.2 * DT + 1e-6, `${(o.vel.angleTo(pod) / DEG).toFixed(1)}° off its pod`);
});

test("two runs of a seed turn and fire the raiders' guns alike", () => {
  const trace = () => {
    const sim = createSim({ seed: 11, environment: 'belt' });
    sim.invincible = true;
    for (const a of sim.asteroids) a.pos.multiplyScalar(50);
    sim.obstacleGrid.clear();
    const ships = [['gunboat', -120, 20, -250, 0], ['gunboat', 140, -10, -280, 1], ['frigate', 0, 40, -320, 3]]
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
