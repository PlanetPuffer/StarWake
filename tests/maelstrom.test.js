// The maelstrom (the Maelstrom's design): an armoured warship with three arms round a black ball, its turrets and
// clamps, its station, and its well and horizon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { ARMS, BALL, RADIUS, UNIT } from '../src/gen/warships/maelstrom.js';
import { HOUSE } from '../src/gen/warships/maelstromgun.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, hullGap } from '../src/sim/boss.js';
import { MAELSTROM_TURN, ROLE_STATS } from '../src/sim/ai.js';
import { bentLead } from '../src/sim/wells.js';
import { DT, arena, controls, landed } from './simkit.js';

const SEEDS = Array.from({ length: 20 }, (_, i) => i);

/** A maelstrom landed `at`, in a quiet arena, the player mortal with a deep hull and no shield. */
function maelArena({ seed = 5, at = new Vector3(0, 0, -450) } = {}) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(at, 'maelstrom'));
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e5;
  d.shield = d.shieldMax = 0;
  sim.drainEvents();
  return { sim, boss, turrets: boss.parts.filter((p) => p.role === 'turret'), clamps: boss.parts.filter((p) => p.role === 'clamp') };
}
const steps = (sim, seconds, make = () => controls(sim)) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, make(i)); events.push(...sim.drainEvents()); }
  return events;
};
function shootAt(sim, from, at, damage) {
  const dir = at.clone().sub(from).normalize();
  sim.projectiles.spawn({ pos: from.clone(), vel: dir.multiplyScalar(800), damage, owner: 'player', life: 1, radius: 0.6 });
  return steps(sim, 12 * DT);
}

test('a maelstrom is 100 across its radius, bigger than every ship but the Ironmaw and the warships', () => {
  const biggest = Math.max(...Object.entries(ROLE_RADIUS).filter(([role]) => !['maelstrom', 'ironmaw', 'carrier', 'dreadnought', 'arsenal', 'stormfort', 'prism', 'lancer', 'guard', 'splinter'].includes(role)).map(([, [, hi]]) => hi));
  const p = planShip(createRng(1), 'maelstrom');
  assert.equal(p.radius, 100);
  assert.ok(p.radius > biggest && p.radius < ROLE_RADIUS.ironmaw[0]);
});

test('it is a warship drawn whole: three arms a third of a turn apart, a clamp on each, and six turrets, two up, two out and two down', () => {
  const p = planShip(createRng(1), 'maelstrom');
  assert.equal(p.design, 'maelstrom');
  const turrets = p.mounts.filter((m) => m.kind === 'turret'), clamps = p.mounts.filter((m) => m.kind === 'clamp');
  assert.equal(turrets.length, 6);
  assert.equal(clamps.length, 3);
  assert.equal(turrets.filter((m) => m.normal[1] > 0.9).length, 2, 'on the shoulders');
  assert.equal(turrets.filter((m) => Math.abs(m.normal[0]) > 0.9).length, 2, 'on the flanks');
  assert.equal(turrets.filter((m) => m.normal[1] < -0.9).length, 2, 'under the belly');
  for (const m of turrets) assert.equal(m.size, HOUSE.radius / RADIUS);
  const round = clamps.map((m) => Math.atan2(m.normal[0], m.normal[1]));
  round.forEach((a, i) => assert.ok(Math.abs(Math.cos(a - ARMS[i]) - 1) < 1e-9, `arm ${i + 1} at ${(a * 180) / Math.PI}`));
  for (const m of clamps) assert.ok(m.pos[2] < -0.4 * p.radius, 'out along its arm, by the ball');
});

test('its hit shape holds the ball, the body and the arms, and not the open space between the arms', () => {
  const { boss } = maelArena({ at: new Vector3() });
  const at = (x, y, z) => new Vector3(x, y, z).multiplyScalar(UNIT).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  const round = (a, r, z) => at(Math.sin(a) * r, Math.cos(a) * r, z);
  assert.ok(hullGap(boss, at(0, 0, BALL.z)) < 0, 'the ball');
  assert.ok(hullGap(boss, at(0, 0, 4)) < 0, 'the body');
  for (const a of ARMS) {
    for (const z of [-10.5, -3]) assert.ok(hullGap(boss, round(a, 4.4, z)) < 0, `the arm at ${z}`);
    assert.ok(hullGap(boss, round(a + Math.PI / 3, 4.4, -10.5)) > 0, 'between two arms, ahead');
    assert.ok(hullGap(boss, round(a + Math.PI / 3, 4.4, BALL.z)) > 0, 'between two arms, at the ball');
  }
});

test('it arrives with its nine parts, ten ships, and while a clamp stands its hull is armoured; each clamp torn off tears into it', () => {
  const { sim, boss, turrets, clamps } = maelArena();
  assert.equal(turrets.length, 6);
  assert.equal(clamps.length, 3);
  assert.equal(sim.enemies.length, 10);
  for (const t of turrets) assert.ok(Math.abs(t.radius - HOUSE.radius) < 1e-9, 'a turret at its scale');
  const before = boss.dmg.hull, hull = boss.flight.position.clone().add(new Vector3(0, 30, 0));
  shootAt(sim, hull.clone().add(new Vector3(0, 60, 0)), boss.flight.position, 40); // light enough to land in full (see staying.js)
  assert.ok(Math.abs(before - boss.dmg.hull - 40 * BOSS_ARMOR) < 1e-6, `took ${before - boss.dmg.hull}`);
  for (const [k, c] of clamps.entries()) {
    const was = boss.dmg.hull;
    c.dmg.hull = 1;
    shootAt(sim, c.flight.position.clone().addScaledVector(c.mount.up, 30), c.flight.position, 10);
    assert.equal(c.alive, false, `clamp ${k} fell`);
    assert.ok(Math.abs(was - boss.dmg.hull - (GUARD_TEARS / clamps.length) * boss.dmg.hullMax) < 1e-6, `clamp ${k} tore ${was - boss.dmg.hull}`);
  }
  const was = boss.dmg.hull;
  shootAt(sim, hull.clone().add(new Vector3(0, 60, 0)), boss.flight.position, 10);
  assert.ok(Math.abs(was - boss.dmg.hull - 10) < 1e-6, 'no longer armoured');
});

test('it holds station: far off it drifts after the player, near it slows and turns slowly about its axis', () => {
  const far = maelArena({ at: new Vector3(0, 0, -1200) });
  steps(far.sim, 3, () => {
    far.sim.player.flight.position.set(0, 0, 0);
    return controls(far.sim);
  });
  assert.ok(far.boss.flight.velocity.z > 1, `closing: ${far.boss.flight.velocity.z.toFixed(2)}`);
  const near = maelArena();
  near.boss.flight.velocity.set(0, 0, 0);
  const up = new Vector3(0, 1, 0).applyQuaternion(near.boss.flight.quaternion), was = near.boss.flight.quaternion.clone();
  steps(near.sim, 5, () => {
    near.sim.player.flight.position.set(0, 0, 0);
    return controls(near.sim);
  });
  const turned = was.angleTo(near.boss.flight.quaternion);
  assert.ok(Math.abs(turned - MAELSTROM_TURN * 5) < MAELSTROM_TURN * 1.5, `turned ${(turned * 180 / Math.PI).toFixed(1)}°`);
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(near.boss.flight.quaternion).angleTo(up) < 0.01, 'about its axis');
  assert.ok(near.boss.flight.velocity.length() < 1, 'held');
});

test('its turrets fire faster as it is hurt, by its phase\'s fire', () => {
  assert.deepEqual(BOSS_PHASES.maelstrom.map((p) => p.fire), [1, 0.7, 0.5]);
  assert.deepEqual(BOSS_PHASES.maelstrom.map((p) => p.at), [1, 0.6, 0.3]);
  assert.equal(ROLE_STATS.clamp.guard, true);
});

/** A maelstrom's arena with the player `d` out in its middle plane, its well put `at` seconds into its cycle. */
function inWell(d, at) {
  const m = maelArena({ at: new Vector3() });
  const { boss, sim } = m;
  boss.well.clock = at;
  const out = new Vector3(1, 0, 0).applyQuaternion(boss.flight.quaternion);
  sim.player.flight.position.copy(out).multiplyScalar(d);
  return { ...m, out };
}
/** The pulse's clock at the start of its hold, and in its rest, in phase 1. */
const HOLD_AT = () => ROLE_STATS.maelstrom.well.pulse.rise; // its well's clock at the start of its hold (see wells.js)…
const REST_AT = (() => { const { rise, hold, fall } = ROLE_STATS.maelstrom.well.pulse; return rise + hold + fall + 0.5; })(); // …and resting

test('at the peak of its pull, cruising straight away from it loses speed and boosting gains it; at rest, cruising holds', () => {
  const radial = (at, boost, seconds = 1) => {
    const { sim, boss, out } = inWell(450, at);
    const f = sim.player.flight;
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), out);
    f.velocity.copy(out).multiplyScalar(60);
    f.throttle = 1;
    steps(sim, seconds, () => controls(sim, { aimDir: f.position.clone().sub(boss.flight.position).normalize(), throttle: 1, boost }));
    return f.velocity.dot(f.position.clone().sub(boss.flight.position).normalize());
  };
  assert.ok(radial(HOLD_AT(), false) < 56, `cruising at the peak: ${radial(HOLD_AT(), false).toFixed(1)} out`);
  assert.ok(radial(HOLD_AT(), true) > 100, `boosting at the peak: ${radial(HOLD_AT(), true).toFixed(1)} out`);
  assert.ok(radial(REST_AT, false) > 59, `cruising at rest: ${radial(REST_AT, false).toFixed(1)} out`);
});

test('at its peak a cruiser circling it is dragged in', () => {
  const { sim, boss, out } = inWell(450, HOLD_AT());
  const f = sim.player.flight, up = new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion);
  const round = () => up.clone().cross(f.position.clone().sub(boss.flight.position)).normalize();
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), round());
  f.velocity.copy(round()).multiplyScalar(60);
  steps(sim, 2.5, () => controls(sim, { aimDir: round(), throttle: 1 }));
  assert.ok(f.position.distanceTo(boss.flight.position) < 450 - 30, `${f.position.distanceTo(boss.flight.position).toFixed(1)} out`);
  assert.ok(out.length() > 0);
});

test('at its peak a bolt aimed straight at a clamp curves off it, and one led round the pull meets it', () => {
  const { sim, boss, clamps } = maelArena({ at: new Vector3() });
  sim.step(DT, controls(sim));
  boss.stun = 1e6; // it holds still, so its clamps do
  const clamp = clamps[0], c = clamp.flight.position.clone();
  const out = c.clone().sub(boss.flight.position).normalize(), side = new Vector3(0, 1, 0).cross(out).normalize();
  const from = c.clone().addScaledVector(out.clone().add(side).normalize(), 450); // off to its side, across the pull
  /** Whether a bolt from `from` aimed at `aim` hits the clamp. */
  const hitsClamp = (aim) => {
    boss.well.clock = HOLD_AT();
    sim.step(DT, controls(sim));
    sim.drainEvents();
    sim.projectiles.spawn({ pos: from.clone(), vel: aim.clone().sub(from).normalize().multiplyScalar(420), damage: 0, owner: 'player', life: 1.5, radius: 0.5 });
    let hit = false;
    for (let i = 0; i < 90; i++) {
      sim.player.flight.position.set(0, 5000, 0);
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'hit' && ev.targetId === clamp.id) hit = true;
    }
    return hit;
  };
  assert.equal(hitsClamp(c), false, 'straight at it, it curves off');
  boss.well.clock = HOLD_AT();
  sim.step(DT, controls(sim));
  const led = bentLead(sim.wells, { from, carry: new Vector3(), speed: 420, life: 1.5 }, clamp.flight.position, new Vector3(), new Vector3());
  assert.equal(hitsClamp(led), true, 'led round the pull, it meets it');
});

test('inside its horizon the player burns, more the deeper they are, times the damage scale', () => {
  const burn = (share) => {
    const { sim, boss, out } = inWell(0, REST_AT);
    const at = out.clone().multiplyScalar(boss.zone.radius * share);
    const d = sim.player.dmg, before = d.hull;
    steps(sim, 1, () => {
      sim.player.flight.position.copy(at);
      boss.flight.position.set(0, 0, 0);
      return controls(sim);
    });
    return before - d.hull;
  };
  const z = ROLE_STATS.maelstrom.zone, scale = arena().difficulty.damage;
  assert.ok(Math.abs(burn(0.9) - z.dps * (1 + (z.core - 1) * 0.1) * scale) < 1, `at 0.9: ${burn(0.9).toFixed(2)}`);
  assert.ok(Math.abs(burn(0.5) - z.dps * (1 + (z.core - 1) * 0.5) * scale) < 1, `at 0.5: ${burn(0.5).toFixed(2)}`);
  assert.equal(burn(1.05), 0, 'outside it, nothing');
});

test("its surges come by its phase's period: every 10 s whole, 8 s hurt, 7 s nearly broken", () => {
  for (const [phase, period] of [[1, 10], [2, 8], [3, 7]]) {
    const { sim, boss } = maelArena({ at: new Vector3() });
    sim.player.flight.position.set(0, 3000, 0);
    const surges = [];
    for (let i = 0; i < Math.round(25 / DT); i++) {
      boss.phase = phase;
      sim.player.flight.position.set(0, 3000, 0);
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'wellSurge' && ev.id === boss.id) surges.push(sim.time);
    }
    assert.ok(surges.length >= 2, `phase ${phase}: ${surges.length} surges`);
    for (let k = 1; k < surges.length; k++) assert.ok(Math.abs(surges[k] - surges[k - 1] - period) < 0.05, `phase ${phase}: ${surges.map((t) => t.toFixed(2)).join()}`);
  }
});

test("its turrets' bolts fly straight through its well, as its own would", () => {
  const { sim, boss } = maelArena({ at: new Vector3() });
  boss.well.clock = HOLD_AT();
  sim.step(DT, controls(sim));
  const turret = boss.parts.find((p) => p.role === 'turret');
  const pos = boss.flight.position.clone().add(new Vector3(300, 40, 0)), vel = new Vector3(0, 0, -260);
  sim.projectiles.spawn({ pos: pos.clone(), vel: vel.clone(), damage: 0, owner: 'enemy', life: 2, radius: 0.5, source: turret.id });
  sim.projectiles.spawn({ pos: pos.clone().add(new Vector3(0, 1, 0)), vel: vel.clone(), damage: 0, owner: 'enemy', life: 2, radius: 0.5, source: -1 });
  sim.player.flight.position.set(0, 3000, 0);
  sim.step(DT, controls(sim));
  const shots = [];
  sim.projectiles.forEachActive((s) => { if (Math.abs(s.pos.x - pos.x) < 5) shots.push(s); });
  const [own, stray] = shots.sort((a, b) => a.pos.y - b.pos.y);
  assert.ok(own.vel.distanceTo(vel) < 1e-9, "its turret's");
  assert.ok(stray.vel.distanceTo(vel) > 1, 'a stray shot bends');
});
