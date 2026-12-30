// The Swarm's fight by the command drones it has left: their wings coming to ram, two shapes at once, the last one's
// desperate throws, and what each stage lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { warned } from '../src/sim/bossquarry.js';
import { SWARM } from '../src/sim/droneswarm.js';
import { DT, arena, controls } from './simkit.js';
import { byStage } from './swarmkit.js';
import { squadronSim } from './handskit.js';

function stage({ seed = 1, sector = 8, safe = true } = {}) {
  const sim = arena({}, {}, seed);
  sim.invincible = safe;
  sim.sector = sector;
  sim.swarmWay = 'three';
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

test('a command drone down, a few of its wing come to ram in bursts, each lit before it dives, and the rest go over to the others', () => {
  const { swarm: s, events, run, fell } = stage();
  const had = s.flying(1), others = s.flying(0) + s.flying(2), few = Math.floor(had * SWARM.ram.few);
  fell(1);
  assert.ok(Math.abs(ramming(s) - few) <= 1, `${ramming(s)} of ${had}`);
  assert.equal(s.flying(0) + s.flying(2), others + had - ramming(s));
  const comes = ramming(s);
  onlyRammers(s); // the others may meet you as they regroup
  run(1);
  const [first] = of(events, 'burst');
  assert.ok(first?.pos, 'a burst lights up, with its place');
  assert.ok([...s.state].some((v, i) => v === 4 && s.tell[i] > 0), 'its drones show it');
  run(9);
  const bursts = of(events, 'burst'), dives = of(events, 'ram');
  assert.equal(bursts.length, Math.ceil(comes / SWARM.ram.size));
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

  for (const list of ['asteroids', 'hulks', 'greatPieces', 'bodies']) { // a rock, a hulk, a piece of the rogues' space, a planet
    const t = stage({ safe: false });
    t.fell(0);
    const j = one(t.swarm);
    others(t.swarm, j);
    const mid = t.sim.player.flight.position.clone().add(new Vector3(0, 0, -160));
    t.sim[list].push({ alive: true, pos: mid.clone(), vel: new Vector3(), spin: new Vector3(), quaternion: t.sim.player.flight.quaternion.clone(), radius: 20, hp: 1e9, id: 999, type: 'rocky', ...(list === 'greatPieces' && { reach: 20, spheres: [{ pos: mid.clone(), radius: 20 }] }) });
    place(t.swarm, j, mid.clone().add(new Vector3(0, 0, -300)), new Vector3());
    t.run(0.5); // it has stood there a while: the drones know it, and slide round it
    place(t.swarm, j, mid.clone().add(new Vector3(0, 0, -60)), new Vector3(0, 0, 210), 3);
    const before = t.sim.player.dmg.hull;
    for (let k = 0; k < 30; k++) t.step(); // it would burn out by itself after 48
    assert.equal(t.swarm.state[j], 0, `${list} stops it`);
    assert.equal(t.sim.player.dmg.hull, before);
  }
});

test('a diving drone holds the line it took, whatever its mark does', () => {
  const { sim, swarm: s, fell, step } = stage();
  fell(0);
  while (![...s.dive].some((v) => v > 0)) step();
  const i = s.dive.findIndex((v) => v > 0), line = [s.vx[i], s.vy[i], s.vz[i]];
  sim.player.flight.position.x += 200;
  for (let k = 0; k < 20; k++) step();
  assert.deepEqual([s.vx[i], s.vy[i], s.vz[i]], line);
});

test('no gun lights that has no time to fire before its shape is over', () => {
  for (const shape of ['wall', 'guns', 'cage']) {
    const { swarm: s, events, step } = stage();
    s.begin(shape);
    let t = 0;
    for (; s.shape === shape && t < 20; t += DT) step();
    const tells = { light: 0.5, lights: SWARM.wall.tell }, lit = events.filter((e) => e.what in tells), over = events.filter((e) => e.what === 'change').at(-1).at;
    assert.ok(lit.length > 0, shape);
    for (const e of lit) assert.ok(over - e.at > tells[e.what] - 3 * DT, `${shape}: lit ${(over - e.at).toFixed(2)} s before its end`);
  }
});

test('a second bombing run dives as the first did', () => {
  const { swarm: s, events, step } = stage();
  for (let k = 0; k < 2; k++) {
    events.length = 0;
    s.begin('run');
    for (let t = 0; s.shape === 'run' && t < 20; t += DT) step();
    assert.equal(of(events, 'dive').length, 3, `run ${k + 1}`);
    assert.ok(of(events, 'drop').length > 0);
  }
});

test('its own drones thrown at a change light at once, no old wait still running', () => {
  const { swarm: s, events, fell, run, step } = stage();
  fell(0);
  run(12);
  fell(1);
  run(12);
  for (let t = 0; ramming(s) > 0 && t < 20; t += DT) step(); // none left to come
  events.length = 0;
  s.begin();
  step();
  assert.equal(of(events, 'burst').length, 1);
});

test('its command drones fall in any order, and with its drones all shot first', () => {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const order of [...orders, null]) {
    const { sim, boss, swarm: s, step, run } = stage();
    if (!order) {
      for (let k = 0; k < 400 && s.alive > 0; k++) {
        const i = s.nearestDrone(sim.player.flight.position);
        s.blast(new Vector3(s.px[i], s.py[i], s.pz[i]), 30, 1000, sim.player.id);
      }
      assert.equal(s.alive, 0);
      run(3);
      assert.ok(s.commands.every((c) => c.bare && c.lit > 0), 'nothing left to hide them');
    }
    for (const k of order ?? [0, 1, 2]) {
      const { ship } = s.commands[k];
      for (let n = 0; n < 60 / DT && ship.alive; n++) {
        const from = ship.flight.position.clone().add(new Vector3(0, ship.radius + 4, 0));
        sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -500, 0), damage: 40, owner: 'player', life: 1, radius: 3, source: sim.player.id });
        step();
      }
      assert.ok(!ship.alive, `${order}: ${k}`);
    }
    assert.ok(s.done && !boss.alive, `${order}`);
  }
});

test('one burst in four is a squadmate\'s, and says so', () => {
  const sim = squadronSim({ wing: 3, seed: 1 }), events = [];
  const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents().filter((e) => e.type === 'swarm')); } };
  sim.invincible = true;
  sim.sector = 8;
  sim.swarmWay = 'three';
  sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  while (sim.boss.arrival > 0 || sim.wing.length === 0 || sim.swarm.launch) run(DT);
  run(3);
  events.length = 0;
  sim.swarm.commands[0].ship.alive = false;
  run(9);
  const mine = of(events, 'burst').filter((e) => e.mate === undefined).length, theirs = of(events, 'burst').length - mine;
  assert.ok(theirs >= 1 && theirs <= 3, `${theirs} of ${mine + theirs}`);
});

test('a wingman warned of a burst stays warned while it comes, whomever the next bursts are for', () => {
  const sim = squadronSim({ wing: 3, seed: 1 });
  sim.invincible = true;
  sim.sector = 8;
  sim.swarmWay = 'three';
  sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  const step = () => { sim.step(DT, controls(sim)); return sim.drainEvents().filter((e) => e.type === 'swarm'); };
  while (sim.boss.arrival > 0 || sim.wing.length === 0 || sim.swarm.launch) step();
  sim.swarm.commands[0].ship.alive = false;
  const on = new Map(), met = new Set(); // whose burst is coming, till when
  let mine = 0;
  for (let t = 0; t < 9; t += DT) {
    for (const [name, m] of Object.entries(sim.boss.ai.marks ?? {})) if (name === 'ram') m.wing = met.size < 2 ? true : null; // two running for the wing, of two wingmen
    for (const w of sim.wing) if (on.has(w.id) && met.size < 2) w.hidden = true; // the second is another's
    for (const e of step()) {
      if (e.what !== 'burst') continue;
      if (e.mate === undefined) mine++;
      else { on.set(e.mate, sim.time + SWARM.ram.tell + SWARM.ram.life - 2 * DT); met.add(e.mate); }
    }
    for (const [id, until] of on) {
      const w = sim.wing.find((x) => x.id === id);
      if (w?.alive && sim.time < until) assert.ok(warned(sim.swarm.commands[1].ship, w, sim.time) || warned(sim.boss, w, sim.time), 'still warned');
    }
  }
  assert.ok(met.size >= 2 && mine >= 1, `${met.size} wingmen, ${mine} yours`);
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

/** The most a minute any phase of the pool's other bosses lands on each pilot at sector 8 (`swarmfight.mjs minute --boss …`, 32 seeds): the old Leviathan's, the old Leviathan's and the Arsenal's. */
const DEADLIEST = { still: 1942, straight: 1603, round: 2043 };

test('it is more dangerous at each stage to one who never dodges, never more than the deadliest other boss, and within bounds for one who heeds it', () => {
  const SEEDS = 16, mean = (hands) => {
    const sum = [0, 0, 0];
    for (let k = 0; k < SEEDS; k++) byStage(hands, 101 + k, 8).forEach((v, i) => { sum[i] += v / SEEDS; });
    return sum;
  };
  const still = mean('still'), straight = mean('straight'), round = mean('round'), heeds = mean('heeds');
  for (const [name, by] of Object.entries({ still, straight, round })) for (const v of by) assert.ok(v <= DEADLIEST[name], `${name}: ${by.map(Math.round)}`);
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
  sim.player.modules = [{ id: 'cloak', active: 1e9, cooldown: 0, level: 1 }];
  run(8);
  assert.ok(sim.player.unseen);
  sim.player.modules = [];
  events.length = 0;
  run(8);
  assert.equal(ramming(s), 0, 'none left hanging');
});

test('a wing never flies again what it flew last, while it has drones for another: past a Defend, and past another wing\'s fall', () => {
  let picks = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { swarm: s, fell, step, run } = stage({ seed }), was = [null, null, null], called = [-1, -1, -1];
    const watch = (seconds) => {
      for (let t = 0; t < seconds; t += DT) {
        step();
        for (const { w, ship } of s.commands) {
          const F = s.formOf[w];
          if (!ship.alive || F.shape === 'loose' || F.shape === 'defend' || F.called === called[w]) continue;
          called[w] = F.called;
          if (s.flying(w) >= SWARM.wallNeeds) {
            assert.notEqual(F.shape, was[w], `seed ${seed}, wing ${w}`);
            picks++;
          }
          was[w] = F.shape;
        }
      }
    };
    watch(30);
    fell(2);
    for (let k = 0; k < 4; k++) {
      watch(15);
      s.begin('defend', s.commands[k % 2]);
    }
    watch(15);
    fell(seed % 2);
    watch(20);
    run(1);
  }
  assert.ok(picks > 60, `${picks}`);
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
