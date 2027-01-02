// A city's districts in the sim: generators and targets as its objective, and one-way shield domes that stand while
// their generators do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { DT, controls, inRun, run } from './simkit.js';
import { DOME_BREAK, DOME_LEAK, LINE_DRAIN } from '../src/sim/domes.js';
import { STOP_DOWN } from '../src/sim/stops.js';
import { difficulty } from '../src/sim/run.js';
import { reachOf } from '../src/gen/formations.js';

const cityRun = (sector, seed = 1, opts = {}) => inRun('city', sector, seed, opts);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Shoots `target` down from just over it, the player looking straight down, then holds there while a generator's
 * line drains (LINE_DRAIN), so its dome has fallen; the events of those steps.
 */
function shootDown(sim, target, over = 40) {
  target.dmg.shield = 0;
  target.dmg.hull = 1;
  const above = target.flight.position.clone().add(new Vector3(0, over, 0)), events = [];
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  for (let i = 0, after = 0; i < 120 && after <= LINE_DRAIN / DT; i++) {
    sim.player.flight.position.copy(above);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { aimDir: new Vector3(0, -1, 0), fire: target.alive }));
    events.push(...sim.drainEvents());
    if (!target.alive) after++;
  }
  return events;
}

test("a city's objective is its generators and its domed targets: 6 at sector 5, up to 10", () => {
  for (const seed of [1, 2, 3]) {
    for (const [sector, n] of [[5, 6], [8, 8], [11, 10], [15, 10]]) {
      const sim = cityRun(sector, seed), where = `seed ${seed} sector ${sector}`;
      assert.deepEqual(sim.objective, { total: n, left: n, done: false, escaped: 0, bonus: 0, deduction: 0 }, where);
      assert.equal(sim.domes.length, n / 2, where);
      assert.equal(sim.sites.length, 0, `${where}: a city has no sites`);
      const required = sim.enemies.filter((e) => e.objective);
      for (const dome of sim.domes) {
        const gen = sim.enemies.find((e) => e.id === dome.sources[0].id);
        assert.equal(gen.role, 'generator');
        assert.ok(gen.objective);
        assert.ok(flat(gen.flight.position, dome.center) > dome.radius, `${where}: a generator under its dome`);
        assert.equal(required.filter((e) => e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius).length, 1, `${where}: a dome without its one target`);
        for (const relay of dome.sources.slice(1).map((s) => sim.enemies.find((e) => e.id === s.id))) {
          assert.ok(relay.relay && !relay.objective && relay.role === 'generator', `${where}: a relay that counts`);
        }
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
  const gen = sim.enemies.find((e) => e.id === first.sources[0].id);
  const events = shootDown(sim, gen);
  assert.equal(first.up, false);
  assert.ok(rest.every((d) => d.up));
  const down = events.filter((e) => e.type === 'domeDown');
  assert.equal(down.length, 1);
  assert.ok(down[0].center.distanceTo(first.center) < 1e-6);
  assert.equal(sim.objective.left, sim.objective.total - 1);
});

test("a city outside a run has no domes, and a wild surface only its shield networks'", () => {
  assert.equal(createSim({ seed: 1, surface: { biome: 'city' } }).domes.length, 0);
  for (const seed of [1, 2, 3, 4]) {
    const wild = createSim({ seed, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    assert.ok(wild.sites.length > 0);
    assert.equal(wild.domes.length, wild.sites.filter((s) => s.kind === 'network').length, `seed ${seed}`);
  }
});

const hp = (e) => e.dmg.shield + e.dmg.hull;
const required = (sim, dome) => sim.enemies.find((e) => e.objective && e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius);
const generatorOf = (sim, dome) => sim.enemies.find((e) => e.id === dome.sources[0].id);
/** A point `out` past the surface of `dome`, straight up over its centre. */
const over = (dome, out) => dome.center.clone().add(new Vector3(0, dome.radius + out, 0));
/** Fires a bolt of `owner` from `from` at `to`; the bolt's slot. */
function bolt(sim, from, to, owner, damage = 30) {
  sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).normalize().multiplyScalar(800), damage, owner, life: 2, radius: 0.5 });
  let slot = null;
  sim.projectiles.forEachActive((p) => { if (p.owner === owner && p.pos.equals(from)) slot = p; });
  return slot;
}
/** Steps the sim `seconds` with the player held at `at` (and `extra` controls), the events of those steps. */
function hold(sim, at, seconds, extra = {}) {
  const events = [];
  for (let i = 0; i < Math.max(1, Math.round(seconds / DT)); i++) {
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, extra));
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
  dome.breakAt = Infinity; // (the lance would break it: this is of what it stops)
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

test("a dome breaks at DOME_BREAK times the sector's hull scaling", () => {
  for (const sector of [5, 9, 15]) for (const dome of cityRun(sector).domes) assert.equal(dome.breakAt, DOME_BREAK * difficulty(sector).hull);
});

test('a dome stands while its dead generator\'s line drains, then falls, saying so', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], gen = generatorOf(sim, dome);
  gen.dmg.shield = 0;
  gen.dmg.hull = 1;
  const events = [];
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const above = gen.flight.position.clone().add(new Vector3(0, 40, 0));
  for (let i = 0; i < 60 && gen.alive; i++) events.push(...hold(sim, above, DT, { aimDir: new Vector3(0, -1, 0), fire: true }));
  assert.equal(gen.alive, false);
  assert.ok(dome.up, 'the dome fell with its generator, before its line drained');
  assert.ok(dome.lost);
  events.push(...hold(sim, above, LINE_DRAIN + 0.05));
  assert.equal(dome.up, false);
  const down = events.filter((e) => e.type === 'domeDown');
  assert.equal(down.length, 1);
  assert.deepEqual(down[0].sources, [gen.id]);
});

/** A volley of `n` of the player's bolts at `dome` from over it, each of `damage`, held over it `seconds`; the events. */
function volley(sim, dome, n, damage, seconds = 0.5) {
  const from = over(dome, 30), target = required(sim, dome).flight.position;
  for (let i = 0; i < n; i++) bolt(sim, from.clone().add(new Vector3(i * 0.7, 0, 0)), target, 'player', damage);
  return hold(sim, from.clone().add(new Vector3(0, 30, 0)), seconds);
}

test('heavy fire breaks a dome: a burst opens it to the next bolt, and the hit names its owner and its standing sources', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], target = required(sim, dome), before = hp(target);
  const first = volley(sim, dome, 2, dome.breakAt * 0.3);
  const hits = first.filter((e) => e.type === 'domeHit' && flat(e.pos, dome.center) < 2);
  assert.equal(hits.length, 2);
  assert.ok(hits.every((e) => e.owner === 'player' && e.sources.length === 1 && e.sources[0] === dome.sources[0].id));
  assert.ok(dome.up, 'six tenths of a burst broke it');
  assert.equal(hp(target), before);
  const second = volley(sim, dome, 2, dome.breakAt * 0.3);
  const broke = second.filter((e) => e.type === 'domeBreak');
  assert.equal(broke.length, 1);
  assert.deepEqual(broke[0].sources, [dome.sources[0].id]);
  assert.equal(dome.up, false);
  assert.ok(generatorOf(sim, dome).alive, 'its generator stands');
  volley(sim, dome, 1, 30, 1);
  assert.ok(hp(target) < before, 'the bolt after the break was stopped');
});

test("the same damage spread thin never breaks it: the strain leaks", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0];
  const each = DOME_LEAK * 1.5 * 0.9; // a bolt every 1.5 s, a little under the leak
  for (let k = 0; k < Math.ceil((2 * dome.breakAt) / each); k++) volley(sim, dome, 1, each, 1.5); // two bursts' worth
  assert.ok(dome.up);
});

test("the wing's fire strains a dome too", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0], from = over(dome, 30);
  bolt(sim, from, required(sim, dome).flight.position, 'wing', dome.breakAt);
  const events = hold(sim, from.clone().add(new Vector3(0, 30, 0)), 0.5);
  assert.ok(events.some((e) => e.type === 'domeBreak' && e.owner === 'wing'));
});

test('a broken dome comes back after STOP_DOWN, but not over the player under it', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0];
  volley(sim, dome, 1, dome.breakAt);
  assert.equal(dome.up, false);
  const inside = dome.center.clone().add(new Vector3(0, dome.radius * 0.6, 0));
  assert.ok(!hold(sim, inside, STOP_DOWN + 2).some((e) => e.type === 'domeBack'), 'it came back over the player');
  assert.equal(dome.up, false);
  const back = hold(sim, over(dome, 40), 0.2).filter((e) => e.type === 'domeBack');
  assert.equal(back.length, 1);
  assert.equal(dome.up, true);
  assert.equal(dome.strain, 0);
});

test('a broken dome whose generator dies falls for good once its line drains', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0];
  volley(sim, dome, 1, dome.breakAt);
  const events = shootDown(sim, generatorOf(sim, dome), 40);
  const down = events.filter((e) => e.type === 'domeDown');
  assert.equal(down.length, 1);
  assert.equal(down[0].broken, true);
  assert.ok(!hold(sim, over(dome, 300), STOP_DOWN + 1).some((e) => e.type === 'domeBack'));
  assert.equal(dome.up, false);
});

test("the buildings stand clear of each generator's line to its dome (its plaza's and its dome's clearings cover it)", () => {
  for (const seed of [1, 2, 3]) {
    const sim = cityRun(11, seed);
    for (const dome of sim.domes) {
      const g = generatorOf(sim, dome).flight.position, c = dome.center;
      const len = flat(g, c);
      for (const p of sim.props) {
        // the nearest point of the line to the prop, from the generator to the dome's edge
        const t = Math.min(len - dome.radius, Math.max(0, ((p.x - g.x) * (c.x - g.x) + (p.z - g.z) * (c.z - g.z)) / len));
        const x = g.x + ((c.x - g.x) * t) / len, z = g.z + ((c.z - g.z) * t) / len;
        assert.ok(Math.hypot(p.x - x, p.z - z) >= reachOf(p) + 3, `seed ${seed}: a ${p.kind} over a line`);
      }
    }
  }
});

test("the buildings stand clear of each rooftop relay's roof and of its line along the street to its dome", () => {
  let relays = 0;
  for (const seed of [2, 3, 4, 8]) {
    const sim = cityRun(11, seed);
    for (const dome of sim.domes) {
      for (const { roof, id } of dome.sources.filter((s) => s.roof)) {
        relays++;
        const relay = sim.enemies.find((e) => e.id === id), g = roof.edge, c = dome.center, len = flat(g, c);
        assert.ok(Math.abs(relay.flight.position.y - relay.plan.foot + 0.5 - roof.top) < 2, `seed ${seed}: a relay off its roof`);
        assert.ok(sim.stands.some((st) => Math.abs(st.y + st.top - roof.top) < 1e-6 && flat(st, relay.flight.position) < 1e-6), `seed ${seed}: no roof under a relay`);
        for (const p of sim.props) {
          const t = Math.min(len - dome.radius, Math.max(0, ((p.x - g.x) * (c.x - g.x) + (p.z - g.z) * (c.z - g.z)) / len));
          const x = g.x + ((c.x - g.x) * t) / len, z = g.z + ((c.z - g.z) * t) / len;
          assert.ok(Math.hypot(p.x - x, p.z - z) >= reachOf(p) + 3, `seed ${seed}: a ${p.kind} over a relay's line`);
        }
      }
    }
  }
  assert.ok(relays >= 4, `only ${relays} relays met`);
});

test('a dome says whether its target still stands as it falls or comes back, so the HUD never calls a dead target open', () => {
  const standing = cityRun(8);
  standing.invincible = true;
  const first = shootDown(standing, generatorOf(standing, standing.domes[0]), 40).find((e) => e.type === 'domeDown');
  assert.equal(first.guarding, true);

  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0];
  volley(sim, dome, 1, dome.breakAt);
  shootDown(sim, required(sim, dome), 40);
  const back = hold(sim, over(dome, 300), STOP_DOWN + 0.5).find((e) => e.type === 'domeBack');
  assert.equal(back.guarding, false, 'back over a dead target');
  const down = shootDown(sim, generatorOf(sim, dome), 40).find((e) => e.type === 'domeDown');
  assert.equal(down.guarding, false, 'down over a dead target');
});

test("a dome coming back puts out your side's fire left under it: a mine resting inside is gone, not lifted onto its skin", () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const dome = sim.domes[0];
  volley(sim, dome, 1, dome.breakAt);
  const at = dome.center.clone().add(new Vector3(dome.radius * 0.5, 40, 0));
  const mine = sim.ordnance.spawn({ kind: 'mine', pos: at, vel: new Vector3(), damage: 40, blast: 30, fuse: 1, arm: 0.2, life: 60, owner: 'player' });
  assert.ok(mine);
  const enemyMine = sim.ordnance.spawn({ kind: 'mine', pos: at.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(), damage: 40, blast: 30, fuse: 1, arm: 0.2, life: 60, owner: 'enemy' });
  hold(sim, over(dome, 300), STOP_DOWN + 0.5);
  assert.ok(dome.up);
  let yours = 0, theirs = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine') { if (o.owner === 'player') yours++; else theirs++; } });
  assert.equal(yours, 0, 'your mine was left under (or on) the dome');
  assert.ok(theirs >= (enemyMine ? 1 : 0), "the enemy's went too");
});
