// Elites and aces in the fight: the kit's roster primary in place of the role's guns, and its secondaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { KIT_SCALE, KITS, KIT_DPS, KIT_MODULES, kitSecondaryStats, kitShot } from '../src/sim/kits.js';
import { createPrimary } from '../src/sim/guns.js';
import { statsFor } from '../src/sim/arsenal.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { ACE_POINTS, ELITE_POINTS, KIT_GAP, NOVA_SCALE, POINTS, createSim } from '../src/sim/world.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { LAUNCH_GUARD } from '../src/sim/landing.js';
import { DT, arena, controls, placeAhead, run } from './simkit.js';
import { createDome } from '../src/sim/domes.js';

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
  assert.deepEqual({ ...KIT_SCALE }, { seeker: 0.8, penetrator: 0.8, swarm: 0.75, lance: 0.125, flak: 0.3, mines: 0.2 }); // flak 0.3 since its retune (the new primaries design, §4); mines 0.2 since they hunt
  const seeker = kitSecondaryStats('seeker', 1, false, 1.5);
  near(seeker.damage, 45 * 0.8 * 1.5);
  assert.equal(seeker.charges, 1);
  near(seeker.lockTime, statsFor('seeker', 1).lockTime * 1.5);
  assert.equal(kitSecondaryStats('seeker', 3, true, 1).charges, 2);
  for (const level of [1, 3, 5]) near(kitSecondaryStats('mines', level, false, 1).recharge, 2 * statsFor('mines', level).recharge); // few of them, since they hunt
  near(kitSecondaryStats('swarm', 1, false, 1).paintInterval, statsFor('swarm', 1).paintInterval * 1.5);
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
  near(missile.damage, 45 * KIT_SCALE.seeker * sim.difficulty.damage);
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
  // Inside the stun the pulse would give a ship (2 s), the player turns exactly as one no pulse reached.
  assert.ok(events.at(-1).at - emp[0].at < statsFor('emp', 1).stun / 2, 'checked after a stun would be over');
  const twin = arena({ secondaries: [{ id: 'seeker', level: 1 }, null, null] });
  const turn = (on) => {
    const f = on.player.flight;
    f.velocity.set(0, 0, 0);
    const right = rightOf(f.quaternion, new Vector3());
    run(on, 0.3, () => controls(on, { aimDir: right.clone() }));
    return f.quaternion;
  };
  twin.player.flight.quaternion.copy(player.flight.quaternion);
  const start = player.flight.quaternion.clone();
  const steered = turn(sim), free = turn(twin);
  assert.ok(steered.angleTo(start) > 0.1, 'the player did not turn');
  assert.ok(steered.angleTo(free) < 1e-6, `the pulsed player turned ${steered.angleTo(free)} rad off a free one`);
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

test("a kit's lance is the one from before the player's rework: its damage, recharge and charge time, and no overcharge", () => {
  // The old lance: 120 to 220 damage at 0.375 of it, 10 s to 6 s to recharge, 1.2 s to 0.7 s to charge.
  const was = { 1: { damage: 45, recharge: 10, chargeTime: 1.2 }, 3: { damage: 63.75, recharge: 8, chargeTime: 0.95 }, 5: { damage: 82.5, recharge: 6, chargeTime: 0.7 } };
  for (const [level, old] of Object.entries(was)) {
    for (const ace of [false, true]) {
      const st = kitSecondaryStats('lance', Number(level), ace, 1.5);
      near(st.damage, old.damage * 1.5, `level ${level} damage ${st.damage}`);
      near(st.recharge, old.recharge, `level ${level} recharge ${st.recharge}`);
      near(st.chargeTime, old.chargeTime, `level ${level} charge time ${st.chargeTime}`);
      assert.equal(st.overchargeTime, 0, 'a kit lance never overcharges');
    }
  }
  near(kitSecondaryStats('seeker', 1, false, 1).recharge, statsFor('seeker', 1).recharge, 'the other kit items keep the catalogue recharge');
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
  near(start - hp(), 45 * sim.difficulty.damage, 'the same hit as before the rework');
  assert.equal(s.e.kit.secondaries[0].charges, 0);
});

test("an enemy's lance passes a shield dome, as all enemy fire does, and puts no strain on it", () => {
  const sim = arena();
  sim.invincible = false;
  const s = kitted(sim, 'sniper', 400, ['lance']);
  const mid = s.e.flight.position.clone().lerp(sim.player.flight.position, 0.5);
  const dome = createDome(mid, 60, []);
  dome.breakAt = 1; // the least strain would break it
  sim.domes.push(dome);
  const d = sim.player.dmg, start = d.shield + d.hull;
  let beam = null;
  const events = [];
  for (let i = 0; i < 10 / DT && !beam; i++) {
    s.hold();
    sim.step(DT, controls(sim));
    const evs = sim.drainEvents();
    events.push(...evs);
    beam = evs.find((ev) => ev.type === 'beam' && ev.owner === 'enemy') ?? null;
  }
  assert.ok(beam, 'it never sniped');
  assert.ok(d.shield + d.hull < start, 'the dome stopped its lance');
  assert.ok(dome.up && dome.strain === 0, 'its lance strained the dome');
  assert.ok(!events.some((ev) => ev.type === 'domeHit' || ev.type === 'domeBreak'));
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
  near(missiles[0].damage, 45 * KIT_SCALE.seeker * sim.difficulty.damage);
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
  const sim = arena({}, { enemySpread: 0 }); // no spread, so only the lead decides a hit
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

// ---- The kit's module, and an ace's shield ----

/**
 * A `role` ace `ahead` of the player, held at rest facing it, armed at level 3 with `item`: its module (one of
 * KIT_MODULES), or else its shield; and `primary`.
 */
function aceWith(sim, role, ahead, item, primary = null) {
  const s = kitted(sim, role, ahead, [], { ace: true });
  const module = KIT_MODULES.includes(item) ? item : null;
  sim.armKit(s.e, { primary, secondaries: [], module, shield: module ? null : item, level: 3 });
  return s;
}

test('a repair ace heals a share of its hull once it is down to half, then waits out its cooldown', () => {
  const sim = arena();
  const s = aceWith(sim, 'frigate', 400, 'repair');
  const d = s.e.dmg, st = statsFor('repair', 3);
  d.hull = 0.4 * d.hullMax;
  const events = stamped(sim, st.duration + 0.2, s.hold);
  near(d.hull / d.hullMax, 0.4 + st.amount / TUNING_DEFAULTS.playerHull, 'it healed its share');
  assert.equal(ofType(events, 'kitModule').filter((ev) => ev.id === s.e.id && ev.item === 'repair' && ev.on).length, 1);
  d.hull = 0.4 * d.hullMax;
  stamped(sim, 5, s.hold);
  near(d.hull / d.hullMax, 0.4, 'it healed again inside its cooldown');
});

test('a repair ace above half its hull does not repair', () => {
  const sim = arena();
  const s = aceWith(sim, 'frigate', 400, 'repair');
  s.e.dmg.hull = 0.6 * s.e.dmg.hullMax;
  stamped(sim, 2, s.hold);
  near(s.e.dmg.hull / s.e.dmg.hullMax, 0.6);
});

test("an overdrive ace fires its primary faster with the player in its sights; each shot hits as hard", () => {
  const fire = (support) => {
    const sim = arena();
    const s = aceWith(sim, 'gunboat', 250, support, 'pulse');
    let shots = 0, damage = 0;
    for (let i = 0; i < Math.round(4 / DT); i++) {
      s.hold();
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.id === s.e.id) shots++;
      sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') damage = Math.max(damage, b.damage); });
    }
    return { shots, damage, e: s.e };
  };
  const plain = fire('repair'), driven = fire('overdrive'); // a repair at full hull never runs
  assert.ok(plain.shots > 10, 'it never fired: ' + plain.shots);
  const ratio = driven.shots / plain.shots;
  assert.ok(ratio > 1.45 && ratio < 1.75, 'rate ratio ' + ratio);
  near(driven.damage, plain.damage, 'its shots hit harder');
  assert.ok(driven.e.kit.module.active > 0, 'it is no longer running');
});

test("a bulwark ace's shield holds more and waits long to come back", () => {
  const sim = arena();
  const plain = aceWith(sim, 'frigate', 400, 'repair').e, wall = aceWith(sim, 'frigate', -400, 'bulwark').e;
  const bul = statsFor('bulwark', 3), std = statsFor('standard', 3);
  near(wall.dmg.shieldMax, plain.dmg.shieldMax * (bul.capacity / std.capacity));
  near(wall.dmg.shield, wall.dmg.shieldMax);
  near(wall.dmg.regenRate, plain.dmg.regenRate * (bul.regenRate / std.regenRate));
  assert.equal(wall.dmg.regenDelay, bul.regenDelay);
});

test("a nova ace's broken shield bursts once on a player close by, and not again until it is full", () => {
  const sim = arena();
  sim.invincible = false;
  const s = aceWith(sim, 'frigate', 25, 'nova');
  s.e.stun = 100; // it keeps still and does nothing of its own
  const d = sim.player.dmg, hp = () => d.shield + d.hull;
  const hit = () => {
    s.e.dmg.shield = 1;
    const to = s.e.flight.position, from = sim.player.flight.position.clone().lerp(to, 0.5);
    sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).normalize().multiplyScalar(600), damage: 5, owner: 'player', life: 0.2, radius: 0.6 });
    const start = hp();
    const events = stamped(sim, 0.1, s.hold);
    return { lost: start - hp(), bursts: events.filter((ev) => ev.type === 'burst' && ev.kind === 'nova' && ev.id === s.e.id) };
  };
  const first = hit();
  assert.equal(first.bursts.length, 1, 'no burst');
  const full = NOVA_SCALE * statsFor('nova', 3).novaDamage * sim.difficulty.damage; // half that at its edge
  assert.ok(first.lost > full / 2 - 1e-9 && first.lost < full + 1e-9, `its burst: ${first.lost} of ${full}`);
  assert.equal(hit().bursts.length, 0, 'it burst again before its shield was full');
  s.e.dmg.shield = s.e.dmg.shieldMax;
  stamped(sim, DT, s.hold);
  assert.equal(hit().bursts.length, 1, 'it never re-armed');
});

// ---- What an elite pays ----

/** `role` killed by the player as `rank` ('elite', 'ace' or a plain ship), `n` times in a sim of `seed`: the kills' points and drops. */
function killAs(rank, role = 'dart', n = 12, seed = 5) {
  const sim = arena({}, {}, seed);
  const points = [], drops = [];
  for (let i = 0; i < n; i++) {
    const s = kitted(sim, role, 200 + i * 30, [], { ace: rank === 'ace' });
    if (rank === 'elite') s.e.elite = true;
    if (rank === 'plain') s.e.kit = null;
    sim.comboTimer = 0; // each kill on its own, at combo 1
    sim.projectiles.spawn({ pos: s.e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'player', life: 0.1, radius: 0.6 });
    for (const ev of stamped(sim, 0.05)) {
      if (ev.type === 'kill' && ev.role === role) points.push(ev.points);
      if (ev.type === 'drop') drops.push(ev.kind);
    }
    for (const p of sim.pickups) p.alive = false; // each kill's drops on their own, so the pool never fills
  }
  return { points, drops };
}

test('an elite always drops a credit chip (and sometimes a consumable) and scores ELITE_POINTS times its role; an ace ACE_POINTS times', () => {
  assert.equal(ELITE_POINTS, 2);
  assert.equal(ACE_POINTS, 3);
  const elite = killAs('elite'), ace = killAs('ace');
  assert.deepEqual(elite.points, Array(12).fill(2 * POINTS.dart));
  const chips = (drops) => drops.filter((kind) => kind !== 'consumable'); // see supplydrops.test.js
  assert.deepEqual(chips(elite.drops), Array(12).fill('credits'));
  assert.deepEqual(ace.points, Array(12).fill(3 * POINTS.dart));
  assert.deepEqual(chips(ace.drops), Array(12).fill('credits'));
});

test('a plain kill still scores its points once and only sometimes drops', () => {
  const plain = killAs('plain', 'dart', 40);
  assert.deepEqual(plain.points, Array(40).fill(POINTS.dart));
  assert.ok(plain.drops.length < 30, 'every plain kill dropped: ' + plain.drops.length);
});

test('a rail ace under overdrive still fires a slug after each glint: a glint is never cut short by the next', () => {
  const sim = arena();
  const s = aceWith(sim, 'gunboat', 250, 'overdrive', 'rail');
  let glints = 0, slugs = 0;
  for (let i = 0; i < Math.round(6 / DT); i++) {
    s.hold();
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.id !== s.e.id) continue;
      if (ev.type === 'glint') glints++;
      if (ev.type === 'shot') slugs++;
    }
  }
  assert.ok(slugs > 5, `${slugs} slugs`);
  assert.ok(glints - slugs <= 1, `${glints} glints for ${slugs} slugs`);
});

test('an overdrive runs its duration and ends; it never starts with the player out of its sights', () => {
  const sim = arena();
  const s = aceWith(sim, 'gunboat', 250, 'overdrive', 'pulse');
  const events = stamped(sim, statsFor('overdrive', 3).duration + 0.5, s.hold).filter((ev) => ev.type === 'kitModule' && ev.id === s.e.id);
  assert.deepEqual(events.map((ev) => ev.on), [true, false]);
  near(events[1].at - events[0].at, statsFor('overdrive', 3).duration + DT, 'not its duration'); // it starts a step after it is armed, and ends a step after
  const away = arena();
  const a = kitted(away, 'gunboat', 250, [], { ace: true, off: 180 });
  away.armKit(a.e, { primary: 'pulse', secondaries: [], module: 'overdrive', shield: null, level: 3 });
  assert.equal(stamped(away, 2, a.hold).filter((ev) => ev.type === 'kitModule').length, 0, 'it drove with the player behind it');
});

test('an elite without a kit (a creature in the elite wave) pays as any ship of its role: x2 hull only', () => {
  const sim = arena();
  const s = kitted(sim, 'dart', 200, []);
  s.e.kit = null;
  s.e.elite = true;
  sim.projectiles.spawn({ pos: s.e.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'player', life: 0.1, radius: 0.6 });
  const kill = stamped(sim, 0.05).find((ev) => ev.type === 'kill');
  assert.equal(kill.points, POINTS.dart);
});

// ---- Backlog: the kit rules measured in the world ----

test('a kit swarm paints the player (LOCK on the HUD), and lets its swarm go one paint interval later', () => {
  const sim = arena();
  const s = kitted(sim, 'strafer', 300, ['swarm']);
  const item = s.e.kit.secondaries[0];
  let painting = 0;
  const events = stamped(sim, 2, () => {
    s.hold();
    if (item.phase === 'painting' && sim.lockingPlayer.includes(s.e)) painting++;
  });
  const warn = ofType(events, 'lockWarn');
  assert.deepEqual(warn.map((ev) => ev.id), [s.e.id], 'one warning as the paint starts');
  const launch = ofType(events, 'missile', 'enemy');
  assert.equal(launch.length, 1, 'one swarm');
  const took = launch[0].at - warn[0].at, interval = kitSecondaryStats('swarm', 1, false, 1).paintInterval;
  assert.ok(took >= interval - 1e-9 && took <= interval + 2 * DT, `let go after ${took}, its interval ${interval}`);
  assert.ok(painting * DT >= interval - 2 * DT, 'the HUD is told of the paint while it runs');
  let homing = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy' && o.targetId === sim.player.id) homing++; });
  assert.equal(homing, statsFor('swarm', 1).perTarget, 'its missiles home on the player');
  assert.equal(item.charges, 0);
  assert.deepEqual(sim.lockingPlayer, []);
});

test("a kit lock that lands inside the elites' shared KIT_GAP is held, still warned, and fired once the gap runs out", () => {
  const sim = arena();
  const pair = [kitted(sim, 'strafer', 300, ['seeker'], { side: -15 }), kitted(sim, 'strafer', 300, ['seeker'], { side: 15 })];
  const [first, second] = pair.map((s) => s.e);
  let held = 0;
  const events = stamped(sim, 4, () => {
    holdAll(...pair)();
    const waiting = first.kit.secondaries[0].charges === 0 && second.kit.secondaries[0].charges > 0;
    if (waiting && second.kit.secondaries[0].phase === 'locked' && sim.lockingPlayer.includes(second)) held++;
  });
  const launches = ofType(events, 'missile', 'enemy');
  assert.equal(launches.length, 2);
  const gap = launches[1].at - launches[0].at;
  assert.ok(gap >= KIT_GAP - 1e-9 && gap <= KIT_GAP + 2 * DT, `${gap} apart`);
  assert.ok(held * DT >= KIT_GAP - 2 * DT, `the second lock held only ${held * DT} s`);
});

test("an elite's kit primary deals KIT_DPS times its role's bolt damage per second in the world, measured on the bolts it fires", () => {
  for (const primary of ['pulse', 'scatter']) {
    const sim = arena();
    const p = sim.player.flight;
    const e = sim.spawnEnemy('dart', p.position.clone().add(new Vector3(0, 0, -200)));
    sim.armKit(e, { primary, secondaries: [], level: 1 });
    const spawn = sim.projectiles.spawn.bind(sim.projectiles);
    let dealt = 0;
    sim.projectiles.spawn = (b) => {
      const slot = spawn(b);
      if (slot && b.source === e.id) dealt += b.damage;
      return slot;
    };
    const seconds = 8;
    stamped(sim, seconds, () => {
      p.velocity.set(0, 0, 0);
      placeAhead(sim, e, 200);
      e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), p.position.clone().sub(e.flight.position).normalize());
    });
    const want = (KIT_DPS * TUNING_DEFAULTS.enemyBoltDamage * sim.difficulty.damage) / ROLE_STATS.dart.fireInterval;
    assert.ok(Math.abs(dealt / seconds - want) <= want * 0.1, `${primary}: ${(dealt / seconds).toFixed(2)} a second, want ${want.toFixed(2)}`);
  }
});

test('a stunned EMP elite holds its answer to your missile; it answers once the stun wears off', () => {
  const sim = arena();
  const s = kitted(sim, 'shielder', 400, ['emp']);
  s.e.stun = 1;
  const p = sim.player.flight;
  sim.ordnance.spawn({ kind: 'missile', pos: s.e.flight.position.clone().add(new Vector3(0, 0, 100)), vel: new Vector3(0, 0, -1), speed: 100, turnRate: 0, target: s.e, targetId: s.e.id, damage: 1, life: 30, owner: 'player' });
  const hold = () => {
    s.hold();
    sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'player') o.pos.copy(s.e.flight.position).add(new Vector3(0, 0, 100)); });
  };
  const stunned = stamped(sim, 0.9, hold);
  assert.equal(ofType(stunned, 'emp', 'enemy').length, 0, 'a stunned elite answered');
  assert.ok(p.position.distanceTo(s.e.flight.position) > statsFor('emp', 1).radius, 'the player is out of its reach');
  const after = stamped(sim, 0.3, hold);
  assert.equal(ofType(after, 'emp', 'enemy').length, 1, 'no answer once it came to');
});

test("an elite killed mid-repair heals no more and sends no repair's end; a stunned elite starts no overdrive", () => {
  const sim = arena();
  const r = kitted(sim, 'gunboat', 300, [], { side: 40 });
  sim.armKit(r.e, { primary: null, secondaries: [], module: 'repair', level: 1 });
  r.e.dmg.hull = 0.4 * r.e.dmg.hullMax;
  const started = stamped(sim, 0.5, r.hold);
  assert.equal(ofType(started, 'kitModule').filter((ev) => ev.on).length, 1, 'it never started its repair');
  sim.killAllEnemies();
  const hull = r.e.dmg.hull;
  const after = stamped(sim, 4);
  assert.equal(r.e.dmg.hull, hull, 'a dead elite healed');
  assert.equal(ofType(after, 'kitModule').length, 0, "a dead elite's repair ended");

  const stunned = arena();
  const o = kitted(stunned, 'strafer', 300, []);
  stunned.armKit(o.e, { primary: null, secondaries: [], module: 'overdrive', level: 1 });
  o.e.stun = 2;
  assert.equal(ofType(stamped(stunned, 1.5, o.hold), 'kitModule').length, 0, 'a stunned elite overdrove');
  assert.equal(ofType(stamped(stunned, 1, o.hold), 'kitModule').filter((ev) => ev.on).length, 1, 'and it never did once it came to');
});

test("your EMP strips a nova ace's shield with no burst; its nova stays armed, and goes off when its regrown shield next breaks", () => {
  const sim = arena({ secondaries: [{ id: 'emp', level: 1 }, null, null] });
  const a = kitted(sim, 'strafer', 80, [], { ace: true });
  sim.armKit(a.e, { primary: null, secondaries: [], shield: 'nova', level: 3 });
  const pulse = run(sim, 3 * DT, (i) => (a.hold(), controls(sim, { secondary: i === 0 })));
  assert.equal(ofType(pulse, 'emp', 'player').length, 1, 'no pulse');
  assert.equal(a.e.dmg.shield, 0, 'its shield is stripped');
  assert.equal(ofType(pulse, 'burst').filter((ev) => ev.kind === 'nova').length, 0, 'an EMP set its nova off');
  assert.equal(a.e.kit.novaArmed, true, 'its nova is spent');
  a.e.dmg.shield = 1; // regrown, all but gone
  sim.projectiles.spawn({ pos: a.e.flight.position.clone().add(new Vector3(0, a.e.radius + 4, 0)), vel: new Vector3(0, -400, 0), damage: 5, owner: 'player', life: 1, radius: 0.6 });
  const broke = run(sim, 6 * DT, () => (a.hold(), controls(sim)));
  const nova = ofType(broke, 'burst').filter((ev) => ev.kind === 'nova');
  assert.deepEqual(nova.map((ev) => ev.id), [a.e.id], 'no burst as its shield broke');
  assert.equal(a.e.kit.novaArmed, false);
});

test("your nova's shockwave breaking a nova ace's shield sets its burst off in turn", () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e4;
  d.shield = 1;
  const a = kitted(sim, 'strafer', 25, [], { ace: true });
  sim.armKit(a.e, { primary: null, secondaries: [], shield: 'nova', level: 3 });
  a.e.dmg.shield = 1;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
  const events = run(sim, 3 * DT, () => (a.hold(), controls(sim)));
  const nova = ofType(events, 'burst').filter((ev) => ev.kind === 'nova');
  assert.equal(nova.length, 2, `${nova.length} bursts`);
  assert.equal(nova[1].id, a.e.id, "the ace's comes second, from its own shield breaking");
  assert.equal(a.e.kit.novaArmed, false);
});

test("an enemy EMP strips nothing from a player under a launch's protection (see landing.js)", () => {
  const sim = arena();
  const s = kitted(sim, 'shielder', 80, ['emp']);
  sim.player.guard = LAUNCH_GUARD; // as a launch from a capital's bay leaves it
  const events = [];
  for (let i = 0; i < Math.round(1.8 / DT); i++) {
    s.hold();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.equal(ofType(events, 'emp', 'enemy').length, 1, 'it went off');
  assert.equal(sim.player.dmg.shield, sim.player.dmg.shieldMax);
});
