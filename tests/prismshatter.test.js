// The Prism coming apart and back (docs/superpowers/specs/2026-12-24-four-bosses-design.md, §5): at 60% it comes apart
// into its three ships, which fight on under its one record, and locks again on a timer while all three live. What each
// does in between: prismships.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, MAX_ENEMIES, POINTS, createSim } from '../src/sim/world.js';
import { BOSS_PHASES, bodily } from '../src/sim/boss.js';
import { SHIP_REACH } from '../src/gen/warships/prism.js';
import { ROLE_STATS, targetable } from '../src/sim/ai.js';
import { bossBar } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { bulk } from '../src/sim/wing.js';
import { targetOf } from '../src/sim/showpilot.js';
import { DT, arena, controls, landed } from './simkit.js';

const RULE = ROLE_STATS.prism.shatter;
const ofType = (events, type) => events.filter((e) => e.type === type);
const shipsOf = (boss) => boss.parts.filter((p) => p.alive && RULE.into.includes(p.role));
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

/** A quiet arena with a prism 420 ahead, its guns resting; the player held where they start, mortal and deep-hulled. */
function shatterArena(seed = 5) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -420), 'prism'));
  boss.ai.next = Infinity;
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

/** The boss hurt into its second phase (to 59%), then one step: it comes apart on it. Returns that step's events. */
function shatter(sim, boss, hold) {
  boss.dmg.hull = 0.59 * boss.dmg.hullMax;
  sim.updateBossPhase();
  sim.drainEvents();
  return fly(sim, hold, DT);
}

/** A player bolt of `damage` into `ship`'s middle, from inside it: just parted, the others lie across any line to it. */
function bolt(sim, ship, damage) {
  const at = ship.flight.position, dir = at.clone().sub(sim.player.flight.position).normalize();
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(dir, -4), vel: dir.multiplyScalar(1200), damage, owner: 'player', life: 1, radius: 0.6 });
}

// ---------- its numbers ----------

test('the rule: three ships of its own, flying together after 20 s while all live, whole for 8 s, from its second phase on', () => {
  assert.deepEqual(RULE, { into: ['lancer', 'guard', 'splinter'], fuse: 20, whole: 8, meet: 6, line: 0.06, kick: 30 });
  assert.deepEqual(BOSS_PHASES.prism.map((p) => p.shatters === true), [false, true, true]);
  for (const role of RULE.into) assert.deepEqual([ROLE_STATS[role].class, ROLE_STATS[role].shield, POINTS[role]], ['structure', 0, 300]);
});

test('its three ships are each their own size, with a muzzle and a hit shape, nothing mounted', () => {
  for (const role of RULE.into) {
    const p = planShip(createRng(1), role);
    assert.deepEqual([p.design, p.radius], [role, SHIP_REACH[role]]);
    assert.ok(p.boxes.length > 0, 'a hit shape');
    assert.equal(p.mounts?.length ?? 0, 0);
    assert.ok(p.emitter[0] === 0 && p.emitter[2] < 0, 'its muzzle ahead of it');
  }
});

// ---------- the shatter ----------

test('at 60% it comes apart at once, unsealed, into three ships with an even share each of its hull; its ship leaves the fight', () => {
  const { sim, boss, hold } = shatterArena();
  const hull = 0.59 * boss.dmg.hullMax, score = sim.score, at = boss.flight.position.clone();
  const ev = shatter(sim, boss, hold);
  const ships = shipsOf(boss);
  assert.equal(ships.length, 3);
  for (const s of ships) {
    assert.ok(near(s.dmg.hull, hull / 3) && near(s.dmg.hullMax, boss.dmg.hullMax / 3), 'a third');
    assert.ok(s.dmg.staying.knee > 0, 'hardening as it does');
    assert.equal(s.mount.host, boss, 'each of it');
    assert.equal(s.mount.free, true, 'flying free');
    assert.ok(sim.enemies.includes(s));
    const place = new Vector3(...boss.plan.apart[s.role].at).applyQuaternion(boss.flight.quaternion).add(at);
    assert.ok(s.flight.position.distanceTo(place) < RULE.kick * 2 * DT + 1, 'from where it lay in the whole');
    assert.ok(s.flight.quaternion.angleTo(boss.flight.quaternion) < 0.02, 'in line with it');
  }
  assert.ok(!sim.enemies.includes(boss), 'its ship left the fight');
  assert.ok(boss.alive && sim.boss === boss, 'one record, still the boss');
  assert.equal(ofType(ev, 'bossSeal').length, 0, 'no mark sealed it');
  const guard = ships.find((s) => s.role === 'guard');
  assert.ok(boss.parts.filter((p) => p.role === 'reflector').every((p) => p.alive && p.mount.on === guard), 'its mirrors on the Guard');
  assert.equal(sim.score, score, 'unscored');
  assert.equal(ofType(ev, 'bossShatter').length, 1);
  assert.ok(ofType(ev, 'despawn').some((e) => e.id === boss.id));
  assert.equal(bodily(boss), false);
});

test('a hit on a ship lowers the bar by as much; the bar shows the pooled hull', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const [s] = shipsOf(boss), bar = bossBar(sim).hull, shipHull = s.dmg.hull;
  bolt(sim, s, 40);
  fly(sim, hold, 0.3);
  assert.ok(s.dmg.hull < shipHull, 'the ship took it');
  assert.ok(near((bar - bossBar(sim).hull) * boss.dmg.hullMax, shipHull - s.dmg.hull, 1e-6));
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

test('after its fuse its ships fly together and lock: back in the fight where they met, with just their hull, the ships gone unscored, its mirrors on it again', () => {
  const { sim, boss, hold } = shatterArena();
  boss.ai.glide = 9; // under way as it parted
  shatter(sim, boss, hold);
  const pools = { lancer: 200, guard: 100, splinter: 50 };
  for (const s of shipsOf(boss)) s.dmg.hull = pools[s.role];
  const score = sim.score;
  const early = fly(sim, hold, RULE.fuse - 0.5);
  assert.equal(ofType(early, 'lockingUp').length, 0);
  const ev = fly(sim, hold, 60, () => !boss.split);
  assert.equal(ofType(ev, 'lockingUp').length, 1);
  assert.equal(ofType(ev, 'bossFuse').length, 1);
  assert.equal(boss.split, null);
  assert.equal(boss.ai.glide, 0, 'no glide left from before');
  assert.ok(sim.enemies.includes(boss), 'back in the fight');
  assert.ok(ofType(ev, 'spawn').some((e) => e.ship === boss));
  assert.ok(near(boss.dmg.hull, 350), 'nothing healed');
  assert.ok(boss.parts.every((p) => p.role === 'reflector' && !p.mount.on), 'only its mirrors are its parts, on its own hull');
  assert.equal(ofType(ev, 'explode').length, 0, 'none exploded');
  assert.equal(sim.score, score, 'unscored');
  assert.equal(bodily(boss), true);
  boss.dmg.hull -= 175; // hurt as one, each has lost in proportion to what it had
  fly(sim, hold, RULE.whole + 0.2);
  for (const s of shipsOf(boss)) assert.ok(near(s.dmg.hull, pools[s.role] / 2), `${s.role} ${s.dmg.hull}`);
});

test('once one of them is down the others never fuse again: they fight on, and the last takes the Prism with it, each place paid once', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const [first, ...rest] = shipsOf(boss), start = sim.score;
  bolt(sim, first, 1e6);
  fly(sim, hold, 0.3, () => !first.alive);
  assert.equal(first.alive, false);
  fly(sim, hold, DT);
  assert.equal(bossBar(sim).fuse, null, 'no fuse runs');
  const ev = fly(sim, hold, RULE.fuse + 20);
  assert.equal(ofType(ev, 'lockingUp').length + ofType(ev, 'bossFuse').length, 0);
  assert.ok(boss.split && rest.every((s) => s.alive), 'the two fight on');
  assert.ok(ofType(ev, 'crystals').length > 4, 'the Splinter with them');
  for (const s of rest) bolt(sim, s, 1e6);
  const last = fly(sim, hold, 0.3, () => boss.alive === false);
  assert.deepEqual(ofType(last, 'kill').map((k) => k.role).sort(), ['guard', 'prism', 'splinter']);
  assert.equal(sim.score - start, 891 + 3 * 67);
});

test('one lost as they come together: the others break off and fight on', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  fly(sim, hold, RULE.fuse + 5, () => boss.split.fusing);
  assert.ok(boss.split.fusing);
  const [first] = shipsOf(boss);
  bolt(sim, first, 1e6);
  fly(sim, hold, 0.3, () => !first.alive);
  const ev = fly(sim, hold, 5);
  assert.equal(boss.split.fusing, false);
  assert.ok(ofType(ev, 'crystals').length > 2);
});

test('coming together, its ships fire nothing and fly to their places', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  fly(sim, hold, RULE.fuse + 5, () => boss.split.fusing);
  fly(sim, hold, DT);
  assert.equal(sim.lines.filter((l) => l.phase !== 'burn').length, 0, 'their lances broken off');
  const ev = fly(sim, hold, 2);
  assert.equal(ofType(ev, 'prismLance').length + ofType(ev, 'crystals').length + ofType(ev, 'boost').length, 0);
  assert.ok(shipsOf(boss).some((s) => s.flight.velocity.length() > 30), 'on their way');
});

test('they lock wherever you are as they come together: ahead of them, or straight over or under them', () => {
  for (const off of [new Vector3(0, 0, 600), new Vector3(0, 600, 0), new Vector3(1, -600, 0)]) {
    const { sim, boss, hold } = shatterArena(), p = sim.player.flight;
    shatter(sim, boss, hold);
    fly(sim, hold, RULE.fuse - 1);
    const at = boss.flight.position.clone().add(off), there = () => { p.position.copy(at); p.velocity.set(0, 0, 0); };
    fly(sim, there, 18, () => !boss.split); // (a boosted shot they are at is finished first)
    assert.equal(boss.split, null, `not locked, you ${off.toArray()} from them`);
    assert.ok(boss.flight.velocity.length() < 10, 'all but still as they lock');
  }
});

test('whole again, it fires its lance for 8 s, then comes apart again', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  fly(sim, hold, 80, () => !boss.split);
  assert.equal(boss.split, null);
  assert.ok(ofType(fly(sim, hold, RULE.whole - 0.2), 'prismLance').some((e) => e.thick && e.fires));
  assert.equal(boss.split, null);
  const ev = fly(sim, hold, 0.4);
  assert.ok(boss.split);
  assert.equal(ofType(ev, 'bossShatter').length, 1);
  assert.equal(shipsOf(boss).length, 3);
});

// ---------- its end ----------

test('its last ship destroyed destroys it, by whoever destroyed it: its score and its defeat; no wreck where it has no body', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const [a, b, c] = shipsOf(boss);
  bolt(sim, a, 1e6);
  fly(sim, hold, 0.3);
  assert.ok(!a.alive && boss.alive, 'one ship down, the boss stands');
  assert.ok(near(boss.dmg.hull, b.dmg.hull + c.dmg.hull));
  const score = sim.score;
  bolt(sim, b, 1e6);
  bolt(sim, c, 1e6); // two in one step, as a blast takes them
  const ev = fly(sim, hold, 0.3);
  assert.equal(boss.alive, false);
  assert.equal(sim.boss, null);
  assert.equal(sim.defeated.prism, 1);
  // outside a run a boss pays as in sector 1: the prism 236, half in its kills, 1,180 points split by 4000 : 2 × 200
  // (its mirrors) : 3 × 300 (its ships), so 891 its own and 67 a ship
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]).sort(), [['guard', 67], ['prism', 891], ['splinter', 67]]);
  assert.equal(sim.score - score, 891 + 2 * 67);
  const down = ofType(ev, 'explode').filter((e) => e.id === boss.id);
  assert.equal(down.length, 1);
  assert.equal(down[0].wreck, null);
});

test('debug: destroying the boss while it is split takes its ships with it, unscored', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const score = sim.score;
  sim.killAllEnemies();
  assert.equal(boss.alive, false);
  assert.equal(sim.boss, null);
  assert.equal(shipsOf(boss).length, 0);
  assert.equal(sim.score, score);
});

test('a split boss is never bumped into, targeted or chased; its ships are', () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  fly(sim, hold, 8); // its ships clear of where it stood
  assert.equal(targetable(boss), false);
  assert.ok(shipsOf(boss).every(targetable));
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

test("a split boss's readers see its ships, not the body it no longer has: the radar, a wingman's bulk, the show's pilot", () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const ships = shipsOf(boss);
  const out = createBlips(), me = { position: sim.player.flight.position, quaternion: sim.player.flight.quaternion };
  const marks = out.slice(0, radarBlips(sim, me, [], out)).map((b) => b.shape);
  assert.ok(!marks.includes('diamond'), 'no boss mark');
  assert.equal(marks.filter((s) => s === 'dot').length, 3, 'a dot for each ship');
  const round = bulk(sim).map((b) => b.pos);
  assert.ok(!round.includes(boss.flight.position), 'no bulk where its body was');
  for (const s of ships) assert.ok(round.includes(s.flight.position), 'each ship flown round');
  const staged = { ships: [boss], structures: [], rocks: [] };
  assert.ok(ships.includes(targetOf({ sim, staged })), 'the stand-in goes for a ship');
});

test('its ships are built from its look: the same ships each time it shatters', () => {
  const designs = (seed) => {
    const { sim, boss, hold } = shatterArena(seed);
    shatter(sim, boss, hold);
    const first = shipsOf(boss).map((s) => s.plan.design + s.plan.radius);
    fly(sim, hold, 80, () => !boss.split);
    fly(sim, hold, RULE.whole + 0.2);
    return [first, shipsOf(boss).map((s) => s.plan.design + s.plan.radius)];
  };
  const [a, again] = designs(5);
  assert.deepEqual(again, a, 'the same ships again');
});

test("a part of its boss's that is not one of its ships stays out of them: not pooled, not in their mean, not fused away", () => {
  const { sim, boss, hold } = shatterArena();
  shatter(sim, boss, hold);
  const other = sim.spawnEnemy('strafer', boss.flight.position.clone().add(new Vector3(2000, 0, 0)));
  other.mount = { host: boss, free: true }; // as a launched part flies, alongside the ships
  boss.parts.push(other);
  for (const s of shipsOf(boss)) s.dmg.hull = 100;
  bolt(sim, shipsOf(boss)[0], 10);
  fly(sim, hold, 0.3);
  const ships = shipsOf(boss);
  assert.ok(near(boss.dmg.hull, ships.reduce((sum, s) => sum + s.dmg.hull, 0)), 'the bar pools its ships alone');
  assert.ok(boss.flight.position.distanceTo(other.flight.position) > 1000, 'it is at its ships, not drawn toward the other');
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

test('in a sector planned with it, its last ship destroyed clears the sector and scores it', () => {
  const sim = stageSim();
  const boss = sim.boss;
  assert.equal(boss?.role, 'prism');
  for (let i = 0; i < 600 && boss.arrival > 0; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  boss.dmg.hull = 0.59 * boss.dmg.hullMax;
  sim.updateBossPhase();
  for (let i = 0; i < 10 && !boss.split; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(boss.split, 'it shattered');
  const score = sim.score, ev = [];
  for (const s of shipsOf(boss)) bolt(sim, s, 1e6);
  for (let i = 0; i < 20; i++) { sim.step(DT, controls(sim)); ev.push(...sim.drainEvents()); }
  assert.equal(boss.alive, false);
  assert.equal(sim.boss, null);
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['prism']);
  assert.equal(sim.defeated.prism, 1);
  const kills = ofType(ev, 'kill'), [clear] = ofType(ev, 'sectorClear');
  assert.deepEqual(kills.map((k) => k.role).sort(), ['guard', 'lancer', 'prism', 'splinter'], 'it and its ships scored');
  assert.ok(kills.every((k) => k.points > 0));
  assert.equal(sim.score - score, kills.reduce((n, k) => n + k.points, 0) + clear.bonus + clear.boss, 'and the clear');
});
