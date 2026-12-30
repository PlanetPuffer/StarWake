// A pilot through a whole planet sector, built leg by leg the way main.js builds it: sectorOptions, createSim,
// then foldLeg when a leg ends and advanceRun at the gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, Matrix4 } from 'three';
import { createSim, BOSS_DELAY, SURFACE_BONUS } from '../src/sim/world.js';
import { ATMOSPHERE_SHELL } from '../src/gen/scene.js';
import { advanceRun, createRun, foldLeg, routeCards, sectorOptions, snared } from '../src/sim/run.js';
import { DT, controls } from './simkit.js';

const SECTOR = 3;
/** The first run seed whose route can go to a planet sector 3 with (or without) a boss and is not trapped on the warp after it, and that sector's card. */
const planetCard = (boss) => {
  for (let seed = 1; seed < 1000; seed++) {
    const card = routeCards({ ...createRun(seed), sector: SECTOR - 1 }).find((c) => c.planet && !c.front && Boolean(c.boss) === boss);
    if (card && !snared({ ...createRun(seed), sector: SECTOR }, { mix: { kind: 'solo' } })) return { SEED: seed, CARD: card };
  }
  throw new Error('no such planet card for sector 3 in 1000 seeds');
};
const { SEED, CARD } = planetCard(true);

const build = (run) => {
  const sim = createSim(sectorOptions(run));
  sim.invincible = true; // the pilot is about the hand-over, not the dogfight; the hull is set by hand
  return sim;
};
const facing = (from, dir) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, from.clone().add(dir), new Vector3(0, 1, 0)));

/** Destroy `e` with a player bolt fired into it from just above: it counts as the player's kill. */
function snipe(sim, e) {
  const from = e.flight.position.clone().add(new Vector3(0, e.radius + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
}

/**
 * Step until `done()` or `seconds` pass, holding the player at `hold` (if given) and sniping every live enemy but
 * the boss four times a second (`fight`); the events of the run.
 */
function fly(sim, { seconds = 90, done = () => false, hold = null, fight = true, each = () => {} }) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT) && !done(events); i++) {
    if (hold) {
      sim.player.flight.position.copy(hold);
      sim.player.flight.velocity.set(0, 0, 0);
    }
    if (fight && i % 15 === 0) for (const e of sim.enemies) if (e.alive && e !== sim.boss) snipe(sim, e);
    each(i);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const has = (type) => (events) => events.some((e) => e.type === type);

/** Dive into the descent planet's atmosphere from the arena's side until the leg ends; the events. */
function dive(sim) {
  const p = sim.plan.planets[sim.plan.descent], center = new Vector3(...p.pos);
  const out = center.clone().negate().normalize();
  const f = sim.player.flight;
  f.position.copy(center).addScaledVector(out, p.radius * (ATMOSPHERE_SHELL + 0.02));
  f.quaternion.copy(facing(f.position, out.clone().negate()));
  return fly(sim, { seconds: 3, fight: false, done: has('atmosphere'), each: () => f.velocity.copy(out).multiplyScalar(-80) });
}

/** Climb past the surface's ceiling until the leg ends; the events. */
const climbOut = (sim) => fly(sim, { seconds: 2, fight: false, done: has('atmosphere'), hold: new Vector3(0, sim.terrain.ceiling + 5, 0) });

/** Fly through the open gate; the events. */
function throughGate(sim) {
  const { pos, normal } = sim.gate;
  const f = sim.player.flight;
  f.position.copy(pos).addScaledVector(normal, -6);
  f.quaternion.copy(facing(f.position, normal));
  return fly(sim, { seconds: 2, fight: false, done: has('warp'), each: () => f.velocity.copy(normal).multiplyScalar(60) });
}

/** The space leg: its waves cleared by the player (or none, straight down), then the dive; the run going down, and the leg's kills. */
function spaceLeg(run) {
  const sim = build(run);
  assert.equal(sim.waveTotal, run.spaceWaves ?? 1);
  if (sim.waveTotal > 0) {
    assert.equal(sim.phase, 'arrive');
    fly(sim, { seconds: 90 * sim.waveTotal, done: () => sim.phase === 'descend', hold: new Vector3() });
    assert.equal(sim.phase, 'descend', 'the waves never cleared');
    assert.ok(sim.kills > 0 && sim.score > 0, 'the waves scored nothing');
  } else assert.equal(sim.phase, 'descend', 'straight down: the descent open from the start');
  sim.player.dmg.hull = 70;
  const entries = dive(sim).filter((e) => e.type === 'atmosphere');
  assert.deepEqual(entries.map((e) => e.entering), [true]);
  return { sim, run: foldLeg(run, sim, 'surface') };
}

/** The orbit leg: the boss arrives, falls, and the gate takes the run on; the next sector's run and the leg's sim. */
function orbitLeg(run, hull) {
  const sim = build(run);
  assert.equal(sim.terrain, null);
  assert.equal(sim.player.dmg.hull, hull, 'the hull was repaired between legs');
  assert.equal(sim.score, run.score);
  const events = fly(sim, { seconds: BOSS_DELAY + 2, fight: false, done: () => sim.boss !== null });
  assert.equal(events.filter((e) => e.type === 'bossWarning').length, 1, 'no boss warning');
  assert.ok(sim.boss, 'the boss never came');
  sim.skipWave(); // the boss falls (the dogfight is the boss tests' business)
  fly(sim, { seconds: 2, fight: false, done: has('gateOpen') });
  assert.equal(sim.phase, 'gate');
  assert.ok(sim.cleared);
  const warp = throughGate(sim);
  assert.ok(has('warp')(warp), 'never warped');
  return { sim, next: advanceRun(run, sim, routeCards(run)[0]) };
}

/** The run arriving in sector 3 by its planet card (one space wave unless `spaceWaves` says otherwise). */
const arriving = ({ seed = SEED, card = CARD, spaceWaves = 1 } = {}) => ({
  ...createRun(seed), sector: SECTOR, planet: true, sectorSeed: card.sectorSeed, boss: card.boss, route: [card.index], spaceWaves,
});

test('a planet sector flown leg by leg: every leg scores into the run, the hull crosses each leg unrepaired, and the sector counts as cleared', () => {
  let run = arriving();
  const space = spaceLeg(run);
  run = space.run;
  const spaceKills = space.sim.kills;

  const surface = build(run);
  assert.ok(surface.terrain, 'the surface leg is not on a surface');
  const planet = space.sim.plan.planets[space.sim.plan.descent];
  assert.equal(surface.terrain.plan.biome, planet.type, 'the surface is not the planet dived into');
  assert.equal(surface.player.dmg.hull, 70, 'the hull was repaired between legs');
  assert.equal(surface.score, space.sim.score);
  const start = surface.startPoint.clone();
  const fought = fly(surface, { done: () => surface.objective.done, hold: start });
  const done = fought.find((e) => e.type === 'objectiveDone');
  assert.ok(done, 'the ground targets never fell');
  assert.equal(done.bonus, SURFACE_BONUS * SECTOR);
  assert.ok(surface.score >= space.sim.score + done.bonus, 'the surface bonus is not in the score');
  surface.player.dmg.hull = 50;
  assert.deepEqual(climbOut(surface).filter((e) => e.type === 'atmosphere').map((e) => e.entering), [false]);
  run = foldLeg(run, surface, 'orbit');

  const { sim: orbit, next } = orbitLeg(run, 50);
  assert.equal(next.score, orbit.score);
  assert.ok(orbit.score > surface.score, 'the boss paid nothing');
  assert.equal(next.kills, spaceKills + surface.kills + orbit.kills, 'kills miscounted across the legs');
  assert.equal(next.sectorsCleared, 1);
  assert.equal(next.sector, SECTOR + 1);
  assert.equal(next.planet, false, 'two planet sectors in a row');
  assert.equal(next.leg, 'space');
  assert.equal(next.carry, null);
});

test('leaving the surface with its targets standing still brings the boss, keeps what was earned and pays no surface bonus', () => {
  let run = arriving();
  run = spaceLeg(run).run;
  const surface = build(run);
  const standing = surface.objective.left;
  const events = climbOut(surface);
  assert.ok(!events.some((e) => e.type === 'objectiveDone'));
  assert.equal(surface.objective.left, standing);
  assert.equal(surface.score, run.score, 'leaving early cost or paid score');
  run = foldLeg(run, surface, 'orbit');
  const { sim: orbit, next } = orbitLeg(run, surface.player.dmg.hull);
  assert.ok(orbit.score > run.score, 'the boss paid nothing');
  assert.equal(next.sectorsCleared, 1);
});

// The boss odds design, §4 (PR 2): a boss-less planet sector ends on its surface, its gate over the ground.
test('a boss-less planet sector flown leg by leg, two space waves then its surface: its last target down clears it and its gate warps the run on', () => {
  const { SEED: seed, CARD: card } = planetCard(false);
  let run = arriving({ seed, card, spaceWaves: 2 });
  const space = spaceLeg(run);
  run = space.run;
  const surface = build(run);
  assert.ok(surface.terrain && surface.endsOnSurface);
  const events = fly(surface, { done: () => surface.gate !== null, hold: surface.startPoint.clone() });
  const done = events.find((e) => e.type === 'objectiveDone'), clear = events.find((e) => e.type === 'sectorClear');
  assert.ok(done && clear, 'the surface never cleared');
  assert.equal(done.bonus, SURFACE_BONUS * SECTOR);
  assert.equal(clear.boss, 0);
  assert.ok(!events.some((e) => e.type === 'atmosphere' || e.type === 'bossWarning'), 'no climb, no boss');
  assert.ok(surface.cleared);
  assert.ok(has('warp')(throughGate(surface)), 'never warped');
  const next = advanceRun(run, surface, routeCards(run)[0]);
  assert.equal(next.sectorsCleared, 1);
  assert.equal(next.kills, space.sim.kills + surface.kills, 'kills miscounted across the legs');
  assert.equal(next.score, surface.score);
  assert.equal(next.sector, SECTOR + 1);
  assert.equal(next.planet, false, 'two planet sectors in a row');
});

test('straight down from orbit: no space waves, the dive at once, then the surface and (with a boss) the climb and the orbit boss', () => {
  let run = arriving({ spaceWaves: 0 });
  const space = spaceLeg(run);
  assert.equal(space.sim.kills, 0);
  run = space.run;
  const surface = build(run);
  assert.ok(surface.terrain && !surface.endsOnSurface);
  assert.deepEqual(climbOut(surface).filter((e) => e.type === 'atmosphere').map((e) => e.entering), [false]);
  run = foldLeg(run, surface, 'orbit');
  const { next } = orbitLeg(run, surface.player.dmg.hull);
  assert.equal(next.sectorsCleared, 1);
});
