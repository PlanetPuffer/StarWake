// A capital ship's three sections (see docs/superpowers/specs/2026-12-21-capital-raid-design.md §2): their parts and
// steps, broken one section at a time; what is open; a node silencing its section's guns; bays burning in pairs; a
// fallen section slowing and rolling the ship; fewer, bigger guns with a blind side and shells that burst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BASTION, DEAD_CONE, MERIDIAN } from '../src/gen/capitalplan.js';
import { ROLE_STATS, targetable } from '../src/sim/ai.js';
import { defencesDown } from '../src/sim/battle.js';
import { partFor } from '../src/sim/fleetjobs.js';
import { CAPITAL_SPEED } from '../src/sim/capital.js';
import { SECTION_ROLL, SECTION_ROLL_RATE, crippled, dark, jobOf, open, paidParts, raidJob, settle, shielded, silenced, stepsOf } from '../src/sim/capitalraid.js';
import { BOSS_CLEAR_SHARE, capitalPay } from '../src/sim/bosspay.js';
import { POINTS } from '../src/sim/world.js';
import { reflectBolt } from '../src/sim/reflect.js';
import { raidGoal, raidSteps } from '../src/ui/hud.js';
import { DT, controls, run } from './simkit.js';
import { breakPart, fell, partsOf, raidSector, typed, watch, withParts } from './capitalkit.js';

const count = (plan, kind) => plan.partMounts.filter((p) => p.kind === kind).length;
const inSection = (cap, role, s) => partsOf(cap, role).filter((p) => p.mount.section === s);

test('half as many small guns, six a section on the Meridian and four on the Bastion, and four terrace batteries', () => {
  for (const [plan, each] of [[MERIDIAN, 6], [BASTION, 4]]) {
    for (let s = 0; s < 3; s++) assert.equal(plan.partMounts.filter((p) => p.kind === 'pdturret' && p.section === s).length, each, `${plan.name} section ${s}`);
  }
  assert.equal(count(BASTION, 'terracegun'), 4);
  assert.deepEqual([count(MERIDIAN, 'firenode'), count(BASTION, 'firenode'), count(BASTION, 'coolant'), count(MERIDIAN, 'coolant')], [3, 3, 2, 0]);
});

test('thirteen things to break on either ship, three sections each told in order', () => {
  for (const [design, want] of [
    ['meridian', [['shield:2', 'control:1', 'bay:1'], ['shield:2', 'control:1', 'bay:2'], ['shield:2', 'control:1', 'bay:1']]],
    ['bastion', [['batteries:2', 'control:1', 'bay:2'], ['coolant:2', 'control:1'], ['batteries:2', 'control:1', 'bay:2']]],
  ]) {
    const { cap } = withParts(5, design);
    const steps = [0, 1, 2].map((s) => stepsOf(cap, s).map((step) => `${step.id}:${step.total}`));
    assert.deepEqual(steps, want, design);
    assert.equal([0, 1, 2].reduce((n, s) => n + stepsOf(cap, s).reduce((a, step) => a + step.total, 0), 0), 13);
  }
});

test('a ring shields its node, guns and bays; a part shielded, behind a door or dark is closed, and nothing locks it', () => {
  const { sim, cap } = withParts();
  const [node] = inSection(cap, 'firenode', 0), [gun] = inSection(cap, 'pdturret', 0);
  for (const p of [node, gun]) {
    assert.ok(shielded(p) && !open(p) && !targetable(p), p.role);
    const hp = p.dmg.hull;
    const ev = breakPart(sim, p);
    assert.equal(p.dmg.hull, hp);
    assert.ok(typed(ev, 'hit').some((h) => h.targetId === p.id && h.shield), 'the hit ripples its shield');
  }
  for (const e of partsOf(cap, 'emitter').filter((p) => p.mount.shields === 0)) breakPart(sim, e);
  for (const p of [node, gun]) assert.ok(open(p) && targetable(p), p.role);
  const b = withParts(5, 'bastion');
  const bay = partsOf(b.cap, 'bay')[0];
  assert.ok(!open(bay) && !targetable(bay), 'behind its door');
});

test('a section\'s fire control down silences its guns and no others: dark, holding their fire, and still paying if shot', () => {
  const { sim, cap } = withParts();
  for (const e of partsOf(cap, 'emitter').filter((p) => p.mount.shields === 0)) breakPart(sim, e);
  breakPart(sim, inSection(cap, 'firenode', 0)[0]);
  assert.ok(inSection(cap, 'pdturret', 0).every((t) => silenced(t) && !open(t)));
  assert.ok(partsOf(cap, 'pdturret').filter((t) => t.mount.section !== 0).every((t) => !silenced(t)));
  const gun = inSection(cap, 'pdturret', 0).find((t) => t.mount.up.y > 0.5);
  sim.player.flight.position.copy(gun.flight.position).addScaledVector(gun.mount.up, 200);
  let fired = 0;
  for (let i = 0; i < 4 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.projectiles.forEachActive((x) => { if (x.source === gun.id) fired++; });
    sim.drainEvents();
  }
  assert.equal(fired, 0);
  const before = sim.score;
  breakPart(sim, gun);
  assert.equal(sim.score - before, POINTS.pdturret, 'its points, and no more');
});

test('a small gun cannot fire low along the hull: its blind side is the 15 degrees over it', () => {
  const { sim, cap } = withParts();
  const gun = partsOf(cap, 'pdturret').find((p) => p.mount.section === 0);
  assert.ok(Math.abs(gun.mount.cone - Math.sin(DEAD_CONE)) < 1e-12);
  const shots = (lift) => {
    let n = 0;
    const along = new Vector3(0, 0, -1).applyQuaternion(cap.flight.quaternion); // ahead, along the prow it stands on
    for (let i = 0; i < 6 / DT; i++) {
      sim.player.flight.position.copy(gun.flight.position).addScaledVector(along, 200 * Math.cos(lift)).addScaledVector(gun.mount.up.clone().applyQuaternion(cap.flight.quaternion), 200 * Math.sin(lift));
      sim.step(DT, controls(sim));
      sim.projectiles.forEachActive((x) => { if (x.source === gun.id) n++; });
      sim.drainEvents();
    }
    return n;
  };
  assert.equal(shots(DEAD_CONE * 0.6), 0);
  assert.ok(shots(DEAD_CONE * 3) > 0);
});

test('a turret\'s shell bursts beside you: a near miss lands a bolt\'s damage', () => {
  const { sim, cap } = withParts();
  sim.invincible = false;
  const me = sim.player;
  const miss = me.radius + ROLE_STATS.pdturret.burst * 0.8;
  const shell = (burst) => {
    const from = me.flight.position.clone().add(new Vector3(miss, 0, 30));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(0, 0, -300), damage: 7, owner: 'enemy', life: 1, radius: 0.6, side: 'compact', burst });
    const before = me.dmg.hull + me.dmg.shield, events = [];
    for (let i = 0; i < 0.3 / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
    return { hurt: before - me.dmg.hull - me.dmg.shield, events };
  };
  assert.equal(shell(0).hurt, 0, 'a plain bolt misses');
  const { hurt, events } = shell(ROLE_STATS.pdturret.burst);
  assert.ok(Math.abs(hurt - 7) < 0.5, `${hurt}`);
  assert.equal(typed(events, 'burst').length, 1, 'seen to burst');
  assert.ok(cap.parts.length);
});

test('a shell turned back bursts no more: it must strike, as your shot does', () => {
  const bolt = { pos: new Vector3(), prev: new Vector3(), vel: new Vector3(0, 0, -300), hits: [], damage: 7, burst: 10 };
  reflectBolt(bolt, new Vector3(), new Vector3(0, 0, 1), { damage: 1, life: 1 }, -1, 'player');
  assert.equal(bolt.burst, 0);
});

test('the same seed, the same raid', () => {
  const flown = () => {
    const sim = raidSector(9);
    sim.invincible = false;
    watch(sim, 20);
    const cap = sim.capitals[0];
    return JSON.stringify([cap.flight.position.toArray(), cap.flight.quaternion.toArray(), sim.player.dmg.hull, sim.player.dmg.shield, sim.enemies.map((e) => e.flight.position.toArray())]);
  };
  assert.equal(flown(), flown());
});

test('each ship\'s guns fire at its plan\'s interval', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = withParts(5, design);
    const gun = partsOf(cap, 'pdturret').find((p) => p.mount.up.y > 0.7);
    sim.player.flight.position.copy(gun.flight.position).addScaledVector(gun.mount.up, 200);
    const at = [];
    for (let i = 0; i < 12 / DT && at.length < 4; i++) {
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'shot' && e.id === gun.id) at.push(sim.time);
    }
    assert.ok(Math.abs(at[3] - at[2] - cap.plan.fireEvery.pdturret) < 2 * DT, `${design}: ${at[3] - at[2]}`);
  }
});

test('a bay\'s twin burns with it, unscored: four bays to break, not eight', () => {
  for (const [design, twin] of [['meridian', (a, b) => a.z === b.z], ['bastion', (a, b) => Math.sign(a.z) === Math.sign(b.z) && Math.sign(a.x) === Math.sign(b.x)]]) {
    const { sim, cap } = withParts(5, design);
    for (const p of [...partsOf(cap, 'emitter'), ...partsOf(cap, 'terracegun')]) breakPart(sim, p);
    run(sim, 1, () => controls(sim));
    const bay = partsOf(cap, 'bay')[0], before = sim.score;
    const events = breakPart(sim, bay);
    const gone = partsOf(cap, 'bay').filter((p) => !p.alive);
    assert.equal(gone.length, 2, design);
    assert.ok(twin(gone[0].mount.offset, gone[1].mount.offset), design);
    assert.equal(typed(events, 'kill').length, 1, 'only the one you shot pays');
    assert.ok(sim.score > before);
  }
});

test('its pay less the clear\'s is split over the thirteen and the engines: guns pay their points, a burnt twin nothing', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = withParts(5, design);
    const paid = paidParts(cap);
    assert.equal(paid.length, 13 + cap.plan.engines.length, design);
    for (const s of [0, 1, 2]) fell(sim, cap, s);
    for (const p of partsOf(cap, 'engine')) breakPart(sim, p);
    const whole = 10 * capitalPay(sim.sector ?? 1) * (1 - BOSS_CLEAR_SHARE);
    assert.ok(Math.abs(cap.partsPaid - whole) <= paid.length, `${design}: ${cap.partsPaid} of ${whole}`);
  }
});

test('a section fallen fires and launches nothing and stays dark; the ship slows by a third and rolls a quarter turn', () => {
  const { sim, cap } = withParts();
  const up = () => new Vector3(0, 1, 0).applyQuaternion(cap.flight.quaternion);
  const was = up();
  fell(sim, cap, 0);
  assert.ok(cap.fallen.has(0));
  assert.equal(jobOf(cap, 0), null);
  assert.ok(cap.parts.filter((p) => p.alive && p.mount.section === 0).every((p) => dark(p) && !open(p)));
  run(sim, SECTION_ROLL / SECTION_ROLL_RATE + 1, () => controls(sim));
  assert.ok(Math.abs(up().angleTo(was) - SECTION_ROLL) < 0.02, `${up().angleTo(was)}`);
  assert.ok(Math.abs(cap.flight.velocity.length() - (CAPITAL_SPEED * 2) / 3) < 1e-6);
  fell(sim, cap, 1);
  run(sim, 1, () => controls(sim));
  assert.ok(Math.abs(cap.flight.velocity.length() - CAPITAL_SPEED / 3) < 1e-6);
});

test('it is crippled once all three sections have fallen, in any order, on either ship', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = withParts(5, design);
    const events = [...fell(sim, cap, 2), ...fell(sim, cap, 0)];
    assert.equal(cap.crippled, false, design);
    assert.equal(crippled(cap), false);
    events.push(...fell(sim, cap, 1));
    assert.ok(cap.crippled && crippled(cap), design);
    assert.equal(typed(events, 'capitalCrippled').length, 1);
    assert.ok(partsOf(cap, 'pdturret').some((p) => p.alive), 'no step counts guns');
  }
});

test('dark latches in a raid; in a battle a repaired part brings its section back', () => {
  for (const battle of [false, true]) {
    const { sim, cap } = withParts();
    cap.battle = battle;
    const node = inSection(cap, 'firenode', 0)[0];
    for (const p of [...cap.parts]) {
      if (p.mount.section !== 0 && p.mount.shields !== 0) continue;
      if (p.role === 'pdturret') continue;
      p.alive = false;
    }
    settle(cap);
    assert.ok(cap.fallen.has(0));
    node.alive = true;
    settle(cap);
    assert.equal(cap.fallen.has(0), !battle);
    assert.ok(sim);
  }
});

test('the job asked is the engaged section\'s, the one you last hurt, else the nearest standing', () => {
  const { sim, cap } = withParts();
  const from = (z) => new Vector3(0, 300, z).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  assert.equal(raidJob(cap, from(-270)).name, 'FORE SECTION');
  assert.equal(raidJob(cap, from(270)).name, 'AFT SECTION');
  breakPart(sim, partsOf(cap, 'emitter').find((p) => p.mount.shields === 1), 5);
  assert.deepEqual(raidJob(cap, from(-270)), { section: 1, name: 'MIDSHIP', id: 'shield', down: 0, total: 2 });
  fell(sim, cap, 1);
  assert.equal(raidJob(cap, from(100)).name, 'AFT SECTION');
});

test('the goal line says the section and the one job, how much of it is done, with its steps under it', () => {
  const sim = raidSector();
  watch(sim, 4);
  const cap = sim.capitals[0], said = () => raidGoal(sim.raidStatus());
  const steps = () => raidSteps(sim.raidStatus()).map((s) => `${s.text}:${s.state}`);
  breakPart(sim, partsOf(cap, 'emitter').find((p) => p.mount.shields === 0));
  assert.equal(said(), 'FORE SECTION · BREAK THE SHIELD · 1 OF 2');
  assert.deepEqual(steps(), ['SHIELD:now', 'FIRE CONTROL:next', 'BAY:next']);
  breakPart(sim, partsOf(cap, 'emitter').find((p) => p.alive && p.mount.shields === 0));
  assert.equal(said(), 'FORE SECTION · KNOCK OUT ITS FIRE CONTROL');
  breakPart(sim, inSection(cap, 'firenode', 0)[0]);
  assert.equal(said(), 'FORE SECTION · WRECK ITS BAY');
  assert.deepEqual(steps(), ['✓ SHIELD:done', '✓ FIRE CONTROL:done', 'BAY:now']);
});

test('bombers go for emitters, batteries and fire control first; a silenced gun counts as a defence down', () => {
  const { sim, cap } = withParts(5, 'bastion');
  const first = partFor('bomb', cap, new Vector3(150, 160, -160).applyQuaternion(cap.flight.quaternion).add(cap.flight.position), open); // over its fore works
  assert.ok(['terracegun', 'pdturret', 'firenode'].includes(first.role), first.role);
  const was = defencesDown(cap);
  const node = inSection(cap, 'firenode', 1)[0];
  breakPart(sim, node);
  const guns = inSection(cap, 'pdturret', 1).reduce((n, p) => n + p.dmg.hullMax, 0);
  const all = cap.parts.filter((p) => p.role !== 'bay' && p.role !== 'engine').reduce((n, p) => n + p.dmg.hullMax, 0);
  assert.ok(Math.abs(defencesDown(cap) - was - (guns + node.dmg.hullMax) / all) < 1e-9);
});
