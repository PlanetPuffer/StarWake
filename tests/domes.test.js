// A city's districts in the sim: generators and targets as its objective, and one-way shield domes that stand while
// their generators do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { DT, bossAt, controls, inRun, run } from './simkit.js';

const cityRun = (sector, seed = 1, opts = {}) => inRun('city', sector, seed, opts);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Shoots `target` down from just over it, the player looking straight down; the events of those steps. */
function shootDown(sim, target, over = 40) {
  target.dmg.shield = 0;
  target.dmg.hull = 1;
  const above = target.flight.position.clone().add(new Vector3(0, over, 0)), events = [];
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  for (let i = 0; i < 60 && target.alive; i++) {
    sim.player.flight.position.copy(above);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { aimDir: new Vector3(0, -1, 0), fire: true }));
    events.push(...sim.drainEvents());
  }
  return events;
}

test("a city's objective is its generators and its domed targets: 6 at sector 5, up to 10", () => {
  for (const seed of [1, 2, 3]) {
    for (const [sector, n] of [[5, 6], [8, 8], [11, 10], [15, 10]]) {
      const sim = cityRun(sector, seed), where = `seed ${seed} sector ${sector}`;
      assert.deepEqual(sim.objective, { total: n, left: n, done: false }, where);
      assert.equal(sim.domes.length, n / 2, where);
      assert.equal(sim.sites.length, 0, `${where}: a city has no sites`);
      const required = sim.enemies.filter((e) => e.objective);
      for (const dome of sim.domes) {
        const gen = sim.enemies.find((e) => e.id === dome.generator);
        assert.equal(gen.role, 'generator');
        assert.ok(gen.objective);
        assert.ok(flat(gen.flight.position, dome.center) > dome.radius, `${where}: a generator under its dome`);
        assert.equal(required.filter((e) => e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius).length, 1, `${where}: a dome without its one target`);
      }
      for (const p of sim.props) {
        for (const dome of sim.domes) assert.ok(flat(p, dome.center) >= dome.radius, `${where}: a ${p.kind} under a dome`);
      }
    }
  }
});

test('a dome falls when its generator dies, and only its own', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const [first, ...rest] = sim.domes;
  const gen = sim.enemies.find((e) => e.id === first.generator);
  const events = shootDown(sim, gen);
  assert.equal(first.up, false);
  assert.ok(rest.every((d) => d.up));
  const down = events.filter((e) => e.type === 'domeDown');
  assert.equal(down.length, 1);
  assert.ok(down[0].center.distanceTo(first.center) < 1e-6);
  assert.equal(sim.objective.left, sim.objective.total - 1);
});

test('a city outside a run, or a wild surface, has no domes', () => {
  assert.equal(createSim({ seed: 1, surface: { biome: 'city' } }).domes.length, 0);
  const wild = createSim({ seed: 1, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 8, boss: bossAt(8), hull: null, score: 0, slot: 0 } });
  assert.equal(wild.domes.length, 0);
  assert.ok(wild.sites.length > 0);
});

const hp = (e) => e.dmg.shield + e.dmg.hull;
const required = (sim, dome) => sim.enemies.find((e) => e.objective && e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius);
const generatorOf = (sim, dome) => sim.enemies.find((e) => e.id === dome.generator);
/** A point `out` past the surface of `dome`, straight up over its centre. */
const over = (dome, out) => dome.center.clone().add(new Vector3(0, dome.radius + out, 0));
/** Fires a bolt of `owner` from `from` at `to`; the bolt's slot. */
function bolt(sim, from, to, owner, damage = 30) {
  sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).normalize().multiplyScalar(800), damage, owner, life: 2, radius: 0.5 });
  let slot = null;
  sim.projectiles.forEachActive((p) => { if (p.owner === owner && p.pos.equals(from)) slot = p; });
  return slot;
}
/** Steps the sim `seconds` with the player held at `at`, the events of those steps. */
function hold(sim, at, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test("a player's bolt stops at a standing dome with a ripple, and reaches the target once the dome is down", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], target = required(sim, dome), from = over(dome, 30), before = hp(target);
  bolt(sim, from, target.flight.position, 'player');
  const events = hold(sim, from.clone().add(new Vector3(0, 30, 0)), 1);
  assert.equal(hp(target), before, 'the bolt went through the dome');
  const ripples = events.filter((e) => e.type === 'domeHit' && flat(e.pos, dome.center) < 1); // the guns outside may hit it too
  assert.equal(ripples.length, 1);
  assert.ok(Math.abs(ripples[0].pos.distanceTo(dome.center) - dome.radius) < 1, 'the ripple off the surface');
  assert.ok(ripples[0].center.distanceTo(dome.center) < 1e-6);
  shootDown(sim, generatorOf(sim, dome), 40);
  bolt(sim, from, target.flight.position, 'player');
  const after = hold(sim, from.clone().add(new Vector3(0, 30, 0)), 1);
  assert.ok(hp(target) < before, 'the bolt missed with the dome down');
  assert.ok(!after.some((e) => e.type === 'domeHit'));
});

test("an enemy's bolt from under a dome passes out and hits the player", () => {
  const sim = cityRun(8);
  const dome = sim.domes[0], target = required(sim, dome), at = over(dome, 40);
  const shot = bolt(sim, target.flight.position.clone().add(new Vector3(0, 8, 0)), at, 'enemy', 1);
  let gone = false;
  const events = [];
  for (let i = 0; i < Math.round(0.6 / DT) && !gone; i++) {
    events.push(...hold(sim, at, DT));
    gone = !shot.active;
  }
  assert.ok(gone, 'the bolt never landed');
  assert.ok(!events.some((e) => e.type === 'domeHit'), 'the dome stopped fire going out');
  assert.ok(events.some((e) => e.type === 'hit' && e.targetId === sim.player.id && e.pos.distanceTo(at) < 10), 'the bolt missed the player');
});

test("a player's missile bursts at the dome, and a blast outside it hurts nothing under it", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], target = required(sim, dome), from = over(dome, 30), before = hp(target);
  sim.ordnance.spawn({ kind: 'missile', pos: from, vel: new Vector3(0, -300, 0), damage: 40, life: 2, owner: 'player' });
  const events = hold(sim, from.clone().add(new Vector3(0, 60, 0)), 1);
  const burst = events.filter((e) => e.type === 'ordnanceHit');
  assert.equal(burst.length, 1);
  assert.ok(Math.abs(burst[0].pos.distanceTo(dome.center) - dome.radius) < 1, 'the missile burst off the surface');
  assert.ok(events.some((e) => e.type === 'domeHit'));
  assert.equal(hp(target), before);

  // A gun just under the surface, and a flak shell bursting just outside it, within its blast.
  const p = dome.center.clone().add(new Vector3(dome.radius - 25, 0, 0));
  const gun = sim.spawnGround('flak', p.x, p.z, 99, { objective: false });
  const out = gun.flight.position.clone().sub(dome.center).setLength(dome.radius + 3).add(dome.center);
  assert.ok(out.distanceTo(gun.flight.position) < 35);
  const flak = () => {
    const was = hp(gun);
    sim.ordnance.spawn({ kind: 'flak', pos: out, vel: new Vector3(0, 1, 0), damage: 30, blast: 40, fuse: 1, life: DT / 2, owner: 'player' });
    hold(sim, out.clone().add(new Vector3(0, 200, 0)), 0.2);
    return was - hp(gun);
  };
  assert.equal(flak(), 0, 'the splash went through the dome');
  shootDown(sim, generatorOf(sim, dome), 40);
  assert.ok(flak() > 0, 'the splash missed with the dome down');
});

test('the lance stops at a standing dome', () => {
  const sim = cityRun(8, 1, { loadout: { secondaries: [{ id: 'lance', level: 1 }, null, null] } });
  sim.invincible = true;
  const dome = sim.domes[0], target = required(sim, dome), at = over(dome, 60), before = hp(target);
  const f = sim.player.flight;
  f.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const aim = { aimDir: new Vector3(0, -1, 0), aimUp: new Vector3(0, 0, -1) };
  const events = [];
  for (let i = 0; i < Math.round(1.3 / DT) + 1; i++) {
    f.position.copy(at);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, i < Math.round(1.3 / DT) ? { ...aim, secondary: true } : aim));
    events.push(...sim.drainEvents());
  }
  const beams = events.filter((e) => e.type === 'beam' && e.owner === 'player');
  assert.ok(beams.length > 0, 'no beam');
  for (const b of beams) assert.ok(Math.abs(b.to.distanceTo(dome.center) - dome.radius) < 1, 'the beam ran past the surface');
  assert.ok(events.some((e) => e.type === 'domeHit'));
  assert.equal(hp(target), before);
});

test('a standing dome pushes the player and the fliers back without hurting them', () => {
  const sim = cityRun(8);
  const dome = sim.domes[0], f = sim.player.flight;
  const shields = hp(sim.player);
  f.position.copy(over(dome, 6));
  for (let i = 0; i < Math.round(1 / DT); i++) {
    f.velocity.set(0, -150, 0); // diving straight at it
    sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.ok(f.position.distanceTo(dome.center) >= dome.radius, 'the player got under the dome');
  }
  assert.equal(hp(sim.player), shields, 'the dome hurt the player');
  const flier = sim.spawnEnemy('dart', over(dome, 6));
  for (let i = 0; i < Math.round(1 / DT); i++) {
    flier.flight.velocity.set(0, -150, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    assert.ok(flier.flight.position.distanceTo(dome.center) >= dome.radius, 'a flier got under the dome');
  }
});

/** The hp of every ship under `dome`, by id. */
const under = (sim, dome) => new Map(sim.enemies.filter((e) => e.alive && e.flight.position.distanceTo(dome.center) < dome.radius).map((e) => [e.id, hp(e)]));
const unhurt = (sim, dome, before) => [...before].every(([id, h]) => hp(sim.enemies.find((e) => e.id === id)) === h);

test("the player's fire started inside a dome's skin still stops at it: a bolt, a missile and a flak shell", () => {
  for (const kind of ['bolt', 'missile', 'flak']) {
    const sim = cityRun(8);
    sim.invincible = true;
    const dome = sim.domes[0], target = required(sim, dome), from = over(dome, -1), before = under(sim, dome);
    const vel = target.flight.position.clone().sub(from).setLength(300);
    if (kind === 'bolt') bolt(sim, from, target.flight.position, 'player');
    else sim.ordnance.spawn({ kind, pos: from, vel, damage: 40, blast: 30, fuse: 8, life: 2, owner: 'player' });
    const events = hold(sim, over(dome, 40), 1.5);
    assert.ok(unhurt(sim, dome, before), `a ${kind} from inside the skin hurt what is under the dome`);
    assert.ok(events.some((e) => e.type === 'domeHit' && flat(e.pos, dome.center) < 2), `a ${kind}: no ripple`);
  }
});

test("the player's mine thrown into a dome stops at its skin, and its burst hurts nothing under it", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], before = under(sim, dome);
  const mine = sim.ordnance.spawn({ kind: 'mine', pos: over(dome, 4), vel: new Vector3(0, -300, 0), damage: 40, blast: 30, fuse: 400, arm: 0.2, life: 3, owner: 'player' });
  assert.ok(mine);
  let deepest = Infinity;
  for (let i = 0; i < 40; i++) {
    hold(sim, over(dome, 300), DT);
    sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.owner === 'player') deepest = Math.min(deepest, o.pos.distanceTo(dome.center) - dome.radius); });
  }
  assert.ok(deepest >= 0, `the mine went ${(-deepest).toFixed(1)} into the dome`);
  hold(sim, over(dome, 300), 3);
  assert.ok(unhurt(sim, dome, before), 'its burst hurt what is under the dome');
});

test("the lance fired from the dome's skin stops there, and an EMP there stuns nothing under it", () => {
  const sim = cityRun(8, 1, { loadout: { secondaries: [{ id: 'lance', level: 1 }, { id: 'emp', level: 1 }, null], secondarySlots: 2 } });
  sim.invincible = true;
  const dome = sim.domes[0], target = required(sim, dome), before = hp(target), f = sim.player.flight;
  f.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const aim = { aimDir: new Vector3(0, -1, 0), aimUp: new Vector3(0, 0, -1) }, at = over(dome, 0.5), events = [];
  for (let i = 0; i < Math.round(1.3 / DT) + 1; i++) {
    f.position.copy(at);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, i < Math.round(1.3 / DT) ? { ...aim, secondary: true } : aim));
    events.push(...sim.drainEvents());
  }
  assert.equal(hp(target), before, 'the lance from the skin burnt the target');
  for (const b of events.filter((e) => e.type === 'beam' && e.owner === 'player')) assert.ok(b.to.distanceTo(dome.center) >= dome.radius, 'the beam ran under the dome');

  const p = dome.center.clone().add(new Vector3(dome.radius - 25, 0, 0));
  const gun = sim.spawnGround('flak', p.x, p.z, 99, { objective: false });
  const skin = gun.flight.position.clone().sub(dome.center).setLength(dome.radius + 3).add(dome.center);
  const emp = () => {
    gun.stun = 0;
    for (let i = 0; i < 3; i++) {
      f.position.copy(skin);
      f.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { ...aim, select: 1, secondary: i === 1 }));
      sim.drainEvents();
    }
    return gun.stun;
  };
  assert.equal(emp(), 0, 'the EMP reached under the dome');
  shootDown(sim, generatorOf(sim, dome), 40);
  for (let i = 0; i < Math.round(19 / DT); i++) sim.step(DT, controls(sim)); // the EMP recharges
  sim.drainEvents();
  assert.ok(emp() > 0, 'the EMP missed with the dome down');
});

test('enemy fire passes a dome both ways, with no ripple', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], target = required(sim, dome);
  bolt(sim, over(dome, 40), target.flight.position, 'enemy');
  const events = hold(sim, over(dome, 300), 1);
  assert.ok(!events.some((e) => e.type === 'domeHit' && flat(e.pos, dome.center) < 2), 'a dome stopped enemy fire');
});

test("a wingman's missile, like its bolts, stops at a standing dome", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], from = over(dome, 30);
  sim.ordnance.spawn({ kind: 'missile', pos: from, vel: new Vector3(0, -300, 0), damage: 40, life: 2, owner: 'wing' });
  const events = hold(sim, from.clone().add(new Vector3(0, 60, 0)), 1);
  const burst = events.filter((e) => e.type === 'ordnanceHit');
  assert.equal(burst.length, 1);
  assert.ok(Math.abs(burst[0].pos.distanceTo(dome.center) - dome.radius) < 1, 'the missile burst off the surface');
  assert.ok(events.some((e) => e.type === 'domeHit'));
});
