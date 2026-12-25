import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import {
  createSim, EVENT_TYPES, MAX_ENEMIES, ARRIVE_TIME, BREATHER, GATE_AHEAD, GATE_RADIUS, GATE_CLEAR, BOSS_DELAY, POINTS,
} from '../src/sim/world.js';
import { FINALE_PAY, waveSize, WAVE_WEIGHT } from '../src/sim/run.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS, STAR_HEAT_RANGE } from '../src/gen/scene.js';
import { DT, controls, run, killPlayer, shoot } from './simkit.js';
import { forwardOf } from '../src/sim/flight.js';

/** An invincible sim flying sector `number` of a belt (or `environment`), ending with the carrier (or `boss`). */
function sectorSim(number, { seed = 3, environment = 'belt', ...sector } = {}, options = {}) {
  const sim = createSim({ seed, environment, sector: { number, boss: 'carrier', ...sector }, ...options });
  sim.invincible = true;
  return sim;
}

const hold = (sim) => () => controls(sim);
const ofType = (events, type) => events.filter((e) => e.type === type);
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));

/** Step until an event of `type` arrives (at most `seconds`); returns every event so far. */
function runUntil(sim, type, seconds = 30) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, controls(sim));
    const ev = sim.drainEvents();
    events.push(...ev);
    if (ev.some((e) => e.type === type)) return events;
  }
  assert.fail(`no ${type} within ${seconds} s`);
}

/**
 * Skip every wave of a sector, then its boss; `beforeGate(sim)` runs just before the boss goes down. Returns the
 * events from the boss going down through the next step (the gate opens then).
 */
function clearSector(sim, beforeGate = () => {}) {
  for (let w = 0; w < sim.waveTotal; w++) {
    runUntil(sim, 'waveStart', ARRIVE_TIME + BREATHER + 1);
    sim.skipWave();
    const ev = run(sim, DT, hold(sim));
    assert.ok(ofType(ev, 'waveClear').length === 1, `wave ${w} did not clear`);
  }
  runUntil(sim, 'bossArrive', BOSS_DELAY + 1);
  beforeGate(sim);
  sim.skipWave();
  return run(sim, DT, hold(sim));
}

// The boss odds design, Built (the owner's choice, "Pay less for extra ships"): a boss-less sector's final wave pays a
// normal wave's worth, each ship FINALE_PAY of its points and its lead as a plain ship; a boss sector's pays in full.
test("a boss-less sector's final wave pays FINALE_PAY of its ships' points, its lead as a plain ship", () => {
  const lastWave = (boss) => {
    const sim = sectorSim(4, { boss });
    for (let w = 0; w < sim.waveTotal - 1; w++) {
      runUntil(sim, 'waveStart', ARRIVE_TIME + BREATHER + 1);
      sim.skipWave();
      run(sim, DT, hold(sim));
    }
    const last = sim.waves.at(-1), lead = last.findIndex((g) => g.lead);
    if (lead > 0) last.unshift(...last.splice(lead, 1)); // its lead's group first, so it comes in among the first
    runUntil(sim, 'waveStart', ARRIVE_TIME + BREATHER + 1);
    run(sim, 2, hold(sim));
    return sim;
  };
  /** What killing `e` pays before the combo: bolts from close by (a kitted lead's flares would pop a mine) till it falls. */
  const paid = (sim, e) => {
    const ev = [];
    for (const side of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, -1], [-1, 0, 0]]) {
      if (!e.alive) break;
      for (const o of sim.enemies) o.stun = 1e9;
      e.flight.velocity.set(0, 0, 0);
      const from = e.flight.position.clone().add(new Vector3(...side).multiplyScalar(e.radius + 2));
      ev.push(...shoot(sim, from, e.flight.position, { damage: 1e9, hold: hold(sim) }));
    }
    const kill = ofType(ev, 'kill').find((k) => k.by === 'player');
    return kill ? kill.points / kill.combo : null; // null: a ship the bolts could not reach (one tangled in a rock, say)
  };
  const sim = lastWave(null);
  let plain = 0, leads = 0;
  const missed = new Set();
  for (let i = 0; i < 400 && (leads === 0 || plain < 3); i++) { // its ships down one by one, as they come: its lead and a few more
    const e = sim.enemies.find((o) => o.alive && o.wave === sim.waveTotal - 1 && !missed.has(o));
    if (!e) {
      run(sim, 0.5, hold(sim));
      continue;
    }
    const pay = paid(sim, e);
    if (pay === null) {
      missed.add(e);
      continue;
    }
    assert.equal(pay, Math.round(POINTS[e.role] * FINALE_PAY), `${e.role}${e.finaleLead ? ', its lead' : ''}`);
    if (e.finaleLead) leads++;
    else plain++;
  }
  assert.ok(leads === 1 && plain > 0, `its lead (${leads}) and its plain ships (${plain})`);
  const boss = lastWave('carrier'), full = boss.enemies.filter((e) => e.alive && e.wave === boss.waveTotal - 1 && !e.kit).map((e) => [e.role, paid(boss, e)]).find(([, pay]) => pay !== null);
  assert.equal(full[1], POINTS[full[0]], "a boss sector's final wave pays in full");
});

// The boss odds design, §2: a boss-less ordinary sector ends on a bigger final wave led by an elite; clearing it clears
// the sector at once, with no boss pay, the supply drop kept and the gate opened.
test('a boss-less sector plans a finale and clears on it: no boss warning, its clear with no boss pay, the supply drop and the gate', () => {
  const sim = sectorSim(4, { boss: null });
  assert.equal(sim.finale, true);
  assert.equal(sectorSim(4).finale, false, 'a boss sector has none');
  assert.ok(sim.waves.at(-1).some((g) => g.lead), 'its last wave led by an elite');
  const events = [];
  for (let w = 0; w < sim.waveTotal; w++) {
    const ev = runUntil(sim, 'waveStart', ARRIVE_TIME + BREATHER + 1);
    events.push(...ev);
    assert.equal(ofType(ev, 'waveStart').at(-1).finale, w === sim.waveTotal - 1, `wave ${w}`);
    sim.skipWave();
    events.push(...run(sim, DT, hold(sim)));
  }
  events.push(...run(sim, 1, hold(sim)));
  assert.equal(ofType(events, 'bossWarning').length, 0);
  assert.equal(ofType(events, 'bossArrive').length, 0);
  const [clear] = ofType(events, 'sectorClear');
  assert.ok(clear, 'the sector cleared');
  assert.equal(clear.boss, 0, 'no boss pay');
  assert.equal(clear.role, null);
  assert.ok(clear.bonus > 0);
  assert.deepEqual(ofType(events, 'supply').map((e) => e.from), ['boss'], "the sector's supply drop, as a boss's would come");
  assert.equal(ofType(events, 'gateOpen').length, 1);
  assert.equal(sim.phase, 'gate');
  assert.equal(sim.cleared, true);
});

test('a sector arrives quietly, then sends wave 1 of 2', () => {
  const sim = sectorSim(1);
  assert.equal(sim.sector, 1);
  assert.equal(sim.phase, 'arrive');
  assert.equal(sim.waveTotal, 2);
  let ev = run(sim, ARRIVE_TIME - 0.1, hold(sim));
  assert.equal(ofType(ev, 'spawn').length, 0, 'nothing spawns while arriving');
  assert.equal(ofType(ev, 'waveStart').length, 0);
  ev = run(sim, 0.5, hold(sim));
  assert.deepEqual(ofType(ev, 'waveStart').map(({ index, total }) => ({ index, total })), [{ index: 0, total: 2 }]);
  assert.equal(sim.phase, 'wave');
  assert.ok(ofType(ev, 'spawn').length >= 1);
});

test('at most 8 enemies fly at once; the rest of the wave arrives as room frees', () => {
  const sim = sectorSim(9);
  const size = waveSize(9, 0);
  assert.equal(size, 10, "sector 6's first wave, more than the field holds");
  const ev = run(sim, ARRIVE_TIME + 25, hold(sim));
  assert.equal(sim.enemies.length, MAX_ENEMIES, 'the wave fills the field to the cap');
  const wave0 = new Set(ofType(ev, 'spawn').filter((e) => e.ship.wave === 0).map((e) => e.ship.id));
  const gone = ofType(ev, 'despawn').filter((e) => wave0.has(e.id)).length; // a ship can crash before it is shot
  assert.equal(wave0.size - gone, MAX_ENEMIES, 'only losses make room for more');
  const weight = (spawns) => spawns.filter((e) => e.ship.wave === 0).reduce((n, e) => n + (WAVE_WEIGHT[e.ship.role] ?? 1), 0);
  let spawned = weight(ofType(ev, 'spawn')); // a wave's size counts a gunboat as two
  let cleared = false;
  for (let i = 0; i < 60 && !cleared; i++) {
    sim.killAllEnemies();
    const more = run(sim, 1, hold(sim));
    assert.ok(sim.enemies.length <= MAX_ENEMIES);
    spawned += weight(ofType(more, 'spawn'));
    cleared = ofType(more, 'waveClear').some((e) => e.index === 0);
  }
  assert.ok(cleared, 'the wave never cleared');
  assert.equal(spawned, size, 'every enemy of the wave spawned, and no more');
});

test('a wave clears only when all of it has spawned and died', () => {
  const sim = sectorSim(1);
  runUntil(sim, 'spawn', ARRIVE_TIME + 1);
  sim.killAllEnemies();
  let ev = run(sim, 0.5, hold(sim));
  assert.equal(ofType(ev, 'waveClear').length, 0, 'groups still to come hold the wave open');
  const clears = [];
  for (let i = 0; i < 30 && sim.phase === 'wave'; i++) {
    sim.killAllEnemies();
    ev = run(sim, 1, hold(sim));
    clears.push(...ofType(ev, 'waveClear'));
  }
  assert.deepEqual(clears.map(({ index, total }) => ({ index, total })), [{ index: 0, total: 2 }]);
  assert.equal(sim.phase, 'breather');
});

test('debug spawns do not hold a wave open', () => {
  const sim = sectorSim(1);
  runUntil(sim, 'waveStart', ARRIVE_TIME + 1);
  const extra = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 300, 0)));
  extra.stun = 100;
  sim.skipWave();
  const ev = run(sim, DT, hold(sim));
  assert.equal(ofType(ev, 'waveClear').length, 1);
  assert.equal(extra.alive, true, 'the debug dart is still flying');
});

test('waves run in order with a breather, then the boss is warned of and arrives, and the gate opens when it dies', () => {
  const sim = sectorSim(1);
  runUntil(sim, 'waveStart', ARRIVE_TIME + 1);
  sim.skipWave();
  let ev = run(sim, DT, hold(sim));
  assert.deepEqual(ofType(ev, 'waveClear').map((e) => e.index), [0]);
  assert.equal(sim.phase, 'breather');
  ev = run(sim, BREATHER - 0.2, hold(sim));
  assert.equal(ofType(ev, 'spawn').length + ofType(ev, 'waveStart').length, 0, 'a quiet breather');
  ev = run(sim, 0.4, hold(sim));
  assert.deepEqual(ofType(ev, 'waveStart').map(({ index, total }) => ({ index, total })), [{ index: 1, total: 2 }]);
  sim.skipWave();
  ev = run(sim, DT, hold(sim));
  assert.deepEqual(ofType(ev, 'waveClear').map((e) => e.index), [1]);
  assert.equal(ofType(ev, 'bossWarning').length, 1);
  assert.equal(ofType(ev, 'gateOpen').length, 0, 'the gate waits for the boss');
  assert.equal(sim.phase, 'boss');
  ev = run(sim, BOSS_DELAY - 0.2, hold(sim));
  assert.equal(ofType(ev, 'bossArrive').length, 0, 'the warning comes first');
  ev = run(sim, 0.4, hold(sim));
  assert.equal(ofType(ev, 'bossArrive').length, 1);
  assert.equal(sim.boss.role, 'carrier');
  assert.equal(sim.enemies.filter((e) => e.mount?.host === sim.boss).length, 7, 'four turrets, two bays and its bridge');
  ev = run(sim, 2, hold(sim));
  assert.equal(ofType(ev, 'gateOpen').length, 0);
  sim.skipWave();
  ev = run(sim, DT, hold(sim));
  assert.equal(sim.boss, null);
  const open = ofType(ev, 'gateOpen');
  assert.equal(open.length, 1);
  assert.equal(sim.phase, 'gate');
  const d = sim.gate.pos.distanceTo(sim.player.flight.position);
  assert.ok(d > 200 && d < 600, `gate ${d.toFixed(0)} away`);
  assert.ok(open[0].pos.equals(sim.gate.pos));
  assert.ok(Math.abs(sim.gate.normal.length() - 1) < 1e-9);
  assert.equal(sim.gate.radius, GATE_RADIUS);
  ev = run(sim, 10, hold(sim));
  assert.equal(ofType(ev, 'spawn').length, 0, 'nothing more spawns once the gate is open');
});

test('the gate opens clear of rocks, hulks, bodies and the edge, at the battle arena\'s size too', () => {
  const places = {
    'facing the star': (sim) => {
      const f = sim.player.flight;
      f.quaternion.copy(facing(f.position, sim.bodies[sim.bodies.length - 1].pos));
    },
    'beside a hulk or the biggest rock': (sim) => {
      const f = sim.player.flight;
      const obstacles = sim.hulks.length ? sim.hulks : sim.asteroids.filter((a) => a.alive);
      const o = obstacles.reduce((a, b) => (b.radius > a.radius ? b : a));
      f.position.copy(o.pos).addScaledVector(o.pos.clone().normalize(), -(o.radius + 40));
      f.quaternion.copy(facing(f.position, o.pos));
    },
    'at the edge facing out': (sim) => {
      const f = sim.player.flight;
      f.position.set(0, 0, sim.plan.arena - 300);
      f.quaternion.copy(facing(f.position, new Vector3(0, 0, sim.plan.arena + 400)));
    },
  };
  for (const [arena, seeds] of [[ARENA_RADIUS, 4], [BATTLE_ARENA_RADIUS, 2]]) for (const environment of ['belt', 'corona', 'wrecks']) {
    for (let seed = 1; seed <= seeds; seed++) {
      for (const [where, place] of Object.entries(places)) {
        const sim = sectorSim(1, { seed, environment, arena });
        assert.equal(sim.plan.arena, arena);
        const ev = clearSector(sim, place);
        const label = `${environment} arena ${arena} seed ${seed} ${where}`;
        assert.equal(ofType(ev, 'gateOpen').length, 1, label);
        const g = sim.gate.pos;
        for (const a of [...sim.asteroids.filter((x) => x.alive), ...sim.hulks]) {
          assert.ok(a.pos.distanceTo(g) - a.radius >= GATE_RADIUS + GATE_CLEAR, `${label}: an obstacle at ${(a.pos.distanceTo(g) - a.radius).toFixed(0)}`);
        }
        for (const b of sim.bodies) assert.ok(b.pos.distanceTo(g) >= b.radius * STAR_HEAT_RANGE + 100, `${label}: too near a ${b.kind}`);
        assert.ok(g.length() <= sim.plan.arena - 200, `${label}: at ${g.length().toFixed(0)} from the centre`);
      }
    }
  }
});

test('the gate opens clear of a hostile satellite still standing where it would go, at its largest', () => {
  for (const role of ['relay', 'tender']) {
    for (let seed = 1; seed <= 4; seed++) {
      const sim = sectorSim(1, { seed });
      let moored = null;
      clearSector(sim, (s) => {
        const f = s.player.flight;
        const spot = f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), GATE_AHEAD);
        moored = s.spawnEnemy(role, spot);
        moored.radius = 19; // a doubled satellite at its largest
      });
      assert.ok(moored?.alive, `${role} seed ${seed}: it fell`);
      const gap = sim.gate.pos.distanceTo(moored.flight.position) - moored.radius;
      assert.ok(gap >= GATE_RADIUS + GATE_CLEAR, `${role} seed ${seed}: the gate opens ${gap.toFixed(0)} from its hull`);
    }
  }
});

test('a ship with no room near it still gets a clear gate', () => {
  // Out past the edge against a corona's star, nothing within 600 is clear of the heat and inside the boundary, and
  // in these sectors a rock sits within a gate's reach of the spawn point, so the spawn point won't do either.
  for (const [seed, at] of [[1, [1632, -143, -608]], [4, [-1708, 39, -355]]]) {
    const sim = sectorSim(1, { seed, environment: 'corona' });
    clearSector(sim, (s) => {
      const f = s.player.flight;
      f.position.fromArray(at);
      f.quaternion.copy(facing(f.position, new Vector3().copy(f.position).multiplyScalar(2)));
    });
    const label = `corona seed ${seed}`;
    const g = sim.gate.pos;
    for (const a of [...sim.asteroids.filter((x) => x.alive), ...sim.hulks]) {
      assert.ok(a.pos.distanceTo(g) - a.radius >= GATE_RADIUS + GATE_CLEAR, `${label}: an obstacle at ${(a.pos.distanceTo(g) - a.radius).toFixed(0)}`);
    }
    for (const b of sim.bodies) assert.ok(b.pos.distanceTo(g) >= b.radius * STAR_HEAT_RANGE + 100, `${label}: too near a ${b.kind}`);
    assert.ok(g.length() <= sim.plan.arena - 200, `${label}: at ${g.length().toFixed(0)} from the centre`);
  }
});

/** Put the player `ahead` units in front of the gate's player side (and `side` across it), flying through at 60. */
function lineUp(sim, ahead, side = 0) {
  const { pos, normal } = sim.gate;
  const across = new Vector3().crossVectors(normal, Math.abs(normal.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
  const f = sim.player.flight;
  f.position.copy(pos).addScaledVector(normal, ahead).addScaledVector(across, side);
  f.quaternion.copy(facing(f.position, f.position.clone().addScaledVector(normal, -100)));
  f.velocity.copy(normal).multiplyScalar(-60);
}

test('flying through the gate warps once; flying past it does not', () => {
  const sim = sectorSim(1);
  clearSector(sim);
  lineUp(sim, 20);
  const ev = run(sim, 1.5, hold(sim));
  assert.equal(ofType(ev, 'warp').length, 1);
  assert.equal(sim.phase, 'warped');
  const at = sim.player.flight.position.clone();
  assert.equal(ofType(run(sim, 1, hold(sim)), 'warp').length, 0, 'a warped sector is done');
  assert.ok(sim.player.flight.position.equals(at), 'nothing moves in a warped sector');

  const past = sectorSim(1);
  clearSector(past);
  lineUp(past, 20, GATE_RADIUS + 10);
  assert.equal(ofType(run(past, 1.5, hold(past)), 'warp').length, 0, 'outside the ring');
  assert.equal(past.phase, 'gate');
});

test('a dead ship cannot warp', () => {
  const sim = sectorSim(1);
  clearSector(sim);
  lineUp(sim, 0.5); // crosses the gate this step…
  const { normal } = sim.gate;
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 1;
  // …and a bolt meets it where it will be, so it dies in the same step.
  const where = sim.player.flight.position.clone().addScaledVector(normal, -1);
  sim.projectiles.spawn({ pos: where, vel: normal.clone().multiplyScalar(300), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  let ev = run(sim, DT, hold(sim));
  assert.equal(ofType(ev, 'playerDestroyed').length, 1);
  ev = ev.concat(run(sim, 2, hold(sim)));
  assert.equal(ofType(ev, 'warp').length, 0);
  assert.equal(sim.phase, 'gate');
});

test('death ends the flight: there is no respawn', () => {
  const sim = sectorSim(1);
  run(sim, ARRIVE_TIME + 1, hold(sim));
  killPlayer(sim);
  const ev = run(sim, 10, hold(sim));
  assert.equal(sim.player.alive, false);
  assert.ok(!EVENT_TYPES.includes('playerRespawn'));
  assert.equal(ofType(ev, 'waveStart').length + ofType(ev, 'gateOpen').length, 0, 'the sector stops with the ship');
});

test('hull carries into the sector, capped at the maximum', () => {
  assert.equal(sectorSim(2, { hull: 37 }).player.dmg.hull, 37);
  const full = sectorSim(2, { hull: 500 });
  assert.equal(full.player.dmg.hull, full.player.dmg.hullMax);
  assert.equal(sectorSim(2).player.dmg.hull, TUNING_DEFAULTS.playerHull, 'a first sector starts with a full hull');
});

test('the selected secondary carries over by slot', () => {
  const loadout = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'seeker', level: 1 }, null, { id: 'flak', level: 1 }] });
  const a = sectorSim(2, { slot: 2 }, { loadout });
  assert.equal(a.player.secondaries[a.player.selected].slot, 2);
  const b = sectorSim(2, { slot: 1 }, { loadout });
  assert.equal(b.player.selected, 0, 'an empty slot falls back to the first weapon');
});

test('enemies get tougher with the sector', () => {
  const sim = sectorSim(6);
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -200)));
  assert.ok(near(dart.dmg.hullMax, 20 * 1.6), `dart hull ${dart.dmg.hullMax}`);
  const strafer = sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(new Vector3(0, 0, -260)));
  assert.ok(near(strafer.dmg.shieldMax, 20 * 1.6), `strafer shield ${strafer.dmg.shieldMax}`);
  let damage = null;
  for (let i = 0; i < 10 / DT && damage === null; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') damage = b.damage; });
  }
  assert.ok(damage !== null, 'no enemy fired');
  assert.ok(near(damage, TUNING_DEFAULTS.enemyBoltDamage * 1.3), `bolt damage ${damage}`);
  const free = createSim({ seed: 3 });
  assert.equal(free.spawnEnemy('dart', new Vector3(0, 0, -200)).dmg.hullMax, 20, 'no sector, no scaling');
});

test('a sim without a sector spawns nothing on its own', () => {
  const sim = createSim({ seed: 3, environment: 'belt' });
  sim.invincible = true;
  assert.equal(sim.phase, 'free');
  assert.equal(sim.sector, null);
  const ev = run(sim, 30, hold(sim));
  assert.equal(ofType(ev, 'spawn').length, 0);
  assert.equal(sim.gate, null);
});

test("sector 1's waves can be survived: an aim-and-fire bot clears them without invincibility", () => {
  let hits = 0;
  for (const seed of [1, 2, 3]) {
    const sim = createSim({ seed, environment: 'belt', sector: { number: 1, boss: 'carrier' } });
    assert.equal(sim.invincible, false);
    let outcome = null;
    for (let i = 0; i < 180 / DT && outcome === null; i++) {
      const p = sim.player.flight;
      const fwd = forwardOf(p.quaternion, new Vector3());
      const target = sim.enemies.filter((e) => e.alive)
        .reduce((a, e) => (a && a.flight.position.distanceTo(p.position) <= e.flight.position.distanceTo(p.position) ? a : e), null);
      const range = target ? target.flight.position.distanceTo(p.position) : Infinity;
      const aimDir = target ? target.flight.position.clone().sub(p.position).normalize()
        : p.position.length() > 600 ? p.position.clone().negate().normalize() : fwd;
      const fire = aimDir.dot(fwd) > 0.97 && range < 450;
      sim.step(DT, { ...controls(sim), aimDir, throttle: range < 120 ? 0 : 1, fire, secondary: fire });
      const ev = sim.drainEvents();
      hits += ofType(ev, 'playerHit').length;
      if (ofType(ev, 'playerDestroyed').length) outcome = 'destroyed';
      else if (ofType(ev, 'bossWarning').length) outcome = 'cleared'; // the boss fight's own check is in carrier.test.js
    }
    assert.equal(outcome, 'cleared', `seed ${seed}`);
    assert.ok(sim.player.alive, `seed ${seed}: the ship survives`);
  }
  assert.ok(hits > 0, 'the enemies landed hits, so surviving meant something');
});
