// The Swarm's formation, tears, chains, wall, guns, Defend and what it flies next (docs/superpowers/specs/2026-12-24-swarm-design.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { markable } from '../src/sim/ai.js';
import { warned } from '../src/sim/bossquarry.js';
import { SWARM, droneCount } from '../src/sim/droneswarm.js';
import { DT, arena, controls } from './simkit.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { stageShow } from '../src/sim/show.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';

/** A Swarm 450 ahead, arrived: `{ sim, boss, swarm, bodies, step, run }`; `safe`: nothing hurts you. */
function stage({ seed = 1, sector = 8, safe = true } = {}) {
  const sim = arena({}, {}, seed);
  sim.invincible = safe;
  sim.sector = sector;
  const boss = sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  const swarm = sim.swarm;
  const step = () => sim.step(DT, controls(sim));
  const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) step(); };
  while (boss.arrival > 0) step();
  return { sim, boss, swarm, bodies: boss.split.bodies, step, run };
}

const flying = (s) => { let n = 0; for (let i = 0; i < s.N; i++) if (s.state[i] === 1) n++; return n; };
const enemyBolts = (sim) => { let n = 0; sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') n++; }); return n; };
/** Step until the swarm holds `shape`. */
function hold(t, shape) {
  const { swarm, step } = t;
  swarm.begin(shape);
  while (swarm.act !== 'hold') step();
}

test('it has its drones by the sector and three command drones, one ship each and no ship of its own', () => {
  assert.deepEqual([droneCount(5), droneCount(8), droneCount(12), droneCount(20)], [180, 225, 270, 270]);
  const { sim, swarm, bodies } = stage();
  assert.equal(swarm.N, 225);
  assert.equal(flying(swarm), 225);
  assert.deepEqual(sim.enemies, bodies);
  assert.equal(bodies.length, 3);
  assert.ok(bodies.every((b) => b.role === 'commanddrone'));
});

test('the same seed flies the same fight, bit for bit', () => {
  const fly = () => {
    const t = stage({ seed: 5, safe: false });
    t.run(30);
    return JSON.stringify([Array.from(t.swarm.px), Array.from(t.swarm.vz), t.swarm.shape, t.swarm.shots, t.sim.player.dmg.hull]);
  };
  assert.equal(fly(), fly());
});

for (const [shape, tell] of [['wall', SWARM.wall.tell], ['guns', SWARM.guns.tell]]) {
  test(`the ${shape} shows before it fires: a drone's gun is lit its whole warning before its bolt`, () => {
    const t = stage();
    const { swarm, step, sim } = t;
    swarm.begin(shape);
    let lit = null, first = null;
    for (let time = 0; time < 12 && first === null; time += DT) {
      step();
      if (lit === null && swarm.tell.some((v) => v > 0)) lit = time;
      if (enemyBolts(sim) > 0) first = time;
    }
    assert.ok(first !== null, 'it fires');
    assert.ok(first - lit >= tell - 3 * DT, `lit ${(first - lit).toFixed(2)} s before`);
  });
}

test('a ship in front of a hole in the wall takes no bolt of it', () => {
  const landed = (hole) => {
    const t = stage({ safe: false });
    hold(t, 'wall');
    const { swarm, sim, step } = t;
    const p = sim.player, { at, right, up } = swarm;
    if (hole) { // tear out every drone within 20 of the line through you
      for (let i = 0; i < swarm.N; i++) {
        const d = new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]).sub(p.flight.position);
        if (Math.hypot(d.dot(right), d.dot(up)) < 20) swarm.blast(new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]), 1, 1e9, -1);
      }
    }
    const before = p.dmg.hull + p.dmg.shield;
    for (let k = 0; k < 4 / DT; k++) {
      p.flight.velocity.set(0, 0, 0);
      step();
    }
    return { lost: before - p.dmg.hull - p.dmg.shield, at };
  };
  assert.ok(landed(false).lost > 0, 'held still in front of a whole wall, it lands');
  assert.equal(landed(true).lost, 0);
});

test('a hit tears no more than nine drones and a blast breaks no more than twenty-two, however hard', () => {
  const t = stage();
  hold(t, 'wall');
  const { swarm, sim } = t;
  const i = 0, at = new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]);
  let n = flying(swarm);
  swarm.blast(at, 500, 1e9, -1);
  assert.equal(n - flying(swarm), SWARM.blastMost);
  n = flying(swarm);
  const j = swarm.nearestDrone(at), to = new Vector3(swarm.px[j], swarm.py[j], swarm.pz[j]);
  sim.projectiles.spawn({ pos: to.clone().add(new Vector3(0, 0, 4)), vel: new Vector3(0, 0, -600), damage: 1e9, owner: 'player', life: 1, radius: 0.5, damageKind: 'kinetic', source: sim.player.id });
  t.step();
  const torn = n - flying(swarm);
  assert.ok(torn >= 1 && torn <= SWARM.most, `${torn}`);
});

test('each command drone calls the rest round it once, at half its hull', () => {
  const t = stage();
  const { swarm, bodies, run } = t;
  run(2);
  const [a] = bodies;
  a.dmg.hull = a.dmg.hullMax / 2 - 1;
  a.phase = 2;
  t.step();
  assert.deepEqual([swarm.shape, swarm.guarded.ship], ['defend', a]);
  run(12);
  assert.notEqual(swarm.shape, 'defend');
  for (let k = 0; k < 4; k++) {
    run(4);
    assert.notEqual(swarm.shape, 'defend', 'once only');
  }
});

test("a fallen command drone's drones do no more harm, the bar only falls, and nothing is left after the last", () => {
  const t = stage({ safe: false });
  const { swarm, sim, bodies, run, step } = t;
  let bar = swarm.bar();
  assert.equal(bar, 1);
  const fell = () => { const now = swarm.bar(); assert.ok(now <= bar + 1e-9, `${now} > ${bar}`); bar = now; };
  const down = (b) => { // it hardens and seals at half: so many hits, its seal and heat taken off between
    for (let k = 0; k < 60 && b.alive; k++) {
      Object.assign(b.dmg.staying, { seal: 0, heat: 0 });
      sim.projectiles.spawn({ pos: b.flight.position.clone().add(new Vector3(0, 0, 10)), vel: new Vector3(0, 0, -900), damage: 1e9, owner: 'player', life: 1, radius: 1, damageKind: 'kinetic', source: sim.player.id, pierce: 100 });
      step();
      fell();
    }
    assert.ok(!b.alive);
  };
  run(2);
  for (const [w, b] of bodies.entries()) {
    down(b);
    step();
    assert.equal(swarm.flying(w), 0, 'its drones lose their orders');
    fell();
    for (let k = 0; k < 3; k++) { run(1); fell(); }
  }
  assert.equal(sim.boss, null);
  assert.ok(swarm.done);
  const hull = sim.player.dmg.hull, shots = swarm.shots;
  for (let i = 0; i < swarm.N; i++) {
    if (swarm.state[i] !== 2) continue;
    sim.player.flight.position.set(swarm.px[i], swarm.py[i], swarm.pz[i]); // fly into one that drifts
    break;
  }
  step();
  assert.equal(sim.player.dmg.hull, hull);
  run(8);
  assert.equal(swarm.shots, shots);
  assert.equal(sim.swarm, null, 'nothing is left of it');
});

test('a command drone is marked only while it is lit, and a shot hurts it dark', () => {
  const t = stage();
  const { swarm, bodies, run } = t;
  swarm.begin('wall');
  run(1);
  assert.ok(bodies.every(markable), 'lit as they change');
  run(4);
  const dark = bodies.filter((b) => b.hidden);
  assert.ok(dark.length > 0, 'dark in their wings');
  const [b] = dark;
  assert.ok(!markable(b));
  const hull = b.dmg.hull;
  t.sim.projectiles.spawn({ pos: b.flight.position.clone().add(new Vector3(0, 0, 8)), vel: new Vector3(0, 0, -900), damage: 20, owner: 'player', life: 1, radius: 1, source: t.sim.player.id, pierce: 50 });
  t.step();
  assert.ok(b.dmg.hull < hull, 'hurt all the same');
});

test('an EMP sets the drones in reach loose: no fire', () => {
  const t = stage();
  hold(t, 'guns');
  const { swarm, sim, run } = t;
  run(1);
  swarm.stun(swarm.bound, 1000);
  const before = swarm.shots;
  run(2.5);
  assert.equal(swarm.shots, before);
  assert.ok(sim.boss);
});

test('your swarm pod paints drones with no ship to paint, one dart each', () => {
  const t = stage();
  const { swarm, sim } = t;
  const painted = [];
  for (let k = 0; k < 3; k++) painted.push(swarm.paintable(sim.player.flight.position, new Vector3(0, 0, -1), 60, painted)[0]);
  assert.equal(new Set(painted).size, 3);
  assert.ok(painted.every((m) => m.alive && m.drone >= 0));
});

test('it never flies the same shape twice running', () => {
  const t = stage({ sector: 5 });
  const { sim, step } = t;
  const seen = [];
  for (let k = 0; k < 90 / DT; k++) {
    step();
    for (const e of sim.drainEvents()) if (e.type === 'swarm' && e.what === 'change') seen.push(e.shape);
  }
  assert.ok(seen.length >= 6, `${seen}`);
  for (let k = 1; k < seen.length; k++) assert.notEqual(seen[k], seen[k - 1]);
});

test('a drone knocked loose while its stretch lights does not fire unwarned when it rights itself', () => {
  for (const at of [0.5, 0.7, 0.85]) {
    const t = stage();
    const { swarm, step, sim } = t;
    hold(t, 'wall');
    while (!swarm.tell.some((v) => v > 0)) step();
    for (let time = 0; time < at; time += DT) step();
    for (let i = 0; i < swarm.N; i++) if (swarm.state[i] === 1) swarm.thrown[i] = 0.1; // all knocked, back at once
    const shots = swarm.shots;
    for (let time = 0; time < SWARM.wall.tell - at + 0.3; time += DT) step();
    assert.equal(swarm.shots, shots, `knocked ${at} s into the warning`);
    assert.ok(sim.boss);
  }
});

test('it holds its fire on a cloaked ship, the wall too', () => {
  const t = stage();
  const { swarm, sim, step } = t;
  hold(t, 'wall');
  sim.player.modules = [{ id: 'cloak', active: 1e9, cooldown: 0, level: 1 }];
  step();
  assert.ok(sim.player.unseen);
  const shots = swarm.shots;
  for (let time = 0; time < 5; time += DT) step();
  assert.ok(sim.player.unseen);
  assert.equal(swarm.shots, shots);
});

/** Drones down by one bolt of a `spec`'d weapon into a standing wall. */
function bolt(spec) {
  const t = stage();
  hold(t, 'wall');
  const { swarm, sim } = t;
  const j = swarm.nearestDrone(sim.player.flight.position), to = new Vector3(swarm.px[j], swarm.py[j], swarm.pz[j]);
  const n = flying(swarm);
  sim.projectiles.spawn({ pos: to.clone().add(new Vector3(0, 0, 4)), vel: new Vector3(0, 0, -600), owner: 'player', life: 1, radius: 0.5, source: sim.player.id, ...spec });
  t.step();
  return n - flying(swarm);
}

test("an arc's leaps take one drone each, however hard it hits", () => {
  const straight = bolt({ damage: 1e9 }), arced = bolt({ damage: 1e9, leaps: 4, leap: 160, falloff: 0.75 });
  assert.ok(arced > straight && arced <= straight + 4, `${arced} against ${straight}`);
});

test('the Lance cuts a clean tunnel through the wall and throws the drones beside it', () => {
  const t = stage();
  hold(t, 'wall');
  const { swarm, sim } = t;
  const from = sim.player.flight.position.clone(), j = swarm.nearestDrone(from);
  const to = new Vector3(swarm.px[j], swarm.py[j], swarm.pz[j]).sub(from).setLength(1200).add(from);
  const n = flying(swarm);
  swarm.thrown.fill(0);
  swarm.beam(from, to, 660, sim.player.id);
  assert.ok(n - flying(swarm) >= 4, `${n - flying(swarm)} down`);
  assert.ok(swarm.thrown.some((v, i) => v > 0 && swarm.state[i] === 1));
});

test('a mine at rest among the drones goes off', () => {
  const t = stage();
  hold(t, 'wall');
  const { swarm, sim } = t;
  const n = flying(swarm);
  sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(swarm.px[0], swarm.py[0], swarm.pz[0]), vel: new Vector3(), damage: 1e9, blast: 40, fuse: 8, arm: 0, life: 5, owner: 'player' });
  t.step();
  t.step();
  assert.ok(n - flying(swarm) > 1);
});

test("your spore pods' clouds eat the drones in them", () => {
  const t = stage();
  hold(t, 'wall');
  const { swarm } = t;
  const n = flying(swarm);
  swarm.spores({ touching: (pos) => (pos.x > swarm.bound.x ? { damage: 1e9 } : null) }, DT, -1);
  assert.ok(flying(swarm) < n && flying(swarm) > 0);
});

test('a wingman sees an attack of its for them, though the boss is not itself among the ships', () => {
  const t = stage();
  const { boss, bodies } = t;
  const mate = { flight: { position: new Vector3() } };
  t.run(2);
  boss.ai.marks = { shape: { on: mate, held: true } };
  assert.ok(bodies.every((b) => warned(b, mate, t.sim.time)));
});

test('its drones and command drones are kept out of a planet', () => {
  const t = stage();
  const { swarm, sim, run, bodies } = t;
  run(3);
  const planet = { pos: swarm.bound.clone(), radius: 90 };
  sim.bodies.push(planet);
  run(1);
  let inside = 0;
  for (let i = 0; i < swarm.N; i++) if (swarm.state[i] && planet.pos.distanceTo(new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i])) < planet.radius) inside++;
  assert.equal(inside, 0);
  for (const b of bodies) assert.ok(b.flight.position.distanceTo(planet.pos) >= planet.radius);
});

test("the Encounters page stages it with three, two and one command drones, and its guns fire in each", () => {
  for (const phase of [1, 2, 3]) {
    const show = stageShow({ id: 'droneswarm', variant: encounterVariants('droneswarm', {})[0], phase, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    const { sim } = show;
    assert.equal(show.staged.ships.length, 4 - phase);
    assert.equal(sim.boss.phase, phase);
    assert.equal(flying(sim.swarm), ((4 - phase) * sim.swarm.N) / 3);
    for (let i = 0; i < 20 / DT && sim.swarm.shots === 0; i++) show.step(DT);
    assert.ok(sim.swarm.shots > 0, `phase ${phase}: no fire in 20 s`);
  }
});
