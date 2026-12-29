// The Storm Fort in the game (docs/superpowers/specs/2026-12-25-storm-fort-design.md): what a run knows of it, its parts, how
// it holds its ground, and how it falls. Its hull: stormforthull.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FALLS, piecePose } from '../src/sim/breakup.js';
import { BOSS_DRAW, bossPool } from '../src/sim/run.js';
import { BALL, BOLT, ROUNDS, SPEAR, TURN, headOf, stepStorm } from '../src/sim/stormfortfight.js';
import { bossStats, isGuarded } from '../src/sim/stages.js';
import { debugCommand } from '../src/input/debugkeys.js';
import { ENCOUNTER_IDS } from '../src/sim/encounters.js';
import { encounterName } from '../src/sim/encounterfacts.js';
import { BOSS_NAMES } from '../src/ui/messages.js';
import { GAP, markFor, warned } from '../src/sim/bossquarry.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const kindOf = (boss, role) => boss.parts.filter((p) => p.role === role);

/** A Storm Fort alone in open space, `off` ahead of you. */
function met({ off = 420, loadout = {}, seed = 3 } = {}) {
  const sim = openSpace(arena(loadout, {}, seed)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'stormfort'));
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss };
}
/** You held where you are for `seconds`. */
const held = (sim, seconds, at = sim.player.flight.position.clone()) => run(sim, seconds, () => { sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); });

test('a run draws it from sector 4, and the guide lists it', () => {
  assert.ok(BOSS_DRAW.stormfort > 0);
  assert.ok(!bossPool(3).includes('stormfort') && bossPool(4).includes('stormfort'));
  assert.ok(ENCOUNTER_IDS.includes('stormfort'));
});

test('the debug key brings it in, with its name, six great coils that guard it and six spear guns', () => {
  assert.deepEqual(debugCommand({ code: 'KeyT', shiftKey: false }, 'playing', true), ['boss', 'stormfort']);
  assert.equal(BOSS_NAMES.stormfort, 'STORM FORT');
  const { boss } = met();
  assert.deepEqual([bossStats('stormfort', 1).hull, bossStats('stormfort', 1).shield], [1800, 0]);
  assert.deepEqual(['stormcoil', 'speargun'].map((role) => kindOf(boss, role).length), [6, 6]);
  for (const [role, name] of [['stormfort', 'Storm Fort'], ['stormcoil', 'Storm coil'], ['speargun', 'Spear gun']]) assert.equal(encounterName(role), name);
  assert.equal(isGuarded(boss), true);
  for (const p of kindOf(boss, 'speargun')) p.alive = false;
  assert.equal(isGuarded(boss), true, 'its guns guard nothing');
  for (const p of kindOf(boss, 'stormcoil')) p.alive = false;
  assert.equal(isGuarded(boss), false);
});

test('it holds its ground, turning on its upright axis; far off, it drifts after you, level', () => {
  const { sim, boss } = met(), at = boss.flight.position.clone(), front = () => new Vector3(0, 0, -1).applyQuaternion(boss.flight.quaternion), was = front();
  held(sim, 10);
  assert.ok(boss.flight.position.distanceTo(at) < 4, `${boss.flight.position.distanceTo(at)} from where it was`);
  assert.ok(Math.abs(was.angleTo(front()) - 10 * TURN) < 0.03, `${was.angleTo(front())} round in 10 s`);
  assert.ok(Math.abs(front().y) < 1e-3, 'upright');
  const far = new Vector3(0, 300, 500);
  held(sim, 12, far);
  const off = boss.flight.position.clone().sub(at);
  assert.ok(off.z > 60 && Math.abs(off.y) < 2, `it came ${off.z.toFixed(0)} your way, ${off.y.toFixed(1)} up`);
});

test('it drifts after you round a world, never into it', () => {
  const { sim, boss } = met(), body = { pos: boss.flight.position.clone().add(new Vector3(0, 0, 450)), radius: 60, harm: 60 };
  sim.bodies.push(body);
  let near = Infinity;
  for (let i = 0; i < 60; i++) { held(sim, 1, body.pos.clone().add(new Vector3(60, 0, 700))); near = Math.min(near, boss.flight.position.distanceTo(body.pos)); }
  assert.ok(near > boss.radius + body.radius, `${near.toFixed(0)} off its middle`);
});

// ---------- what it throws ----------

/** A Storm Fort whose round is `due`, `[seconds, what]` from now, and then nothing; you `off` ahead of it. */
function throwing(what, { off = 300, phase = 1, seed = 3, many } = {}) {
  const { sim, boss } = met({ off, seed });
  Object.assign(boss, { phase });
  const next = ROUNDS[phase - 1].at.findIndex((a) => a[1] === what && a[2] === many);
  Object.assign(boss.ai, { phase, next, wait: 0 });
  sim.invincible = false;
  return { sim, boss };
}
const layers = (ship) => ship.dmg.hull + ship.dmg.shield;
/** What the Storm Fort did among `events`. */
const did = (events, what) => events.filter((e) => e.type === 'storm' && e.what === what);
/** Steps till the Storm Fort does `what`, you flown by `fly`: everything that happened by then. */
function until(sim, what, fly, seconds = 6) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, fly(sim));
    events.push(...sim.drainEvents());
    if (did(events, what).length) return events;
  }
  assert.fail(`no ${what} in ${seconds} s: ${[...new Set(events.filter((e) => e.type === 'storm').map((e) => e.what))]}`);
}
const still = (at) => (sim) => { sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); };
const straight = (sim) => controls(sim, { throttle: 0 });
/** Stops its round after what is in the air. */
const lull = (boss) => { boss.ai.wait = Infinity; };

test('a dart: its gun glints once it is on you, then it flies, jolts and shocks, and lets go after its time', () => {
  const { sim, boss } = throwing('spear'), fly = still(sim.player.flight.position.clone()), had = layers(sim.player);
  until(sim, 'glint', fly);
  lull(boss);
  const from = sim.time;
  assert.equal(layers(sim.player), had);
  until(sim, 'dart', fly);
  assert.ok(Math.abs(sim.time - from - SPEAR.tell) < 0.05, `${(sim.time - from).toFixed(2)} s of glint`);
  until(sim, 'speared', fly);
  const scale = (had - layers(sim.player)) / SPEAR.damage;
  assert.ok(scale > 0, 'a jolt as it strikes');
  const [s] = boss.ai.spears;
  assert.deepEqual([s.mode, s.who], ['in', sim.player]);
  const events = run(sim, SPEAR.time + 0.1, () => fly(sim));
  assert.ok(Math.abs(had - layers(sim.player) - scale * (SPEAR.damage + (SPEAR.time / SPEAR.beat) * SPEAR.shock)) < 0.01, `${had - layers(sim.player)} in all`);
  assert.equal(did(events, 'snap').length, 0);
  run(sim, SPEAR.reel + 0.1, () => fly(sim));
  assert.equal(boss.ai.spears.length, 0);
});

test('a dart in you lets go at once if you pull past its reach, or shoot its gun away', () => {
  for (const how of ['pull', 'shoot']) {
    const { sim, boss } = throwing('spear'), here = sim.player.flight.position.clone();
    until(sim, 'speared', still(here));
    lull(boss);
    const gun = boss.ai.spears[0].part;
    if (how === 'pull') sim.player.flight.position.copy(gun.flight.position).add(new Vector3(0, 0, SPEAR.reach + 60));
    else gun.alive = false;
    const at = sim.player.flight.position.clone(), events = run(sim, 0.1, () => still(at)(sim)), had = layers(sim.player);
    assert.equal(did(events, 'snap').length, 1, how);
    run(sim, 1, () => still(at)(sim));
    assert.ok(layers(sim.player) >= had, `${how}: no more shocks`);
  }
});

test('a dart leads whoever flies on, and from far enough off misses whoever turns away as it leaves', () => {
  const full = (sim) => controls(sim, { throttle: 1 });
  for (const [name, fly, hits] of [['flies on', () => straight, true], ['flies on at full throttle', () => full, true], ['boosts off', () => (sim) => controls(sim, { aimDir: new Vector3(0, 1, 0), throttle: 1, boost: true }), false]]) {
    const { sim, boss } = throwing('spear', { off: 520 });
    sim.player.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
    if (fly() === full) { boss.ai.wait = 1.5; run(sim, 1.4, () => full(sim)); } // up to speed
    const before = fly() === full ? full : straight;
    until(sim, 'glint', before);
    lull(boss);
    run(sim, SPEAR.tell - 0.2, () => before(sim));
    const events = run(sim, 2, () => fly()(sim));
    assert.equal(did(events, 'speared').length, hits ? 1 : 0, name);
  }
});

test('a bolt: gas that follows you, then holds still, then the lightning down it; off its end by then is off it', () => {
  for (const [name, leaves] of [['stays', false], ['leaves', true]]) {
    const { sim, boss } = throwing('bolt', { off: 700 }), here = sim.player.flight.position.clone();
    until(sim, 'gas', still(here));
    lull(boss);
    const [b] = boss.ai.bolts, had = layers(sim.player), coil = headOf(boss, b.part, new Vector3());
    run(sim, BOLT.grow - 0.1, () => still(here)(sim));
    assert.ok(b.mark.distanceTo(here) < 1, 'it follows');
    run(sim, 0.15, () => still(here)(sim));
    const held = b.mark.clone(), to = leaves ? here.clone().add(new Vector3(40, 0, 0)) : here;
    run(sim, BOLT.hold[0] - 0.2, () => still(to)(sim));
    assert.ok(b.mark.equals(held), 'and then does not');
    assert.equal(layers(sim.player), had, 'gas alone does nothing');
    const events = run(sim, 0.4, () => still(to)(sim)), [hit] = did(events, 'bolt');
    assert.ok(hit.to.distanceTo(held) < 1e-6, `${hit.to.distanceTo(held)} from where it held`);
    assert.ok(hit.pos.distanceTo(coil) < 40, `${hit.pos.distanceTo(coil)} from its coil`);
    assert.equal(layers(sim.player) < had, !leaves, name);
    assert.equal(did(events, 'bolt').length, 1);
  }
});

test('a bolt leaves the nearest great coil that stands; of several the next follows from another; with none, the spire', () => {
  const { sim, boss } = throwing('bolt', { phase: 3, off: 600, many: 2 }), fly = still(sim.player.flight.position.clone());
  until(sim, 'gas', fly);
  const parts = boss.ai.bolts.map((b) => b.part), near = (p) => p.flight.position.distanceTo(sim.player.flight.position);
  assert.deepEqual(parts, kindOf(boss, 'stormcoil').sort((a, b) => near(a) - near(b)).slice(0, 2).flatMap((p, i, two) => (i ? [p, two[0]] : [p])));
  assert.ok(Math.abs(boss.ai.bolts[0].t - boss.ai.bolts[1].t - BOLT.second) < 1e-6);
  for (const p of kindOf(boss, 'stormcoil')) p.alive = false;
  boss.ai.bolts.length = 0;
  Object.assign(boss.ai, { next: 1, wait: 0 });
  until(sim, 'gas', fly);
  assert.equal(boss.ai.bolts[0].part, null);
  assert.ok(headOf(boss, null, new Vector3()).y - boss.flight.position.y > 130, 'from the top of its keep');
});

test('with one great coil left there is no second bolt', () => {
  const { sim, boss } = throwing('bolt', { phase: 3, off: 600, many: 2 });
  for (const p of kindOf(boss, 'stormcoil').slice(1)) p.alive = false;
  until(sim, 'gas', still(sim.player.flight.position.clone()));
  assert.deepEqual(boss.ai.bolts.map((b) => b.part), [kindOf(boss, 'stormcoil')[0]]);
});

test('of two darts at once the second leaves another gun, and SPEAR.second later', () => {
  const { sim, boss } = throwing('spear', { phase: 3, many: 2 }), fly = still(sim.player.flight.position.clone());
  until(sim, 'dart', fly);
  lull(boss);
  const first = sim.time;
  until(sim, 'dart', fly);
  assert.ok(Math.abs(sim.time - first - SPEAR.second) < 0.25, `${(sim.time - first).toFixed(2)} s apart`);
  assert.equal(new Set(boss.ai.spears.map((s) => s.part)).size, 2);
});

test('from phase to phase a dart flies faster and a bolt holds still for less, though never under what is seen and answered', () => {
  for (const by of [SPEAR.speed, BOLT.hold.map((t) => -t)]) assert.ok(by[0] < by[1] && by[1] < by[2], by.join(' '));
  assert.ok(BOLT.hold[2] >= 0.6);
});

test('its coil shot away before a bolt strikes, it does not', () => {
  for (const after of [0.1, BOLT.grow + 0.2]) {
    const { sim, boss } = throwing('bolt', { off: 440 }), here = sim.player.flight.position.clone(), had = layers(sim.player);
    until(sim, 'gas', still(here));
    lull(boss);
    run(sim, after, () => still(here)(sim));
    boss.ai.bolts[0].part.alive = false;
    const events = run(sim, 2.5, () => still(here)(sim));
    assert.deepEqual([did(events, 'bolt').length, layers(sim.player)], [0, had]);
  }
});

test('the spear gun near you shot away, its darts are gone from the round, and no bolt takes their place', () => {
  const { sim, boss } = throwing('spear'), here = sim.player.flight.position.clone();
  for (const p of kindOf(boss, 'speargun')) p.alive = false;
  const events = run(sim, 2, () => still(here)(sim));
  assert.deepEqual(['glint', 'gas'].map((what) => did(events, what).length), [0, 0]);
  assert.equal(boss.ai.next, 1);
});

test('the fort can fall to what one of its own hits sets off: the rest of what was in the air goes with it', () => {
  const { sim, boss } = throwing('bolt', { off: 300 }), me = sim.player;
  boss.ai.bolts = [0, 1].map((i) => ({ of: BOLT, part: boss.parts.filter((p) => p.role === 'stormcoil')[i], who: me, t: -DT / 2, from: new Vector3(), mark: me.flight.position.clone(), to: null, serial: i + 1 }));
  let hits = 0;
  stepStorm(boss, DT, {
    each: (fn) => fn(me), radius: () => 5, stopped: () => false, emit() {}, throwBall: assert.fail,
    damage() { hits++; boss.alive = false; sim.boss = null; },
  });
  assert.equal(hits, 1);
});

test('what is for a wingman warns them from the glint or the gas till it lands, though yours comes meanwhile', () => {
  for (const what of ['spear', 'bolt']) {
    const sim = bossSim({ boss: 'stormfort', number: 8, wing: 1, mates: 1, seed: 2 }), { boss, player } = sim, [mate] = sim.wing;
    sim.obstacleGrid.clear();
    landed(boss);
    const stand = () => { for (const [s, x] of [[player, -60], [mate, 60]]) { s.flight.position.copy(boss.flight.position).add(new Vector3(x, 20, 330)); s.flight.velocity.set(0, 0, 0); s.dmg.hull = s.dmg.hullMax; } };
    stand();
    markFor(boss, sim, what, { seen: true, may: () => true });
    boss.ai.marks[what].wing = true;
    Object.assign(boss.ai, { next: ROUNDS[0].at.findIndex((a) => a[1] === what), wait: 0 });
    let on = false, done = false;
    for (let i = 0; i < 4 / DT && !done; i++) {
      stand();
      sim.step(DT, controls(sim, { throttle: -1 }));
      for (const e of sim.drainEvents()) if (e.type === 'storm') {
        if (e.mate === mate.id && (e.what === 'glint' || e.what === 'gas')) on = true;
        if ((e.what === 'speared' && e.mate === mate.id) || e.what === 'bolt') done = true;
      }
      if (on && !done) assert.ok(sim.enemies.some((x) => warned(x, mate, sim.time)), `${what} at ${(i * DT).toFixed(2)} s`);
    }
    assert.ok(on && done, what);
  }
});

test('a rock in the way stops a bolt and a dart', () => {
  for (const what of ['bolt', 'spear']) {
    const { sim, boss } = throwing(what), here = sim.player.flight.position.clone(), had = layers(sim.player);
    sim.bodies.push({ pos: here.clone().lerp(boss.flight.position, 0.35), radius: 60, harm: 60 });
    until(sim, what === 'bolt' ? 'gas' : 'glint', still(here));
    lull(boss);
    run(sim, 3, () => still(here)(sim));
    assert.equal(layers(sim.player), had, what);
  }
});

test('balls of lightning drift after you, and one shot breaks one; they go with the fort', () => {
  const { sim, boss } = throwing('balls', { off: 500 }), here = sim.player.flight.position.clone(), balls = [];
  until(sim, 'balls', still(here));
  lull(boss);
  sim.ordnance.forEachActive((o) => { if (o.ball) balls.push(o); });
  assert.equal(balls.length, BALL.count);
  assert.ok(balls.every((o) => o.target === sim.player && Math.abs(o.vel.length() - BALL.speed) < 1e-6));
  run(sim, 1, () => still(here)(sim)); // clear of its coil
  const [shot, other] = balls;
  sim.projectiles.spawn({ pos: shot.pos.clone().addScaledVector(shot.vel, 12 / BALL.speed), vel: shot.vel.clone().multiplyScalar(-4), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.1, () => still(here)(sim));
  assert.deepEqual([shot.active, other.active], [false, true]);
  const had = layers(sim.player);
  let least = had;
  run(sim, 7, () => { least = Math.min(least, layers(sim.player)); return still(here)(sim); });
  assert.ok(!other.active && least < had, 'the other reaches you');
  Object.assign(boss.ai, { next: ROUNDS[0].at.findIndex((a) => a[1] === 'balls'), wait: 0 });
  until(sim, 'balls', still(here));
  Object.assign(boss, { phase: 3 });
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 150, 0)), vel: new Vector3(0, -500, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.5, () => still(here)(sim));
  assert.equal(boss.alive, false);
  let left = 0;
  sim.ordnance.forEachActive((o) => { left += o.ball; });
  assert.equal(left, 0);
});

test('with no wing its round keeps its beat: what is due, when it is due, in every phase, and a dart is a bolt to a ship past its wires, a surge to one past its front', () => {
  for (const [phase, off] of [[1, 300], [2, 300], [3, 300], [1, 700]]) {
    const { sim, boss } = throwing('spear', { phase, off }), here = sim.player.flight.position.clone(), away = here.clone().sub(boss.flight.position), { long, at } = ROUNDS[phase - 1], seen = [];
    boss.ai.next = 0;
    sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6;
    let wires = 0, gas = 0, balls = 0, chains = 0;
    const from = sim.time;
    for (let i = 0; i < (long - 0.1) / DT; i++) {
      const { next } = boss.ai;
      sim.step(DT, still(here.copy(boss.flight.position).add(away))(sim)); // as far off, though it drifts
      if (boss.ai.next !== next) seen.push([sim.time - from, at[next][1]]);
      for (const e of sim.drainEvents()) if (e.type === 'storm') { wires += e.what === 'glint'; gas += e.what === 'gas'; balls += e.what === 'balls'; chains += e.what === 'feel'; }
    }
    assert.deepEqual(seen.map((s) => s[1]), at.map((a) => a[1]));
    seen.forEach(([t], i) => assert.ok(Math.abs(t - at[i][0]) < 0.1, `${at[i]} at ${t.toFixed(2)}`));
    const of = (what) => at.filter((a) => a[1] === what).length, darts = at.reduce((n, a) => n + (a[1] === 'spear' ? a[2] ?? 1 : 0), 0); // still, you have no way for a wall to cross: a bolt
    const bolts = of('bolt') + of('wall'); // …as a dart is past its wires, and a surge past where its front comes
    assert.deepEqual([wires, gas, balls, chains], off < SPEAR.reach ? [darts, bolts, of('balls'), of('chain')] : [0, bolts + of('spear') + of('surge'), of('balls'), of('chain')], `phase ${phase} at ${off}: ${[wires, gas, balls, chains]}`);
  }
});

test('one meant for a wingman follows and strikes them, not you, and yours of the same is due a second later', () => {
  for (const what of ['spear', 'bolt', 'balls']) {
    const sim = bossSim({ boss: 'stormfort', number: 8, wing: 1, mates: 1, seed: 2 }), { boss, player } = sim, [mate] = sim.wing;
    const by = (x) => boss.flight.position.clone().add(new Vector3(x, 20, 330)), yours = by(-60), theirs = by(60);
    sim.obstacleGrid.clear();
    landed(boss);
    for (const s of [player, mate]) s.dmg.hull = s.dmg.hullMax = 1e5;
    sim.invincible = false;
    const next = ROUNDS[0].at.findIndex((a) => a[1] === what), hurtBy = { you: 0, mate: 0 };
    const step = () => {
      for (const [s, at] of [[player, yours], [mate, theirs]]) { s.flight.position.copy(at); s.flight.velocity.set(0, 0, 0); }
      const had = [layers(player), layers(mate)];
      sim.step(DT, controls(sim, { throttle: -1 }));
      hurtBy.you += Math.max(0, had[0] - layers(player));
      hurtBy.mate += Math.max(0, had[1] - layers(mate));
      return sim.drainEvents().filter((e) => e.type === 'storm');
    };
    markFor(boss, sim, what, { seen: true, may: () => true }); // its next of these is a wingman's
    boss.ai.marks[what].wing = true;
    Object.assign(boss.ai, { next, wait: 0 });
    const told = step();
    assert.ok(boss.ai.next === next && Math.abs(boss.ai.wait - GAP) < 0.1, `${what}: yours in ${boss.ai.wait.toFixed(2)} s`);
    boss.ai.wait = Infinity;
    for (let i = 0; i < 2 / DT; i++) told.push(...step());
    assert.equal(told[0]?.mate, mate.id, `${what}: whose it is`);
    for (let i = 0; i < 9 / DT; i++) step();
    assert.ok(hurtBy.mate > 0 && hurtBy.you === 0, `${what}: ${JSON.stringify(hurtBy)}`);
  }
});

test('downed, it holds together for FALLS seconds, its blasts walking round its ring, then its thirds part from its keep each its own way', () => {
  const { sim, boss } = met({ off: 700 }), blasts = [], sizes = [];
  Object.assign(boss, { phase: 3 });
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 150, 0)), vel: new Vector3(0, -500, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  for (const e of run(sim, FALLS + 0.6, () => controls(sim, { throttle: -1 }))) if (e.type === 'explode' && e.id === -1) {
    blasts.push(e.pos.clone().sub(boss.flight.position).applyQuaternion(boss.flight.quaternion.clone().invert()));
    sizes.push(e.size);
  }
  assert.equal(boss.alive, false);
  const pieces = sim.wreckHulks.filter((h) => h.piece), { fall } = pieces[0].piece;
  assert.deepEqual([0, 1, 2, 3].map((n) => pieces.filter((h) => h.piece.n === n).length), [3, 3, 3, 3]);
  assert.equal(blasts.length, 11, 'seven as it holds together, four as it parts');
  assert.deepEqual(sizes.slice(-4), Array(4).fill(boss.plan.falls.large), 'four at once, so each is small: they must not light the whole screen');
  assert.ok(boss.plan.falls.large < 15);
  assert.ok(new Set(blasts.filter((p) => Math.hypot(p.x, p.z) > 150).map((p) => Math.floor((Math.atan2(p.x, p.z) + Math.PI) / (Math.PI / 3)))).size >= 5, 'all round the ring');
  const at = (n, time) => { const p = new Vector3(); piecePose(fall, n, time, p, new Quaternion()); return p; };
  for (let n = 0; n < 3; n++) {
    const from = at(n, fall.time + FALLS), to = at(n, fall.time + 12), out = from.clone().sub(at(3, fall.time + FALLS)).setY(0).normalize();
    assert.ok(to.clone().sub(from).dot(out) > 40, `third ${n} goes out: ${to.clone().sub(from).dot(out).toFixed(0)}`);
  }
});
