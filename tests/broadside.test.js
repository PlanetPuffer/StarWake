// The dreadnought's broadside batteries: four armoured gun casemates on its flanks that fire bolt volleys at a
// player on their flank (see the boss rework's design).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { designsOf, planShip } from '../src/gen/shipplan.js';
import { ROLE_STATS, VOLLEY_REST, VOLLEY_SHOTS } from '../src/sim/ai.js';
import { BOSS_ARMOR, BOSS_PHASES } from '../src/sim/boss.js';
import { bossParts } from '../src/sim/bossparts.js';
import { POINTS } from '../src/sim/world.js';
import { bossBar } from '../src/ui/hud.js';
import { barrel } from '../src/sim/pivots.js';
import { DT, arena, controls, landed } from './simkit.js';

const total = (d) => d.hull + d.shield;

test('a battery is an armoured part, not a guard, in a casemate or a sponson with barrels to fire from', () => {
  const s = ROLE_STATS.broadside;
  assert.equal(s.class, 'armoured');
  assert.equal(s.big, true);
  assert.ok(!s.guard, 'not a guard');
  assert.equal(s.shield, 0);
  assert.ok(s.hull >= 100 && s.hull <= 140);
  assert.ok(POINTS.broadside > 0);
  assert.equal(designsOf('broadside').length, 1);
  const designs = new Set();
  for (let look = 0; look < 20; look++) {
    const p = planShip(createRng(look), 'broadside');
    designs.add(p.design);
    assert.ok(p.guns.length >= 2, `${p.design}: its barrels`);
    assert.ok(p.guns.every(([, , z]) => z < 0), 'they point along -Z, the way it aims');
  }
  assert.deepEqual([...designs].sort(), ['casemate', 'sponson']);
});

test("a dreadnought's four batteries share one design", () => {
  for (let look = 0; look < 10; look++) {
    const parts = bossParts(planShip(createRng(look), 'dreadnought'), look).filter((p) => p.role === 'broadside');
    assert.equal(parts.length, 4);
    assert.equal(new Set(parts.map((p) => p.plan.design)).size, 1);
  }
});

/**
 * A quiet arena with a dreadnought held still ahead, every part but battery `k` stunned and its beam idle; `place`
 * puts the player where it says (call it every step, with `hold`). The player is mortal, with a deep hull.
 */
function batteryArena(k = 0) {
  const sim = arena({}, {}, 5);
  const at = new Vector3(0, 0, -400);
  const boss = landed(sim.spawnBoss(at, 'dreadnought'));
  const pose = new Quaternion().copy(boss.flight.quaternion);
  const batteries = boss.parts.filter((p) => p.role === 'broadside');
  for (const p of boss.parts) p.stun = p === batteries[k] ? 0 : 1000;
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e5;
  const hold = (where) => {
    boss.ai.beam.timer = 1e9; // no beam
    boss.ai.salvo = 1e9; // no salvo
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(pose);
    sim.player.flight.position.copy(where());
    sim.player.flight.velocity.set(0, 0, 0);
  };
  return { sim, boss, battery: batteries[k], hold };
}

/** Its shots over `seconds`, with the player held where `where()` says: the time of each. */
function shotsOver(sim, battery, hold, where, seconds) {
  const times = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold(where);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'shot' && e.id === battery.id) times.push(sim.time);
  }
  return times;
}

/** A point `dist` out from the battery along `dir`, a world direction made from its own up and its host's nose. */
const outFrom = (battery, dist, mix = 0) => () => {
  const up = battery.mount.up.clone(), nose = new Vector3(0, 0, -1).applyQuaternion(battery.mount.host.flight.quaternion);
  return battery.flight.position.clone().addScaledVector(up.multiplyScalar(Math.cos(mix)).addScaledVector(nose, Math.sin(mix)).normalize(), dist);
};

test('a battery fires volleys of VOLLEY_SHOTS at a player on its flank, resting VOLLEY_REST between, aimed along its barrels', () => {
  const { sim, battery, hold } = batteryArena();
  const times = shotsOver(sim, battery, hold, outFrom(battery, 300), 12);
  assert.ok(times.length >= 3 * VOLLEY_SHOTS, `${times.length} shots in 12 s`);
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  const gap = ROLE_STATS.broadside.fireInterval;
  const long = gaps.filter((g) => g > gap * 2);
  assert.ok(long.every((g) => g > VOLLEY_REST && g < VOLLEY_REST + gap * 2), `rests ${long.map((g) => g.toFixed(2))}`);
  assert.ok(long.length >= 2, `${long.length} rests in 12 s`);
  let run = 1;
  const volleys = [];
  for (const g of gaps) { if (g > gap * 2) { volleys.push(run); run = 1; } else run++; }
  assert.ok(volleys.length >= 2 && volleys.every((n) => n === VOLLEY_SHOTS), `volleys of ${volleys}`);
  const toPlayer = sim.player.flight.position.clone().sub(battery.flight.position).normalize();
  assert.ok(barrel(battery, 0, new Vector3()).angleTo(toPlayer) < 0.1, 'it has turned its barrels onto them');
});

test("a battery sits facing out from its flank while its barrels turn across its cone at their rate, their top on its host's up", () => {
  const { sim, boss, battery, hold } = batteryArena();
  const hostUp = () => new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
  const rest = () => new Quaternion().copy(boss.flight.quaternion).multiply(battery.mount.rest);
  assert.ok(new Vector3(0, 0, -1).applyQuaternion(rest()).angleTo(battery.mount.up) < 1e-6, 'at rest its barrels face straight out');
  const { rate } = battery.plan.pivots[0];
  let was = null, worst = 0;
  for (let deg = -50; deg <= 50; deg += 0.5) { // the player swept along the hull, through straight out from the battery
    shotsOver(sim, battery, hold, outFrom(battery, 300, (deg * Math.PI) / 180), DT);
    assert.ok(battery.flight.quaternion.angleTo(rest()) < 1e-6, `at ${deg}°: its casemate left its mount`);
    const b = barrel(battery, 0, new Vector3());
    assert.ok(Math.abs(b.dot(hostUp())) < 0.05, `at ${deg}°: its barrels tipped off level`);
    if (was) worst = Math.max(worst, was.angleTo(b));
    was = b;
  }
  assert.ok(worst <= Math.hypot(...rate) * DT + 1e-9, `its barrels turned ${worst.toFixed(4)} rad in one step`);
  assert.ok(barrel(battery, 0, new Vector3()).angleTo(sim.player.flight.position.clone().sub(battery.flight.position).normalize()) < 0.1);
});

test('a battery holds its fire at a player off its flank (more than 60° round from it), and beyond its range', () => {
  const { sim, battery, hold } = batteryArena();
  assert.equal(shotsOver(sim, battery, hold, outFrom(battery, 300, (70 * Math.PI) / 180), 6).length, 0, '70° off its flank');
  assert.ok(shotsOver(sim, battery, hold, outFrom(battery, 300, (45 * Math.PI) / 180), 6).length > 0, '45° off it');
  assert.equal(shotsOver(sim, battery, hold, outFrom(battery, 900), 6).length, 0, 'out of range');
});

test("a battery's rest runs only while it could fire, and it fires twice as fast in phase 3", () => {
  const { sim, boss, battery, hold } = batteryArena();
  battery.ai.timer = 0;
  shotsOver(sim, battery, hold, outFrom(battery, 300), DT); // a volley starts
  assert.ok(battery.ai.volley > 0);
  shotsOver(sim, battery, hold, outFrom(battery, 300), 1);  // and ends: it rests
  const rest = battery.ai.timer;
  assert.ok(rest > 0);
  shotsOver(sim, battery, hold, outFrom(battery, 300, Math.PI / 2), 5);
  assert.equal(battery.ai.timer, rest, 'off its flank its rest waits');
  const count = (phase) => {
    const a = batteryArena();
    a.boss.phase = phase;
    return shotsOver(a.sim, a.battery, a.hold, outFrom(a.battery, 300), 20).length;
  };
  const one = count(1), three = count(3);
  assert.ok(one <= (20 / VOLLEY_REST + 1) * VOLLEY_SHOTS, `${one} shots in 20 s: it rests between volleys`);
  assert.ok(three > 1.8 * one, `${three} shots in phase 3 against ${one} in phase 1`);
  assert.ok(boss.alive);
});

test('a player leaving its flank cuts a volley short and starts its rest; a stun spoils a volley the same way', () => {
  for (const spoil of ['leave', 'stun']) {
    const { sim, boss, battery, hold } = batteryArena();
    battery.ai.timer = 0;
    shotsOver(sim, battery, hold, outFrom(battery, 300), DT); // a volley starts
    assert.ok(battery.ai.volley > 0 && battery.ai.sees);
    if (spoil === 'stun') battery.stun = 1;
    const later = shotsOver(sim, battery, hold, outFrom(battery, 300, spoil === 'leave' ? Math.PI / 2 : 0), 0.5);
    assert.equal(later.length, 0, `${spoil}: no more of that volley`);
    assert.equal(battery.ai.volley, 0, spoil);
    assert.ok(Math.abs(battery.ai.timer - VOLLEY_REST * BOSS_PHASES.dreadnought[boss.phase - 1].fire) < 1e-9, `${spoil}: a full rest`);
    assert.equal(battery.ai.sees, false, `${spoil}: its eye no longer tells of a volley`);
  }
});

test("a dreadnought's batteries sit clear of its turrets, its vents and each other, on every hull", () => {
  for (let look = 0; look < 16; look++) {
    const sim = arena({}, {}, look);
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -400), 'dreadnought'));
    const of = (role) => boss.parts.filter((p) => p.role === role);
    for (const b of of('broadside')) for (const q of [...of('turret'), ...of('vent'), ...of('broadside')]) {
      if (q === b) continue;
      const gap = b.flight.position.distanceTo(q.flight.position) - b.radius - q.radius;
      assert.ok(gap > 0, `look ${look} (${boss.plan.design}): a battery ${gap.toFixed(2)} from a ${q.role}`);
    }
  }
});

test('destroying a battery tears nothing off the hull, and the hull stays armoured while a vent stands', () => {
  const { sim, boss, battery } = batteryArena();
  const before = total(boss.dmg);
  battery.dmg.hull = 1;
  const up = battery.mount.up;
  sim.projectiles.spawn({ pos: battery.flight.position.clone().addScaledVector(up, 40), vel: up.clone().multiplyScalar(-500), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 20; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.equal(battery.alive, false);
  assert.equal(total(boss.dmg), before);
  assert.equal(bossBar(sim).armored, true);
  assert.ok(BOSS_ARMOR < 1);
});

test("a battery's bolts fly at its own speed, and group truer than an enemy bolt's", () => {
  const { sim, battery, hold } = batteryArena();
  battery.ai.timer = 1e9;
  shotsOver(sim, battery, hold, outFrom(battery, 300), 0.2); // held still a moment, so nothing carries its old motion
  battery.ai.timer = 0;
  const shots = [];
  for (let i = 0; i < 30; i++) {
    hold(outFrom(battery, 300));
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'shot' && e.id === battery.id) shots.push(e);
  }
  assert.ok(shots.length >= 2);
  const { boltSpeed, spread } = ROLE_STATS.broadside;
  assert.ok(boltSpeed > sim.tuning.enemyBoltSpeed && spread < sim.tuning.enemySpread);
  const bolts = [];
  sim.projectiles.forEachActive((b) => { if (b.source === battery.id) bolts.push(b); });
  assert.ok(bolts.length >= 2);
  for (const b of bolts) assert.ok(Math.abs(b.vel.length() - boltSpeed) < 0.1, `${b.vel.length()}`); // the hull's own drift rides on it
  const mean = shots.reduce((m, e) => m.add(e.dir), new Vector3()).normalize();
  const widest = Math.max(...shots.map((e) => e.dir.angleTo(mean))) * 180 / Math.PI;
  assert.ok(widest <= spread + 0.3, `its volley groups within ${widest.toFixed(2)}° of its aim`);
});
