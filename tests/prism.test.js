// The Prism (docs/superpowers/specs/2026-11-27-prism-boss-design.md; its hulls 2026-12-24-four-bosses-design.md, §5): three
// warships locked round one great lance, hanging off you, its bow turned to you, a mirror either side of it, and a lance
// it splits into a fan of beams. What of its hulls is drawn where: prismhull.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { MIRROR_R, PRISM_REACH } from '../src/gen/warships/prism.js';
import { bossParts } from '../src/sim/bossparts.js';
import { POINTS } from '../src/sim/world.js';
import { BEAMS, BOSS_PHASES, emitterOf, hullGap, hullPoint } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { HYPERSPACE_TIME } from '../src/sim/hyperspace.js';
import { bossPool } from '../src/sim/run.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls, landed } from './simkit.js';

const DEG = Math.PI / 180;
const Y = new Vector3(0, 1, 0);
const ofType = (events, type) => events.filter((e) => e.type === type);
const nose = (ship) => new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion);
// ---------- the plan ----------

test('a prism plan: one ship of one size, its lance out ahead of it, a mirror on each side of its bow and nothing else mounted', () => {
  for (let seed = 0; seed < 5; seed++) {
    const p = planShip(createRng(seed), 'prism');
    assert.deepEqual([p.design, p.radius], ['prism', PRISM_REACH]);
    assert.deepEqual(p.mounts.map((m) => m.kind), ['reflector', 'reflector']);
    const [right, left] = p.mounts.map((m) => m.normal);
    assert.ok(right[0] > 0.3 && right[2] < -0.3 && Math.abs(right[1]) < 1e-9, `facing ahead and out: ${right}`);
    assert.deepEqual(left, [-right[0], right[1], right[2]], 'and the other as it');
    const [x, y, z] = p.emitter;
    assert.ok(x === 0 && y === 0 && z < -0.99 * p.radius, 'its lance at its very bow');
  }
});

test('its parts: two mirrors, the same in either look', () => {
  for (const look of [4, 5]) {
    const parts = bossParts(planShip(createRng(look), 'prism'), look);
    assert.deepEqual(parts.map((x) => [x.role, x.plan.radius]), [['reflector', MIRROR_R], ['reflector', MIRROR_R]]);
    assert.equal(parts.length * ROLE_STATS.reflector.hull, 1350, 'as much as the three plates before them');
  }
});

// ---------- the fight ----------

/** A quiet arena with a prism `at` ahead of the player, its bow to them, its lance resting; the player mortal and deep-hulled. */
function prismArena({ seed = 5, at = new Vector3(0, 0, -420) } = {}) {
  const sim = arena({}, {}, seed);
  const face = new Quaternion().setFromAxisAngle(Y, Math.PI);
  const boss = landed(sim.spawnBoss(at, 'prism'));
  boss.flight.quaternion.copy(face);
  for (const p of boss.parts) p.flight.quaternion.copy(face); // re-pinned on the first step
  boss.ai.beam.timer = Infinity;
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  const home = sim.player.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(face);
  };
  hold();
  sim.step(DT, controls(sim)); // its plates pinned to it
  sim.drainEvents();
  return { sim, boss, hold, plates: boss.parts.filter((p) => p.role === 'reflector') };
}

/** Step `seconds`, holding the prism and the player and calling `each` first; returns every event. */
function fly(sim, hold, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    each();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A player bolt of 10 from the prism's local point `from` toward its local point `to`; it flies 0.8 s. */
function shot(sim, boss, hold, from, to) {
  const a = hullPoint(boss, from, new Vector3()), b = hullPoint(boss, to, new Vector3());
  sim.projectiles.spawn({ pos: a, vel: b.sub(a).normalize().multiplyScalar(800), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  return fly(sim, hold, 0.8);
}

const backs = (sim) => { let n = 0; sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') n++; }); return n; };

test('a prism arrives by hyperspace, its mirrors on its clock; it reads PRISM, unarmoured, with no shield', () => {
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -600), 'prism');
  assert.equal(boss.arrival, HYPERSPACE_TIME);
  assert.ok(boss.parts.length === 2 && boss.parts.every((p) => p.arrival === HYPERSPACE_TIME));
  assert.equal(bossBar(sim).name, 'PRISM');
  assert.equal(bossBar(sim).armored, false);
  assert.deepEqual(bossBar(sim).marks, [0.6, 0.3]);
  assert.equal(bossBar(sim).shield, 0);
  assert.deepEqual([ROLE_STATS.prism.class, ROLE_STATS.prism.hull, ROLE_STATS.prism.shield, POINTS.prism], ['structure', 2700, 0, 4000]);
});

test('its mirrors stand out of its body, facing out ahead of it', () => {
  const { boss, plates } = prismArena();
  const ahead = nose(boss);
  for (const p of plates) {
    assert.ok(hullGap(boss, p.flight.position.clone().addScaledVector(p.mount.up, 5)) > 0, 'its face is out of the body');
    assert.ok(p.mount.up.dot(ahead) > 0.3, 'facing ahead');
  }
});

test('a bolt at a mirror comes back off it; the body is not hurt', () => {
  for (const s of [1, -1]) {
    const { sim, boss, hold, plates } = prismArena();
    const hull = boss.dmg.hull, mirror = plates.map((p) => p.dmg.hull);
    const ev = shot(sim, boss, hold, new Vector3(s * 260, 0, -260), new Vector3(s * 20, 0, -20));
    assert.equal(boss.dmg.hull, hull);
    assert.deepEqual(plates.map((p, i) => p.dmg.hull < mirror[i]), [s > 0, s < 0], 'that mirror took its share');
    assert.equal(backs(sim) + ofType(ev, 'playerHit').length, 1, 'the bolt came back');
  }
});

test('from any side there is a way in: bolts at its lance, its back, its keel, its flank and its stern land on the body', () => {
  for (const [what, from, to] of [
    ['its lance from dead ahead', new Vector3(0, 0, -500), new Vector3()],
    ['its back', new Vector3(0, 300, -20), new Vector3(0, 0, -20)],
    ['its keel', new Vector3(0, -300, -20), new Vector3(0, 0, -20)],
    ['its flank', new Vector3(300, 0, 20), new Vector3(0, 0, 20)],
    ['its stern', new Vector3(0, 10, 400), new Vector3(0, 10, 0)],
  ]) {
    const { sim, boss, hold, plates } = prismArena();
    const hull = boss.dmg.hull, mirror = plates.map((p) => p.dmg.hull);
    shot(sim, boss, hold, from, to);
    const took = hull - boss.dmg.hull;
    assert.ok(took > 9.5 && took <= 10, `${what}: the body took the bolt (${took.toFixed(2)}: it hardens from the first)`);
    assert.deepEqual(plates.map((p) => p.dmg.hull), mirror, `${what}: no mirror touched`);
    assert.equal(backs(sim), 0, `${what}: nothing came back`);
  }
});

test('the lance: its numbers, and its phases fanning 3, 3 and 5 beams over 200°, 240° and 300°', () => {
  assert.deepEqual(BEAMS.prism, { charge: 2, sweep: 4, track: 58, range: 1200, damage: 26, width: 8, fan: 4 * DEG });
  assert.deepEqual(BOSS_PHASES.prism.map(({ at, split, arc, passes, cooldown, range }) => [at, split, Math.round(arc / DEG), passes, cooldown, range]),
    [[1, 3, 200, 1, 6, 594], [0.6, 3, 240, 2, 5, 574], [0.3, 5, 300, 2, 5, 554]]);
  for (const [phase, split, arc] of [[1, 3, 200], [3, 5, 300]]) {
    const { sim, boss, hold } = prismArena();
    boss.phase = phase;
    boss.whole = Infinity; // the third phase's fan, fired whole between its shatters
    boss.ai.beam.timer = 0;
    const ev = fly(sim, hold, DT);
    assert.deepEqual(ofType(ev, 'beamCharge').map((e) => e.role), ['prism'], 'the charge is announced as its own');
    assert.equal(boss.ai.beam.aims.length, split, `phase ${phase}: a fan of ${split}`);
    assert.ok(Math.abs(boss.ai.beam.arc - arc * DEG) < 1e-9);
    fly(sim, hold, BEAMS.prism.charge + 0.1);
    assert.equal(boss.ai.beam.mode, 'sweep');
  }
});

test('a pass over a still player lands each beam of its fan once', () => {
  const { sim, boss, hold } = prismArena();
  boss.ai.beam.timer = 0;
  const before = sim.player.dmg.hull;
  const ev = fly(sim, hold, BEAMS.prism.charge + BEAMS.prism.sweep + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 3);
  assert.ok(Math.abs(before - sim.player.dmg.hull - 3 * BEAMS.prism.damage * sim.difficulty.damage) < 1e-9);
});

test('a rock on one beam of the fan stops that beam alone', () => {
  const { sim, boss, hold } = prismArena();
  boss.ai.beam.timer = 0;
  fly(sim, hold, DT);
  const from = emitterOf(boss, new Vector3()), rock = sim.asteroids[0];
  rock.pos.copy(from).addScaledVector(boss.ai.beam.aims[0], 150);
  rock.radius = 4;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  fly(sim, hold, DT);
  assert.ok(boss.ai.beam.reach[0] < 150, `beam 0 stops at ${boss.ai.beam.reach[0].toFixed(0)}`);
  for (const i of [1, 2]) assert.equal(boss.ai.beam.reach[i], BEAMS.prism.range, `beam ${i} runs on`);
});

test('it hangs off the player, turning its face onto them at no more than its turn rates', () => {
  const { sim, boss } = prismArena();
  boss.ai.beam.timer = Infinity;
  sim.invincible = true;
  const params = ROLE_STATS.prism.flight, p = sim.player.flight;
  assert.deepEqual([params.yawRate, params.pitchRate], [0.28, 0.28]);
  p.position.copy(boss.flight.position).add(new Vector3(300, 0, 0));
  const toward = () => p.position.clone().sub(boss.flight.position).normalize();
  let fastest = 0, was = nose(boss);
  for (let i = 0; i < 12 / DT; i++) {
    p.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    const now = nose(boss);
    fastest = Math.max(fastest, now.angleTo(was) / DT);
    was = now;
  }
  assert.ok(fastest <= Math.hypot(params.yawRate, params.pitchRate) * 1.05, `turned at most ${fastest.toFixed(3)} rad/s`);
  assert.ok(nose(boss).angleTo(toward()) < 0.15, `its face on them: ${nose(boss).angleTo(toward()).toFixed(3)}`);
  assert.ok(boss.flight.velocity.length() < 1, 'holding');
});

// ---------- where it comes in ----------

test('the prism joins the boss pool from sector 7', () => {
  assert.ok(!bossPool(6).includes('prism'));
  assert.ok(bossPool(7).includes('prism'));
});

test('the Encounters tab lists it after the ovarch, with its mirrors and the ships it comes apart into as its parts, in one variant', () => {
  const ids = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;
  assert.equal(ids.indexOf('prism'), ids.indexOf('ovarch') + 1);
  const facts = encounterFacts('prism');
  assert.equal(facts.name, 'Prism');
  assert.deepEqual(facts.parts.map((x) => [x.role, x.name]), [['reflector', 'Mirror'], ['shard', "Prism's ship"]]);
  assert.match(facts.description, /comes apart into its three ships/);
  assert.match(facts.tip, /kill any one of the three/);
  assert.equal(encounterVariants('prism', {}).length, 1);
});
