// Elites and aces in the fight: the kit's roster primary in place of the role's guns, and its secondaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ENEMY_SCALE, KITS, KIT_DPS, kitSecondaryStats, kitShot } from '../src/sim/kits.js';
import { createPrimary } from '../src/sim/guns.js';
import { statsFor } from '../src/sim/arsenal.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { KIT_GAP, createSim } from '../src/sim/world.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, arena, controls, run } from './simkit.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg ?? `${a} is not ${b}`);

const kitSim = (twist, seed = 3) => {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist } });
  sim.invincible = true;
  return sim;
};

/** `sim` stepped into its last wave until that wave's enemies have come; the events since it started. */
function lastWave(sim) {
  for (let i = 0; i < 60 / DT && !(sim.phase === 'wave' && sim.waveIndex === sim.waveTotal - 1); i++) {
    if (sim.phase === 'wave') sim.skipWave();
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  const events = [];
  for (let i = 0; i < 6 / DT; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Step `seconds`; each event stamped with the step it came in (`at`, seconds). */
function stamped(sim, seconds, hold = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) events.push({ ...ev, at: (i + 1) * DT });
  }
  return events;
}

test("a kit primary deals KIT_DPS times its role's damage per second, whatever the gun and level", () => {
  for (const id of ['pulse', 'scatter', 'rail']) {
    for (const level of [1, 3]) {
      const shot = kitShot(createPrimary(id, level), TUNING_DEFAULTS, 20);
      assert.ok(Math.abs((shot.damage * shot.pellets) / shot.period - KIT_DPS * 20) < 1e-9, `${id} ${level}`);
    }
  }
  assert.equal(KIT_DPS, 1.25);
});

test("a kit secondary's numbers: scaled damage, one charge (two for an ace), slower locks and paints", () => {
  assert.deepEqual({ ...ENEMY_SCALE }, { seeker: 0.8, swarm: 0.75, lance: 0.375, flak: 0.5, mines: 0.4 });
  const seeker = kitSecondaryStats('seeker', 1, false, 1.5);
  near(seeker.damage, 45 * 0.8 * 1.5);
  assert.equal(seeker.charges, 1);
  near(seeker.lockTime, statsFor('seeker', 1).lockTime * 1.5);
  assert.equal(kitSecondaryStats('seeker', 3, true, 1).charges, 2);
  near(kitSecondaryStats('swarm', 1, false, 1).paintInterval, statsFor('swarm', 1).paintInterval * 1.5);
  near(kitSecondaryStats('lance', 1, false, 1).damage, 120 * 0.375);
  const emp = kitSecondaryStats('emp', 1, false, 2);
  assert.equal(emp.radius, statsFor('emp', 1).radius);
  assert.equal(emp.stun, statsFor('emp', 1).stun);
  assert.equal(emp.charges, 1);
});

test("an elite wave's kitted elites fire their kit's roster primary", () => {
  const sim = kitSim('elite');
  lastWave(sim);
  const wave = sim.enemies.filter((e) => e.alive && e.wave === sim.waveIndex);
  const kitted = wave.filter((e) => Object.hasOwn(KITS, e.role));
  assert.ok(kitted.length > 0, 'no kitted elite in the last wave');
  for (const e of kitted) {
    assert.equal(e.kit.secondaries.length, 1, e.role);
    assert.equal(e.kit.secondaries[0].stats.charges, 1, 'an elite carries one charge');
    assert.ok(KITS[e.role].secondaries.includes(e.kit.secondaries[0].id));
    if (KITS[e.role].primary.length) assert.ok(KITS[e.role].primary.includes(e.kit.primary.id), e.role);
    else assert.equal(e.kit.primary, null);
  }
  for (const e of wave) if (!Object.hasOwn(KITS, e.role)) assert.equal(e.kit ?? null, null, e.role);
  const gunners = new Map(kitted.filter((e) => e.kit.primary).map((e) => [e.id, e]));
  assert.ok(gunners.size > 0, 'no elite with a roster primary');
  const shots = stamped(sim, 10).filter((ev) => ev.type === 'shot' && gunners.has(ev.id));
  assert.ok(shots.length > 0, 'the elites never fired');
  for (const ev of shots) assert.equal(ev.weapon, gunners.get(ev.id).kit.primary.id);
  assert.ok(kitSim(null).enemies.every((e) => !e.kit), 'a plain sector has no kits');
});

test('a rail elite glints 0.4 s before each slug', () => {
  const sim = arena();
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  const boat = sim.spawnEnemy('gunboat', p.position.clone().addScaledVector(fwd, 250));
  sim.armKit(boat, { primary: 'rail', secondaries: [], level: 1 });
  const events = stamped(sim, 8);
  const glints = events.filter((ev) => ev.type === 'glint' && ev.id === boat.id);
  const slugs = events.filter((ev) => ev.type === 'shot' && ev.id === boat.id);
  assert.ok(slugs.length >= 2, `only ${slugs.length} slugs`);
  assert.ok(slugs.every((s) => s.weapon === 'rail'));
  for (const s of slugs) {
    assert.ok(glints.some((g) => Math.abs(s.at - g.at - 0.4) <= DT + 1e-9), `a slug at ${s.at} with no glint before it`);
  }
  assert.ok(glints.every((g) => g.pos instanceof Vector3));
});

test('an elite without a kit fires at its own role\'s interval: no elite quickening', () => {
  const shotsAt = (elite) => {
    const sim = arena();
    const p = sim.player.flight;
    const dart = sim.spawnEnemy('dart', p.position.clone().addScaledVector(forwardOf(p.quaternion, new Vector3()), 240));
    dart.elite = elite;
    return stamped(sim, 4).filter((ev) => ev.type === 'shot' && ev.id === dart.id).map((ev) => ev.at);
  };
  const plain = shotsAt(false);
  assert.ok(plain.length > 0);
  assert.deepEqual(shotsAt(true), plain);
  assert.ok(ROLE_STATS.dart.fireInterval > 0);
});

// ---- Kit secondaries: each fired under its rule, with the player as the target ----

const DEG = Math.PI / 180;

/**
 * A `role` `ahead` units in front of the player (and `side` to its right), armed with `secondaries` (an ace's at
 * level 3 with `ace`), and a `hold()` that keeps it there at rest facing the player, turned `off` degrees about the
 * player's up (180: facing away), with the player at rest too. Call `hold()` every step.
 */
function kitted(sim, role, ahead, secondaries, { side = 0, off = 0, ace = false } = {}) {
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3()), right = rightOf(p.quaternion, new Vector3());
  const up = new Vector3().crossVectors(right, fwd);
  const e = sim.spawnEnemy(role, p.position.clone().addScaledVector(fwd, ahead).addScaledVector(right, side));
  if (ace) e.ace = 'VEX';
  sim.armKit(e, { primary: null, secondaries, level: ace ? 3 : 1 });
  const hold = () => {
    const pf = sim.player.flight;
    pf.velocity.set(0, 0, 0);
    e.flight.position.copy(pf.position).addScaledVector(fwd, ahead).addScaledVector(right, side);
    e.flight.velocity.set(0, 0, 0);
    const to = pf.position.clone().sub(e.flight.position).normalize().applyAxisAngle(up, s.off * DEG);
    e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), to);
  };
  const s = { e, hold, off };
  hold();
  return s;
}
const holdAll = (...ships) => () => ships.forEach((s) => s.hold());
const ofType = (events, type, owner) => events.filter((ev) => ev.type === type && (owner === undefined || ev.owner === owner));

test('a kit seeker locks onto the player in its cone, slower than the player locks, then launches at it', () => {
  const sim = arena();
  const s = kitted(sim, 'strafer', 300, ['seeker']);
  const item = s.e.kit.secondaries[0];
  const events = stamped(sim, 2, s.hold);
  const warn = ofType(events, 'lockWarn');
  assert.deepEqual(warn.map((ev) => ev.id), [s.e.id], 'one warning as the lock starts');
  const launch = ofType(events, 'missile', 'enemy');
  assert.equal(launch.length, 1);
  const took = launch[0].at - warn[0].at, lock = 1.5 * statsFor('seeker', 1).lockTime;
  assert.ok(took >= lock - 1e-9 && took <= lock + 2 * DT, `locked after ${took}`);
  let missile = null;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') missile = o; });
  assert.ok(missile && missile.targetId === sim.player.id, 'the missile homes on the player');
  near(missile.damage, 45 * ENEMY_SCALE.seeker * sim.difficulty.damage);
  assert.equal(item.charges, 0, 'the charge is spent');

  const turned = arena();
  const t = kitted(turned, 'strafer', 300, ['seeker']);
  const before = stamped(turned, 0.6, t.hold);
  assert.equal(ofType(before, 'lockWarn').length, 1);
  assert.deepEqual(turned.lockingPlayer, [t.e], 'it is locking the player');
  t.off = 60; // it swings off the player, out of its cone
  const away = stamped(turned, 2, t.hold);
  assert.equal(ofType(away, 'missile', 'enemy').length, 0, 'no missile once the player left the cone');
  assert.equal(t.e.kit.secondaries[0].phase, 'idle');
  assert.deepEqual(turned.lockingPlayer, []);

  const killed = arena();
  const k = kitted(killed, 'strafer', 300, ['seeker']);
  stamped(killed, 0.6, k.hold);
  killed.killAllEnemies();
  const after = stamped(killed, 2);
  assert.equal(ofType(after, 'missile', 'enemy').length, 0, 'a locker killed mid-lock launches nothing');
  assert.deepEqual(killed.lockingPlayer, [], 'and leaves no lock on the player');
});

test('a kit flak fires at a player ahead in its narrow cone, and not at one outside it', () => {
  const sim = arena();
  const d = kitted(sim, 'dart', 300, ['flak']);
  assert.equal(ofType(stamped(sim, 1, d.hold), 'flakFire', 'enemy').length, 1);
  const off = arena();
  const o = kitted(off, 'dart', 300, ['flak'], { off: 30 });
  assert.equal(ofType(stamped(off, 3, o.hold), 'flakFire', 'enemy').length, 0);
});

test('a kit mine drops for a player close behind, and not for one ahead', () => {
  const sim = arena();
  const d = kitted(sim, 'dart', 150, ['mines'], { off: 180 });
  assert.equal(ofType(stamped(sim, 1, d.hold), 'mineDrop', 'enemy').length, 1);
  const ahead = arena();
  const a = kitted(ahead, 'dart', 150, ['mines']);
  assert.equal(ofType(stamped(ahead, 3, a.hold), 'mineDrop', 'enemy').length, 0);
});

test('a kit EMP winds up once the player has stayed close, then strips its shield, shots and holds, but never its controls', () => {
  const sim = arena({ secondaries: [{ id: 'seeker', level: 1 }, null, null] });
  const s = kitted(sim, 'shielder', 80, ['emp']);
  const player = sim.player;
  let bolt = null;
  const events = [];
  for (let i = 0; i < Math.round(2 / DT); i++) {
    s.hold();
    if (i === Math.round(1.4 / DT)) {
      sim.projectiles.spawn({ pos: s.e.flight.position.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, 0.01, 0), damage: 1, owner: 'player', life: 5, radius: 0.6 });
      sim.projectiles.forEachActive((b) => { if (b.owner === 'player' && b.damage === 1) bolt = { slot: b, serial: b.serial }; });
    }
    sim.step(DT, controls(sim, { secondary: true }));
    for (const ev of sim.drainEvents()) events.push({ ...ev, at: (i + 1) * DT });
  }
  const wind = ofType(events, 'empWind');
  assert.equal(wind.length, 1);
  assert.equal(wind[0].id, s.e.id);
  assert.equal(wind[0].radius, statsFor('emp', 1).radius);
  assert.ok(Math.abs(wind[0].at - 0.5) <= 2 * DT, `wound up at ${wind[0].at}`);
  const emp = ofType(events, 'emp', 'enemy');
  assert.equal(emp.length, 1);
  assert.ok(Math.abs(emp[0].at - wind[0].at - 1) <= DT + 1e-9, `${emp[0].at - wind[0].at}`);
  assert.equal(player.dmg.shield, 0, 'the shield is stripped');
  assert.ok(player.dmg.regenTimer > 0, 'and held down');
  assert.ok(bolt, 'no test bolt');
  assert.ok(!bolt.slot.active || bolt.slot.serial !== bolt.serial, "the player's shot in the radius is gone");
  assert.equal(player.secondaries[0].phase, 'idle', 'the held seeker was reset');
  const p = player.flight, right = rightOf(p.quaternion, new Vector3());
  run(sim, 0.5, () => controls(sim, { aimDir: right.clone() }));
  assert.ok(forwardOf(p.quaternion, new Vector3()).dot(right) > 0.1, 'the player still steers');
});

test('an unseen player draws no lock, fire or wind-up', () => {
  const sim = arena({ modules: [{ id: 'cloak', level: 5 }] });
  run(sim, DT, () => controls(sim));
  run(sim, DT, () => controls(sim, { modules: [true, false] }));
  assert.equal(sim.player.unseen, true);
  const ships = [kitted(sim, 'strafer', 300, ['seeker']), kitted(sim, 'dart', 300, ['flak'], { side: 30 }), kitted(sim, 'shielder', 80, ['emp'])];
  const events = stamped(sim, 3, holdAll(...ships));
  for (const type of ['lockWarn', 'empWind', 'flakFire', 'emp']) assert.equal(ofType(events, type).length, 0, type);
  assert.equal(ofType(events, 'missile', 'enemy').length, 0);
  assert.deepEqual(sim.lockingPlayer, []);
});

test('elites take turns with their kits, KIT_GAP apart; an ace does not wait its turn', () => {
  const sim = arena();
  const pair = [kitted(sim, 'dart', 300, ['flak'], { side: -15 }), kitted(sim, 'dart', 300, ['flak'], { side: 15 })];
  const times = ofType(stamped(sim, 3, holdAll(...pair)), 'flakFire', 'enemy').map((ev) => ev.at);
  assert.equal(times.length, 2);
  assert.ok(times[1] - times[0] >= 1.5 - 1e-9, `${times}`);
  const aces = arena();
  const two = [kitted(aces, 'dart', 300, ['flak'], { side: -15, ace: true }), kitted(aces, 'dart', 300, ['flak'], { side: 15, ace: true })];
  const at = ofType(stamped(aces, 1, holdAll(...two)), 'flakFire', 'enemy').map((ev) => ev.at);
  assert.equal(at.length, 2);
  assert.equal(at[0], at[1], 'both aces fire at once');
});

test("a sniper's lance kit fires on its snipe in place of its beam, and hurts as much as the kit says", () => {
  const sim = arena();
  sim.invincible = false;
  const s = kitted(sim, 'sniper', 400, ['lance']);
  const d = sim.player.dmg;
  const hp = () => d.shield + d.hull;
  const start = hp();
  let beam = null;
  for (let i = 0; i < 10 / DT && !beam; i++) {
    s.hold();
    sim.step(DT, controls(sim));
    beam = sim.drainEvents().find((ev) => ev.type === 'beam' && ev.owner === 'enemy') ?? null;
  }
  assert.ok(beam, 'it never sniped');
  near(start - hp(), 120 * ENEMY_SCALE.lance * sim.difficulty.damage);
  assert.equal(s.e.kit.secondaries[0].charges, 0);
});

test('a frigate with a seeker kit launches one roster missile on its launch', () => {
  const sim = arena();
  const f = kitted(sim, 'frigate', 400, ['seeker']);
  let launch = null;
  for (let i = 0; i < 8 / DT && !launch; i++) {
    f.hold();
    sim.step(DT, controls(sim));
    launch = sim.drainEvents().find((ev) => ev.type === 'missile' && ev.owner === 'enemy') ?? null;
  }
  assert.ok(launch, 'it never launched');
  assert.equal(launch.count, 1);
  const missiles = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') missiles.push(o); });
  assert.equal(missiles.length, 1);
  near(missiles[0].damage, 45 * ENEMY_SCALE.seeker * sim.difficulty.damage);
  assert.equal(f.e.kit.secondaries[0].charges, 0);
});

// ---- Review fixes: what calls a kit off, and the acts taking their turn ----

/** A shielder's EMP wound up, then `cut(sim, e)` run 0.4 s into the wind; the events from then for 2 s. */
function cutWind(loadout, cut) {
  const sim = arena(loadout);
  const s = kitted(sim, 'shielder', 80, ['emp']);
  const before = stamped(sim, 0.9, s.hold);
  assert.equal(ofType(before, 'empWind').length, 1, 'it never wound up');
  cut(sim, s.e);
  return { sim, e: s.e, after: stamped(sim, 2, s.hold) };
}

test('an EMP wind-up is called off when the elite is stunned or the player cloaks, and its charge kept', () => {
  const stunned = cutWind({}, (sim, e) => { e.stun = 3; });
  assert.equal(ofType(stunned.after, 'emp', 'enemy').length, 0, 'a stunned elite still pulsed');
  assert.ok(stunned.sim.player.dmg.shield > 0);
  assert.equal(stunned.e.kit.secondaries[0].charges, 1);
  const cloak = { modules: [{ id: 'cloak', level: 5 }] };
  const cloaked = cutWind(cloak, (sim) => {
    run(sim, DT, () => controls(sim));
    run(sim, DT, () => controls(sim, { modules: [true, false] }));
    assert.equal(sim.player.unseen, true);
  });
  assert.equal(ofType(cloaked.after, 'emp', 'enemy').length, 0, 'it pulsed at a cloaked player');
  assert.ok(cloaked.sim.player.dmg.shield > 0);
});

test("a sniper's or frigate's kit item waits its turn too: inside the gap the act fires the role's own weapon", () => {
  const sim = arena();
  sim.invincible = false;
  const s = kitted(sim, 'sniper', 400, ['lance']);
  const d = sim.player.dmg, hp = () => d.shield + d.hull, start = hp();
  let beam = null;
  for (let i = 0; i < 10 / DT && !beam; i++) {
    s.hold();
    sim.kitGap = 5; // another elite has just fired
    sim.step(DT, controls(sim));
    beam = sim.drainEvents().find((ev) => ev.type === 'beam' && ev.owner === 'enemy') ?? null;
  }
  assert.ok(beam, 'it never sniped');
  near(start - hp(), 30 * sim.difficulty.damage, 'not its own beam');
  assert.equal(s.e.kit.secondaries[0].charges, 1, 'the lance kept its charge');

  const own = arena();
  const f = kitted(own, 'frigate', 400, ['seeker']);
  let launch = null;
  for (let i = 0; i < 8 / DT && !launch; i++) {
    f.hold();
    own.step(DT, controls(own));
    launch = own.drainEvents().find((ev) => ev.type === 'missile' && ev.owner === 'enemy') ?? null;
  }
  assert.ok(launch && launch.count === 1, 'the kit missile');
  assert.ok(own.kitGap > KIT_GAP - 2 * DT, `the act's kit item opens the gap: ${own.kitGap}`);
});

test('a kitted gunner leads its target for its own gun: a rail elite hits a player crossing its line', () => {
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.hullMax = sim.player.dmg.hull = 1e6;
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3()), right = rightOf(p.quaternion, new Vector3());
  const origin = p.position.clone();
  const boat = sim.spawnEnemy('gunboat', origin.clone().addScaledVector(fwd, 350));
  sim.armKit(boat, { primary: 'rail', secondaries: [], level: 1 });
  const d = sim.player.dmg, hp = () => d.shield + d.hull, start = hp();
  for (let i = 0; i < Math.round(8 / DT); i++) {
    const swing = Math.sin(i * DT * 0.5) * 150; // to and fro across its line, at up to 75 a second
    p.position.copy(origin).addScaledVector(right, swing);
    p.velocity.copy(right).multiplyScalar(Math.cos(i * DT * 0.5) * 75);
    boat.flight.position.copy(origin).addScaledVector(fwd, 350);
    boat.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.ok(start - hp() > 0, 'no slug ever hit the crossing player');
});

test('a glint is called off with the slug when the elite is stunned in it', () => {
  const sim = arena();
  const p = sim.player.flight;
  const boat = sim.spawnEnemy('gunboat', p.position.clone().addScaledVector(forwardOf(p.quaternion, new Vector3()), 250));
  sim.armKit(boat, { primary: 'rail', secondaries: [], level: 1 });
  let glinted = false, slugs = 0;
  for (let i = 0; i < Math.round(4 / DT); i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'glint' && ev.id === boat.id && !glinted) { glinted = true; boat.stun = 10; }
      if (ev.type === 'shot' && ev.id === boat.id) slugs++;
    }
  }
  assert.ok(glinted, 'it never glinted');
  assert.equal(slugs, 0, 'a stunned elite fired its slug');
});
