import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, createSim, MAX_ENEMIES } from '../src/sim/world.js';
import { GUARD_TEARS, BOSS_ARMOR, CARRIER_FIGHTERS, BOSS_PHASES, bossPhase, hullPoint, shipGap, shipHit } from '../src/sim/boss.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { upOf } from '../src/sim/flight.js';
import { DT, arena, controls, inPhase, killPlayer, run, landed } from './simkit.js';
import { halfAt, pilot, structure, samples } from './bosskit.js';

// ---------- the plans ----------

test('a carrier plan mounts its deck guns and bays by its form, and its bridge: 4, 6 and 8 guns, 2, 4 and 4 bays, and four flak guns of its own', () => {
  for (const [form, guns, bays] of [[1, 4, 2], [2, 6, 4], [3, 8, 4]]) {
    const p = planShip(createRng(1), 'carrier', null, null, 1, form), mounts = p.mounts.map((m) => m.kind);
    assert.deepEqual([mounts.filter((k) => k === 'deckgun').length, mounts.filter((k) => k === 'hangar').length, mounts.filter((k) => k === 'bridge').length, mounts.length], [guns, bays, 1, guns + bays + 1]);
    for (const m of p.mounts.filter((x) => x.kind === 'deckgun')) assert.deepEqual(m.normal, [0, 1, 0], 'a deck gun stands on the flight deck');
    for (const m of p.mounts.filter((x) => x.kind === 'hangar')) assert.ok(Math.abs(m.normal[0]) === 1 && Math.sign(m.pos[0]) === m.normal[0], 'a bay sits on the flank it faces');
    for (const m of p.mounts) assert.ok(Math.hypot(...m.pos) <= p.radius, 'mounts sit on the ship');
    assert.equal(p.guns.length, 4, 'its hull flak (tests/carrierweapons.test.js); its deck guns do the rest of the shooting');
    assert.equal(p.radius, 222);
  }
});

/** How many of a plan's parts of `kind` are drawn, mirrored ones twice. */
const drawnOf = (plan, kind) => plan.parts.filter((x) => x.kind === kind).reduce((n, x) => n + (x.mirror ? 2 : 1), 0);

test('a hangar bay has ribs over its frame, an apron with guide rails, and landing lights along its sill', () => {
  for (let seed = 0; seed < 20; seed++) {
    const h = planShip(createRng(seed), 'hangar');
    assert.ok(drawnOf(h, 'rib') >= 2 && drawnOf(h, 'apron') === 1 && drawnOf(h, 'rail') === 2, `${h.design}`);
    const lights = h.parts.filter((x) => x.kind === 'light');
    assert.ok(lights.every((x) => x.material === 'glow' && x.pos[2] < 0) && drawnOf(h, 'light') >= 7, `${h.design}: its sill lights`);
    // Its detail sits inside its top lip's reach, which sizes it as before: its frame as wide for its radius.
    const frame = h.parts.find((x) => x.kind === 'frame'), [W, H] = h.design === 'clam' ? [3.2, 2.0] : [3.6, 1.4];
    const was = W / (Math.hypot(H / 2 - 0.05, 0.5) + W * 0.475);
    assert.ok(Math.abs(frame.size[0] / h.radius - was) < 1e-9, `${h.design}: a frame ${(frame.size[0] / h.radius).toFixed(3)} of its radius wide, not ${was.toFixed(3)}`);
  }
});

test('turrets have barrels forward; hangar bays have a glowing mouth facing forward and no guns', () => {
  for (let seed = 0; seed < 20; seed++) {
    const t = planShip(createRng(seed), 'turret');
    assert.ok(t.guns.length >= 2);
    for (const g of t.guns) assert.ok(g[2] < 0, 'barrels point along -Z');
    const h = planShip(createRng(seed), 'hangar');
    assert.equal(h.guns.length, 0);
    const mouth = h.parts.find((x) => x.kind === 'core');
    assert.equal(mouth.material, 'glow');
    assert.ok(mouth.pos[2] < 0, 'the mouth is on the front face');
  }
});

// ---------- the fight ----------

const ofType = (events, type) => events.filter((e) => e.type === type);
const hold = (sim) => () => controls(sim);
const total = (d) => d.hull + d.shield;
const stun = (ships) => { for (const e of ships) e.stun = 1000; };

/**
 * A quiet arena with a carrier 250 ahead, broadside (its bow to the left), everything on it stunned so nothing
 * moves, fires or launches until a test lets it.
 */
function bossArena({ seed = 5, loadout = {}, at = new Vector3(0, 0, -250), yaw = Math.PI / 2 } = {}) {
  const sim = arena(loadout, {}, seed);
  const boss = landed(sim.spawnBoss(at));
  boss.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  stun(sim.enemies);
  run(sim, DT, hold(sim));
  return { sim, boss, parts: boss.parts };
}

/** A player bolt from `from` along `dir` (500 units/s), dealing `damage`. */
function shoot(sim, from, dir, damage = 100) {
  sim.projectiles.spawn({ pos: from, vel: dir.clone().normalize().multiplyScalar(500), damage, owner: 'player', life: 1, radius: 0.6 });
}

/** A bolt dropped onto the carrier's bow from 60 above. */
function intoBow(sim, boss, damage) {
  const up = upOfBoss(boss);
  shoot(sim, topOf(boss, 0).addScaledVector(up, 60), up.clone().negate(), damage);
}

/** A bolt into a part from 40 out along its mount's normal. */
function intoPart(sim, part, damage) {
  const out = part.mount.up.clone();
  shoot(sim, part.flight.position.clone().addScaledVector(out, 40), out.clone().negate(), damage);
}

const upOfBoss = (boss) => upOf(boss.flight.quaternion, new Vector3());
/** The world centre of the carrier's hit box `i` (box 0 is the front of its main hull). */
const boxAt = (boss, i) => hullPoint(boss, boss.hull.solids[i].center, new Vector3());
/** The point on the carrier's top, above hit box `i`. */
const topOf = (boss, i) => boxAt(boss, i).addScaledVector(upOfBoss(boss), boss.hull.solids[i].half.y);
/** Its highest box: its bridge's, which nothing of it stands over. */
const highest = (boss) => boss.hull.solids.reduce((best, x, i) => (x.center.y + x.half.y > boss.hull.solids[best].center.y + boss.hull.solids[best].half.y ? i : best), 0);

test('spawnBoss brings a carrier with four deck guns and two bays pinned on in its livery; a second one is refused', () => {
  const { sim, boss, parts } = bossArena();
  assert.equal(sim.boss, boss);
  assert.deepEqual(parts.map((p) => p.role).sort(), ['bridge', 'deckgun', 'deckgun', 'deckgun', 'deckgun', 'hangar', 'hangar']);
  for (const p of parts) {
    assert.equal(p.mount.host, boss);
    assert.equal(p.palette, boss.palette);
    assert.ok(sim.enemies.includes(p));
  }
  for (const kind of ['deckgun', 'hangar']) assert.equal(new Set(parts.filter((p) => p.role === kind).map((p) => p.plan.design)).size, 1, `its ${kind}s match`);
  assert.equal(sim.spawnBoss(new Vector3(0, 0, 300)), null);
});

test('the parts ride on their mounts as the carrier flies and turns', () => {
  const { sim, boss, parts } = bossArena();
  boss.stun = 0; // it flies; its parts stay stunned
  run(sim, 3, hold(sim));
  const f = boss.flight;
  assert.ok(f.position.distanceTo(new Vector3(0, 0, -250)) > 1, 'the carrier moved');
  for (const p of parts) {
    const seat = p.mount.offset.clone().applyQuaternion(f.quaternion).add(f.position);
    const up = p.mount.normal.clone().applyQuaternion(f.quaternion);
    const off = p.flight.position.clone().sub(seat);
    assert.ok(off.clone().cross(up).length() < 1e-6, `${p.role} sits on its mount's normal`);
    assert.ok(p.role === 'bridge' ? off.length() < 1e-6 : off.dot(up) > 0, `${p.role} sits outside the hull`); // the bridge's is its glass itself
    assert.ok(off.length() < p.radius, `${p.role} sits close to its mount`);
  }
});

test('a bolt beside the long hull misses it (inside its bounding sphere); one into it hits', () => {
  const { sim, boss } = bossArena();
  const up = upOfBoss(boss);
  const beside = hullPoint(boss, new Vector3(45, 0, -170), new Vector3()); // past the fore deck's edge
  assert.ok(beside.distanceTo(boss.flight.position) < boss.radius * 0.9, 'inside the old single sphere');
  const before = total(boss.dmg);
  shoot(sim, beside.clone().addScaledVector(up, 60), up.clone().negate());
  run(sim, 0.3, hold(sim));
  assert.equal(total(boss.dmg), before, 'the miss beside the bow');
  intoBow(sim, boss, 100);
  run(sim, 0.3, hold(sim));
  assert.ok(total(boss.dmg) < before, 'the shot into the bow');
});

test('a bolt dropped onto any structural part of the carrier hits it, and one 2 units past its outer edge misses', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { boss } = bossArena({ seed });
    const up = upOfBoss(boss);
    const plan = boss.plan;
    const at = (local) => hullPoint(boss, new Vector3(...local), new Vector3());
    for (const s of structure(plan)) {
      for (const [x, y, z] of samples(s, 3)) {
        const top = at([x, s.pos[1] + halfAt(s, z)[1], z]);
        assert.notEqual(shipHit(boss, top.clone().addScaledVector(up, 30), top.clone().addScaledVector(up, -0.5), 0.6, 1), null,
          `seed ${seed} (${plan.design}): a drop onto its ${s.kind} at ${[x, y, z].map(Math.round)} missed`);
      }
    }
    const edge = Math.max(...plan.boxes.map((b) => Math.abs(b[0]) + b[3])); // of what is hit: its gun tubs are not one side as the other
    for (let k = -4; k <= 4; k++) {
      const past = at([edge + 2.6, 0, (k / 9) * boss.radius * 2]);
      assert.equal(shipHit(boss, past.clone().addScaledVector(up, 30), past.clone().addScaledVector(up, -30), 0.6, 1), null, `seed ${seed}: a drop past the flank hit`);
    }
  }
});

test('while a bay stands the hull takes 40% of the damage; a bay destroyed tears its half of 12% of the hull, past the shield', () => {
  const { sim, boss, parts } = bossArena();
  inPhase(boss, 2);
  boss.dmg.shield = 0;
  boss.dmg.regenTimer = Infinity; // no shield comes back to soak a hit
  let before = total(boss.dmg);
  intoBow(sim, boss, 10); // light enough to land in full (see staying.js)
  run(sim, 0.3, hold(sim));
  assert.ok(Math.abs(before - total(boss.dmg) - 10 * BOSS_ARMOR) < 1e-9, `took ${before - total(boss.dmg)}`);

  const [bay, other] = parts.filter((p) => p.role === 'hangar');
  bay.dmg.shield = 0;
  bay.dmg.hull = 1;
  boss.dmg.shield = 50;
  const { hull, shield, hullMax } = boss.dmg;
  intoPart(sim, bay, 10);
  const ev = run(sim, 0.3, hold(sim));
  assert.equal(bay.alive, false);
  // outside a run a boss pays as in sector 1: the carrier 150, half in its kills, 750 points split 2000 : 4 × 100 : 2 × 250
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]), [['hangar', 65]]);
  assert.ok(Math.abs(boss.dmg.hull - (hull - (GUARD_TEARS / 2) * hullMax)) < 1e-9, 'the breach');
  assert.equal(boss.dmg.shield, shield, 'past the shield');

  other.dmg.shield = 0;
  other.dmg.hull = 1;
  intoPart(sim, other, 10);
  run(sim, 0.3, hold(sim));
  assert.equal(other.alive, false);
  boss.dmg.shield = 0;
  before = total(boss.dmg);
  intoBow(sim, boss, 10); // light enough to land in full (see staying.js)
  run(sim, 0.3, hold(sim));
  assert.ok(Math.abs(before - total(boss.dmg) - 10) < 1e-9, 'unarmoured with both bays down');
});

test('bays launch pairs of fighters out of their mouths, never more than six at once', () => {
  const { sim, boss, parts } = bossArena();
  inPhase(boss, 2);
  const bays = parts.filter((p) => p.role === 'hangar');
  for (const b of bays) Object.assign(b, { stun: 0 }), Object.assign(b.ai, { timer: 0, phase: boss.phase }); // open already
  boss.ai.course.run = true; // stunned, on the straight
  const ev = run(sim, DT, hold(sim));
  const darts = sim.enemies.filter((e) => e.carrier === boss.id);
  assert.equal(darts.length, 4);
  assert.equal(ofType(ev, 'scramble').length, 2);
  assert.equal(new Set(darts.map((d) => d.plan.design)).size, 1, "a carrier's fighters share a design");
  for (const d of darts) {
    assert.ok(shipGap(boss, d.flight.position, 1) > d.radius, 'clear of the hull');
    const bay = bays.reduce((a, b) => (a.flight.position.distanceTo(d.flight.position) < b.flight.position.distanceTo(d.flight.position) ? a : b));
    assert.ok(d.flight.velocity.clone().sub(boss.flight.velocity).dot(bay.mount.up) > 30, 'flying out of the mouth');
  }
  let most = 0;
  for (let i = 0; i < 40 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    most = Math.max(most, sim.enemies.filter((e) => e.alive && e.carrier === boss.id).length);
  }
  assert.equal(most, CARRIER_FIGHTERS);
});

/** Controls that hold the player `dy` above the carrier's centre (below when negative), at rest. */
const over = (sim, boss, dy) => () => {
  sim.player.flight.position.copy(boss.flight.position).addScaledVector(upOfBoss(boss), dy);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
};

test('a deck gun fires only at a player over the flight deck', () => {
  const { sim, boss, parts } = bossArena();
  const guns = parts.filter((p) => p.role === 'deckgun');
  for (const t of guns) t.stun = 0;
  const shooters = (ev) => new Set(ofType(ev, 'shot').filter((x) => x.owner === 'enemy').map((x) => x.id));
  assert.deepEqual([...shooters(run(sim, 3, over(sim, boss, 150)))].sort(), guns.map((t) => t.id).sort(), 'from above, all of them');
  assert.equal(shooters(run(sim, 3, over(sim, boss, -150))).size, 0, 'from under the hull, none');
});

test('at 65% and 30% of its hull the carrier enters a new phase: its deck guns go at the first, its bays at the second', () => {
  const { sim, boss, parts } = bossArena();
  const keep = over(sim, boss, 150), standing = () => [...new Set(parts.filter((p) => p.alive).map((p) => p.role))];
  const nudge = () => { boss.dmg.shield = 0; intoBow(sim, boss, 10); return run(sim, 0.3, keep); };
  boss.dmg.hull = boss.dmg.hullMax * 0.65 + 1;
  assert.deepEqual(standing(), ['deckgun', 'hangar', 'bridge']);
  assert.deepEqual(ofType(nudge(), 'bossPhase').map((e) => e.phase), [2]);
  assert.deepEqual(standing(), ['hangar', 'bridge']);
  run(sim, SEAL_TIME, keep); // sealed at its mark
  boss.dmg.hull = boss.dmg.hullMax * 0.3 + 1;
  assert.deepEqual(ofType(nudge(), 'bossPhase').map((e) => e.phase), [3]);
  assert.equal(boss.phase, 3);
  assert.deepEqual(standing(), ['bridge'], 'bare, and never broken');
  assert.deepEqual([bossPhase('carrier', 0.66), bossPhase('carrier', 0.65), bossPhase('carrier', 0.31), bossPhase('carrier', 0.3)], [1, 2, 2, 3]);
});

test('the carrier going down scores its share of its pay and takes its parts with it unscored; outside a run no gate opens', () => {
  const { sim, boss, parts } = bossArena();
  boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  intoBow(sim, boss, 10);
  const ev = run(sim, 0.3, hold(sim));
  assert.equal(boss.alive, false);
  for (const p of parts) assert.equal(p.alive, false);
  assert.deepEqual(ofType(ev, 'kill').map((k) => [k.role, k.points]), [['carrier', 517]]); // 2000 of the 2900 points of 750
  assert.equal(sim.boss, null);
  assert.equal(ofType(ev, 'gateOpen').length, 0);
  assert.equal(sim.gate, null);
  assert.ok(ofType(ev, 'explode').length >= parts.length, 'its parts go off');
  assert.equal(boss.plan.breaks.length, 3, 'and its hull falls in three (breakup.js)');
});

test('a boss part the player destroys is not a defeat; the boss is, and its parts go unrecorded', () => {
  const { sim, boss, parts } = bossArena();
  const turret = parts.find((p) => p.role === 'deckgun');
  intoPart(sim, turret, 1e6);
  run(sim, 0.3, hold(sim));
  assert.equal(turret.alive, false);
  assert.deepEqual(sim.defeated, {});
  boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  intoBow(sim, boss, 10);
  run(sim, 0.3, hold(sim));
  assert.equal(boss.alive, false);
  assert.deepEqual(sim.defeated, { carrier: 1 });
});

test("a carrier's parts do not count toward the enemy cap", () => {
  const { sim } = bossArena();
  let spawned = 0;
  while (sim.spawnEnemy('dart', new Vector3(0, 300 + spawned * 20, 0))) spawned++;
  assert.equal(spawned, MAX_ENEMIES - 1, 'the carrier is one of the eight');
});

test('flying into the hull pushes the ship out and hurts it', () => {
  const { sim, boss } = bossArena();
  sim.invincible = false;
  const up = upOfBoss(boss);
  const p = sim.player;
  p.flight.position.copy(topOf(boss, 0));
  p.flight.velocity.copy(up).multiplyScalar(-40);
  const before = total(p.dmg);
  run(sim, DT, hold(sim));
  assert.ok(shipGap(boss, p.flight.position, 0) >= p.radius * 0.8 - 1e-6, 'pushed out');
  assert.ok(p.flight.position.clone().sub(boxAt(boss, 0)).dot(up) > 0, 'out through the top it hit');
  assert.ok(total(p.dmg) < before, 'a crash');
});

test('the carrier breaks the rocks it touches, unscored', () => {
  const { sim, boss } = bossArena();
  const rock = sim.asteroids[0];
  rock.pos.copy(boxAt(boss, 1));
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const ev = run(sim, DT, hold(sim));
  assert.equal(rock.alive, false);
  assert.ok(ofType(ev, 'asteroidBreak').length >= 1);
  assert.equal(sim.score, 0);
});

test("the EMP reaches the carrier's hull, not just its centre: it strips the shield but does not stun it", () => {
  const { sim, boss } = bossArena({ loadout: { secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] }, at: new Vector3(0, 0, -320), yaw: 0 });
  boss.stun = 0;
  const me = sim.player.flight.position;
  assert.ok(boss.flight.position.distanceTo(me) > 150, 'the centre is out of reach');
  assert.ok(shipGap(boss, me, 0) < 150, 'the nose is in reach');
  run(sim, DT, () => controls(sim, { secondary: true }));
  assert.equal(boss.dmg.shield, 0);
  assert.equal(boss.stun, 0);
});

// ---------- the boss stage of a sector ----------

/** A sector-1 run, its waves skipped, up to the carrier's arrival (invincible, so nothing in the waves ends it). */
function stageSim(seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 1, boss: 'carrier' } });
  sim.invincible = true;
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, hold(sim));
    sim.skipWave();
    run(sim, DT, hold(sim));
  }
  assert.equal(sim.phase, 'boss');
  return sim;
}

test('a mine that kills the carrier still hits the dart beside it', () => {
  for (const lethal of [false, true]) {
    const sim = stageSim();
    run(sim, BOSS_DELAY + 0.1, hold(sim));
    const boss = landed(sim.boss), up = upOfBoss(boss);
    const at = topOf(boss, highest(boss)).addScaledVector(up, 4);
    const dart = sim.spawnEnemy('dart', at.clone().addScaledVector(up, 6));
    for (const e of sim.enemies) { e.stun = 1000; e.flight.velocity.set(0, 0, 0); }
    boss.flight.velocity.set(0, 0, 0);
    boss.dmg.shield = 0;
    boss.dmg.hull = lethal ? 1 : 1e6;
    const before = total(dart.dmg);
    sim.ordnance.spawn({ kind: 'mine', pos: at, vel: new Vector3(), damage: 60, blast: 25, fuse: 18, arm: 0, life: 30, owner: 'player' });
    run(sim, DT * 2, hold(sim));
    assert.equal(boss.alive, !lethal);
    assert.ok(total(dart.dmg) < before, `the dart took no damage when the carrier ${lethal ? 'died' : 'lived'}`);
  }
});

test('a carrier killed after the player died clears nothing: no bonus, no gate', () => {
  const sim = stageSim();
  run(sim, BOSS_DELAY + 0.1, hold(sim));
  assert.ok(sim.boss);
  const score = sim.score;
  killPlayer(sim);
  sim.skipWave();
  const ev = run(sim, 0.5, hold(sim));
  assert.equal(sim.boss, null);
  assert.equal(ofType(ev, 'sectorClear').length, 0);
  assert.equal(ofType(ev, 'gateOpen').length, 0);
  assert.equal(sim.cleared, false);
  assert.equal(sim.score, score);
});

test("a debug carrier that flies when the boss stage begins opens no gate; the stage's own carrier comes after it", () => {
  const sim = stageSim();
  const debug = landed(sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400))));
  sim.drainEvents(); // its own arrival
  let ev = run(sim, BOSS_DELAY + 0.5, hold(sim));
  assert.equal(sim.boss, debug, 'the stage waits while it flies');
  assert.equal(ofType(ev, 'bossArrive').length, 0);
  sim.skipWave();
  ev = run(sim, DT * 3, hold(sim));
  assert.equal(debug.alive, false);
  assert.equal(ofType(ev, 'gateOpen').length, 0, 'no gate for the debug carrier');
  assert.equal(ofType(ev, 'sectorClear').length, 0);
  assert.equal(ofType(ev, 'bossArrive').length, 1, "then the stage's own arrives");
  sim.skipWave();
  ev = run(sim, DT * 3, hold(sim));
  assert.equal(ofType(ev, 'sectorClear').length, 1);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
});

test('the boss fight ends: a pilot that shoots the bays, then the hull, brings a sector-1 carrier down and the gate opens', () => {
  for (const seed of [1, 2, 3]) {
    const sim = createSim({ seed, environment: 'belt', sector: { number: 1, boss: 'carrier' } });
    // A check that the fight can be finished, not of survival (see the sector tests) or of its length: this crude
    // pilot rams the hull and loses its aim, so it takes far longer than a player would.
    sim.invincible = true;
    let arrived = null, opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      const ev = sim.drainEvents();
      if (ofType(ev, 'bossArrive').length) arrived = sim.time;
      opened = ofType(ev, 'gateOpen').length > 0;
    }
    assert.ok(arrived !== null, `seed ${seed}: the boss never came`);
    assert.ok(opened, `seed ${seed}: the carrier still flies ${(sim.time - arrived).toFixed(0)} s after it came`);

  }
});
