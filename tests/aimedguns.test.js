// The bosses' guns on their mounts (see the aimed guns design): each turns at its rate, fires only once on its aim,
// from its turned muzzle along its barrel, its base staying on the hull, and stamps its mount as it fires (its kick).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { aiControls } from '../src/sim/ai.js';
import { ON_AIM, barrel, gunPoint } from '../src/sim/pivots.js';
import { leadTarget } from '../src/sim/ai.js';
import { DT, arena, controls, landed } from './simkit.js';

const DEG = Math.PI / 180;

/**
 * A quiet arena with boss `role` held still ahead, its bolts unspread, every part but `keep(parts)` stunned; `hold`
 * keeps the boss still and the player where `where()` says (call it every step).
 */
function bossArena(role, keep, { seed = 5, at = new Vector3(0, 0, -400) } = {}) {
  const sim = arena({}, { enemySpread: 0 }, seed);
  const boss = landed(sim.spawnBoss(at, role)); // here, its jump in over
  const pose = boss.flight.quaternion.clone();
  const live = keep(boss.parts);
  for (const p of boss.parts) p.stun = live.includes(p) ? 0 : 1e9;
  const hold = (where) => {
    if (boss.ai.timer !== undefined && role === 'dreadnought') { boss.ai.timer = 1e9; boss.ai.salvo = 1e9; }
    if (role === 'ringfort') boss.ai.cannon = 1e9;
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(pose);
    sim.player.flight.position.copy(where());
    sim.player.flight.velocity.set(0, 0, 0);
  };
  return { sim, boss, live, hold };
}

/** Step `seconds` with `hold(where)`; `each(events, i)` sees every step's events. */
function steps(sim, hold, where, seconds, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold(where);
    sim.step(DT, controls(sim));
    each(sim.drainEvents(), i);
  }
}

/** A carrier with one top turret live, the player `out` along its mount's up and `aside` along its host's right. */
function turretArena(aside = 0, out = 200) {
  const a = bossArena('carrier', (parts) => [parts.find((p) => p.role === 'turret' && p.mount.normal.y > 0)]);
  const turret = a.live[0];
  const where = () => turret.flight.position.clone().addScaledVector(turret.mount.up, out)
    .addScaledVector(new Vector3(1, 0, 0).applyQuaternion(a.boss.flight.quaternion), aside);
  return { ...a, turret, where };
}

test("a turret's shot leaves its turned muzzle along its barrel, stamping its mount's fired time", () => {
  const { sim, hold, turret, where } = turretArena(150);
  let shots = 0;
  steps(sim, hold, where, 6, (events) => {
    for (const ev of events) {
      if (ev.type !== 'shot' || ev.id !== turret.id) continue;
      shots++;
      const g = (turret.gunIndex - 1) % turret.plan.guns.length;
      assert.ok(ev.pos.distanceTo(gunPoint(turret, g, new Vector3())) < 1e-9, 'from its muzzle as it stands');
      const along = barrel(turret, 0, new Vector3()); // by the cross product: angleTo's acos can't resolve under about 1e-8
      assert.ok(ev.dir.clone().cross(along).length() < 1e-9 && ev.dir.dot(along) > 0, 'along its barrel');
      assert.equal(turret.pivots[0].fired, sim.time, 'its kick stamped');
    }
  });
  assert.ok(shots >= 3, `${shots} shots`);
});

test('a turret turns toward the player at its rate, and holds fire until its barrel is on them', () => {
  const { sim, hold, turret, where } = turretArena(300, 60); // low off its side: a long way round from its rest
  const { rate } = turret.plan.pivots[0];
  const start = barrel(turret, 0, new Vector3()).angleTo(where().sub(turret.flight.position).normalize());
  assert.ok(start > 60 * DEG, `it starts ${(start / DEG).toFixed(0)}° off`);
  let first = null, was = { ...turret.pivots[0] };
  steps(sim, hold, where, 4, (events, i) => {
    const p = turret.pivots[0];
    assert.ok(Math.abs(p.yaw - was.yaw) <= rate[0] * DT + 1e-12 && Math.abs(p.pitch - was.pitch) <= rate[1] * DT + 1e-12, 'no faster than its rates');
    was = { ...p };
    if (first === null && events.some((e) => e.type === 'shot' && e.id === turret.id)) first = (i + 1) * DT;
  });
  const soonest = (start - ON_AIM) / Math.hypot(...rate);
  assert.ok(first !== null && first >= soonest, `first shot at ${first}, the turn takes at least ${soonest.toFixed(2)}`);
  assert.ok(barrel(turret, 0, new Vector3()).angleTo(where().sub(turret.flight.position).normalize()) < 3 * ON_AIM, 'and it is on them');
});

test("a turret's base stays on its mount whatever it aims at, straight overhead included", () => {
  const { sim, boss, hold, turret, where } = turretArena(0, 200);
  steps(sim, hold, where, 3);
  const rest = new Quaternion().copy(boss.flight.quaternion).multiply(turret.mount.rest);
  assert.ok(turret.flight.quaternion.angleTo(rest) < 1e-6, 'its ring on the hull');
  assert.ok(turret.pivots[0].pitch > 80 * DEG, `its barrels up at ${(turret.pivots[0].pitch / DEG).toFixed(1)}°`);
});

test('a turret with the player straight overhead holds its yaw, and fires up at them', () => {
  const { sim, hold, turret, where } = turretArena(0, 200);
  steps(sim, hold, where, 2);
  let travel = 0, was = turret.pivots[0].yaw, shots = 0;
  steps(sim, hold, where, 6, (events) => {
    travel += Math.abs(turret.pivots[0].yaw - was);
    was = turret.pivots[0].yaw;
    for (const ev of events) {
      if (ev.type !== 'shot' || ev.id !== turret.id) continue;
      shots++;
      assert.ok(ev.dir.angleTo(where().sub(ev.pos)) < ON_AIM, `${(ev.dir.angleTo(where().sub(ev.pos)) / DEG).toFixed(2)}° off them`);
    }
  });
  assert.ok(travel < 0.5, `its yaw travelled ${travel.toFixed(2)} rad`);
  assert.ok(shots >= 3, `${shots} shots`);
});

test("a battery at its limit holds fire at a lead past it, though the player is inside its cone", () => {
  const a = bossArena('dreadnought', (parts) => [parts.find((p) => p.role === 'broadside')]);
  const { sim, boss, live: [battery] } = a;
  const nose = new Vector3(0, 0, -1).applyQuaternion(boss.flight.quaternion), out = battery.mount.up;
  const deg = 50 * DEG, at = boss.flight.position.clone(), pose = boss.flight.quaternion.clone();
  const start = battery.flight.position.clone().addScaledVector(out, 300 * Math.cos(deg)).addScaledVector(nose, 300 * Math.sin(deg));
  steps(sim, a.hold, () => start, 2); // its barrels on the player, held still at 50° round its flank
  battery.ai.timer = 0; // a volley due as soon as it is on them
  const vel = nose.clone().multiplyScalar(200); // then flying on round it: their lead lies past the 60° limit
  let shots = 0, pinned = 0;
  for (let i = 0; i < Math.round(0.45 / DT); i++) {
    boss.ai.timer = 1e9; boss.ai.salvo = 1e9;
    boss.flight.position.copy(at); boss.flight.velocity.set(0, 0, 0); boss.flight.quaternion.copy(pose);
    sim.player.flight.velocity.copy(vel);
    const p = sim.player.flight.position.clone();
    sim.step(DT, controls(sim));
    if (Math.abs(battery.pivots[0].yaw) > 60 * DEG - 1e-9) pinned++;
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'shot' || ev.id !== battery.id) continue;
      shots++;
      const lead = leadTarget(ev.pos, p, vel, 420, new Vector3()) ?? p;
      const off = ev.dir.angleTo(lead.clone().sub(ev.pos));
      assert.ok(off < ON_AIM + 1.6 * DEG, `a bolt ${(off / DEG).toFixed(2)}° off the lead`); // its own 1° spread, and a step's lag
    }
  }
  assert.ok(pinned > 10, `at its limit ${pinned} steps`);
  assert.ok(new Vector3().subVectors(sim.player.flight.position, battery.flight.position).normalize().dot(out) > 0.5, 'still inside its cone');
});

test("a dreadnought's battery turns no further than its 60° limit and holds fire past its cone", () => {
  const { sim, hold, live: [battery] } = bossArena('dreadnought', (parts) => [parts.find((p) => p.role === 'broadside')]);
  const nose = () => new Vector3(0, 0, -1).applyQuaternion(battery.mount.host.flight.quaternion);
  const off = (deg) => () => battery.flight.position.clone()
    .addScaledVector(battery.mount.up.clone().multiplyScalar(Math.cos(deg * DEG)).addScaledVector(nose(), Math.sin(deg * DEG)), 300);
  steps(sim, hold, off(50), 3);
  assert.ok(Math.abs(Math.abs(battery.pivots[0].yaw) - 50 * DEG) < 2 * DEG, `turned to ${(battery.pivots[0].yaw / DEG).toFixed(1)}°`);
  let shots = 0;
  steps(sim, hold, off(80), 3, (events) => { shots += events.filter((e) => e.type === 'shot' && e.id === battery.id).length; });
  assert.equal(shots, 0, 'none past its cone');
  assert.ok(Math.abs(battery.pivots[0].yaw) <= 60 * DEG + 1e-12, 'never past its limit');
});

test('a ringfort turret riding its turning ring keeps its shots on aim', () => {
  const { sim, hold, live } = bossArena('ringfort', (parts) => parts.filter((p) => p.role === 'turret'));
  const where = () => new Vector3(250, 120, -400);
  let shots = 0;
  steps(sim, hold, where, 8, (events) => {
    for (const ev of events) {
      if (ev.type !== 'shot' || !live.some((t) => t.id === ev.id)) continue;
      shots++;
      const at = where().sub(ev.pos).normalize();
      assert.ok(ev.dir.angleTo(at) < ON_AIM + 0.5 * DEG, `${(ev.dir.angleTo(at) / DEG).toFixed(2)}° off the player`);
    }
  });
  assert.ok(shots >= 5, `${shots} shots`);
});

test("the ringfort's lower cannon turns at its rate and dips no further than its droop", () => {
  const { sim, boss } = bossArena('ringfort', () => []);
  const q = boss.flight.quaternion, side = new Vector3(1, 0, 0).applyQuaternion(q), up = new Vector3(0, 1, 0).applyQuaternion(q);
  sim.player.flight.position.copy(boss.flight.position).addScaledVector(side, boss.radius + 15).addScaledVector(up, -1); // just under its middle plane
  sim.player.flight.velocity.set(0, 0, 0);
  const { rate, pitch } = boss.plan.pivots[1];
  let was = { ...boss.pivots[1] };
  for (let i = 0; i < 6 / DT; i++) {
    boss.ai.cannon = 1;
    aiControls(boss, sim, DT);
    const p = boss.pivots[1];
    assert.ok(Math.abs(p.yaw - was.yaw) <= rate[0] * DT + 1e-12 && Math.abs(p.pitch - was.pitch) <= rate[1] * DT + 1e-12);
    was = { ...p };
  }
  assert.equal(boss.ai.cap, 1);
  const local = barrel(boss, 1, new Vector3()).applyQuaternion(q.clone().invert());
  assert.ok(Math.abs(local.y - Math.sin(-pitch[0])) < 1e-9, `dipped to ${(Math.asin(local.y) / DEG).toFixed(2)}° toward the middle plane`);
  assert.ok(local.x > 0.9 * Math.cos(-pitch[0]), "on the player's heading");
});

test('two runs of a seed agree, the mounts turning and firing alike', () => {
  const once = () => {
    const { sim, hold, turret, where } = turretArena(120, 150);
    const shots = [];
    steps(sim, hold, where, 8, (events) => {
      for (const e of events) if (e.type === 'shot') shots.push([e.id, ...e.pos.toArray(), ...e.dir.toArray()]);
    });
    return { shots, pivot: { ...turret.pivots[0] } };
  };
  const a = once(), b = once();
  assert.ok(a.shots.length > 0);
  assert.deepEqual(a, b);
});
