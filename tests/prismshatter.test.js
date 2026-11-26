// The Prism's shatter (docs/superpowers/specs/2026-11-27-prism-boss-design.md, The shatter; Shatter and fuse): at 30%
// it breaks into three shards that fight on under its one record, each with a lance of its own, and fuses back from
// them on a timer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, MAX_ENEMIES, POINTS, createSim } from '../src/sim/world.js';
import { BEAMS, BOSS_PHASES, SHARD_LANCE, bodily } from '../src/sim/boss.js';
import { ROLE_STATS, targetable } from '../src/sim/ai.js';
import { bossBar } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { bulk } from '../src/sim/wing.js';
import { targetOf } from '../src/sim/showpilot.js';
import { DT, arena, controls, landed } from './simkit.js';

const DEG = Math.PI / 180;
const RULE = ROLE_STATS.prism.shatter;
const ofType = (events, type) => events.filter((e) => e.type === type);
const shardsOf = (boss) => boss.parts.filter((p) => p.alive && p.role === 'shard');
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

/** A quiet arena with a prism 420 ahead, its lance resting; the player held where they start, mortal and deep-hulled. */
function shatterArena(seed = 5) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -420), 'prism'));
  boss.ai.beam.timer = Infinity;
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e6;
  d.shield = d.shieldMax = 0;
  const home = sim.player.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
  };
  hold();
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss, hold };
}

/** Step `seconds` (or until `until()`), holding the player; returns every event. */
function fly(sim, hold, seconds, until = () => false) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT) && !until(); i++) {
    hold();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** The boss hurt into its third phase (to 29%), then one step: it shatters on it. Returns that step's events. */
function shatter(sim, boss, hold) {
  boss.dmg.hull = 0.29 * boss.dmg.hullMax;
  sim.updateBossPhase();
  sim.drainEvents();
  return fly(sim, hold, DT);
}

/** A player bolt of `damage` at `ship` from 40 off, along the line from the player. */
function bolt(sim, ship, damage) {
  const at = ship.flight.position, dir = at.clone().sub(sim.player.flight.position).normalize();
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(dir, -(ship.radius + 40)), vel: dir.multiplyScalar(1200), damage, owner: 'player', life: 1, radius: 0.6 });
}

// ---------- its numbers ----------

test('the rule: three shards, fusing after 24 s, whole for 12 s, 5% back, in its third phase; a shard and its lance', () => {
  assert.deepEqual(RULE, { into: 'shard', count: 3, fuse: 24, whole: 12, regain: 0.05, meet: 1.4, spread: 0.45, kick: 30 });
  assert.deepEqual(BOSS_PHASES.prism.map((p) => p.shatters === true), [false, false, true]);
  const s = ROLE_STATS.shard;
  assert.deepEqual([s.class, s.shield, POINTS.shard, s.flight.maxSpeed, s.flight.boostSpeed], ['structure', 0, 300, 45, 110]);
  assert.deepEqual(BEAMS.shard, { charge: 1.6, sweep: 2.5, track: 60, range: 900, damage: 32, width: 3, fan: 4 * DEG });
  assert.deepEqual(SHARD_LANCE, { cooldown: 6, passes: 1, arc: 110 * DEG, split: 2 });
});

test('a shard plan: radius 32–38, a faceted crystal with an emitter on its front and a hit shape, nothing mounted', () => {
  for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), 'shard');
    assert.ok(p.radius >= 32 && p.radius <= 38, `radius ${p.radius}`);
    assert.ok(p.boxes.length > 0, 'a hit shape');
    assert.equal(p.mounts?.length ?? 0, 0);
    const [x, y, z] = p.emitter;
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9 && z < 0, 'on its front, on its upright axis');
    assert.ok(p.parts.some((q) => q.sides === 6), 'faceted');
  }
});

// ---------- the shatter ----------

test('entering its third phase it shatters at once into three shards whose hulls sum to its own; its ship leaves the fight', () => {
  const { sim, boss, hold } = shatterArena();
  const hull = 0.29 * boss.dmg.hullMax, score = sim.score, at = boss.flight.position.clone();
  const ev = shatter(sim, boss, hold);
  const shards = shardsOf(boss);
  assert.equal(shards.length, 3);
  assert.ok(near(shards.reduce((s, x) => s + x.dmg.hull, 0), hull), 'their hulls sum to its own');
  for (const s of shards) {
    assert.equal(s.mount.host, boss, 'each of it');
    assert.equal(s.mount.free, true, 'flying free');
    assert.ok(sim.enemies.includes(s));
    assert.ok(Math.abs(s.flight.position.distanceTo(at) - RULE.spread * boss.radius) < RULE.kick * 2 * DT + 1, 'broken off spread of its radius out');
  }
  assert.ok(!sim.enemies.includes(boss), 'its ship left the fight');
  assert.ok(boss.alive && sim.boss === boss, 'one record, still the boss');
  assert.ok(boss.parts.filter((p) => p.role === 'reflector').every((p) => !p.alive), 'its plates broke off');
  assert.equal(sim.score, score, 'unscored');
  assert.equal(ofType(ev, 'bossShatter').length, 1);
  assert.ok(ofType(ev, 'despawn').some((e) => e.id === boss.id));
  assert.equal(bodily(boss), false);
});

test('a hit on a shard lowers the bar by as much; the bar shows the pooled hull', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const [s] = shardsOf(boss), bar = bossBar(sim).hull, shardHull = s.dmg.hull;
  bolt(sim, s, 40);
  fly(sim, hold, 0.3);
  assert.ok(s.dmg.hull < shardHull, 'the shard took it');
  assert.ok(near((bar - bossBar(sim).hull) * boss.dmg.hullMax, shardHull - s.dmg.hull, 1e-6));
  assert.equal(bossBar(sim).name, 'PRISM', 'one bar throughout');
});

test('its fuse strip empties as its fuse runs down; whole, it has none', () => {
  const { sim, boss, hold } = shatterArena();
  assert.equal(bossBar(sim).fuse, null);
  shatter(sim, boss, hold);
  assert.ok(bossBar(sim).fuse > 0.99);
  fly(sim, hold, RULE.fuse / 2);
  assert.ok(Math.abs(bossBar(sim).fuse - 0.5) < 0.01, `${bossBar(sim).fuse}`);
});

test('after its fuse its shards fly together and fuse: back in the fight at their mean, pooled hull plus 5%, the shards gone unscored', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  for (const s of shardsOf(boss)) s.dmg.hull = 100;
  const score = sim.score;
  const early = fly(sim, hold, RULE.fuse - 0.5);
  assert.equal(ofType(early, 'shardsFusing').length, 0);
  const ev = fly(sim, hold, 60, () => !boss.split);
  assert.equal(ofType(ev, 'shardsFusing').length, 1);
  assert.equal(ofType(ev, 'bossFuse').length, 1);
  assert.equal(boss.split, null);
  assert.ok(sim.enemies.includes(boss), 'back in the fight');
  assert.ok(ofType(ev, 'spawn').some((e) => e.ship === boss));
  assert.ok(near(boss.dmg.hull, 300 + RULE.regain * boss.dmg.hullMax));
  assert.equal(shardsOf(boss).length, 0, 'its shards are gone');
  assert.ok(!boss.parts.some((p) => p.role === 'shard'), 'and dropped from its parts');
  assert.equal(ofType(ev, 'explode').length, 0, 'none exploded');
  assert.equal(sim.score, score, 'unscored');
  assert.equal(boss.phase, 3);
  assert.equal(bodily(boss), true);
});

test("shattering again, a shard pays only if its place's share is unpaid; a paid one pays nothing and leaves the combo", () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const first = shardsOf(boss), start = sim.score;
  bolt(sim, first[0], 1e6); // one shard down (paid), and the other two fuse back unpaid
  fly(sim, hold, 0.3, () => !first[0].alive);
  for (const s of first.slice(1)) s.dmg.hull = 100;
  fly(sim, hold, 60, () => !boss.split);
  assert.equal(boss.split, null, 'fused');
  fly(sim, hold, RULE.whole + 1, () => boss.split);
  assert.ok(boss.split, 'shattered again');
  const [a, b, c] = shardsOf(boss); // in the same places as the first shattering's
  [sim.combo, sim.comboTimer] = [3, 1];
  const score = sim.score;
  bolt(sim, a, 1e6);
  const ev = fly(sim, hold, 0.3, () => !a.alive);
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]), [['shard', 0]], "its place's share was paid");
  assert.equal(sim.score, score);
  assert.equal(sim.combo, 3, 'not raised');
  assert.ok(sim.comboTimer < 1, 'nor its window restarted');
  bolt(sim, b, 1e6);
  bolt(sim, c, 1e6);
  const last = fly(sim, hold, 0.3, () => boss.alive === false);
  // outside a run the prism's kills share 1,180 points: 858 its own and 64 a shard, each place's paid once
  assert.deepEqual(ofType(last, 'kill').map((k) => [k.role, k.points]).sort(), [['prism', 858], ['shard', 64], ['shard', 64]]);
  assert.equal(boss.alive, false);
  assert.equal(sim.score - start, 858 + 3 * 64, 'the whole fight paid each place once, however often it shattered');
});

test('fusing, its shards fire nothing and fly to their mean at their boost', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  fly(sim, hold, RULE.fuse + DT);
  assert.ok(boss.split.fusing);
  const ev = fly(sim, hold, 1);
  assert.equal(ofType(ev, 'beamCharge').length, 0);
  assert.ok(shardsOf(boss).every((s) => s.ai.beam.mode === 'idle'), 'their lances broken off');
  assert.ok(shardsOf(boss).some((s) => s.flight.velocity.length() > ROLE_STATS.shard.flight.maxSpeed + 1), 'boosting');
});

test('it fuses no higher than the top of its phase, and stays in it', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  for (const s of shardsOf(boss)) s.dmg.hull = 0.2 * boss.dmg.hullMax;
  fly(sim, hold, 80, () => !boss.split);
  assert.equal(boss.split, null);
  assert.ok(near(boss.dmg.hull, 0.3 * boss.dmg.hullMax));
  assert.equal(boss.phase, 3);
});

test('whole again, it fires its lance for 12 s, then shatters again', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  fly(sim, hold, 80, () => !boss.split);
  assert.equal(boss.split, null);
  fly(sim, hold, RULE.whole - 0.2);
  assert.equal(boss.split, null);
  const ev = fly(sim, hold, 0.4);
  assert.ok(boss.split);
  assert.equal(ofType(ev, 'bossShatter').length, 1);
  assert.equal(shardsOf(boss).length, 3);
});

// ---------- the shards ----------

test('its shards circle the player at about 300 and fire their own lances, staggered 2 s apart from the break', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const times = [];
  let t = 0;
  for (let i = 0; i < Math.round(7 / DT); i++) {
    hold();
    sim.step(DT, controls(sim));
    t += DT;
    for (const e of ofType(sim.drainEvents(), 'beamCharge')) times.push([e.role, t]);
  }
  assert.deepEqual(times.map(([role]) => role), ['shard', 'shard', 'shard']);
  times.forEach(([, at], k) => assert.ok(Math.abs(at - 2 * (k + 1)) < 0.05, `charge ${k} at ${at.toFixed(2)}`));
  fly(sim, hold, 13);
  const p = sim.player.flight.position;
  for (const s of shardsOf(boss)) {
    const d = s.flight.position.distanceTo(p);
    assert.ok(d > 200 && d < 400, `a shard at ${d.toFixed(0)}`);
  }
});

// ---------- its end ----------

test('its last shard destroyed destroys it, by whoever destroyed it: its score and its defeat; no wreck where it has no body', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const [a, b, c] = shardsOf(boss);
  bolt(sim, a, 1e6);
  fly(sim, hold, 0.3);
  assert.ok(!a.alive && boss.alive, 'one shard down, the boss stands');
  assert.ok(near(boss.dmg.hull, b.dmg.hull + c.dmg.hull));
  const score = sim.score;
  bolt(sim, b, 1e6);
  bolt(sim, c, 1e6); // two in one step, as a blast takes them
  const ev = fly(sim, hold, 0.3);
  assert.equal(boss.alive, false);
  assert.equal(sim.boss, null);
  assert.equal(sim.defeated.prism, 1);
  // outside a run a boss pays as in sector 1: the prism 236, half in its kills, 1,180 points split by 4000 : 3 × 200
  // (its mirrors) : 3 × 300 (one shattering's shards), so 858 its own and 64 a shard
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]).sort(), [['prism', 858], ['shard', 64], ['shard', 64]]);
  assert.equal(sim.score - score, 858 + 2 * 64);
  const down = ofType(ev, 'explode').filter((e) => e.id === boss.id);
  assert.equal(down.length, 1);
  assert.equal(down[0].wreck, null);
});

test('debug: destroying the boss while it is split takes its shards with it, unscored', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const score = sim.score;
  sim.killAllEnemies();
  assert.equal(boss.alive, false);
  assert.equal(sim.boss, null);
  assert.equal(shardsOf(boss).length, 0);
  assert.equal(sim.score, score);
});

test('a split boss is never bumped into, targeted or chased; its shards are', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  assert.equal(targetable(boss), false);
  assert.ok(shardsOf(boss).every(targetable));
  const m = sim.ordnance.spawn({ kind: 'missile', pos: sim.player.flight.position.clone(), vel: new Vector3(0, 0, -200), damage: 50, life: 5, turnRate: 3, target: boss, targetId: boss.id });
  fly(sim, hold, DT);
  assert.equal(m.target, null, 'a missile locked on it loses it');
  const at = boss.flight.position.clone();
  sim.player.flight.position.copy(at);
  sim.player.flight.velocity.set(0, 0, 0);
  sim.step(DT, controls(sim));
  sim.drainEvents();
  assert.ok(sim.player.flight.position.distanceTo(at) < 1, 'not pushed out of where its body was');
});

test("split, it still takes one flier's room under MAX_ENEMIES: a pack called meanwhile cannot put the fuse over it", () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  let spawned = 0;
  while (sim.spawnEnemy('dart', new Vector3(0, 300 + spawned * 20, 0))) spawned++;
  assert.equal(spawned, MAX_ENEMIES - 1, 'the split prism is one of the eight');
});

test("a split boss's readers see its shards, not the body it no longer has: the radar, a wingman's bulk, the show's pilot", () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const shards = shardsOf(boss);
  const out = createBlips(), me = { position: sim.player.flight.position, quaternion: sim.player.flight.quaternion };
  const marks = out.slice(0, radarBlips(sim, me, [], out)).map((b) => b.shape);
  assert.ok(!marks.includes('diamond'), 'no boss mark');
  assert.equal(marks.filter((s) => s === 'dot').length, 3, 'a dot for each shard');
  const round = bulk(sim).map((b) => b.pos);
  assert.ok(!round.includes(boss.flight.position), 'no bulk where its body was');
  for (const s of shards) assert.ok(round.includes(s.flight.position), 'each shard flown round');
  const staged = { ships: [boss], structures: [], rocks: [] };
  assert.ok(shards.includes(targetOf({ sim, staged })), 'the stand-in goes for a shard');
});

test('its shards are built from its look: the same shards each time it shatters', () => {
  const designs = (seed) => {
    const { sim, boss, hold } = shatterArena(seed);
    shatter(sim, boss, hold);
    const first = shardsOf(boss).map((s) => s.plan.design + s.plan.radius);
    fly(sim, hold, 80, () => !boss.split);
    fly(sim, hold, RULE.whole + 0.2);
    return [first, shardsOf(boss).map((s) => s.plan.design + s.plan.radius)];
  };
  const [a, again] = designs(5);
  assert.deepEqual(again, a, 'the same shards again');
});

test("a part of its boss's that is not one of its shards stays out of them: not pooled, not in their mean, not fused away", () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const other = sim.spawnEnemy('strafer', boss.flight.position.clone().add(new Vector3(2000, 0, 0)));
  other.mount = { host: boss, free: true }; // as a launched part flies, alongside the shards
  boss.parts.push(other);
  for (const s of shardsOf(boss)) s.dmg.hull = 100;
  bolt(sim, shardsOf(boss)[0], 10);
  fly(sim, hold, 0.3);
  const shards = shardsOf(boss);
  assert.ok(near(boss.dmg.hull, shards.reduce((sum, s) => sum + s.dmg.hull, 0)), 'the bar pools its shards alone');
  assert.ok(boss.flight.position.distanceTo(other.flight.position) > 1000, 'it is at its shards, not drawn toward the other');
  other.flight.position.copy(boss.flight.position).add(new Vector3(2000, 0, 0));
  fly(sim, hold, 120, () => !boss.split);
  assert.equal(boss.split, null, 'it fused without waiting on the other');
  assert.equal(other.alive, true, 'the other is not fused away');
});

// ---------- the sector ----------

/** A run of sector 7 planned with a prism, its waves skipped, up to the prism's arrival (invincible). */
function stageSim(seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 7, boss: 'prism' } });
  sim.invincible = true;
  const step = () => { sim.step(DT, controls(sim)); sim.drainEvents(); };
  for (let w = 0; w < sim.waveTotal; w++) {
    for (let i = 0; i < Math.round(((w === 0 ? ARRIVE_TIME : BREATHER) + 0.1) / DT); i++) step();
    sim.skipWave();
    step();
  }
  for (let i = 0; i < Math.round((BOSS_DELAY + 0.1) / DT); i++) step();
  return sim;
}

test('in a sector planned with it, its last shard destroyed clears the sector and scores it', () => {
  const sim = stageSim();
  const boss = sim.boss;
  assert.equal(boss?.role, 'prism');
  for (let i = 0; i < 600 && boss.arrival > 0; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  boss.dmg.hull = 0.29 * boss.dmg.hullMax;
  sim.updateBossPhase();
  for (let i = 0; i < 10 && !boss.split; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(boss.split, 'it shattered');
  const score = sim.score, ev = [];
  for (const s of shardsOf(boss)) bolt(sim, s, 1e6);
  for (let i = 0; i < 20; i++) { sim.step(DT, controls(sim)); ev.push(...sim.drainEvents()); }
  assert.equal(boss.alive, false);
  assert.equal(sim.boss, null);
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['prism']);
  assert.equal(sim.defeated.prism, 1);
  const kills = ofType(ev, 'kill'), [clear] = ofType(ev, 'sectorClear');
  assert.deepEqual(kills.map((k) => k.role).sort(), ['prism', 'shard', 'shard', 'shard'], 'it and its shards scored');
  assert.ok(kills.every((k) => k.points > 0));
  assert.equal(sim.score - score, kills.reduce((n, k) => n + k.points, 0) + clear.bonus + clear.boss, 'and the clear');
});
