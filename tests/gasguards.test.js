// The Forks and Anvils that hold a gas giant's works (sim/worksguard.js): from their racks down their rails, in place of a group of the
// surface's fliers; where an Anvil stands and a Fork's round; whom they go for; and that the works they hang from are solid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GAS } from '../src/gen/terrain.js';
import { RACK } from '../src/gen/gasworks.js';
import { hullGap } from '../src/sim/boss.js';
import { RIDE } from '../src/sim/organwave.js';
import { ANVILS_OUT, AVENGED, WORKS_GUARDS, hurtOn } from '../src/sim/worksguard.js';
import { POINTS } from '../src/sim/world.js';
import { DT, controls, inRun } from './simkit.js';
import { LANCE, lance } from './gaskit.js';
import { surfaceSim } from './surfacekit.js';

const over = (n = 8, seed = 1, options) => inRun(GAS, n, seed, options);
const guards = (sim) => sim.enemies.filter((e) => e.alive && (e.role === 'fork' || e.role === 'anvil'));
const hung = (sim) => sim.works.reduce((n, w) => n + w.hung.filter(Boolean).length, 0);
/** `sim` stepped for `seconds`, you held where `at` says (else where you are), unhurt: the events. */
function on(sim, seconds, at = null) {
  const events = [], stay = sim.player.flight.position.clone();
  sim.invincible = true;
  sim.hazards.bolt.timer = Infinity;
  for (let k = 0; k < seconds / DT; k++) {
    sim.player.flight.position.copy(at ? at(k * DT) : stay);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** Everything with a gun put to sleep, so only what a test is about moves. */
const still = (sim) => { for (const e of sim.enemies) if (e.grounded) e.stun = Infinity; };

test('every works has a full rack as you come; the first group to come is two guards off the one nearest you, down their rails and away', () => {
  for (const seed of [1, 4, 9]) {
    const sim = over(8, seed);
    still(sim);
    assert.equal(hung(sim), sim.works.length * RACK.hooks.length);
    const events = on(sim, 3.2), [g] = guards(sim);
    assert.deepEqual(guards(sim).map((e) => e.role), ['anvil', 'fork'], 'the heavy one first');
    const p = sim.player.flight.position, near = sim.works.reduce((a, b) => (a.flight.position.distanceTo(p) <= b.flight.position.distanceTo(p) ? a : b));
    assert.equal(g.mount.host, near);
    assert.equal(hung(sim), sim.works.length * RACK.hooks.length - WORKS_GUARDS);
    assert.ok(events.some((e) => e.type === 'worksGuard' && e.what === 'wave'));
    assert.equal(g.side, sim.raiders);
    const top = g.flight.position.y;
    on(sim, RIDE.secs + 0.1);
    assert.equal(g.mount, null);
    assert.ok(top - g.flight.position.y > RACK.down * 10 * 0.9, 'it has not ridden down');
    on(sim, 3);
    assert.ok(g.alive && hullGap(near, g.flight.position) > g.radius, 'it has flown into its works');
  }
});

/** A bolt of `by`'s at ship `e` from `off` it, landing in a step or two. */
function shoot(sim, e, damage, by = sim.player, off = new Vector3(0, 25, 0)) {
  const pos = e.flight.position.clone().add(off);
  sim.projectiles.spawn({ pos, vel: off.clone().normalize().multiplyScalar(-600).add(e.flight.velocity), damage, owner: 'player', life: 0.5, radius: 0.5, source: by.id });
}
/** Every guard off its rack and flying, you far out and high: the sim, and them by role. */
function called(seed, number = 8, options) {
  const sim = over(number, seed, options);
  still(sim);
  on(sim, 0.2);
  shoot(sim, sim.works[0].targets[0], 1);
  on(sim, RIDE.secs + 1.5);
  const all = guards(sim);
  return { sim, w: sim.works[0], anvil: all.find((g) => g.role === 'anvil' && g.ai.holds === sim.works[0]), forks: all.filter((g) => g.role === 'fork') };
}

test('one on its rail can be shot, and pays as a raider does', () => {
  const sim = over(8, 2);
  still(sim);
  on(sim, 3.3);
  const [g] = guards(sim), was = sim.score;
  assert.ok(g.mount);
  shoot(sim, g, 1e4, sim.player, new Vector3(0, 0, -25).applyQuaternion(g.flight.quaternion));
  on(sim, 0.2);
  assert.ok(!g.alive);
  assert.ok(sim.score - was >= POINTS.anvil, `${sim.score - was}`);
  assert.ok(POINTS.fork >= POINTS.dart && POINTS.anvil > POINTS.fork);
});

test('about half the groups that come are guards while any hang, two at a time, and the field is never over its size', () => {
  for (const seed of [3, 6]) {
    const sim = over(9, seed), seen = new Set(), groups = [];
    still(sim);
    let most = 0;
    on(sim, 70, () => {
      const fresh = sim.enemies.filter((e) => !e.grounded && !seen.has(e.id));
      for (const e of fresh) seen.add(e.id);
      if (fresh.length) groups.push(fresh.map((e) => e.role));
      most = Math.max(most, sim.enemies.filter((e) => e.alive && !e.grounded).length);
      for (const e of sim.enemies) if (!e.grounded && !e.mount && sim.time - (e.ai.born ??= sim.time) > 8) e.alive = false; // (each soon shot down, so more come)
      return new Vector3(0, 400, 900);
    });
    const mine = groups.filter((g) => g.some((r) => r === 'fork' || r === 'anvil'));
    assert.ok(mine.length >= 2 && Math.abs(mine.length - groups.length / 2) <= 1, `${mine.length} of ${groups.length}`);
    for (const g of mine) assert.equal(g.length, WORKS_GUARDS);
    assert.ok(most <= 8, `${most} at once`);
  }
});

test('the works you hit first lets go all of its own, and the call is heard and said once; the others keep theirs', () => {
  const sim = over(8, 5);
  still(sim);
  on(sim, 0.5);
  const w = sim.works.at(-1), wait = sim.spawnTimer;
  assert.ok(w.targets[0].objective);
  shoot(sim, w.targets[0], 1);
  const events = on(sim, 0.2);
  assert.deepEqual(w.hung, [false, false, false]);
  assert.equal(guards(sim).filter((g) => g.mount?.host === w).length, 3);
  assert.ok(sim.spawnTimer > wait + 5.5, 'they come on top of the fliers, not in their place');
  const calls = (list) => [list.filter((e) => e.type === 'worksGuard' && e.what === 'called').length, list.filter((e) => e.type === 'callout' && /guards/.test(e.text ?? '')).length];
  assert.deepEqual(calls(events), [1, 1]);
  shoot(sim, sim.works[0].targets[0], 1);
  assert.deepEqual(calls(on(sim, 3)), [0, 0]);
  assert.ok(sim.works[0].hung.every(Boolean));
});

test('no more than two Anvils come unasked at a time; Forks come in their place', () => {
  const sim = over(12, 4), roles = [];
  still(sim);
  const seen = new Set();
  on(sim, 60, () => {
    for (const g of guards(sim)) if (!seen.has(g.id)) { seen.add(g.id); roles.push(g.role); }
    for (const e of sim.enemies) if (!e.grounded && !e.mount && e.role !== 'anvil' && sim.time - (e.ai.born ??= sim.time) > 6) e.alive = false; // (all but the Anvils soon shot down)
    return new Vector3(0, 400, 900);
  });
  assert.equal(roles.filter((r) => r === 'anvil').length, ANVILS_OUT);
  assert.ok(roles.filter((r) => r === 'fork').length > 3, roles.join());
});

test('hit with the field full, the rack goes as places open, and still in place of the groups that waited', () => {
  const sim = over(8, 5);
  still(sim);
  on(sim, 0.5);
  for (let k = 0; k < 8; k++) sim.spawnGroup('strafer', new Vector3(k * 60 - 240, 700, 0), 1);
  sim.spawnTimer = -30; // a group has waited for room this long
  const w = sim.works.at(-1), fliers = () => sim.enemies.filter((e) => e.alive && !e.grounded), full = fliers().length; // (over its size)
  shoot(sim, w.targets[0], 1);
  on(sim, 0.5);
  assert.ok(full >= 8 && w.hung.every(Boolean), 'they came with no room');
  while (w.hung.every(Boolean)) { // one of them down at a time, till there is a place
    fliers().find((e) => e.role === 'strafer').alive = false;
    on(sim, 0.1);
  }
  assert.equal(w.hung.filter(Boolean).length, 2);
  assert.ok(sim.spawnTimer > 0, `${sim.spawnTimer}`);
  fliers().filter((e) => e.role === 'strafer').forEach((e) => { e.alive = false; });
  on(sim, 0.2);
  assert.ok(!w.hung.some(Boolean));
});

test('another group goes before them where there is no room for two, and they after it; and with the last target down no more come', () => {
  const sim = over(8, 5);
  still(sim);
  on(sim, 0.5);
  const fliers = () => sim.enemies.filter((e) => e.alive && !e.grounded), was = hung(sim);
  while (fliers().length < sim.fieldMax) sim.spawnGroup('strafer', new Vector3(fliers().length * 60 - 240, 700, 0), 1);
  sim.spawnTimer = 0;
  on(sim, 3);
  assert.equal(hung(sim), was);
  const clear = () => { for (const e of fliers()) e.alive = false; };
  clear();
  on(sim, 0.1);
  assert.ok(fliers().length > 0 && hung(sim) === was);
  sim.spawnTimer = 0;
  on(sim, 0.1);
  assert.equal(hung(sim), was - WORKS_GUARDS);
  sim.objective.done = true;
  clear();
  hurtOn(sim.works[0], sim.player.id, sim.time);
  assert.ok(!on(sim, 1).some((e) => e.type === 'worksGuard'));
  assert.equal(hung(sim), was - WORKS_GUARDS);
});

test('a Lance that stops on a works calls them too', () => {
  const sim = over(8, 5, { loadout: LANCE }), w = sim.works[0];
  still(sim);
  lance(sim, w.flight.position);
  on(sim, 0.1);
  assert.equal(w.hurt.by, sim.player.id);
  assert.ok(sim.worksGuard.called);
});

test('an Anvil stands off its works on the side whoever it is on is on, wherever they go', () => {
  const { sim, w, anvil } = called(4);
  const far = (a, y = 60) => new Vector3(Math.sin(a) * 620, y, Math.cos(a) * 620).add(w.flight.position);
  for (const a of [0.4, 1.9]) {
    on(sim, 26, () => far(a));
    const out = anvil.flight.position.clone().sub(w.flight.position), side = out.clone().setY(0).normalize().dot(new Vector3(Math.sin(a), 0, Math.cos(a)));
    assert.ok(anvil.alive && side > 0.75, `${side.toFixed(2)} at ${a}`);
    assert.ok(out.length() < 330 && hullGap(w, anvil.flight.position) > anvil.radius, `${out.length()} from its works`);
  }
});

test('its shells come at you out there, the glint before each: sitting far off does not pay', () => {
  const { sim, w } = called(4), events = on(sim, 25, () => new Vector3(0, 60, 560).add(w.flight.position));
  const glints = events.filter((e) => e.type === 'worksGuard' && e.what === 'glint').length;
  assert.ok(glints >= 2, `${glints} glints`);
});

test('a Fork flies rounds from works to works till you come near or a works is hit; then it comes for you', () => {
  const sim = over(8, 3);
  still(sim);
  const away = () => new Vector3(0, 900, 0).add(sim.works[0].flight.position);
  sim.works.forEach((w) => { w.hung[RACK.hooks.findIndex((h) => h.role === 'anvil')] = false; });
  on(sim, 3.2 + RIDE.secs, away);
  const [g] = guards(sim);
  assert.equal(g.role, 'fork');
  const from = g.flight.position.clone();
  let far = 0;
  on(sim, 9, () => { far = Math.max(far, g.flight.position.distanceTo(from)); return away(); });
  assert.ok(g.ai.rounds > 0 && far > 250, `${far.toFixed(0)} of a round`);
  assert.ok(sim.works.every((w) => hullGap(w, g.flight.position) > g.radius));
  shoot(sim, sim.works[0].targets[0], 1);
  let near = Infinity;
  on(sim, 20, () => { near = Math.min(near, g.flight.position.distanceTo(away())); return away(); });
  assert.ok(!(g.ai.rounds > 0) && near < 160, `it came to ${near.toFixed(0)}`);
});

test('they go for your squad too, and for whoever hurts their works, for a while', () => {
  let mates = 0, all = 0, chosen = 0, seen = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = surfaceSim({ biome: GAS, seed, wing: true }), w = sim.works[0];
    still(sim);
    on(sim, 0.2);
    shoot(sim, w.targets[0], 1);
    on(sim, RIDE.secs + 6);
    const mine = () => guards(sim).filter((e) => e.ai.holds && !(e.ai.rounds > 0)), mate = sim.wing.find((m) => m.alive);
    on(sim, 6, () => { for (const g of mine()) { seen++; if (g.ai.quarry && g.ai.quarry !== sim.player) chosen++; } return sim.wing.find((m) => m.alive).flight.position.clone().add(new Vector3(0, 90, 0)); });
    on(sim, AVENGED - 1, () => { if (w.targets[0].alive) hurtOn(w, mate.id, sim.time); return new Vector3(0, 300, 0); });
    assert.equal(w.hurt.by, mate.id);
    for (const g of mine().filter((e) => e.ai.holds === w)) { all++; if (g.ai.quarry === mate) mates++; }
  }
  assert.ok(chosen > seen * 0.15, `${chosen} of ${seen} steps on a squadmate`);
  assert.ok(all >= 4 && mates === all, `${mates} of ${all} went for the one who hit their works`);
});
