// The arena's edge as the player meets it (src/sim/softedge.js): it slows the way out to nothing and never takes the
// controls, in space and over ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createSoftEdge, EDGE_END, SOFT_EDGE } from '../src/sim/softedge.js';
import { SURFACE } from '../src/gen/terrain.js';
import { knockFlight, upOf } from '../src/sim/flight.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { arena, controls, DT, openSpace } from './simkit.js';

const MOST = 200; // nobody gets farther past the edge than this, by any means
const AHEAD = new Vector3(0, 0, -1), OUT = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0);
const nose = (way) => new Quaternion().setFromUnitVectors(AHEAD, way);

/** Open space: no rock, body or enemy in the way. */
function space(options) {
  const sim = openSpace(arena({}, {}, 1, options));
  sim.killAllEnemies();
  return sim;
}

function ground() {
  const sim = createSim({ seed: 3, surface: { biome: 'ice' } });
  sim.killAllEnemies();
  sim.invincible = true;
  return sim;
}

/** Put the player at `at`, its nose and its speed along `way`. */
function put(sim, at, way, speed = 80) {
  const f = sim.player.flight;
  f.position.copy(at);
  f.quaternion.copy(nose(way));
  f.velocity.copy(way).multiplyScalar(speed);
  return f;
}

/** Fly `seconds` along `aimDir`, `each` seeing the ship before and after each step. Returns the farthest past the edge by `past`. */
function fly(sim, seconds, aimDir, past, extra = {}, each = () => {}) {
  let most = -Infinity;
  for (let i = 0; i < seconds / DT; i++) {
    sim.killAllEnemies();
    const was = sim.player.flight.velocity.clone();
    sim.step(DT, { ...controls(sim), aimDir: typeof aimDir === 'function' ? aimDir(i) : aimDir, aimUp: UP, throttle: 1, ...(typeof extra === 'function' ? extra(i) : extra) });
    each(sim.player.flight, was, i);
    most = Math.max(most, past(sim));
  }
  return most;
}
const pastSphere = (sim) => sim.player.flight.position.length() - sim.plan.arena;
const pastSquare = ({ player: { flight: { position: p } }, terrain }) => Math.max(Math.abs(p.x) - SURFACE.half, Math.abs(p.z) - SURFACE.half, p.y - terrain.ceiling);

test('past the edge in space the nose goes where the mouse says, bit for bit as inside', () => {
  const sway = (i) => new Vector3(Math.cos(i / 40), 0.3 * Math.sin(i / 25), Math.sin(i / 40)).normalize();
  const noses = [[0, 300, 0], [1612, 0, 0]].map((at) => {
    const sim = space(), seen = [];
    put(sim, new Vector3(...at), OUT);
    fly(sim, 6, sway, () => 0, {}, (f) => seen.push(f.quaternion.toArray()));
    return seen;
  });
  assert.deepEqual(noses[1], noses[0]);
});

test('past the edge over ground, and past its ceiling, the nose goes where the mouse says, as inside', () => {
  const sway = (i) => new Vector3(Math.cos(i / 40), 0.1 * Math.sin(i / 25), Math.sin(i / 40)).normalize();
  const sim0 = ground(), high = sim0.terrain.ceiling;
  const noses = [[0, high - 200, 0], [SURFACE.half + 15, high - 200, 0], [0, high + 15, 0]].map((at) => {
    const sim = ground(), seen = [];
    put(sim, new Vector3(...at), OUT);
    fly(sim, 5, sway, () => 0, {}, (f) => seen.push(f.quaternion.clone()));
    return seen;
  });
  for (const other of noses.slice(1)) noses[0].forEach((q, i) => assert.ok(q.angleTo(other[i]) < 1e-4, `step ${i}: ${q.angleTo(other[i])} off`));
});

test('nobody gets farther out than the limit: under boost, in a battle, and over each side and the ceiling of the ground', () => {
  const sim = space();
  put(sim, new Vector3(1500, 0, 0), OUT);
  const far = fly(sim, 30, OUT, pastSphere, () => ({ boost: true }), () => { sim.player.flight.boost = 100; });
  assert.ok(far > 10 && far <= EDGE_END, `${far.toFixed(0)} out`);
  const battle = space({ sector: { number: 1, boss: 'dreadnought', twist: null, arena: BATTLE_ARENA_RADIUS } });
  put(battle, new Vector3(2590, 0, 0), OUT);
  assert.ok(fly(battle, 15, OUT, pastSphere, { boost: true }) <= EDGE_END);
  for (const way of [OUT, OUT.clone().negate(), new Vector3(0, 0, 1), AHEAD]) {
    const over = ground(), at = way.clone().multiplyScalar(SURFACE.half - 60);
    put(over, at.setY(over.terrain.ceiling - 200), way);
    const out = fly(over, 15, way, pastSquare, { boost: true });
    assert.ok(out > 0 && out <= EDGE_END, `${way.toArray()}: ${out.toFixed(0)} out`);
  }
  const up = ground();
  put(up, new Vector3(0, up.terrain.ceiling - 60, 0), new Vector3(0.6, 0.8, 0));
  assert.ok(fly(up, 20, new Vector3(0.6, 0.8, 0), pastSquare, { boost: true }) <= EDGE_END);
});

test('no shove, knock, pull, blink or lock takes it past the limit either', () => {
  const shoved = space();
  put(shoved, new Vector3(1590, 0, 0), OUT);
  assert.ok(fly(shoved, 15, OUT, pastSphere, { boost: true }, (f, _, i) => {
    if (i % 20 === 0) { f.velocity.addScaledVector(OUT, 400); knockFlight(f, OUT, 1); }
  }) <= MOST);

  const pulled = space();
  put(pulled, new Vector3(1590, 0, 0), OUT);
  assert.ok(fly(pulled, 15, OUT, pastSphere, {}, (f) => f.velocity.addScaledVector(OUT, 5)) <= MOST);

  for (const [id, side] of [['phaseblink', 'compact'], ['siegelock', 'hegemony']]) {
    const sim = arena({ abilities: { [side]: { id, level: 1 } } }, {}, 5, { ship: shipStats({ ...startingProgress(0), side }) });
    openSpace(sim);
    sim.invincible = true;
    put(sim, new Vector3(1580, 0, 0), OUT);
    const far = fly(sim, 20, OUT, pastSphere, (i) => ({ ability: i % 30 === 10, boost: i % 200 > 60 }));
    assert.ok(far > 0 && far <= MOST, `${id}: ${far.toFixed(0)} out`);
  }
});

test('any one move, however long, ends within the wall; a ship put elsewhere keeps none of the speed held back', () => {
  for (const from of [0, 1500, 1610, 1619]) {
    const f = { position: new Vector3(from, 0, 0), velocity: new Vector3(300, 0, 0) };
    const edge = createSoftEdge(f.position);
    edge.begin(f);
    f.position.x += 5000;
    edge.sphere(f, 1600);
    assert.ok(f.position.x > from && f.position.x < 1600 + EDGE_END + 1e-9, `${from} to ${f.position.x}`);
    assert.ok(f.velocity.x < 1, `still ${f.velocity.x}`);
    f.position.set(0, 0, 0);
    f.velocity.set(0, 0, 20);
    edge.begin(f);
    assert.deepEqual(f.velocity.toArray(), [0, 0, 20]);
  }
});

test('a phase blink along the edge or back in goes its full way from past it, and outward never shows you beyond it', () => {
  for (const [way, least, most] of [[new Vector3(0, 1, 0), 180, 201], [OUT.clone().negate(), 180, 201], [OUT, 0, 20]]) {
    const sim = arena({ abilities: { compact: { id: 'phaseblink', level: 1 } } }, {}, 5, { ship: shipStats({ ...startingProgress(0), side: 'compact' }) });
    openSpace(sim);
    sim.invincible = true;
    put(sim, new Vector3(1590, 0, 0), OUT);
    assert.ok(fly(sim, 6, OUT, pastSphere) > 0, 'not past the edge');
    sim.player.flight.quaternion.copy(nose(way));
    sim.drainEvents();
    let blinked = null;
    const out = fly(sim, 1, way, pastSphere, (i) => ({ ability: i === 10 }), () => {
      blinked ??= sim.drainEvents().find((e) => e.type === 'blink') ?? null;
    });
    assert.ok(out <= EDGE_END, `drawn ${out.toFixed(0)} past it`);
    const far = blinked.from.distanceTo(blinked.to);
    assert.ok(far >= least && far <= most, `blinked ${far.toFixed(0)}`);
    assert.ok(blinked.to.length() <= 1621, `landed at ${blinked.to.length().toFixed(0)}`);
  }
});

test('the edge is not felt where it begins: speed changes smoothly all the way out, and comes to rest', () => {
  for (const boost of [false, true]) {
    const sim = space();
    put(sim, new Vector3(1380, 0, 0), OUT);
    const slowed = [];
    fly(sim, 12, OUT, pastSphere, () => ({ boost }), (f, was) => {
      sim.player.flight.boost = 100;
      if (f.position.length() > 1620 - SOFT_EDGE) slowed.push(was.length() - f.velocity.length());
    });
    const jump = Math.max(...slowed.slice(1).map((d, i) => Math.abs(d - slowed[i])));
    assert.ok(Math.max(...slowed) < 6, `loses ${Math.max(...slowed).toFixed(2)} in a step`);
    assert.ok(jump < 0.5, `its slowing jumps by ${jump.toFixed(2)} in a step`);
    assert.ok(Math.abs(slowed[0]) < 0.5, `${slowed[0].toFixed(2)} where it begins`);
    const f = sim.player.flight;
    assert.ok(f.velocity.length() < 3, `still ${f.velocity.length().toFixed(1)}`);
    assert.ok(f.quaternion.angleTo(nose(OUT)) < 1e-3, 'turned at rest');
  }
});

test('along the edge and back in costs no speed', () => {
  const sim = space(), f = put(sim, new Vector3(1615, 0, 0), UP);
  let least = Infinity;
  fly(sim, 3, UP, () => 0, {}, (g, _, i) => { if (i > 60) least = Math.min(least, g.velocity.length()); });
  const inside = space(), g = put(inside, new Vector3(0, 300, 0), UP);
  fly(inside, 3, UP, () => 0);
  assert.ok(least > 0.99 * g.velocity.length(), `along it ${least.toFixed(1)} of ${g.velocity.length().toFixed(1)}`);

  // From rest against the wall, a turn round and home: as quick in as the same turn is inside.
  const times = [new Vector3(1600, 0, 0), new Vector3(0, 300, 0)].map((at) => {
    const s = space(), h = put(s, at, OUT);
    fly(s, 8, OUT, () => 0);
    fly(s, 2.5, OUT.clone().negate(), () => 0);
    return h.velocity.x;
  });
  assert.ok(times[0] < 0 && Math.abs(times[0] - times[1]) < 0.01, `back in at ${times[0].toFixed(1)}, inside ${times[1].toFixed(1)}`);
  assert.ok(upOf(f.quaternion, new Vector3()).length() > 0.99);
});

test('the crossing is told once in a while, not each time', () => {
  const sim = space(), told = [];
  for (let i = 0; i < 30 / DT; i++) {
    sim.killAllEnemies();
    const out = Math.floor(i * DT) % 2 === 1;
    put(sim, new Vector3(out ? 1620 : 1580, 0, 0), UP, 0);
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents().filter((e) => e.type === 'boundary' && !e.inside));
  }
  assert.equal(told.length, 15);
  assert.equal(told.filter((e) => !e.again).length, 2);
});
