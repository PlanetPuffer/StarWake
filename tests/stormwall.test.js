// A Storm Fort's walls and its surge (docs/superpowers/specs/2026-12-25-storm-fort-design.md): src/sim/stormwall.js, and
// stormfortfight.js's surge, in the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LIVE, RODS, WALL, currentAt, layWall, newPose, rodPose } from '../src/sim/stormwall.js';
import { ROUNDS, SURGE } from '../src/sim/stormfortfight.js';
import { STRIKE } from '../src/sim/stormcloud.js';
import { due } from './stormkit.js';
import { markFor } from '../src/sim/bossquarry.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const did = (events, what) => events.filter((e) => e.type === 'storm' && e.what === what);
const layers = (ship) => ship.dmg.hull + ship.dmg.shield;

/** A Storm Fort with its round stopped and you `at` from it, going `way`. */
function met({ at = new Vector3(0, 0, 400), way = new Vector3(0, 0, -60), phase = 2 } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'stormfort')), p = sim.player.flight;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  Object.assign(boss, { phase });
  Object.assign(boss.ai, { phase, wait: Infinity });
  sim.invincible = false;
  p.position.copy(boss.flight.position).add(at);
  p.velocity.copy(way);
  return { sim, boss };
}
/** Steps for `seconds`, you held at `at(sim)` going `way(sim)`: what happened. */
function hold(sim, seconds, at, way = () => new Vector3()) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.position.copy(at(i));
    sim.player.flight.velocity.copy(way(i));
    sim.step(DT, controls(sim, { throttle: -1 }));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** A wall laid by hand across the way of one flying at the fort, from `at` off it. */
function walled({ at = new Vector3(0, 0, 400), way = new Vector3(0, 0, -60) } = {}) {
  const { sim, boss } = met({ at, way }), wall = layWall(boss, boss.flight.position.clone().add(at), way, sim.player);
  boss.ai.walls.push(wall);
  return { sim, boss, wall, away: boss.flight.position.clone().add(new Vector3(0, 400, 500)) };
}
const rodsOf = (sim) => sim.enemies.filter((e) => e.role === 'stormrod');

test('a wall is laid across their way, near enough and no nearer, from the cradles of the bastion behind it, which are empty for a while', () => {
  const { sim, boss } = met(), middle = (w) => w.places[1].clone().lerp(w.places[2], 0.5).sub(boss.flight.position);
  const lay = (at, way = new Vector3(0, 0, -60)) => layWall(boss, boss.flight.position.clone().add(at), way, sim.player);
  const a = lay(new Vector3(0, 0, 400));
  assert.ok(a.places.every((p, n) => Math.abs(p.clone().sub(a.places[0]).dot(a.face)) < 1e-6 && (!n || Math.abs(p.distanceTo(a.places[n - 1]) - WALL.apart) < 1)), 'four on one line, square to their way');
  assert.ok(middle(a).distanceTo(new Vector3(0, 3, 400)) < 1);
  assert.ok(middle(lay(new Vector3(0, 0, 100))).z > WALL.near - 1, 'no nearer');
  assert.ok(lay(new Vector3(400, 0, 0)));
  assert.equal(lay(new Vector3(0, 0, 400)), null, 'every bastion has fired');
  boss.ai.cradles.fill(0);
  assert.equal(lay(new Vector3(0, 0, WALL.far + 200)), null, 'too far');
  assert.equal(lay(new Vector3(0, 0, 400), new Vector3(0, 60, 0)), null, 'they go straight up');
  assert.deepEqual(boss.ai.cradles, [0, 0, 0], 'and nothing was spent');
});

test('wherever they fly past it, no rod stands in its hull, and the wall is still across their way', () => {
  const { sim, boss } = met();
  for (let k = 0; k < 24; k++) for (const off of [120, 230, 290, 330]) for (const way of [0, 1.2, Math.PI / 2, 2.5]) {
    boss.ai.cradles.fill(0);
    const a = (k * Math.PI) / 12, at = new Vector3(Math.sin(a) * off, 0, Math.cos(a) * off), go = new Vector3(Math.sin(a + way), 0, Math.cos(a + way)).multiplyScalar(-60);
    const w = layWall(boss, boss.flight.position.clone().add(at), go, sim.player), offs = w.places.map((p) => Math.hypot(p.x - boss.flight.position.x, p.z - boss.flight.position.z));
    assert.ok(Math.min(...offs) >= WALL.clear - 1e-6, `${off} off, ${way} round: a rod at ${Math.min(...offs).toFixed(0)}`);
    if (off < WALL.near) continue;
    const along = w.places[3].clone().sub(w.places[0]).setY(0).normalize(), past = at.clone().add(boss.flight.position).sub(w.places[0]).dot(along);
    assert.ok(past > 0 && past < 3 * WALL.apart, `their way crosses it ${past.toFixed(0)} along`);
  }
});

test('its rods leave their cradles one after another, the outermost first, come to their places unbroken, and stand open there', () => {
  const { sim, boss, wall, away } = walled(), pose = newPose();
  let far = 0;
  for (let n = 0; n < RODS; n++) {
    const was = new Vector3();
    rodPose(wall, n, 0, pose);
    was.copy(pose.p);
    for (let t = DT; t < LIVE; t += DT) { rodPose(wall, n, t, pose); far = Math.max(far, pose.p.distanceTo(was) / DT); was.copy(pose.p); }
  }
  assert.ok(far < 1300, `never a jump: ${far.toFixed(0)} u/s at most`);
  const left = [];
  for (let i = 0; i < 1.2 / DT; i++) {
    hold(sim, DT, () => away);
    for (let n = 0; n < RODS; n++) if (!left.includes(n) && wall.rods[n]) left.push(n);
  }
  assert.deepEqual(left, [3, 2, 1, 0]);
  hold(sim, LIVE - 1.2, () => away);
  assert.equal(rodsOf(sim).length, RODS);
  wall.rods.forEach((r, n) => assert.ok(r.flight.position.distanceTo(wall.places[n]) < 0.5));
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(wall.rods[0].flight.quaternion).y > 0.999, 'upright');
  assert.ok(boss.alive);
});

/** You through the wall `w` between rods `n - 1` and `n`, once it is live: what you lost. */
function through(sim, w, n) {
  const at = w.places[n - 1].clone().lerp(w.places[n], 0.5), had = layers(sim.player);
  hold(sim, 0.5, (i) => at.clone().addScaledVector(w.face, -15 + i), () => w.face.clone().multiplyScalar(60));
  return had - layers(sim.player);
}

test('the current runs out from the fort once its rods stand: before that there is nothing to cross, then it strikes once', () => {
  const { sim, wall, away } = walled();
  hold(sim, 3, () => away);
  assert.equal(through(sim, wall, 1), 0, 'no current yet');
  assert.equal(did(hold(sim, LIVE - 3.4, () => away), 'lit').length, 1);
  assert.ok(currentAt(wall.t) >= RODS);
  const lost = through(sim, wall, 1);
  assert.ok(lost > 0);
  assert.equal(through(sim, wall, 2), 0, 'not again at once');
  hold(sim, WALL.again, () => away);
  assert.ok(through(sim, wall, 2) > 0, 'but later');
  hold(sim, wall.end - wall.t + 0.05, () => away);
  assert.deepEqual([rodsOf(sim).filter((r) => r.alive).length, through(sim, wall, 3)], [0, 0], 'then it is over');
  hold(sim, WALL.fades, () => away);
  assert.ok(!sim.boss.ai.walls.includes(wall));
});

test('a rod broken, it and what is beyond it are dead; the first, all of it', () => {
  for (const n of [2, 0]) {
    const { sim, wall, away } = walled(), rod = () => wall.rods[n];
    hold(sim, LIVE + 0.1, () => away);
    sim.projectiles.spawn({ pos: rod().flight.position.clone().addScaledVector(wall.face, 30), vel: wall.face.clone().multiplyScalar(-400), damage: 1e4, owner: 'player', life: 1, radius: 0.6 });
    const events = hold(sim, 0.3, () => away);
    assert.equal(did(events, 'rod').length, 1);
    assert.deepEqual(wall.rods.map((r) => r.alive), [0, 1, 2, 3].map((k) => k < n), `rod ${n} gone`);
    hold(sim, WALL.again, () => away);
    if (n) assert.ok(through(sim, wall, 1) > 0, 'what is this side of it still bites');
    hold(sim, WALL.again, () => away);
    assert.equal(through(sim, wall, 3), 0);
  }
});

test('its current waits for a ship about to cross, though not for ever', () => {
  const { sim, wall, away } = walled(), near = wall.places[1].clone().lerp(wall.places[2], 0.5).addScaledVector(wall.face, -30), way = wall.face.clone().multiplyScalar(60);
  hold(sim, 3, () => away);
  assert.equal(did(hold(sim, LIVE - 3 + 0.2, () => near, () => way), 'lit').length, 0, 'they are half a second from it');
  assert.equal(did(hold(sim, 0.4, () => away), 'lit').length, 1, 'gone, it comes');
  const again = walled(), there = again.wall.places[1].clone().lerp(again.wall.places[2], 0.5).addScaledVector(again.wall.face, -30);
  assert.equal(did(hold(again.sim, LIVE + WALL.waits + 0.1, () => there, () => way), 'lit').length, 1);
});

test('its current waits as well for one who boosts at it, and not for one who will pass beside it', () => {
  for (const speed of [60, 150, 250]) for (const beside of [false, true]) {
    const { sim, wall, away } = walled(), way = wall.face.clone().multiplyScalar(speed), at = wall.places[1].clone().lerp(wall.places[2], 0.5).addScaledVector(way, -(WALL.room - 0.1));
    if (beside) at.addScaledVector(wall.places[3].clone().sub(wall.places[0]).setY(0).normalize(), 160);
    hold(sim, 3, () => away);
    assert.equal(did(hold(sim, LIVE - 3 + 0.2, () => at, () => way), 'lit').length, beside ? 1 : 0, `${speed} u/s${beside ? ', beside it' : ''}`);
  }
});

test('its rods pay nothing, and fall with the fort', () => {
  const { sim, boss, away } = walled(), had = sim.score;
  hold(sim, LIVE, () => away);
  Object.assign(boss, { phase: 3 });
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  const points = () => sim.score - had;
  rodsOf(sim)[0].dmg.hull = 0.1;
  sim.projectiles.spawn({ pos: rodsOf(sim)[0].flight.position.clone().add(new Vector3(0, 0, 30)), vel: new Vector3(0, 0, -400), damage: 5, owner: 'player', life: 1, radius: 0.6 });
  hold(sim, 0.3, () => away);
  assert.equal(points(), 0);
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 150, 0)), vel: new Vector3(0, -500, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  hold(sim, 0.5, () => away);
  assert.equal(boss.alive, false);
  assert.equal(rodsOf(sim).filter((r) => r.alive).length, 0);
});

test('a wall meant for a wingman is laid across their way, says so, and strikes them; yours is still to come', () => {
  const sim = bossSim({ boss: 'stormfort', number: 8, wing: 1, mates: 1, seed: 2 }), { boss, player } = sim, [mate] = sim.wing;
  sim.obstacleGrid.clear();
  landed(boss);
  const spot = boss.flight.position.clone().add(new Vector3(0, 0, 420)), away = boss.flight.position.clone().add(new Vector3(-500, 300, 0));
  const step = (at, way) => {
    for (const [s, p, v] of [[player, away, new Vector3(0, 0, -30)], [mate, at, way]]) { s.flight.position.copy(p); s.flight.velocity.copy(v); s.dmg.hull = s.dmg.hullMax = 1e5; }
    const had = layers(mate);
    sim.step(DT, controls(sim, { throttle: -1 }));
    return { lost: had - layers(mate), events: sim.drainEvents() };
  };
  markFor(boss, sim, 'wall', { seen: true, may: () => true });
  boss.ai.marks.wall.wing = true;
  due(boss, 2, 'wall');
  const { events } = step(spot, new Vector3(0, 0, -30));
  assert.equal(did(events, 'wall')[0]?.mate, mate.id);
  assert.equal(ROUNDS[1].at[boss.ai.next][1], 'wall', 'yours is still to come');
  const [wall] = boss.ai.walls;
  assert.equal(wall.who, mate);
  boss.ai.wait = Infinity;
  for (let i = 0; i < (LIVE + 0.1) / DT; i++) step(spot.clone().add(new Vector3(0, 200, 200)), new Vector3());
  const at = wall.places[0].clone().lerp(wall.places[1], 0.5), way = wall.face.clone().multiplyScalar(60);
  let lost = 0;
  for (let i = 0; i < 30; i++) lost += Math.max(0, step(at.clone().addScaledVector(wall.face, i - 15), way).lost);
  assert.ok(lost > 0, 'it strikes them');
});

test('no wall for a ship with a dart in it: a bolt instead', () => {
  const { sim, boss } = met(), at = sim.player.flight.position.clone();
  boss.ai.spears.push({ part: boss.parts.find((p) => p.role === 'speargun'), who: sim.player, mode: 'in', t: 0, on: 1, tell: 1, speed: 300, beat: 1, pos: at.clone(), vel: new Vector3() });
  due(boss, 2, 'wall');
  const events = hold(sim, 0.1, () => at, () => new Vector3(0, 0, -60));
  assert.deepEqual([did(events, 'wall').length, did(events, 'gas').length], [0, 1]);
  assert.equal(boss.ai.walls.length, 0);
});

/** A surge begun with you `at` from the fort, and what it did to you. */
function surged(at, way = () => new Vector3()) {
  const { sim, boss } = met({ phase: 3 }), here = boss.flight.position.clone().add(at), had = layers(sim.player);
  due(boss, 3, 'surge');
  const events = hold(sim, 0.1, () => here);
  boss.ai.wait = Infinity;
  events.push(...hold(sim, SURGE.spin + SURGE.life, () => here, way));
  return { sim, boss, events, lost: had - layers(sim.player) };
}

test('the surge: a long wind-up with nothing else thrown, then a front that strikes each ship once, and not over or under it, nor inside its ring', () => {
  const level = surged(new Vector3(0, 0, 420));
  assert.deepEqual(['spin', 'surge'].map((what) => did(level.events, what).length), [1, 1]);
  assert.ok(level.lost > 0, 'it strikes who is level with it');
  assert.equal(level.boss.ai.surge, null);
  assert.equal(surged(new Vector3(0, 200, 420)).lost, 0, 'over it');
  assert.equal(surged(new Vector3(0, -200, 420)).lost, 0, 'under it');
  assert.equal(surged(new Vector3(0, 80, 120)).lost, 0, 'inside its ring');
  for (const { long, at } of ROUNDS) for (const [since, what] of at) if (what === 'surge') {
    const after = at.filter((a) => a[0] > since), own = after.filter((a) => a[1] !== 'strike'), struck = after.filter((a) => a[1] === 'strike' && a[0] < since + SURGE.spin);
    assert.ok((own[0]?.[0] ?? long) >= since + SURGE.spin - 0.3, 'nothing else of its own till its front has left');
    assert.ok(struck.every((a) => a[0] + STRIKE.tell[0] < since + SURGE.spin), '…and what comes out of its cloud has landed by then');
  }
});

test('its walls let go as the ring runs up', () => {
  const { sim, boss, wall, away } = walled();
  hold(sim, LIVE, () => away);
  due(boss, 3, 'surge');
  hold(sim, 0.1, () => boss.flight.position.clone().add(new Vector3(0, 300, 400)));
  assert.ok(wall.t >= wall.end && rodsOf(sim).every((r) => !r.alive));
});

test('its ring does not run up for a ship past where its front comes: a run of three bolts instead', () => {
  const { boss, events } = surged(new Vector3(0, 0, 640));
  assert.equal(did(events, 'spin').length, 0);
  assert.equal(did(events, 'bolt').length, 3);
  assert.equal(boss.ai.surge, null);
});
