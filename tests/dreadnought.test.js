import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, createSim } from '../src/sim/world.js';
import { BEAM_ARC, BEAM_CHARGE, BEAM_DAMAGE, BEAM_SWEEP, BOSS_ARMOR, BREACH, emitterOf, shipGap } from '../src/sim/boss.js';
import { bossOf } from '../src/sim/run.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls } from './simkit.js';
import { checkBoxes, pilot } from './bosskit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const total = (d) => d.hull + d.shield;

// ---------- the plan and the sector ----------

test('a dreadnought plan is a monitor or a trident, with four turrets, two vents facing out and an emitter at its prow', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'dreadnought');
    designs.add(p.design);
    const turrets = p.mounts.filter((m) => m.kind === 'turret'), vents = p.mounts.filter((m) => m.kind === 'vent');
    assert.equal(turrets.length, 4);
    assert.equal(turrets.filter((m) => m.normal[1] === 1).length, 2, 'two on top');
    assert.equal(vents.length, 2);
    assert.deepEqual(vents.map((m) => m.normal[0]).sort(), [-1, 1], 'a vent on each flank, facing out');
    const [x, y, z] = p.emitter;
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9, 'on the centre line');
    assert.ok(z <= Math.min(...p.boxes.map((b) => b[2] - b[5])) + 1e-6, 'at the tip of the prow');
    assert.equal(p.guns.length, 0);
    checkBoxes(assert, p, `seed ${seed}`);
  }
  assert.deepEqual([...designs].sort(), ['monitor', 'trident']);
});

test('the carrier ends sectors 1 and 2, then the dreadnought and the carrier take turns', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(bossOf), ['carrier', 'carrier', 'dreadnought', 'carrier', 'dreadnought', 'carrier', 'dreadnought']);
});

// ---------- the sweep ----------

/**
 * A quiet arena with a dreadnought 400 ahead of the player, its turrets stunned; `hold` keeps both still (call
 * it before each step). The player is mortal, with a deep hull.
 */
function beamArena({ seed = 5, loadout = {}, at = new Vector3(0, 0, -400) } = {}) {
  const sim = arena(loadout, {}, seed);
  const boss = sim.spawnBoss(at, 'dreadnought');
  const pose = new Quaternion().copy(boss.flight.quaternion);
  for (const p of boss.parts) p.stun = 1000;
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  boss.ai.timer = 0;
  const home = sim.player.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(pose);
  };
  return { sim, boss, hold };
}

/** Step `seconds`, holding the dreadnought still and calling `each` before every step; returns every event. */
function fly(sim, hold, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    each();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('the dreadnought charges for 2 s with its aim held, then sweeps an 80° arc in 3 s', () => {
  const { sim, boss, hold } = beamArena();
  let ev = fly(sim, hold, DT);
  assert.equal(ofType(ev, 'beamCharge').length, 1, 'the charge is announced');
  assert.equal(boss.ai.mode, 'charge');
  const start = boss.ai.aim.clone();
  fly(sim, hold, BEAM_CHARGE - 0.1);
  assert.equal(boss.ai.mode, 'charge');
  assert.ok(boss.ai.aim.angleTo(start) < 1e-9, 'the aim holds through the charge');
  assert.ok(boss.ai.reach > 0, 'the line is traced');
  fly(sim, hold, 0.2);
  assert.equal(boss.ai.mode, 'sweep');
  ev = fly(sim, hold, BEAM_SWEEP);
  assert.ok(Math.abs(boss.ai.aim.angleTo(start) - BEAM_ARC) < 0.02, `swept ${(boss.ai.aim.angleTo(start) * 180 / Math.PI).toFixed(1)}°`);
  const toPlayer = sim.player.flight.position.clone().sub(emitterOf(boss, new Vector3())).normalize();
  assert.ok(Math.abs(start.angleTo(toPlayer) - BEAM_ARC / 2) < 0.02, 'the arc is centred on the player');
  fly(sim, hold, 0.2);
  assert.equal(boss.ai.mode, 'idle', 'one pass in phase 1');
});

test('a pass that crosses the player hurts once; a player off the arc is missed', () => {
  {
    const { sim, hold } = beamArena();
    const before = total(sim.player.dmg);
    const ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP + 0.3);
    assert.equal(ofType(ev, 'playerHit').length, 1);
    assert.equal(before - total(sim.player.dmg), BEAM_DAMAGE);
  }
  {
    const { sim, boss, hold } = beamArena();
    fly(sim, hold, DT); // the charge starts and the arc is set
    const off = boss.ai.arcAxis.clone().multiplyScalar(40); // out of the arc's plane
    const ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP + 0.3, () => sim.player.flight.position.add(off));
    assert.equal(ofType(ev, 'playerHit').length, 0);
  }
});

test('a rock between the dreadnought and the player shields them, and stops the beam without breaking', () => {
  const { sim, boss, hold } = beamArena();
  const rock = sim.asteroids[0];
  rock.pos.copy(sim.player.flight.position).lerp(emitterOf(boss, new Vector3()), 0.3);
  rock.radius = 20;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 0);
  assert.ok(rock.alive && rock.hp === rock.hpMax);
});

test('in phase 3 the beam sweeps back across the arc, and each pass can hurt', () => {
  const { sim, boss, hold } = beamArena();
  boss.phase = 3;
  const ev = fly(sim, hold, BEAM_CHARGE + 2 * BEAM_SWEEP + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 2);
  assert.equal(boss.ai.mode, 'idle');
});

test('an EMP strips the dreadnought\'s shield but does not stun it: a sweep it catches keeps moving', () => {
  const { sim, boss, hold } = beamArena({ loadout: { secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] }, at: new Vector3(0, 0, -100) });
  assert.ok(shipGap(boss, sim.player.flight.position, 0) < 150, 'its hull is in the pulse (150 at level 1)');
  fly(sim, hold, BEAM_CHARGE + 0.5);
  assert.equal(boss.ai.mode, 'sweep');
  const sweep = boss.ai.sweep;
  for (let i = 0; i < 3; i++) {
    hold();
    sim.step(DT, controls(sim, { secondary: true }));
    sim.drainEvents();
  }
  assert.equal(boss.dmg.shield, 0, 'the pulse reached it');
  assert.equal(boss.stun, 0);
  fly(sim, hold, 0.5);
  assert.ok(boss.ai.sweep > sweep + 0.1, `the sweep moved on (${sweep.toFixed(3)} → ${boss.ai.sweep.toFixed(3)})`);
});

// ---------- the guards ----------

test('while a vent stands the hull takes 40% of the damage; each vent destroyed breaches 12%; the bar shows ARMORED until both are gone', () => {
  const { sim, boss } = beamArena();
  boss.dmg.shield = 0;
  boss.dmg.regenTimer = Infinity; // no shield comes back to soak a hit
  const vents = boss.parts.filter((p) => p.role === 'vent');
  assert.equal(vents.length, 2);
  assert.equal(bossBar(sim).armored, true);
  assert.equal(bossBar(sim).name, 'DREADNOUGHT');
  const shoot = (at, damage) => {
    const up = new Vector3(0, 1, 0);
    sim.projectiles.spawn({ pos: at.clone().addScaledVector(up, 60), vel: up.clone().multiplyScalar(-500), damage, owner: 'player', life: 1, radius: 0.6 });
    for (let i = 0; i < 20; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  };
  const max = boss.dmg.hullMax;
  let before = total(boss.dmg);
  shoot(boss.flight.position, 100);
  assert.ok(Math.abs(before - total(boss.dmg) - 100 * BOSS_ARMOR) < 1e-6, `took ${before - total(boss.dmg)}`);
  for (const [i, v] of vents.entries()) {
    before = boss.dmg.hull;
    v.dmg.shield = 0;
    v.dmg.hull = 1;
    shoot(v.flight.position, 10);
    assert.equal(v.alive, false);
    assert.ok(Math.abs(before - boss.dmg.hull - BREACH * max) < 1e-6, `vent ${i} breached ${before - boss.dmg.hull}`);
  }
  assert.equal(bossBar(sim).armored, false);
  before = total(boss.dmg);
  shoot(boss.flight.position, 100);
  assert.ok(Math.abs(before - total(boss.dmg) - 100) < 1e-6, 'full damage once the vents are gone');
});

// ---------- the boss stage ----------

/** A run of sector `n`, its waves skipped, up to its boss's arrival (invincible). */
function stageSim(n, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n } });
  sim.invincible = true;
  const events = [];
  for (let w = 0; w < sim.waveTotal; w++) {
    for (let i = 0; i < Math.round(((w === 0 ? ARRIVE_TIME : BREATHER) + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
    sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  for (let i = 0; i < Math.round((BOSS_DELAY + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return { sim, events };
}

test('sector 3 ends with a dreadnought, named in its warning and its clear; sector 2 still ends with a carrier', () => {
  const three = stageSim(3);
  assert.deepEqual(ofType(three.events, 'bossWarning').map((e) => e.role), ['dreadnought']);
  assert.equal(three.sim.boss?.role, 'dreadnought');
  three.sim.skipWave();
  const ev = [];
  for (let i = 0; i < 3; i++) { three.sim.step(DT, controls(three.sim)); ev.push(...three.sim.drainEvents()); }
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['dreadnought']);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
  const two = stageSim(2);
  assert.equal(two.sim.boss?.role, 'carrier');
});

test('the dreadnought fight ends: a pilot that shoots the vents, then the hull, brings a sector-3 dreadnought down', () => {
  for (const seed of [1, 2, 3]) {
    const { sim } = stageSim(3, seed);
    assert.equal(sim.boss?.role, 'dreadnought');
    let opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the dreadnought still flies`);
  }
});
