// The Dreadnought as a boss (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §4): its beam, its racks'
// missiles, its guards, its place at a sector's end and the way it breaks up. Its hull: dreadnoughthull.test.js; its great
// guns: broadside.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS } from '../src/sim/flight.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, POINTS, createSim } from '../src/sim/world.js';
import { BEAMS, BOSS_PHASES, emitterOf, shipGap } from '../src/sim/boss.js';
import { carryBeam, createBeam } from '../src/sim/beam.js';
import { FALLS, piecePose } from '../src/sim/breakup.js';
import { RACK_TELL, SALVO_FIRST } from '../src/sim/dreadnought.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { HULK_LIFE } from '../src/sim/wreck.js';
import { bossBar, incomingMissiles } from '../src/ui/hud.js';
import { gunPoint } from '../src/sim/pivots.js';
import { DT, arena, controls, inPhase, landed, openSpace, run } from './simkit.js';
import { pilot } from './bosskit.js';

const { charge: BEAM_CHARGE, damage: BEAM_DAMAGE, sweep: BEAM_SWEEP, track: BEAM_TRACK } = BEAMS.dreadnought;
const SALVO = BOSS_PHASES.dreadnought[1].salvo;
const ofType = (events, type) => events.filter((e) => e.type === type);
const total = (d) => d.hull + d.shield;

// ---------- the sweep ----------

/**
 * A quiet arena with a dreadnought in `phase` ahead of the player, its beam's mouth 400 off, its guns and turrets stunned;
 * `hold` keeps both still (call it before each step). The player is mortal, with a deep hull.
 */
function beamArena({ seed = 5, loadout = {}, at = new Vector3(0, 0, -622), phase = 3 } = {}) {
  const sim = arena(loadout, {}, seed);
  const boss = landed(sim.spawnBoss(at, 'dreadnought'));
  inPhase(boss, phase);
  const pose = new Quaternion().copy(boss.flight.quaternion);
  for (const p of boss.parts) p.stun = 1000;
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  boss.ai.beam.timer = 0;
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

const ARC = BOSS_PHASES.dreadnought[2].arc;
const DEG = Math.PI / 180;

test("the dreadnought charges for 2 s with its aim held on a still player, then sweeps its arc in 3 s", () => {
  const { sim, boss, hold } = beamArena();
  let ev = fly(sim, hold, DT);
  assert.equal(ofType(ev, 'beamCharge').length, 1, 'the charge is announced');
  assert.equal(boss.ai.beam.mode, 'charge');
  const start = boss.ai.beam.aims[0].clone();
  fly(sim, hold, BEAM_CHARGE - 0.1);
  assert.equal(boss.ai.beam.mode, 'charge');
  assert.ok(boss.ai.beam.aims[0].angleTo(start) < 1e-9, 'the aim holds through the charge while the player is still');
  assert.ok(boss.ai.beam.reach[0] > 0, 'the line is traced');
  fly(sim, hold, 0.2);
  assert.equal(boss.ai.beam.mode, 'sweep');
  ev = fly(sim, hold, BEAM_SWEEP);
  const swept = boss.ai.beam.aims[0].angleTo(start);
  assert.ok(Math.abs(swept - ARC) < 0.05, `swept ${(swept * 180 / Math.PI).toFixed(1)}°`);
  const toPlayer = sim.player.flight.position.clone().sub(emitterOf(boss, new Vector3())).normalize();
  assert.ok(Math.abs(start.angleTo(toPlayer) - ARC / 2) < 0.02, 'the arc is centred on the player');
});

test('its beam is out in its last stage alone', () => {
  for (const phase of [1, 2]) {
    const { sim, boss, hold } = beamArena({ phase });
    boss.ai.salvo = Infinity;
    const ev = fly(sim, hold, 10);
    assert.deepEqual([ofType(ev, 'beamCharge').length, boss.ai.beam.mode], [0, 'idle'], `stage ${phase}`);
  }
});

test('it sweeps across and back, and each pass that crosses the player hurts once', () => {
  const { sim, boss, hold } = beamArena(), before = total(sim.player.dmg);
  let ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP);
  assert.equal(ofType(ev, 'playerHit').length, 1);
  assert.equal(before - total(sim.player.dmg), BEAM_DAMAGE);
  ev = fly(sim, hold, BEAM_SWEEP + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 1, 'the pass back hurts again');
  assert.equal(boss.ai.beam.mode, 'idle', 'and then it rests');
});

/**
 * A charge and its pass with the player moving straight out of the arc's plane (along its axis as the charge began)
 * at `speed` from the first step; the events, and the most the arc's centre turned in one step against the cap there.
 */
function across(speed) {
  const { sim, boss, hold } = beamArena();
  fly(sim, hold, DT); // the charge starts and the arc is set
  const way = boss.ai.beam.arcAxis.clone(), home = sim.player.flight.position.clone();
  let t = 0, worst = 0, was = boss.ai.beam.center.clone(), d = home.distanceTo(emitterOf(boss, new Vector3()));
  const ev = fly(sim, hold, BEAM_CHARGE + 2 * BEAM_SWEEP + 0.3, () => { // the turn over the step just taken (at `d`, where the player was), then the move
    if (boss.ai.beam.mode !== 'idle') worst = Math.max(worst, boss.ai.beam.center.angleTo(was) / ((BEAM_TRACK / d) * DT));
    was = boss.ai.beam.center.clone();
    t += DT;
    sim.player.flight.position.copy(home).addScaledVector(way, speed * t);
    d = sim.player.flight.position.distanceTo(emitterOf(boss, new Vector3()));
  });
  return { ev, boss, worst };
}

test("the arc's centre follows a player off its plane, so one drifting slower than BEAM_TRACK across it is hit by each pass", () => {
  const { ev } = across(BEAM_TRACK * 0.6);
  assert.equal(ofType(ev, 'playerHit').length, 2);
});

test("a player crossing the arc's plane faster than BEAM_TRACK gets away: the centre turns no faster than the cap", () => {
  const fast = across(BEAM_TRACK * 1.6);
  assert.equal(ofType(fast.ev, 'playerHit').length, 0);
  assert.ok(fast.worst > 0.9 && fast.worst < 1.02, `it turned ${fast.worst.toFixed(3)}× the cap at most`);
  const slow = across(BEAM_TRACK * 0.6);
  assert.ok(slow.boss.ai.beam.center.lengthSq() > 0.999 && slow.boss.ai.beam.center.lengthSq() < 1.001);
  assert.ok(Math.abs(slow.boss.ai.beam.arcAxis.dot(slow.boss.ai.beam.center)) < 1e-9, 'the axis stays square to the centre');
});

test('the swing of its bow takes nobody off its beam: the arc stays on the spot it lay on as its emitter moves', () => {
  const beam = createBeam(1), mark = new Vector3(0, 0, -400), was = new Vector3(), from = new Vector3(60, 10, 30);
  beam.center.copy(mark).normalize();
  carryBeam(beam, was, from, mark);
  assert.ok(beam.center.angleTo(mark.clone().sub(from)) < 1e-9);
});

test("the cap is under a stock ship's cruise: one cruising square across the line, without boost, gets clear", () => {
  assert.ok(BEAM_TRACK < FLIGHT_DEFAULTS.maxSpeed);
  assert.equal(ofType(across(FLIGHT_DEFAULTS.maxSpeed).ev, 'playerHit').length, 0);
});

test('a rock between the dreadnought and the player shields them, and stops the beam without breaking', () => {
  const { sim, boss, hold } = beamArena();
  const rock = sim.asteroids[0];
  rock.pos.copy(sim.player.flight.position).lerp(emitterOf(boss, new Vector3()), 0.3);
  rock.radius = 20;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const ev = fly(sim, hold, BEAM_CHARGE + 2 * BEAM_SWEEP + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 0);
  assert.ok(rock.alive && rock.hp === rock.hpMax);
});

test("the arc's centre and axis stay unit and square with the player straight behind the emitter, or right at it", () => {
  const ok = (boss, what) => {
    const { center, arcAxis } = boss.ai.beam;
    assert.ok([...center.toArray(), ...arcAxis.toArray()].every(Number.isFinite), `${what}: a NaN`);
    assert.ok(Math.abs(center.length() - 1) < 1e-6 && Math.abs(arcAxis.length() - 1) < 1e-6, `${what}: not unit`);
    assert.ok(Math.abs(center.dot(arcAxis)) < 1e-6, `${what}: not square`);
  };
  for (const [what, place] of [
    ['behind', (boss) => emitterOf(boss, new Vector3()).addScaledVector(boss.ai.beam.center, -400)],
    ['along its axis, right at it', (boss) => emitterOf(boss, new Vector3()).addScaledVector(boss.ai.beam.arcAxis, 0.5)],
  ]) {
    const { sim, boss, hold } = beamArena();
    fly(sim, hold, DT);
    const at = place(boss);
    fly(sim, () => { hold(); sim.player.flight.position.copy(at); }, 0.5);
    ok(boss, what);
  }
});

test('an EMP strips the dreadnought\'s shield but does not stun it: a sweep it catches keeps moving', () => {
  const { sim, boss, hold } = beamArena({ loadout: { secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] }, at: new Vector3(0, 0, -322) });
  assert.ok(shipGap(boss, sim.player.flight.position, 0) < 150, 'its hull is in the pulse (150 at level 1)');
  fly(sim, hold, BEAM_CHARGE + 0.5);
  assert.equal(boss.ai.beam.mode, 'sweep');
  const sweep = boss.ai.beam.sweep;
  for (let i = 0; i < 3; i++) {
    hold();
    sim.step(DT, controls(sim, { secondary: true }));
    sim.drainEvents();
  }
  assert.equal(boss.dmg.shield, 0, 'the pulse reached it');
  assert.equal(boss.stun, 0);
  fly(sim, hold, 0.5);
  assert.ok(boss.ai.beam.sweep > sweep + 0.1, `the sweep moved on (${sweep.toFixed(3)} → ${boss.ai.beam.sweep.toFixed(3)})`);
});

// ---------- its racks ----------

/** The missiles flying at the player. */
function flying(sim) {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') out.push(o); });
  return out;
}

test('its racks fire in its second stage alone: one missile from each every `salvo` seconds, the first SALVO_FIRST in', () => {
  const launches = (phase, seconds) => {
    const { sim, boss, hold } = beamArena({ phase }), times = [];
    let listed = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      hold();
      boss.ai.beam.timer = 1e9; // no beam
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'missile' && e.owner === 'enemy') times.push({ t: sim.time, count: e.count });
      listed = Math.max(listed, incomingMissiles(sim).length);
    }
    return { times, listed };
  };
  for (const phase of [1, 3]) assert.equal(launches(phase, 20).times.length, 0, `stage ${phase}`);
  const { times, listed } = launches(2, SALVO_FIRST + 2 * SALVO + 0.5);
  assert.equal(times.length, 3, `${times.map((x) => x.t.toFixed(2))}`);
  assert.ok(times.every((x) => x.count === 3), 'a missile from each of its three racks');
  assert.ok(Math.abs(times[0].t - SALVO_FIRST) < 0.05, `the first at ${times[0].t.toFixed(2)}`);
  for (const k of [1, 2]) assert.ok(Math.abs(times[k].t - times[k - 1].t - SALVO) < 0.05);
  assert.equal(listed, 3, 'the missile warning lists all three');
});

test('a rack that is lost takes its missile with it: a third fewer, and none once all three are', () => {
  const { sim, boss, hold } = beamArena({ phase: 2 }), racks = boss.parts.filter((p) => p.role === 'rack');
  boss.ai.salvo = DT / 2;
  racks[1].alive = false;
  const launch = ofType(fly(sim, hold, DT), 'missile')[0];
  assert.equal(launch.count, 2);
  const mouths = [0, 2].map((g) => gunPoint(boss, g, new Vector3()));
  flying(sim).forEach((o, i) => assert.ok(o.pos.clone().addScaledVector(o.vel, -DT).distanceTo(mouths[i]) < 0.1, 'each from a rack that stands'));
  for (const p of racks) p.alive = false;
  assert.equal(ofType(fly(sim, hold, 2 * SALVO), 'missile').length, 0);
});

test("the racks' missiles are met by flares, as any enemy missile's", () => {
  const { sim, boss, hold } = beamArena({ phase: 2 });
  boss.ai.salvo = DT / 2;
  fly(sim, hold, 0.1);
  boss.ai.salvo = Infinity;
  const missiles = flying(sim), home = sim.player.flight.position;
  assert.equal(missiles.length, 3);
  for (const dx of [0, 4, 8]) {
    sim.flares.spawn({ pos: home.clone().add(new Vector3(dx, -10, 0)), vel: new Vector3(), life: 8, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 6 });
  }
  const ev = fly(sim, hold, 6);
  for (const m of missiles) assert.ok(!m.active, 'a missile is still flying');
  assert.equal(ofType(ev, 'playerHit').length, 0, 'a missile got past the flares');
  assert.equal(ev.filter((e) => e.type === 'flareOut' && e.soaked).length, 3, 'three flares, three missiles');
});

test('its missiles leave each rack straight up, and still come down on the player', () => {
  const { sim, boss, hold } = beamArena({ phase: 2, at: new Vector3(0, 0, -400) });
  boss.ai.salvo = DT / 2;
  const launch = ofType(fly(sim, hold, DT), 'missile')[0];
  assert.ok(launch, 'it never launched');
  assert.equal(launch.mouths.length, 3);
  const up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion), missiles = flying(sim);
  assert.equal(missiles.length, 3);
  missiles.forEach((o, g) => { // each left its own rack: a step's flight back, it is there
    const off = o.pos.clone().addScaledVector(o.vel, -DT).distanceTo(gunPoint(boss, g, new Vector3()));
    assert.ok(off < 0.1, `rack ${g}'s missile ${off.toFixed(3)} off its mouth`);
    assert.ok(o.vel.angleTo(up) < (4 * Math.PI) / 180 + 1.2 * DT + 1e-6, `${(o.vel.angleTo(up) * 180 / Math.PI).toFixed(1)}° off straight up`);
  });
  boss.ai.salvo = Infinity; // only these
  assert.equal(ofType(fly(sim, hold, 9), 'playerHit').length, 3, 'each missile turned over and came down on the player');
});

test('its racks hold while the player is beyond their reach, and their lids glow a whole RACK_TELL once they are back', () => {
  const { sim, boss, hold } = beamArena({ phase: 2 });
  boss.ai.salvo = DT / 2;
  const home = sim.player.flight.position.clone(), far = boss.flight.position.clone().add(home.clone().sub(boss.flight.position).setLength(900));
  const away = () => { hold(); sim.player.flight.position.copy(far); };
  assert.equal(ofType(fly(sim, away, 1), 'missile').length, 0, 'none at 900');
  assert.equal(ofType(fly(sim, hold, RACK_TELL - 0.1), 'missile').length, 0, 'a warning first');
  assert.equal(ofType(fly(sim, hold, 0.2), 'missile').length, 1);
});

// ---------- its guards and its weak point ----------

/** One shot of the player's, `damage`, landing on `part` from straight out of it. */
function shoot(sim, part, damage) {
  const up = part.mount.up;
  sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(up, 100), vel: up.clone().multiplyScalar(-500), damage, owner: 'player', life: 1, radius: 0.6 });
  return run(sim, 0.4, () => controls(sim));
}

test("the bar shows ARMORED until its stage's guards are gone; a great gun or a turret lost tears nothing off it, and pays", () => {
  const { sim, boss } = beamArena({ phase: 1 });
  assert.equal(bossBar(sim).name, 'DREADNOUGHT');
  assert.equal(bossBar(sim).armored, true);
  boss.dmg.shield = 0;
  boss.dmg.regenTimer = Infinity;
  for (const role of ['broadside', 'turret']) {
    const part = boss.parts.find((p) => p.role === role), hull = boss.dmg.hull, score = sim.score;
    part.dmg.hull = 1;
    shoot(sim, part, 5);
    assert.deepEqual([part.alive, boss.dmg.hull], [false, hull], role);
    assert.ok(sim.score - score > 0 && POINTS[role] > 0, role);
  }
  for (const p of boss.parts) if (p.role === 'slab') p.alive = false;
  assert.equal(bossBar(sim).armored, false);
});

test('its weak point is bare in its last stage: a shot into it is a shot at the hull, half as much again, after the hardening', () => {
  const lose = (where, damage) => {
    const { sim, boss } = beamArena({ phase: 3 }), core = boss.parts.find((p) => p.role === 'core');
    boss.ai.beam.timer = Infinity;
    boss.dmg.shield = 0;
    boss.dmg.regenTimer = Infinity;
    shoot(sim, where(boss, core), damage);
    assert.ok(core.alive);
    return boss.dmg.hullMax - boss.dmg.hull;
  };
  const core = (_, part) => part, hull = (boss) => ({ mount: { up: new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion) }, radius: 40, flight: boss.flight });
  assert.ok(Math.abs(lose(hull, 5) - 5) < 1e-6);
  assert.ok(Math.abs(lose(core, 5) - 5 * ROLE_STATS.core.weak) < 1e-6);
  assert.ok(Math.abs(lose(core, 300) / lose(hull, 300) - ROLE_STATS.core.weak) < 1e-6, 'a hard one too');
});

// ---------- the boss stage ----------

/** A run of sector `n` planned with `boss`, its waves skipped, up to the boss's arrival (invincible). */
function stageSim(n, boss, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n, boss } });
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

test('a sector ends with the boss it was planned with, named in its warning and its clear', () => {
  const three = stageSim(3, 'dreadnought');
  assert.deepEqual(ofType(three.events, 'bossWarning').map((e) => e.role), ['dreadnought']);
  assert.equal(three.sim.boss?.role, 'dreadnought');
  three.sim.skipWave();
  const ev = [];
  for (let i = 0; i < 3; i++) { three.sim.step(DT, controls(three.sim)); ev.push(...three.sim.drainEvents()); }
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['dreadnought']);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
  const other = stageSim(3, 'carrier');
  assert.equal(other.sim.boss?.role, 'carrier');
});

test('the dreadnought fight ends: a pilot that shoots its guards, then its hull, brings a sector-3 dreadnought down', () => {
  for (const seed of [1, 2, 3]) {
    const { sim } = stageSim(3, 'dreadnought', seed);
    assert.equal(sim.boss?.role, 'dreadnought');
    let opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the dreadnought still flies`);
  }
});


// ---------- the way it breaks up ----------

/** A Dreadnought brought down in open space, the player off beside it; what the step it fell on brought. */
function downed() {
  const sim = openSpace(arena({}, {}, 5));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'dreadnought'));
  for (const p of boss.parts) p.stun = 1e9;
  run(sim, 0.5, () => controls(sim));
  inPhase(boss, 3);
  boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  const events = shoot(sim, { mount: { up: new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion) }, radius: 40, flight: boss.flight }, 5);
  assert.equal(boss.alive, false);
  return { sim, boss, events };
}

test('downed, it holds together for FALLS seconds, small blasts along it, then breaks in three with a larger one at each', () => {
  const { sim, events } = downed(), pieces = sim.wreckHulks.filter((h) => h.piece), { fall } = pieces[0].piece;
  assert.equal(new Set(pieces.map((h) => h.piece.n)).size, 3);
  const blasts = (evs) => ofType(evs, 'explode').filter((e) => e.id === -1).map((e) => e.size), left = fall.time + FALLS - sim.time;
  const small = blasts([...events, ...run(sim, left - 0.1, () => controls(sim))]), large = blasts(run(sim, 0.2, () => controls(sim)));
  assert.equal(small.length, 4);
  assert.ok(large.length === 2 && Math.min(...large) > 2 * Math.max(...small), `${small}, then ${large}`);
  const at = (time) => fall.pieces.map((_, n) => { const p = new Vector3(); piecePose(fall, n, time, p, new Quaternion()); return p; });
  const [a, b] = [at(fall.time), at(fall.time + 12)];
  for (const [i, j] of [[0, 1], [1, 2]]) assert.ok(b[i].distanceTo(b[j]) > a[i].distanceTo(a[j]) + 40, 'they drift apart');
});

test("its pieces are solid and hurt no one by themselves, stay where they are drawn, and are gone after a big hulk's life", () => {
  const { sim } = downed();
  sim.invincible = false;
  const hull = total(sim.player.dmg), still = () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
  run(sim, 8, still);
  assert.ok(total(sim.player.dmg) >= hull);
  const p = new Vector3(), q = new Quaternion();
  for (const h of sim.wreckHulks) {
    piecePose(h.piece.fall, h.piece.n, sim.time, p, q);
    assert.ok(h.pos.distanceTo(p.add(h.piece.at.clone().applyQuaternion(q))) < 1e-6);
  }
  const block = sim.wreckHulks.find((h) => h.piece.n === 1);
  sim.projectiles.spawn({ pos: block.pos.clone().add(new Vector3(0, block.radius + 20, 0)), vel: new Vector3(0, -400, 0), damage: 5, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2, () => controls(sim));
  let left = 0;
  sim.projectiles.forEachActive(() => { left++; });
  assert.equal(left, 0, 'a shot stops at it');
  run(sim, HULK_LIFE.big, () => controls(sim));
  assert.equal(sim.wreckHulks.filter((h) => h.piece).length, 0);
});
