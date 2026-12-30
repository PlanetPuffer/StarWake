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
import { createSecondary } from '../src/sim/weapons.js';
import { squadronSim } from './handskit.js';
import { LAUNCH } from '../src/sim/launchship.js';

/** A Swarm 450 ahead, every drone out and its launch ship about to go (`launching`: just arrived, its racks full): `{ sim, boss, swarm, bodies, step, run }`; `safe`: nothing hurts you. */
function stage({ seed = 1, sector = 8, safe = true, launching = false } = {}) {
  const sim = arena({}, {}, seed);
  sim.invincible = safe;
  sim.sector = sector;
  sim.swarmWay = 'surprise';
  const boss = sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  const swarm = sim.swarm;
  const step = () => sim.step(DT, controls(sim));
  const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) step(); };
  while (boss.arrival > 0 || (!launching && swarm.launch.t < LAUNCH.gone - 2 * DT)) step();
  return { sim, boss, swarm, bodies: boss.split.bodies, step, run };
}

/** Your shots at command drone `b` till it goes: it hardens and seals at half, so many hits, its seal and heat taken off between. `then` after each step. */
function shoot({ sim, step }, b, then = () => {}) {
  for (let k = 0; k < 60 && b.alive; k++) {
    Object.assign(b.dmg.staying, { seal: 0, heat: 0 });
    sim.projectiles.spawn({ pos: b.flight.position.clone().add(new Vector3(0, 0, 10)), vel: new Vector3(0, 0, -900), damage: 1e9, owner: 'player', life: 1, radius: 1, damageKind: 'kinetic', source: sim.player.id, pierce: 100 });
    step();
    then();
  }
  assert.ok(!b.alive);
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

test('the news of the last fall runs outward, and a drone breaks up only after it', () => {
  const t = stage(), { swarm, bodies } = t;
  t.run(1);
  shoot(t, bodies[1]);
  shoot(t, bodies[2]);
  shoot(t, bodies[0]);
  t.run(14); // the fourth awake, and its ship built
  const c = swarm.fourth, mine = Array.from({ length: swarm.N }, (_, i) => i).filter((i) => swarm.wing[i] === c.w && swarm.state[i] === 1), at = c.pos.clone();
  const far = new Map(mine.map((i) => [i, Math.hypot(swarm.px[i] - at.x, swarm.py[i] - at.y, swarm.pz[i] - at.z)]));
  shoot(t, c.ship);
  t.sim.projectiles.forEachActive((b) => t.sim.projectiles.kill(b)); // no last bolt of yours takes one before its time
  const [near, last] = [mine.reduce((a, b) => (far.get(a) < far.get(b) ? a : b)), mine.reduce((a, b) => (far.get(a) > far.get(b) ? a : b))];
  assert.ok(swarm.news[near] < swarm.news[last]);
  for (let k = 0; k < 16 / DT; k++) { // the farthest hears it some 6 s on, and lasts up to 5 more
    const was = mine.filter((i) => swarm.state[i] === 2);
    t.step();
    for (const i of was) if (swarm.state[i] === 0) assert.ok(swarm.news[i] <= 0, 'its lights were out first');
  }
  assert.ok(mine.every((i) => swarm.state[i] === 0));
});

test("a fallen command drone's drones do no more harm, the bar only falls, and nothing is left after the last", () => {
  const t = stage({ safe: false });
  const { swarm, sim, bodies, run, step } = t;
  let bar = swarm.bar();
  assert.equal(bar, 1);
  const fell = () => { const now = swarm.bar(); assert.ok(now <= bar + 1e-9, `${now} > ${bar}`); bar = now; };
  const down = (b) => shoot(t, b, fell);
  run(2);
  for (const [w, b] of bodies.entries()) { // the fourth too, that joins them at the third's fall
    down(b);
    step();
    assert.equal(swarm.flying(w), 0, 'its drones lose their orders');
    fell();
    for (let k = 0; k < 3; k++) { run(1); fell(); }
  }
  assert.ok(swarm.done);
  assert.equal(sim.boss, null);
  const hull = sim.player.dmg.hull, shots = swarm.shots;
  for (let i = 0; i < swarm.N; i++) {
    if (swarm.state[i] !== 2) continue;
    sim.player.flight.position.set(swarm.px[i], swarm.py[i], swarm.pz[i]); // fly into one that drifts
    break;
  }
  step();
  assert.equal(sim.player.dmg.hull, hull);
  run(14);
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

test("the Encounters page stages it with three, two and one command drones, and its guns fire in each; then as the fourth wakes", () => {
  const last = stageShow({ id: 'droneswarm', variant: encounterVariants('droneswarm', {})[0], phase: 4, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
  for (let n = 0; n < 12 / DT && !last.sim.swarm?.fourth?.ship.alive; n++) last.step(DT);
  assert.ok(last.sim.swarm.fourth.ship.alive);
  for (const phase of [1, 2, 3]) {
    const show = stageShow({ id: 'droneswarm', variant: encounterVariants('droneswarm', {})[0], phase, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    const { sim } = show;
    assert.equal(show.staged.ships.length, 4 - phase);
    assert.equal(sim.boss.phase, phase);
    assert.equal(sim.swarm.alive, ((4 - phase) * sim.swarm.flock) / 3);
    while (sim.swarm.launch) show.step(DT);
    assert.ok(!sim.swarm.state.includes(3) && flying(sim.swarm) === sim.swarm.alive, 'every cell emptied');
    for (let i = 0; i < 20 / DT && sim.swarm.shots === 0; i++) show.step(DT);
    assert.ok(sim.swarm.shots > 0, `phase ${phase}: no fire in 20 s`);
  }
});

// ---- its arrival: the launch ship

test('a launch ship jumps in side-on, empties its racks from bow to stern, lifts its command drones off and is gone in about six seconds', () => {
  const t = stage({ launching: true }), { sim, swarm, bodies, step } = t, { launch } = swarm;
  const nose = new Vector3(0, 0, -1).applyQuaternion(launch.flight.quaternion), toYou = sim.player.flight.position.clone().sub(launch.flight.position).normalize();
  assert.ok(Math.abs(nose.dot(toYou)) < 0.1, 'side-on');
  assert.equal(flying(swarm), 0, 'every drone is in its cell');
  const along = (i) => new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]).sub(launch.flight.position).dot(nose);
  const racked = Array.from({ length: swarm.N }, (_, i) => i).sort((a, b) => along(b) - along(a)), left = new Map(), lifted = [];
  let time = 0;
  while (swarm.launch) {
    for (const i of racked) if (swarm.state[i] === 1 && !left.has(i)) left.set(i, time);
    for (const c of swarm.commands) if (!c.rides && !lifted.includes(c.w)) lifted.push(c.w);
    step();
    time += DT;
    assert.ok(time < 7, 'it never left');
    if (!swarm.launch) break;
    assert.ok(bodies.every((b) => b.hidden), 'no command drone is marked yet');
    assert.equal(enemyBolts(sim), 0);
    assert.ok(swarm.tell.every((v) => v === 0) && swarm.shape === 'arrive', 'nothing attacks until it has gone');
  }
  assert.ok(time + 0.8 > 5 && time + 0.8 < 6.5, `${(time + 0.8).toFixed(1)} s`);
  assert.equal(left.size, swarm.N);
  for (let k = 30; k < racked.length; k += 15) assert.ok(left.get(racked[k]) >= left.get(racked[k - 30]), 'the bow\'s before the stern\'s');
  assert.deepEqual(lifted, [0, 1, 2]);
  assert.ok(bodies.every((b) => b.alive) && swarm.alive === swarm.N);
  t.run(0.1);
  assert.equal(swarm.act, 'form', 'then its first shape');
  assert.notEqual(swarm.shape, 'arrive');
});

test('it says what is to be heard, where and for how long: its launch ship in, each rack, its ship out, and the lights going out', () => {
  const t = stage({ launching: true }), { sim, swarm, bodies, step } = t, heard = [];
  const listen = () => { for (const ev of sim.drainEvents()) if (ev.type === 'swarm' && ev.what !== 'change') heard.push({ ...ev, at: swarm.launch?.t ?? null }); };
  listen();
  const bow = new Vector3(0, 0, -1).applyQuaternion(swarm.launch.flight.quaternion);
  while (swarm.launch) { step(); listen(); }
  assert.deepEqual(heard.map((e) => e.what), ['jumpIn', 'rack', 'rack', 'rack', 'jumpOut']);
  const racks = heard.filter((e) => e.what === 'rack');
  assert.deepEqual(racks.map((e) => e.rack), [0, 1, 2]);
  assert.ok(racks[0].pos.clone().sub(racks[2].pos).dot(bow) > 150, 'from the bow to the stern');
  assert.ok(Math.abs(racks[2].at + racks[2].lasts - LAUNCH.last) < 0.1);
  heard.length = 0;
  for (const b of bodies) {
    shoot(t, b, listen);
    step();
    if (swarm.fourth && b !== swarm.fourth.ship) while (swarm.wakes < SWARM.wake.calm + 1) { step(); listen(); }
  }
  assert.deepEqual(heard.filter((e) => ['lightsOut', 'wakes'].includes(e.what)).map((e) => [e.what, e.last]), [['lightsOut', true], ['wakes', undefined], ['lightsOut', true]], "the third's fall puts them out, the fourth lights them, and its own is the end");
  assert.ok(heard.find((e) => e.what === 'lightsOut').lasts > 0.1 && heard.every((e) => e.pos.distanceTo(sim.player.flight.position) < 1500));
});

test('the launch ship is no enemy: nothing marks or hurts it, and your shots stop on it', () => {
  const t = stage({ launching: true }), { sim, swarm, run } = t, { launch } = swarm;
  assert.ok(!sim.enemies.some((e) => e.id === launch.id || e.flight === launch.flight));
  assert.equal(launch.dmg, undefined);
  run(0.1);
  assert.ok(sim.solidHulls.includes(launch));
  const alive = swarm.alive, bow = new Vector3(0, 0, -190).applyQuaternion(launch.flight.quaternion).add(launch.flight.position), from = bow.clone().add(new Vector3(0, 0, 90));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, 0, -600), damage: 500, owner: 'player', life: 1, radius: 1, source: sim.player.id });
  let end = null;
  for (let k = 0; k < 0.5 / DT; k++) {
    t.step();
    sim.projectiles.forEachActive((b) => { if (b.owner === 'player') end = b.pos.clone(); });
  }
  assert.ok(end.distanceTo(bow) < 40, `it went through, to ${end.distanceTo(bow).toFixed(0)} off`);
  assert.equal(swarm.alive, alive);
  while (swarm.launch) t.step();
  t.step();
  assert.ok(!sim.solidHulls.includes(launch), 'its hull goes with it');
});

test('a drone in its cell is out of reach, and one in the open is not', () => {
  const t = stage({ launching: true }), { swarm, sim } = t, { launch } = swarm;
  const all = () => { swarm.beam(launch.flight.position.clone().add(new Vector3(0, 0, 60)), launch.flight.position.clone().add(new Vector3(0, 0, -60)), 1e6, sim.player.id); swarm.blast(launch.flight.position, 400, 1e6, sim.player.id); };
  all();
  assert.equal(swarm.alive, swarm.N);
  t.run(2.5);
  all();
  assert.ok(swarm.alive < swarm.N, 'those out are met');
  assert.ok(swarm.state.some((v) => v === 3), 'and those within are not');
});

test('a command drone killed as it arrives takes only its own drones, and the ship still leaves', () => {
  const t = stage({ launching: true }), { swarm, bodies, step } = t;
  let bar = swarm.bar();
  t.run(1);
  shoot(t, bodies[2]);
  while (swarm.launch) {
    step();
    assert.ok(swarm.bar() <= bar + 1e-9);
    bar = swarm.bar();
    assert.notEqual(swarm.act === 'hold', true, 'no attack while it is there');
  }
  t.run(6);
  assert.ok(bodies[0].alive && bodies[1].alive);
  assert.equal(swarm.flying(2), 0);
  assert.ok(swarm.flying(0) > 60 && swarm.flying(1) > 60);
  assert.ok(!swarm.state.some((v) => v === 3));
});

test('a command drone down before its rack opens leaves nothing in it to be heard', () => {
  const t = stage({ launching: true }), racks = [];
  shoot(t, t.bodies[2]);
  while (t.swarm.launch) {
    t.step();
    for (const ev of t.sim.drainEvents()) if (ev.type === 'swarm' && ev.what === 'rack') racks.push(ev.rack);
  }
  assert.ok(!racks.includes(2) && racks.includes(1), racks.join());
});

test('the launch ship breaks the rocks it comes down on, as a boss does, and no other', () => {
  const t = stage({ launching: true }), { sim, swarm } = t, [on, off] = sim.asteroids.filter((a) => a.alive && a.hp !== Infinity);
  for (const [a, up] of [[on, 0], [off, 400]]) {
    a.pos.copy(swarm.launch.flight.position).add(new Vector3(0, up, 0));
    a.velocity?.set(0, 0, 0);
    sim.obstacleGrid.insert(a, a.pos, a.radius);
  }
  t.run(0.1);
  assert.ok(!on.alive && off.alive);
});

// ---- the bombing run, the spear and the cage

/** What the player has lost, hull and shield, with a hull that never runs out; `keep`: hold them where they are. */
function bleeding(t) {
  const d = t.sim.player.dmg;
  Object.assign(d, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  return () => 1e6 - d.hull;
}
const missiles = (sim) => { const out = []; sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy' && o.kind === 'missile') out.push(o); }); return out; };

test('the bombing run circles, straightens, and only then lets its missiles go at its mark, to take their time', () => {
  const t = stage();
  const { swarm, step, sim } = t;
  swarm.begin('run');
  let formed = null, dived = null, first = null;
  for (let time = 0; time < 14 && first === null; time += DT) {
    step();
    if (formed === null && swarm.act === 'hold') formed = time;
    if (dived === null && swarm.paths.some((p) => p.dived)) dived = time;
    if (missiles(sim).length) first = time;
  }
  assert.ok(formed >= SWARM.form[0] - DT);
  assert.ok(first - dived >= SWARM.run.lead - 2 * DT, `straight ${(first - dived).toFixed(2)} s first`);
  const [m] = missiles(sim);
  assert.equal(m.target, sim.player);
  assert.ok(m.pos.distanceTo(sim.player.flight.position) / SWARM.run.missile.speed > 1, 'over a second off');
});

/** The share of its flying drones whose guns are lit. */
const alight = (s) => { let n = 0; for (let i = 0; i < s.N; i++) if (s.state[i] === 1 && s.tell[i] > 0) n++; return n / flying(s); };

test('the spear lights for its whole warning, meets a ship that holds still once, and never one that boosts aside', () => {
  const flown = (aside) => {
    const t = stage({ safe: false });
    const lost = bleeding(t), { swarm, sim } = t;
    swarm.begin('spear');
    let struck = null, lit = null;
    for (let time = 0; time < 9 && swarm.shape === 'spear'; time += DT) {
      const to = swarm.right.clone(), before = lost();
      sim.step(DT, controls(sim, aside ? { aimDir: to, throttle: 1, boost: swarm.act === 'hold' } : { throttle: 0 }));
      if (lit === null && swarm.act === 'hold' && alight(swarm) > 0.9) lit = time;
      if (struck === null && lost() - before > SWARM.spear.damage * 0.9) struck = time;
    }
    return { struck, lit };
  };
  const still = flown(false);
  assert.ok(still.struck !== null, 'it meets a ship that holds still');
  assert.ok(still.struck - still.lit >= SWARM.spear.tell, `lit ${(still.struck - still.lit).toFixed(2)} s before`);
  assert.equal(flown(true).struck, null);
});

/** A cage, held: `{ ...stage, lost }`. */
function caged() {
  const t = stage({ safe: false });
  hold(t, 'cage');
  t.run(0.5);
  return { ...t, lost: bleeding(t) };
}

test('the cage is left on every side, and shut it strikes only who is still in it', () => {
  for (const way of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const t = caged();
    t.sim.player.flight.position.copy(t.swarm.at).addScaledVector(new Vector3(...way), t.swarm.radius + 40);
    t.step();
    assert.notEqual(t.swarm.shape, 'cage', `${way}`);
    assert.ok(t.lost() < SWARM.cage.damage / 2);
  }
  const t = caged();
  let worst = 0;
  while (t.swarm.shape === 'cage') {
    t.sim.player.flight.position.copy(t.swarm.at);
    const before = t.lost();
    t.step();
    worst = Math.max(worst, t.lost() - before);
  }
  assert.ok(worst >= SWARM.cage.damage, `${worst}`);
});

test('the cage has a way out that no drone stands in, ahead of your nose', () => {
  const t = caged();
  const { swarm, sim, run } = t;
  run(1);
  const nose = new Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion);
  assert.ok(swarm.gap.angleTo(nose) < 1.6);
  const near = new Vector3();
  let inWay = 0;
  for (let i = 0; i < swarm.N; i++) {
    if (swarm.state[i] !== 1) continue;
    near.set(swarm.px[i], swarm.py[i], swarm.pz[i]).sub(swarm.at);
    if (near.angleTo(swarm.gap) < SWARM.cage.gap * 0.6) inWay++;
  }
  assert.equal(inWay, 0);
});

test('it never cages with few drones or one command drone, nor follows a spear and a cage with each other', () => {
  const seen = [];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const t = stage({ seed });
    for (let k = 0; k < 120 / DT; k++) {
      t.step();
      for (const e of t.sim.drainEvents()) if (e.type === 'swarm' && e.what === 'change') seen.push(`${seed}:${e.shape}`);
    }
  }
  const shapes = seen.map((s) => s.split(':')[1]);
  for (const shape of ['wall', 'guns', 'run', 'spear', 'cage']) assert.ok(shapes.includes(shape), shape);
  for (let k = 1; k < seen.length; k++) {
    const [seed, shape] = seen[k - 1].split(':'), [next, then] = seen[k].split(':');
    if (seed === next) assert.notEqual([shape, then].sort().join(' '), 'cage spear');
  }
  const t = stage();
  t.sim.stageBoss(3);
  for (let k = 0; k < 120 / DT; k++) {
    t.step();
    assert.notEqual(t.swarm.shape, 'cage');
  }
});

/** A Swarm before you and a wing of three: `{ sim, swarm, step }`. */
function winged(seed = 1) {
  const sim = squadronSim({ wing: 3, seed });
  sim.invincible = true;
  sim.sector = 8;
  sim.swarmWay = 'surprise';
  sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -450)), 'droneswarm');
  const step = () => sim.step(DT, controls(sim));
  while (sim.boss.arrival > 0 || sim.wing.length === 0) step();
  return { sim, swarm: sim.swarm, step };
}

test('the bombing run and the spear are at times for a squadmate, who is warned; the cage is only ever yours', () => {
  const { sim, swarm, step } = winged();
  const marked = { run: 0, spear: 0, cage: 0 }, times = 24;
  for (const shape of ['run', 'spear', 'cage']) {
    for (let k = 0; k < times; k++) {
      swarm.begin(shape);
      step();
      if (swarm.mark && swarm.mark !== sim.player) {
        marked[shape]++;
        assert.ok(sim.boss.split.bodies.some((b) => b.alive && warned(b, swarm.mark, sim.time)));
      }
    }
  }
  assert.ok(marked.run > 0 && marked.run < times / 2, `${marked.run}`);
  assert.ok(marked.spear > 0 && marked.spear < times / 2, `${marked.spear}`);
  assert.equal(marked.cage, 0);
});

test("a wingman's swarm pod paints drones", () => {
  const { sim, swarm, step } = winged();
  const [w] = sim.wing;
  w.kit = { secondaries: [createSecondary('swarm', 5, 0)], module: null, shield: null, cool: 0, empNear: 0, empWind: 0, ace: false, glint: 0, novaArmed: false };
  swarm.begin('guns');
  let painted = 0;
  for (let k = 0; k < 20 / DT && painted === 0; k++) {
    const j = swarm.nearestDrone(w.flight.position);
    w.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(swarm.px[j], swarm.py[j], swarm.pz[j]).sub(w.flight.position).normalize());
    step();
    painted = w.kit.secondaries[0].painted?.filter((m) => m.drone !== undefined).length ?? 0;
    sim.ordnance.forEachActive((o) => { if (o.source === w.id && o.target?.drone !== undefined) painted++; });
  }
  assert.ok(painted > 0);
});

test('the diving stream lights before its first missile, and a cage gun lights its whole warning before its bolt', () => {
  const t = stage();
  t.swarm.begin('run');
  while (!t.swarm.paths.some((p) => p.dived)) t.step();
  t.step();
  assert.equal(missiles(t.sim).length, 0);
  assert.ok(alight(t.swarm) > 0.15, `${alight(t.swarm)}`);
  const c = stage();
  hold(c, 'cage');
  let lit = null, shot = null;
  for (let time = 0; time < 4 && shot === null; time += DT) {
    c.step();
    if (lit === null && c.swarm.tell.some((v) => v > 0)) lit = time;
    if (enemyBolts(c.sim) > 0) shot = time;
  }
  assert.ok(shot - lit >= SWARM.cage.tell - 3 * DT, `${shot - lit}`);
  while (c.swarm.t < SWARM.cage.hold - SWARM.cage.all + 0.2) c.step();
  assert.ok(alight(c.swarm) > 0.9, 'every gun, at the last');
});

test("a run's missiles land on you in sparks, not a blast each: a stream of them would wash the screen white", () => {
  const t = stage(), hits = [];
  t.swarm.begin('run');
  for (let k = 0; k < 20 / DT && hits.length < 3; k++) {
    t.sim.player.flight.position.set(0, 0, 0);
    t.step();
    for (const ev of t.sim.drainEvents()) if (ev.type === 'ordnanceHit' && ev.targetId === t.sim.player.id) hits.push(ev);
  }
  assert.ok(hits.length >= 3 && hits.every((ev) => ev.salvo), `${hits.length} landed`);
});

test('no missile leaves close on its mark, though you fly at the loops', () => {
  for (const seed of [1, 2, 3]) {
    const t = stage({ seed });
    const { swarm, sim } = t;
    swarm.begin('run');
    const seen = new Set();
    for (let time = 0; time < 14 && swarm.shape === 'run'; time += DT) {
      const head = swarm.paths.find((p) => p.dived)?.head ?? swarm.bound;
      sim.step(DT, controls(sim, { aimDir: head.clone().sub(sim.player.flight.position).normalize(), throttle: 1, boost: true }));
      for (const m of missiles(sim)) {
        if (seen.has(m)) continue;
        seen.add(m);
        assert.ok(m.pos.distanceTo(sim.player.flight.position) > SWARM.run.least - 5, `${m.pos.distanceTo(sim.player.flight.position)}`);
      }
    }
  }
});

test('the spear and the cage meet nobody with no drones there: far off, or loose from an EMP', () => {
  for (const shape of ['spear', 'cage']) {
    for (const way of ['far', 'emp']) {
      const t = stage({ safe: false });
      const lost = bleeding(t), { swarm, sim, step } = t;
      if (way === 'far') sim.player.flight.position.set(0, 0, 2500);
      swarm.begin(shape);
      for (let time = 0; time < 9 && swarm.shape === shape; time += DT) {
        if (way === 'emp' && swarm.act === 'hold') swarm.stun(swarm.bound, 5000);
        sim.player.flight.velocity.set(0, 0, 0);
        step();
      }
      assert.ok(lost() < 20, `${shape} ${way}: ${lost()}`);
    }
  }
});

test('the spear meets the squadmate it is for', () => {
  const { sim, swarm, step } = winged();
  let hurt = false;
  for (let k = 0; k < 40 && !hurt; k++) {
    swarm.begin('spear');
    step();
    const who = swarm.mark;
    if (!who || who === sim.player) continue;
    const had = who.dmg.hull + who.dmg.shield;
    sim.invincible = true;
    for (let time = 0; time < 9 && swarm.shape === 'spear' && !hurt; time += DT) {
      who.flight.velocity.set(0, 0, 0);
      step();
      hurt = who.dmg.hull + who.dmg.shield < had - SWARM.spear.damage * 0.9;
    }
  }
  assert.ok(hurt);
});

test('a torn swarm too thin for them flies neither a cage nor a spear', () => {
  const t = stage();
  const { swarm } = t;
  for (let i = 0; i < swarm.N; i++) if (i % 8 !== 0) swarm.state[i] = 0;
  swarm.alive = Math.ceil(swarm.N / 8);
  for (let k = 0; k < 90 / DT; k++) {
    t.step();
    assert.ok(!['cage', 'spear', 'wall'].includes(swarm.shape), swarm.shape);
  }
});

test('a command drone stripped bare stays slow in the spear', () => {
  const t = stage();
  const { swarm, run, bodies } = t;
  for (let i = 0; i < swarm.N; i++) if (swarm.wing[i] === 0 && i % 3 === 0 && i % 2 === 0) swarm.state[i] = 0;
  for (let i = 0; i < swarm.N; i++) if (swarm.wing[i] === 0 && i % 8 !== 0) swarm.state[i] = 0;
  swarm.begin('spear');
  run(5);
  assert.ok(bodies[0].flight.velocity.length() <= SWARM.bareSpeed + 1, `${bodies[0].flight.velocity.length()}`);
});

test("a wingman's swarm pod keeps its paint once it has painted all in its nose", () => {
  const { sim, swarm, step } = winged();
  const [w] = sim.wing;
  w.kit = { secondaries: [createSecondary('swarm', 5, 0)], module: null, shield: null, cool: 0, empNear: 0, empWind: 0, ace: false, glint: 0, novaArmed: false };
  swarm.begin('guns');
  for (let i = 3; i < swarm.N; i++) swarm.state[i] = 0; // three drones: all painted at once
  const s = w.kit.secondaries[0];
  let dropped = 0, salvos = 0, had = 0;
  const darts = () => { let n = 0; sim.ordnance.forEachActive((o) => { if (o.source === w.id && o.target?.drone !== undefined) n++; }); return n; };
  for (let k = 0; k < 20 / DT; k++) {
    const flew = darts();
    w.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(swarm.px[0], swarm.py[0], swarm.pz[0]).sub(w.flight.position).normalize());
    swarm.state[0] = swarm.state[1] = swarm.state[2] = 1; // they stand, however often they are hit
    step();
    const fired = darts() > flew;
    if (fired) salvos++;
    else if (had > 0 && s.painted.length === 0) dropped++;
    had = s.painted.length;
  }
  assert.ok(salvos > 0);
  assert.ok(dropped <= 2, `${dropped} paints thrown away, ${salvos} salvos`);
});
