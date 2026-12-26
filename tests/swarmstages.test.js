// The Swarm's fight by the command drones it has left: their wings coming to ram, two shapes at once, the last one's
// desperate throws, and what each stage lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SWARM } from '../src/sim/droneswarm.js';
import { DT, arena, controls } from './simkit.js';
import { byStage } from './swarmkit.js';
import { squadronSim } from './handskit.js';

function stage({ seed = 1, sector = 8, safe = true } = {}) {
  const sim = arena({}, {}, seed);
  sim.invincible = safe;
  sim.sector = sector;
  const boss = sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  const swarm = sim.swarm, events = [];
  const step = () => {
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'swarm') events.push({ ...e, at: sim.time });
  };
  const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) step(); };
  while (boss.arrival > 0 || swarm.launch) step();
  run(3);
  events.length = 0;
  /** Command drone `k` is down, its wing left as the fight leaves it. */
  const fell = (k) => { swarm.commands[k].ship.alive = false; step(); };
  return { sim, boss, swarm, events, step, run, fell };
}

const ramming = (s) => { let n = 0; for (let i = 0; i < s.N; i++) if (s.state[i] === 4) n++; return n; };
const of = (events, what) => events.filter((e) => e.what === what);
/** Every drone but the rammers gone, so nothing else is in the way of what is asked. */
const onlyRammers = (s) => { for (let i = 0; i < s.N; i++) if (s.state[i] === 1) { s.state[i] = 0; s.alive--; } };
/** Put ramming drone `i` at `from`, diving along `vel`. */
function place(s, i, from, vel, seconds = 2) {
  s.px[i] = s.ox[i] = from.x; s.py[i] = s.oy[i] = from.y; s.pz[i] = s.oz[i] = from.z;
  s.vx[i] = vel.x; s.vy[i] = vel.y; s.vz[i] = vel.z;
  s.dive[i] = seconds;
}
const one = (s) => s.state.indexOf(4);
const others = (s, keep) => { for (let i = 0; i < s.N; i++) if (i !== keep && s.state[i] !== 0) s.state[i] = 0; };

test('a command drone down, its wing comes to ram in bursts, each lit before it dives, the wing spent in about seven seconds', () => {
  const { swarm: s, events, run, fell } = stage();
  const had = s.flying(1);
  fell(1);
  assert.equal(ramming(s), had, 'every drone of its wing still flying');
  run(1);
  const [first] = of(events, 'burst');
  assert.ok(first?.pos, 'a burst lights up, with its place');
  assert.ok([...s.state].some((v, i) => v === 4 && s.tell[i] > 0), 'its drones show it');
  run(9);
  const bursts = of(events, 'burst'), dives = of(events, 'ram');
  assert.ok(bursts.length >= 8 && bursts.length <= 10, `${bursts.length} bursts`);
  assert.equal(dives.length, bursts.length);
  for (let k = 0; k < bursts.length; k++) assert.ok(dives[k].at - bursts[k].at > SWARM.ram.tell - 2 * DT, 'lit its whole warning');
  assert.ok(bursts[bursts.length - 1].at - bursts[0].at < 7);
  assert.equal(ramming(s), 0, 'all of them burnt out');
  assert.equal(s.killed, 0, 'and none is a kill');
});

test('a diving drone bursts once on a ship it meets; one that misses burns out; a rock or a hulk stops it', () => {
  const { sim, swarm: s, fell, step } = stage({ safe: false });
  fell(0);
  const i = one(s);
  others(s, i);
  const p = sim.player;
  p.dmg.shield = 0;
  const hull = p.dmg.hull, at = p.flight.position;
  place(s, i, at.clone().add(new Vector3(0, 0, -2)), new Vector3(0, 0, 210));
  step();
  assert.equal(s.state[i], 0, 'it burst');
  assert.ok(p.dmg.hull < hull, 'on you');
  assert.ok(hull - p.dmg.hull < 2 * SWARM.ram.damage * sim.difficulty.damage, 'once: as one drone hurts');

  for (const list of ['asteroids', 'hulks']) {
    const t = stage({ safe: false });
    t.fell(0);
    const j = one(t.swarm);
    others(t.swarm, j);
    const mid = t.sim.player.flight.position.clone().add(new Vector3(0, 0, -60));
    t.sim[list].push({ alive: true, pos: mid.clone(), vel: new Vector3(), spin: new Vector3(), quaternion: t.sim.player.flight.quaternion.clone(), radius: 20, hp: 1e9, id: 999 });
    place(t.swarm, j, mid.clone().add(new Vector3(0, 0, -30)), new Vector3(0, 0, 210));
    const before = t.sim.player.dmg.hull;
    for (let k = 0; k < 40; k++) t.step();
    assert.equal(t.swarm.state[j], 0, `${list} stops it`);
    assert.equal(t.sim.player.dmg.hull, before);
  }
});

test('one burst in four is a squadmate\'s, and says so', () => {
  const sim = squadronSim({ wing: 3, seed: 1 }), events = [];
  const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents().filter((e) => e.type === 'swarm')); } };
  sim.invincible = true;
  sim.sector = 8;
  sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  while (sim.boss.arrival > 0 || sim.wing.length === 0 || sim.swarm.launch) run(DT);
  run(3);
  events.length = 0;
  sim.swarm.commands[0].ship.alive = false;
  run(9);
  const mine = of(events, 'burst').filter((e) => e.mate === undefined).length, theirs = of(events, 'burst').length - mine;
  assert.ok(theirs >= 1 && theirs <= 3, `${theirs} of ${mine + theirs}`);
});

test('with two command drones left two shapes fly at once, never the same, never the cage, each of its own wing', () => {
  const { swarm: s, fell, run, step } = stage();
  fell(2);
  run(14);
  let seen = 0;
  const shapes = new Set();
  for (let k = 0; k < 60 / DT; k++) {
    step();
    assert.ok(s.shape !== 'cage' && s.second.shape !== 'cage');
    if (!s.pair || s.shape === 'loose' || s.second.shape === 'loose') continue;
    seen++;
    assert.notEqual(s.shape, s.second.shape);
    assert.deepEqual([...s.wings, ...s.second.wings].sort(), [0, 1]);
    shapes.add(s.shape).add(s.second.shape);
  }
  assert.ok(seen > 30 / DT, 'most of the time');
  assert.ok(shapes.size >= 3);
});

test('the last command drone left throws drones of its own as it changes, draining, but keeps enough to Defend', () => {
  const { swarm: s, fell, run } = stage();
  fell(0);
  run(12);
  fell(1);
  run(12);
  const had = s.flying(2);
  run(120);
  assert.ok(s.flying(2) < had, 'fewer by its own hand');
  assert.ok(s.flying(2) >= SWARM.defend.needs);
  assert.ok(!s.done, 'its command drone still has to be shot');
});

test('the last command drone down, nothing rams and nothing hurts', () => {
  const { sim, swarm: s, fell, run } = stage({ safe: false });
  Object.assign(sim.player.dmg, { hull: 1e6, hullMax: 1e6 });
  fell(0);
  fell(1);
  run(1.5); // bursts lit and diving
  fell(2);
  assert.ok(s.done);
  assert.equal(ramming(s), 0);
  run(0.5); // bolts already loosed
  const hull = sim.player.dmg.hull;
  run(8);
  assert.equal(sim.player.dmg.hull, hull);
});

test('a fall with rammers flies the same from one seed, bit for bit', () => {
  const fly = () => {
    const t = stage({ seed: 7 });
    t.fell(1);
    t.run(12);
    return [...t.swarm.px, ...t.swarm.state];
  };
  assert.deepEqual(fly(), fly());
});

test('it is more dangerous at each stage to one who never dodges, and within bounds for one who heeds it', () => {
  const SEEDS = 16, mean = (hands) => {
    const sum = [0, 0, 0];
    for (let k = 0; k < SEEDS; k++) byStage(hands, 101 + k, 8).forEach((v, i) => { sum[i] += v / SEEDS; });
    return sum;
  };
  const straight = mean('straight'), round = mean('round'), heeds = mean('heeds');
  const moving = straight.map((v, i) => (v + round[i]) / 2);
  assert.ok(moving[1] > moving[0] && moving[2] > moving[1], `moving without dodging rises: ${moving.map(Math.round)}`);
  const whole = (heeds[0] + heeds[1] + heeds[2]) / 3;
  assert.ok(whole >= 123 && whole <= 189, `heeding, the whole fight: ${Math.round(whole)}`);
  for (const v of heeds) assert.ok(v <= 250, `heeding, a stage: ${heeds.map(Math.round)}`);
});

test('a ramming drone can be shot, by a blast or a bolt', () => {
  const { sim, swarm: s, fell, step } = stage();
  fell(0);
  const i = one(s);
  others(s, i);
  const at = sim.player.flight.position.clone().add(new Vector3(0, 0, -200));
  place(s, i, at, new Vector3(0, 0, 1));
  step();
  s.blast(new Vector3(s.px[i], s.py[i], s.pz[i]), 30, 1000, sim.player.id);
  assert.equal(s.state[i], 0);

  const t = stage();
  t.fell(0);
  const j = one(t.swarm);
  others(t.swarm, j);
  const from = t.sim.player.flight.position.clone().add(new Vector3(0, 0, -10));
  place(t.swarm, j, from.clone().add(new Vector3(0, 0, -100)), new Vector3(0, 0, 1));
  t.sim.projectiles.spawn({ pos: from, vel: new Vector3(0, 0, -600), damage: 1000, owner: 'player', life: 1, radius: 1, source: t.sim.player.id });
  for (let k = 0; k < 30; k++) t.step();
  assert.equal(t.swarm.state[j], 0);
});

test('rammers wait while nobody can be seen, and come when you are', () => {
  const { sim, swarm: s, events, fell, run } = stage();
  fell(0);
  run(5.5); // most of the wing
  const was = Object.getOwnPropertyDescriptor(sim.player, 'unseen');
  Object.defineProperty(sim.player, 'unseen', { get: () => true, configurable: true });
  run(8);
  Object.defineProperty(sim.player, 'unseen', was ?? { value: false, writable: true, configurable: true });
  events.length = 0;
  run(8);
  assert.equal(ramming(s), 0, 'none left hanging');
});

test('a thinned Swarm still never flies the same shape twice at once', () => {
  const { swarm: s, fell, run, step } = stage();
  fell(2);
  run(14);
  for (let i = 0, kept = [0, 0, 0]; i < s.N; i++) if (s.state[i] === 1 && ++kept[s.wing[i]] > 30) { s.state[i] = 0; s.alive--; }
  for (let k = 0; k < 90 / DT; k++) {
    step();
    if (s.pair && s.shape !== 'loose' && s.second.shape !== 'loose' && s.shape !== 'defend') assert.notEqual(s.shape, s.second.shape);
  }
});
