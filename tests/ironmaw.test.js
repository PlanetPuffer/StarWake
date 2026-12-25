// The Ironmaw (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md): its plan and parts, then its fight's rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { pickPalette } from '../src/gen/palettes.js';
import { BLADE_FIRST, LAUNCH_FIRST, RAIL, ROLE_STATS } from '../src/sim/ai.js';
import { BOSS_PHASES, mawOf } from '../src/sim/boss.js';
import { FLIGHT_DEFAULTS, forwardOf, rightOf } from '../src/sim/flight.js';
import { bossParts } from '../src/sim/bossparts.js';
import { pivotPoint } from '../src/sim/pivots.js';
import { MAX_ENEMIES, POINTS } from '../src/sim/world.js';
import { DT, arena, controls, landed } from './simkit.js';

const plans = [1, 2, 3, 4, 5].map((seed) => planShip(createRng(seed), 'ironmaw'));

test('the Ironmaw is the biggest boss but the warships: radius 115 to 125, past every other', () => {
  assert.deepEqual(ROLE_RADIUS.ironmaw, [115, 125]);
  const biggest = Math.max(...Object.entries(ROLE_RADIUS).filter(([role]) => !['ironmaw', 'carrier', 'dreadnought', 'arsenal', 'stormfort'].includes(role)).map(([, [, hi]]) => hi));
  assert.ok(ROLE_RADIUS.ironmaw[0] > biggest, `${biggest}`);
  for (const p of plans) assert.ok(p.radius >= 115 && p.radius <= 125, `${p.radius}`);
});

test('its parts: two belly vents, six capacitor banks lighting stern first in turn across the spine, three detaching machines, two saws and three gears', () => {
  for (const [i, p] of plans.entries()) {
    const parts = bossParts(p, i + 1);
    assert.deepEqual(parts.map((x) => x.role), ['vent', 'vent', 'capacitor', 'capacitor', 'capacitor', 'capacitor', 'capacitor', 'capacitor', 'pulser', 'pulser', 'pulser', 'saw', 'saw', 'gear', 'gear', 'gear']);
    const banks = parts.filter((x) => x.role === 'capacitor');
    assert.deepEqual(banks.map((b) => b.mount.order), [0, 1, 2, 3, 4, 5]);
    for (let k = 0; k + 1 < banks.length; k++) {
      assert.ok(Math.sign(banks[k].mount.pos[0]) !== Math.sign(banks[k + 1].mount.pos[0]), 'alternating sides');
      if (k % 2 === 1) assert.ok(banks[k + 1].mount.pos[2] < banks[k].mount.pos[2], 'stern (+z) first');
    }
    for (const m of parts) assert.ok(Math.abs(Math.hypot(...m.mount.normal) - 1) < 1e-9, 'unit normals');
    for (const v of parts.filter((x) => x.role === 'vent')) assert.ok(v.mount.normal[1] < 0, 'on its belly');
    assert.ok(parts.filter((x) => x.role === 'pulser').every((m) => m.mount.detach === true));
    assert.ok(parts.length + 1 <= 17, 'within the draw cost');
  }
});

test('its front: a saw ring either side of its prow, counter-spinning, at its share of the radius; gears driving each saw and its jaws; its maw before its mouth', () => {
  for (const [i, p] of plans.entries()) {
    const parts = bossParts(p, i + 1), saws = parts.filter((x) => x.role === 'saw'), gears = parts.filter((x) => x.role === 'gear');
    const front = Math.min(...p.boxes.map((b) => b[2] - b[5]));
    assert.deepEqual(saws.map((s) => Math.sign(s.mount.normal[0])), [1, -1], 'one each side, facing out');
    assert.deepEqual(saws.map((s) => s.mount.turn), [1, -1], 'counter-spinning');
    for (const s of saws) {
      assert.ok(Math.abs(s.plan.radius - 0.28 * p.radius) < 1e-9, `${s.plan.radius}`);
      assert.ok(s.mount.pos[2] < front + 0.2 * p.radius, 'at its prow');
    }
    assert.deepEqual(gears.map((g) => g.mount.drives), [parts.indexOf(saws[0]), parts.indexOf(saws[1]), 'slam']);
    assert.ok(gears.every((g) => Math.abs(g.mount.normal[0]) === 1), 'on its flanks');
    assert.ok(p.maw[2] < front && p.maw[2] > front - 0.1 * p.radius, 'its maw just before its mouth');
    assert.ok(p.hinge && p.parts.some((x) => x.hinged), 'a hinged upper jaw');
  }
});

test('its plan: hit boxes, and the railgun on a turning mount on its back, its muzzle ahead of the mount', () => {
  for (const p of plans) {
    assert.ok(p.boxes.length > 0);
    assert.equal(p.pivots.length, 1);
    assert.deepEqual(p.pivots[0].guns, [0]);
    assert.equal(p.pivots[0].yaw, null, 'it turns all the way round');
    assert.ok(p.pivots[0].at[1] > 0, 'on its back');
    assert.ok(p.guns[0][2] < p.pivots[0].at[2], 'its muzzle forward of the mount at rest');
    assert.ok(p.parts.some((x) => x.material === 'heat'), 'a furnace that glows');
  }
});

test('its roles\' numbers', () => {
  assert.equal(ROLE_STATS.ironmaw.hull, 2000);
  assert.equal(ROLE_STATS.ironmaw.shield, 200);
  assert.equal(ROLE_STATS.ironmaw.class, 'armoured');
  assert.equal(ROLE_STATS.capacitor.hull, 110);
  assert.equal(ROLE_STATS.capacitor.guard, undefined, 'a bank is no guard');
  assert.equal(ROLE_STATS.pulser.hull, 45);
  assert.equal(ROLE_STATS.pulser.wave.discharge, true);
  assert.equal(ROLE_STATS.pulser.rebuild, 15);
  assert.deepEqual([POINTS.ironmaw, POINTS.capacitor, POINTS.pulser], [4500, 200, 100]);
  assert.equal(POINTS.saw ?? 0, 0, 'a saw pays nothing');
  assert.equal(POINTS.gear ?? 0, 0, 'nor a gear');
  const { well, spew, jaws } = ROLE_STATS.ironmaw;
  assert.equal(well.at, 'maw');
  assert.equal(well.reach, 350);
  assert.ok(Math.abs(well.cone - (50 * Math.PI) / 180) < 1e-9);
  assert.ok(Math.abs(well.strength - 0.4 * FLIGHT_DEFAULTS.accel) < 1e-9, 'about 40% of a stock ship\'s thrust (40)');
  assert.deepEqual([spew.reach, spew.count, spew.chew, spew.most, spew.speed, spew.damage], [300, 12, 2, 8, 320, 4.5]);
  assert.deepEqual([jaws.reach, jaws.tell, jaws.damage, jaws.shove], [200, 1.2, 40, 80]);
  const blade = ROLE_STATS.saw.blade;
  assert.deepEqual([blade.speed, blade.reach, blade.damage, blade.radius, blade.range], [150, 450, 9, 3, 500]);
  assert.deepEqual(BOSS_PHASES.ironmaw.map((p) => [p.spew, p.blade, p.slam]), [[7, 7, Infinity], [6, 6, Infinity], [5, 5, 6]]);
});

test('its paint is gunmetal and rust whatever its look; its lights a boss\'s', () => {
  const a = pickPalette(createRng(1), 'raider', 'ironmaw'), b = pickPalette(createRng(9), 'raider', 'ironmaw');
  assert.equal(a.body, b.body);
  assert.equal(a.accent, b.accent);
  assert.equal(a.glow, pickPalette(createRng(1), 'raider', 'ovarch').glow);
});

// ---------- the fight ----------

/** A quiet arena with an Ironmaw `ahead` in front of the player; the player mortal with a deep hull. */
function ironmawArena({ seed = 5, ahead = 600 } = {}) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -ahead), 'ironmaw'));
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  return { sim, boss, banks: boss.parts.filter((p) => p.role === 'capacitor'), machines: boss.parts.filter((p) => p.role === 'pulser') };
}

/** Step `seconds` with controls from `make`; every event, stamped with the time it came (`t`). */
const steps = (sim, seconds, make = () => controls(sim)) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make(i));
    for (const e of sim.drainEvents()) events.push({ ...e, t: (i + 1) * DT });
  }
  return events;
};
const still = (sim) => () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };
const ofType = (events, type) => events.filter((e) => e.type === type);
const rails = (events) => ofType(events, 'beam').filter((b) => b.heavy);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} not within ${tol} of ${b}`);

/** Destroy `part` with one overwhelming bolt of `owner`'s from `out` off it along its mount's normal; the events meanwhile. */
function shatter(sim, part, out = 30, owner = 'player') {
  const from = part.flight.position.clone().addScaledVector(part.mount.up, out);
  const dir = part.flight.position.clone().sub(from).normalize();
  sim.projectiles.spawn({ pos: from, vel: dir.multiplyScalar(800), damage: 1e6, owner, life: 1, radius: 0.6 });
  const events = [];
  for (let i = 0; i < 12 && part.alive; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  assert.equal(part.alive, false, `the ${part.role} is down`);
  return events;
}

test('its rail charges RAIL.first after it lands, locks RAIL.time on, fires RAIL.lock after, and the shot nearly kills', () => {
  const { sim, boss } = ironmawArena();
  boss.ai.launch = Infinity;
  const hull = sim.player.dmg.hull;
  const ev = steps(sim, RAIL.first + RAIL.time + RAIL.lock + 0.5, still(sim));
  const [charge] = ofType(ev, 'railCharge'), [lock] = ofType(ev, 'railLock');
  near(charge.t, RAIL.first, 2 * DT, 'the charge');
  near(lock.t, RAIL.first + RAIL.time, 3 * DT, 'the lock');
  assert.equal(rails(ev).length, 1);
  near(rails(ev)[0].t, RAIL.first + RAIL.time + RAIL.lock, 3 * DT, 'the shot');
  near(hull - sim.player.dmg.hull, RAIL.damage * sim.difficulty.damage, 1e-6, 'a still player takes the whole shot');
  assert.ok(RAIL.damage >= 100, 'nearly lethal to a stock ship');
});

test('half its banks down, the charge takes twice as long', () => {
  const { sim, boss, banks } = ironmawArena();
  boss.ai.launch = Infinity;
  for (const b of banks.filter((x) => x.mount.order % 2 === 1)) shatter(sim, b);
  boss.ai.charge.timer = 0.5;
  const ev = steps(sim, 0.5 + 2 * RAIL.time + RAIL.lock + 0.5, still(sim));
  const [charge] = ofType(ev, 'railCharge'), [lock] = ofType(ev, 'railLock');
  near(lock.t - charge.t, 2 * RAIL.time, 3 * DT, 'three of six banks');
  assert.equal(rails(ev).length, 1);
});

test('every bank lost mid-charge, its charge holds where it was and it never locks or fires', () => {
  const { sim, boss, banks } = ironmawArena();
  boss.ai.launch = Infinity;
  boss.ai.charge.timer = 0.2;
  steps(sim, 0.2 + RAIL.time / 2, still(sim));
  assert.equal(boss.ai.charge.mode, 'charge');
  near(boss.ai.charge.charge, 0.5, 0.02, 'half charged');
  for (const b of banks) shatter(sim, b);
  const at = boss.ai.charge.charge;
  const ev = steps(sim, 30, still(sim));
  assert.equal(ofType(ev, 'railLock').length + rails(ev).length, 0, 'no lock, no shot');
  near(boss.ai.charge.charge, at, 1e-9, 'its charge holds');
});

test('locked, its aim leads a player flying straight across it, and the shot lands where they fly into it', () => {
  const { sim, boss } = ironmawArena();
  boss.ai.launch = Infinity;
  const hull = sim.player.dmg.hull;
  let aimed = null;
  for (let i = 0; i < Math.round((RAIL.first + RAIL.time + RAIL.lock + 0.3) / DT); i++) {
    sim.player.flight.velocity.set(60, 0, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) {
      if (e.type !== 'railLock') continue;
      const p = sim.player.flight, from = pivotPoint(boss, 0, new Vector3());
      const lead = p.position.clone().addScaledVector(p.velocity, RAIL.lock).sub(from).normalize();
      aimed = { lead: boss.ai.aim.angleTo(lead), at: boss.ai.aim.angleTo(p.position.clone().sub(from).normalize()) };
    }
  }
  assert.ok(aimed, 'it locked');
  assert.ok(aimed.lead < 0.01, `on the lead: ${aimed.lead}`);
  assert.ok(aimed.at > 10 * aimed.lead, `not on the player: ${aimed.at}`);
  near(hull - sim.player.dmg.hull, RAIL.damage * sim.difficulty.damage, 1e-6, 'the shot lands');
});

test('a rock between them stops the rail', () => {
  const { sim, boss } = ironmawArena();
  boss.ai.launch = Infinity;
  const rock = sim.asteroids[0];
  rock.pos.set(0, 8, -150);
  rock.radius = 30;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const hull = sim.player.dmg.hull;
  const ev = steps(sim, RAIL.first + RAIL.time + RAIL.lock + 0.5, still(sim));
  assert.equal(rails(ev).length, 1, 'it fired');
  assert.equal(sim.player.dmg.hull, hull, 'into the rock');
});

test('it launches a machine LAUNCH_FIRST after it lands, then each phase\'s launch, never more flying than the phase\'s machines', () => {
  const { sim, boss, machines } = ironmawArena();
  boss.ai.charge.timer = Infinity;
  for (const m of machines) m.ai.pulse = Infinity;
  const ev = steps(sim, LAUNCH_FIRST + BOSS_PHASES.ironmaw[0].launch + 1, still(sim));
  const out = ofType(ev, 'scramble');
  assert.equal(out.length, 1, 'phase 1: one flying');
  near(out[0].t, LAUNCH_FIRST, 2 * DT, 'the first launch');
  assert.equal(out[0].id, machines[0].id, 'the oldest riding first');
  assert.equal(machines[0].mount.free, true);
  boss.phase = 3;
  const more = ofType(steps(sim, 3 * BOSS_PHASES.ironmaw[2].launch, still(sim)), 'scramble');
  assert.equal(more.length, BOSS_PHASES.ironmaw[2].machines - 1, 'phase 3: its machines out');
  assert.deepEqual(machines.map((m) => m.mount.free), [true, true, false], 'the oldest riding first');
});

test('its machines flying free take no room under MAX_ENEMIES: the Ironmaw is the one flier among them', () => {
  const { sim, boss, machines } = ironmawArena();
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  for (const m of machines) assert.equal(sim.launchPart(boss), m);
  assert.ok(machines.every((m) => m.alive && m.mount.free), 'all three out');
  let spawned = 0;
  while (sim.spawnEnemy('dart', new Vector3(0, 300 + spawned * 20, 0))) spawned++;
  assert.equal(spawned, MAX_ENEMIES - 1);
});

test('a launched machine leaves along its socket\'s normal and flies itself off the hull; it stands off the player and pulses', () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  const m = machines[0], socket = m.flight.position.clone();
  assert.equal(sim.launchPart(boss), m);
  assert.ok(m.flight.velocity.clone().sub(boss.flight.velocity).normalize().dot(m.mount.up) > 0.99, 'out along the normal');
  const hull = sim.player.dmg.hull;
  const ev = steps(sim, 12, still(sim));
  assert.ok(m.flight.position.distanceTo(socket) > 100, 'it flew');
  near(m.flight.position.distanceTo(sim.player.flight.position), 90, 25, 'it stands off the player');
  assert.ok(ofType(ev, 'shockRing').some((r) => r.max === ROLE_STATS.pulser.wave.max), 'it pulsed');
  assert.ok(hull - sim.player.dmg.hull >= ROLE_STATS.pulser.wave.damage * sim.difficulty.damage - 1e-6, 'its wave hurt');
});

test('a machine riding its socket pulses at a player within its wave\'s reach, after its tell', () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  const m = machines[0];
  const hold = () => {
    sim.player.flight.position.copy(m.flight.position).addScaledVector(m.mount.up, 60);
    sim.player.flight.velocity.set(0, 0, 0);
    return controls(sim);
  };
  hold();
  const ev = steps(sim, ROLE_STATS.pulser.pulse.every + 0.5, hold);
  assert.ok(ofType(ev, 'shockRing').length >= 1, 'it pulsed');
  assert.equal(m.mount.free, false, 'still riding');
});

test('a dead machine\'s socket rebuilds its role\'s rebuild later, riding, while the Ironmaw stands', () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  for (const x of machines) x.ai.pulse = Infinity;
  const m = machines[0];
  sim.launchPart(boss);
  steps(sim, 1, still(sim));
  shatter(sim, m, -20);
  const n = boss.parts.length;
  steps(sim, ROLE_STATS.pulser.rebuild - 0.3, still(sim));
  assert.equal(boss.parts.length, n, 'not yet');
  steps(sim, 0.5, still(sim));
  assert.equal(boss.parts.length, n + 1);
  const fresh = boss.parts.at(-1);
  assert.equal(fresh.role, 'pulser');
  assert.equal(fresh.mount.free, false);
  assert.deepEqual(fresh.mount.offset.toArray(), m.mount.offset.toArray(), 'on its socket');
  assert.deepEqual([sim.launchPart(boss), sim.launchPart(boss), sim.launchPart(boss)], [machines[1], machines[2], fresh], 'it launches again, last of those riding');
});

test("a rebuilt machine pays nothing and leaves the combo as it was: its socket's share was paid once", () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  for (const x of machines) x.ai.pulse = Infinity;
  const score = sim.score;
  shatter(sim, machines[0]); // riding: in from outside it, along its mount's normal
  assert.ok(boss.alive && sim.score > score, 'the first one pays its share');
  steps(sim, ROLE_STATS.pulser.rebuild + 0.5, still(sim));
  const fresh = boss.parts.at(-1);
  assert.ok(fresh.alive && fresh.role === 'pulser' && fresh !== machines[0]);
  fresh.ai.pulse = Infinity;
  [sim.combo, sim.comboTimer] = [3, 1];
  const before = sim.score;
  const ev = shatter(sim, fresh);
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]), [['pulser', 0]]);
  assert.equal(sim.score, before);
  assert.equal(sim.combo, 3, 'not raised');
  assert.ok(sim.comboTimer < 1, 'nor its window restarted');
});

test("the wing's kill pays a machine's share too: the one rebuilt after it pays nothing", () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  for (const x of machines) x.ai.pulse = Infinity;
  const [wing] = ofType(shatter(sim, machines[0], 30, 'wing'), 'kill');
  assert.equal(wing.by, 'wing');
  assert.ok(wing.points > 0, 'the wing is paid its share');
  steps(sim, ROLE_STATS.pulser.rebuild + 0.5, still(sim));
  const fresh = boss.parts.at(-1);
  assert.ok(fresh.alive && fresh.role === 'pulser' && fresh !== machines[0]);
  fresh.ai.pulse = Infinity;
  assert.deepEqual(ofType(shatter(sim, fresh), 'kill').map((k) => [k.role, k.points]), [['pulser', 0]]);
});

test('a rebuilt machine drops nothing, however often it is destroyed', () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  boss.ai.launch = Infinity;
  for (const x of machines) x.ai.pulse = Infinity;
  for (const m of machines) shatter(sim, m);
  let drops = 0;
  for (let cycle = 0; cycle < 6; cycle++) {
    steps(sim, ROLE_STATS.pulser.rebuild + 0.5, still(sim));
    for (const fresh of boss.parts.filter((p) => p.alive && p.role === 'pulser')) {
      fresh.ai.pulse = Infinity;
      drops += ofType(shatter(sim, fresh), 'drop').length;
    }
  }
  assert.ok(boss.alive, 'it stands');
  assert.equal(drops, 0);
});

test('its machines go with it: none flies on, and no socket rebuilds, once it is down', () => {
  const { sim, boss, machines } = ironmawArena({ ahead: 400 });
  boss.ai.charge.timer = Infinity;
  sim.launchPart(boss);
  steps(sim, 0.5, still(sim));
  boss.dmg.hull = 0.001;
  boss.dmg.shield = 0;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 400, 0)), vel: new Vector3(0, -800, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  steps(sim, 1, still(sim));
  assert.equal(boss.alive, false);
  assert.ok(machines.every((m) => !m.alive), 'flying or riding');
  const n = boss.parts.length;
  steps(sim, ROLE_STATS.pulser.rebuild + 1, still(sim));
  assert.equal(boss.parts.length, n);
});

// ---------- its Thresher's front ----------

/** An Ironmaw arena with the rail and launches held, and `quiet` of its front's clocks held too ('spew', 'blade'). */
function frontArena({ ahead = 400, quiet = [] } = {}) {
  const a = ironmawArena({ ahead });
  a.boss.ai.charge.timer = Infinity;
  a.boss.ai.launch = Infinity;
  if (quiet.includes('spew')) a.boss.ai.spew = Infinity;
  a.saws = a.boss.parts.filter((p) => p.role === 'saw');
  if (quiet.includes('blade')) for (const s of a.saws) s.ai.blade = Infinity;
  a.gears = a.boss.parts.filter((p) => p.role === 'gear');
  return a;
}
/** Controls that hold the player still `d` before `boss`'s maw along its nose (`side`: that far across it, too). */
const before = (sim, boss, d, side = 0) => () => {
  const f = boss.flight, p = sim.player.flight;
  p.position.copy(mawOf(boss, new Vector3())).addScaledVector(forwardOf(f.quaternion, new Vector3()), d).addScaledVector(rightOf(f.quaternion, new Vector3()), side);
  p.velocity.set(0, 0, 0);
  return controls(sim);
};
/** Jam `gear` with one overwhelming player bolt into its face. */
function jam(sim, gear) {
  sim.projectiles.spawn({ pos: gear.flight.position.clone().addScaledVector(gear.mount.up, 15), vel: gear.mount.up.clone().multiplyScalar(-800), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 12 && !(gear.jam > 0); i++) sim.step(DT, controls(sim));
  sim.drainEvents();
  assert.ok(gear.jam > 0, 'jammed');
}

test('its intake pulls a player before its maw in, and not one off its side', () => {
  /** The player's velocity a step after being put by `place`, with or without the Ironmaw's well. */
  const after = (place, well) => {
    const { sim, boss } = frontArena({ quiet: ['spew', 'blade'] });
    if (!well) boss.well = null;
    place(sim, boss);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    return { v: sim.player.flight.velocity.clone(), nose: forwardOf(boss.flight.quaternion, new Vector3()) };
  };
  const ahead = (sim, boss) => before(sim, boss, 200)();
  const beside = (sim, boss) => sim.player.flight.position.copy(boss.flight.position).addScaledVector(rightOf(boss.flight.quaternion, new Vector3()), 250);
  const { v, nose } = after(ahead, true);
  assert.ok(v.sub(after(ahead, false).v).dot(nose) < -0.1, 'drawn in toward its maw');
  assert.ok(after(beside, true).v.distanceTo(after(beside, false).v) < 1e-9, 'beside it: nothing');
});

test('its intake takes a drop by its maw into its hoard as it chews a boulder (no `most`): lost until it dies', () => {
  const { sim, boss } = frontArena({ quiet: ['spew', 'blade'] });
  const maw = mawOf(boss, new Vector3()), nose = forwardOf(boss.flight.quaternion, new Vector3());
  const chip = sim.addPickup('credits', maw.clone().addScaledVector(nose, 80), new Vector3());
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.radius = 30;
  rock.pos.copy(maw).addScaledVector(nose, 120).addScaledVector(rightOf(boss.flight.quaternion, new Vector3()), 20);
  const hold = before(sim, boss, 400, 300); // the player well off its front
  steps(sim, 12, hold);
  assert.equal(chip.alive, false);
  assert.deepEqual(boss.ai.hoard, [{ kind: 'credits', item: null, salvage: false }]);
  assert.equal(rock.alive, false, 'a boulder is chewed, as before');
});

test('it spits a fan of shrapnel at a player before it every its phase\'s spew seconds, and none at one off its side', () => {
  const { sim, boss } = frontArena({ quiet: ['blade'] });
  boss.ai.spew = 0.5;
  const ev = steps(sim, 0.5 + BOSS_PHASES.ironmaw[0].spew + 0.2, before(sim, boss, 200));
  const spits = ofType(ev, 'spew');
  assert.equal(spits.length, 2);
  near(spits[1].t - spits[0].t, BOSS_PHASES.ironmaw[0].spew, 2 * DT, 'its phase\'s spew apart');
  assert.equal(spits[0].count, ROLE_STATS.ironmaw.spew.count);
  const off = steps(sim, 2 * BOSS_PHASES.ironmaw[0].spew, () => {
    sim.player.flight.position.copy(boss.flight.position).addScaledVector(rightOf(boss.flight.quaternion, new Vector3()), 300);
    sim.player.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  assert.equal(ofType(off, 'spew').length, 0);
});

test('each saw throws a blade BLADE_FIRST after it lands, curving out its own side, then every its phase\'s blade seconds', () => {
  const { sim, boss, saws } = frontArena({ quiet: ['spew'] });
  const ev = steps(sim, BLADE_FIRST + BOSS_PHASES.ironmaw[0].blade + 0.2, before(sim, boss, 300));
  const thrown = ofType(ev, 'bladeThrow');
  assert.equal(thrown.length, 4, 'two throws each');
  for (const s of saws) {
    const own = thrown.filter((b) => b.id === s.id);
    near(own[0].t, BLADE_FIRST, 2 * DT, 'the first');
    near(own[1].t - own[0].t, BOSS_PHASES.ironmaw[0].blade, 2 * DT, 'then its phase\'s blade');
  }
  const right = rightOf(boss.flight.quaternion, new Vector3());
  const sides = saws.map((s) => Math.sign(thrown.find((b) => b.id === s.id).dir.dot(right)));
  assert.deepEqual(sides, saws.map((s) => Math.sign(s.mount.up.dot(right))), 'out its own side');
});

test('a saw whose gear is jammed throws nothing while it is', () => {
  const { sim, boss, saws, gears } = frontArena({ quiet: ['spew'] });
  jam(sim, gears[0]);
  const ev = steps(sim, BLADE_FIRST + 0.2, before(sim, boss, 300));
  assert.deepEqual(ofType(ev, 'bladeThrow').map((b) => b.id), [saws[1].id]);
});

test('touching a saw hurts its contact and throws the player off it', () => {
  const { sim, saws } = frontArena({ quiet: ['spew', 'blade'] });
  const s = saws[0], p = sim.player;
  p.flight.position.copy(s.flight.position).addScaledVector(s.mount.up, 4);
  p.flight.velocity.set(0, 0, 0);
  const hull = p.dmg.hull;
  sim.step(DT, controls(sim));
  const [touch] = ofType(sim.drainEvents(), 'contact');
  assert.equal(touch?.role, 'saw');
  near(hull - p.dmg.hull, ROLE_STATS.saw.contact.damage * sim.difficulty.damage, 1e-6, 'its contact');
  assert.ok(p.flight.velocity.dot(s.mount.up) > 0, 'thrown off it');
});

test('its jaws slam only in its third phase: a tell, then the slam its tell later on a player before its maw', () => {
  const { sim, boss } = frontArena({ quiet: ['spew', 'blade'] });
  assert.equal(ofType(steps(sim, 8, before(sim, boss, 120)), 'jawsOpen').length, 0, 'shut in its first');
  boss.phase = 3;
  let hurtBy = 0;
  const ev = [];
  for (let i = 0; i < Math.round(2 / DT); i++) {
    const hull = sim.player.dmg.hull;
    sim.step(DT, before(sim, boss, 120)());
    const now = sim.drainEvents();
    if (now.some((e) => e.type === 'jawsSlam')) hurtBy = hull - sim.player.dmg.hull;
    for (const e of now) ev.push({ ...e, t: (i + 1) * DT });
  }
  const [open] = ofType(ev, 'jawsOpen'), [shut] = ofType(ev, 'jawsSlam');
  assert.ok(open && shut, 'it told and slammed');
  near(shut.t - open.t, ROLE_STATS.ironmaw.jaws.tell, 2 * DT, 'its tell');
  near(hurtBy, ROLE_STATS.ironmaw.jaws.damage * sim.difficulty.damage, 1e-6, 'the slam');
});

test('its jaws\' gear jammed, its jaws hold', () => {
  const { sim, boss, gears } = frontArena({ quiet: ['spew', 'blade'] });
  boss.phase = 3;
  jam(sim, gears.find((g) => g.mount.drives === 'slam'));
  assert.equal(ofType(steps(sim, ROLE_STATS.gear.jam - 0.5, before(sim, boss, 120)), 'jawsOpen').length, 0);
  assert.equal(ofType(steps(sim, 1, before(sim, boss, 120)), 'jawsOpen').length, 1, 'and open again as it runs');
});

test('a machine it launched is not pulled by its intake, as a ship is never pulled by its own well', () => {
  /** A machine's velocity a step after being put before the maw, with or without the Ironmaw's well. */
  const after = (well) => {
    const { sim, boss, machines } = frontArena({ quiet: ['spew', 'blade'] });
    const m = machines[0];
    sim.launchPart(boss);
    if (!well) boss.well = null;
    sim.player.flight.position.copy(boss.flight.position).addScaledVector(rightOf(boss.flight.quaternion, new Vector3()), 600);
    m.flight.position.copy(mawOf(boss, new Vector3())).addScaledVector(forwardOf(boss.flight.quaternion, new Vector3()), 150);
    m.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    return m.flight.velocity.clone();
  };
  assert.ok(after(true).distanceTo(after(false)) < 1e-9);
});

test('its saws\' blades in flight go with it', () => {
  const { sim, boss, saws } = frontArena({ quiet: ['spew', 'blade'] });
  for (const s of saws) sim.throwBlade(s, ROLE_STATS.saw.blade);
  const blades = () => { let n = 0; sim.ordnance.forEachActive((o) => { if (o.kind === 'blade') n++; }); return n; };
  assert.equal(blades(), 2);
  boss.dmg.hull = 0.001;
  boss.dmg.shield = 0;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 400, 0)), vel: new Vector3(0, -800, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 60 && boss.alive; i++) sim.step(DT, controls(sim));
  assert.equal(boss.alive, false);
  assert.equal(blades(), 0);
});
