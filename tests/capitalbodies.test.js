// A capital ship keeps its whole hull clear of the sector's big bodies (the owner's report, 2026-12-07: a capital
// clipping partly inside a planet; see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: clear of the
// bodies"): it is placed where its hull and its line ahead keep CAPITAL_CLEAR of every body's harm (a planet's
// surface, a star's heat), and crawling, fighting, crippled and drifting, or broken into sections, it never comes
// nearer than CAPITAL_KEEP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { CAPITAL_CLEAR, CAPITAL_LINE, broadside, capitalHull, clearBroadside, createCapital, lineClearance, stepCapital } from '../src/sim/capital.js';
import { CAPITAL_KEEP, bodyClearance } from '../src/sim/bodyclear.js';
import { fightHeading, fightPace } from '../src/sim/capitalfight.js';
import { splitCapital, stepSections } from '../src/sim/capitalbreak.js';
import { forwardOf } from '../src/sim/flight.js';
import { createRng } from '../src/core/rng.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { SOLO } from '../src/sim/sectormix.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { DT, controls } from './simkit.js';

const ENVIRONMENTS = ['belt', 'ringed', 'corona', 'nebula', 'wrecks'];
const SEEDS = 20;
const flying = (side) => shipStats({ ...startingProgress(1), side });
const clearance = (cap, bodies) => bodyClearance(cap.hull, cap.flight.position, cap.flight.quaternion, bodies);

/** Every way a sector opens with a capital in it, as a run builds it: a raid of each design, a fleet battle, your side's in a squadron sector. */
const SECTORS = {
  'a Meridian raid': (seed, environment) => createSim({ seed, environment, sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, capital: 'meridian', mix: SOLO, territory: { kind: 'rival', sides: ['compact'] } } }),
  'a Bastion raid': (seed, environment) => createSim({ seed, environment, sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, capital: 'bastion', mix: SOLO, territory: { kind: 'rival', sides: ['hegemony'] } } }),
  'a fleet battle': (seed, environment) => createSim({
    seed, environment, loadout: mergeLoadout({}), ship: flying(seed % 2 ? 'compact' : 'hegemony'),
    sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: seed % 2 ? 'hegemony' : 'compact' }, territory: { kind: 'rival', sides: [seed % 2 ? 'hegemony' : 'compact'], wing: 0 } },
  }),
  'your capital': (seed, environment) => {
    const side = seed % 2 ? 'compact' : 'hegemony';
    const mix = { kind: 'squadron', role: seed % 3 ? 'defence' : 'attack', wing: 3, capital: side === 'compact' ? 'meridian' : 'bastion' };
    const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: 3, planet: false, twist: null, territory: { kind: 'yours', sides: [side === 'compact' ? 'hegemony' : 'compact'] }, mix };
    return createSim({ ...sectorOptions(run0), environment, ship: flying(side) });
  },
};

/** `make`'s sim of `seed` in `environment`, a step or two on: its capitals placed (a raid and a battle open on the first step). */
function opened(make, seed, environment) {
  const sim = make(seed, environment);
  sim.invincible = true;
  for (let i = 0; i < 2; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  return sim;
}

test('placed, every capital and its line ahead keep CAPITAL_CLEAR of every body: raids, battles, your capital, the debug key', () => {
  // Measured on main before this fix (these 400 sims): 2 placed a capital's solids inside a planet, 12 inside a body's
  // harm (a star's heat), and 68 with a body's harm within CAPITAL_CLEAR along their line.
  let worst = Infinity;
  for (const [kind, make] of Object.entries(SECTORS)) for (const environment of ENVIRONMENTS) for (let seed = 1; seed <= SEEDS; seed++) {
    const sim = opened(make, seed, environment);
    assert.ok(sim.capitals.length > 0, `${kind} ${environment} ${seed}: a capital`);
    for (const cap of sim.capitals) {
      const gap = lineClearance(cap.hull, cap.flight.position, cap.flight.quaternion, sim.bodies, CAPITAL_LINE);
      worst = Math.min(worst, gap);
      assert.ok(gap >= CAPITAL_CLEAR, `${kind} ${environment} ${seed}: ${cap.design} ${gap.toFixed(0)} from a body's harm along its line`);
    }
  }
  for (const environment of ENVIRONMENTS) for (let seed = 1; seed <= SEEDS; seed++) { // Tab+H's spot, ahead of you wherever you face
    const sim = createSim({ seed, environment });
    sim.player.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), seed);
    for (const design of ['meridian', 'bastion']) {
      const { position, quaternion } = sim.capitalSpot(300, design);
      const gap = lineClearance(capitalHull(CAPITAL_PLANS[design]), position, quaternion, sim.bodies, CAPITAL_LINE);
      assert.ok(gap >= CAPITAL_CLEAR, `the debug key ${environment} ${seed}: ${design} ${gap.toFixed(0)} from a body's harm`);
    }
  }
  assert.ok(Number.isFinite(worst));
});

test('crawling, fighting and crippled, no capital ever comes within CAPITAL_KEEP of a body (300 s of each sector)', () => {
  // Measured on main before this fix (these 400 sims, flown on 300 s): 20 put a capital's solids inside a body, and 52
  // came within CAPITAL_KEEP of a body's harm.
  const v = new Vector3();
  for (const [kind, make] of Object.entries(SECTORS)) for (const environment of ENVIRONMENTS) for (let seed = 1; seed <= SEEDS; seed++) {
    const sim = opened(make, seed, environment), caps = sim.capitals;
    const arena = sim.plan.arena, cripple = 60 + 20 * (seed % 5); // and drifts dead from then on, every fourth one
    for (const c of caps) c.arrival = 0;
    for (let t = 0; t < 300; t += 0.25) {
      for (const c of caps) {
        if (seed % 4 === 0 && t >= cripple) c.crippled = true;
        stepCapital(c, 0.25, arena, fightHeading(c, caps, v), fightPace(c, caps), sim.bodies);
        const gap = clearance(c, sim.bodies);
        assert.ok(gap >= CAPITAL_KEEP - 1e-6, `${kind} ${environment} ${seed}: ${c.design} ${gap.toFixed(0)} from a body's harm at ${t} s`);
      }
    }
  }
});

test('flown on 900 s, no capital under way is ever held still by a body: it crawls on past it', () => {
  // The review's finding: the edge's turn swung a hull's stern toward a planet, the floor refused the whole step, and
  // the capital froze at CAPITAL_KEEP for good (27 capitals of these 400 sims within 900 s).
  const v = new Vector3();
  for (const [kind, make] of Object.entries(SECTORS)) for (const environment of ENVIRONMENTS) for (let seed = 1; seed <= SEEDS; seed++) {
    const sim = opened(make, seed, environment), caps = sim.capitals;
    for (const c of caps) c.arrival = 0;
    const still = new Map(caps.map((c) => [c, 0]));
    for (let t = 0; t < 900; t += 0.25) {
      for (const c of caps) {
        const was = c.flight.position.clone();
        stepCapital(c, 0.25, sim.plan.arena, fightHeading(c, caps, v), fightPace(c, caps), sim.bodies);
        still.set(c, c.flight.position.distanceTo(was) < 1e-9 ? still.get(c) + 0.25 : 0);
        assert.ok(still.get(c) < 10, `${kind} ${environment} ${seed}: ${c.design} held still by a body at ${t} s`);
      }
    }
  }
});

/** A planet `distance` ahead of a capital at the origin crawling along -Z: the bodies list holds it alone. */
const planetAhead = (distance, radius = 450) => [{ kind: 'planet', pos: new Vector3(0, 0, -distance), radius, harm: radius }];

/** A capital's crawl never falls under this once it has got to it: one held off a body would. */
const UNDER_WAY = 5;

test('crawling straight at a planet, it turns off it and crawls on past, never within CAPITAL_KEEP', () => {
  for (const design of ['meridian', 'bastion']) {
    const plan = CAPITAL_PLANS[design];
    const bodies = planetAhead(450 + 450 + 400); // its nose 400 off the planet's surface
    const cap = createCapital(1, plan, new Vector3(), new Quaternion(), plan.side);
    cap.arrival = 0;
    let least = Infinity, slowest = Infinity;
    for (let t = 0; t < 450; t += 0.25) {
      stepCapital(cap, 0.25, 1e6, null, 1, bodies);
      least = Math.min(least, clearance(cap, bodies));
      if (slowest < Infinity || cap.flight.velocity.length() >= UNDER_WAY) slowest = Math.min(slowest, cap.flight.velocity.length());
    }
    assert.ok(slowest >= UNDER_WAY, `${design}: under way, it slowed to ${slowest.toFixed(1)}`);
    assert.ok(least >= CAPITAL_KEEP - 1e-6, `${design}: ${least.toFixed(0)}`);
    assert.ok(Math.abs(forwardOf(cap.flight.quaternion, new Vector3()).x) > 0.3, `${design}: turned off it`);
    assert.ok(cap.flight.position.z < bodies[0].pos.z, `${design}: and crawled on past it, not stuck`);
  }
});

test('crippled and drifting at a planet, its drift stops short of it', () => {
  const plan = CAPITAL_PLANS.meridian, bodies = planetAhead(450 + 450 + 80);
  const cap = createCapital(1, plan, new Vector3(), new Quaternion(), plan.side);
  cap.arrival = 0;
  cap.crippled = true;
  cap.flight.velocity.set(0, 0, -20); // far faster than its crawl, to reach it
  for (let t = 0; t < 120; t += 1 / 60) {
    stepCapital(cap, 1 / 60, 1e6, null, 1, bodies);
    assert.ok(clearance(cap, bodies) >= CAPITAL_KEEP - 1e-6, `${clearance(cap, bodies).toFixed(0)} at ${t.toFixed(1)} s`);
  }
});

test("a broken capital's sections stop drifting short of a body", () => {
  const plan = CAPITAL_PLANS.bastion, bodies = planetAhead(450 + 450 + 70);
  const cap = createCapital(1, plan, new Vector3(), new Quaternion(), plan.side);
  cap.flight.velocity.set(0, 0, -30);
  let id = 10;
  const sections = splitCapital(cap, createRng(4), () => id++);
  for (let t = 0; t < 60; t += 1 / 60) {
    stepSections(sections, 1 / 60, () => {}, bodies);
    for (const s of sections) assert.ok(clearance(s, bodies) >= CAPITAL_KEEP - 1e-6, `a section ${clearance(s, bodies).toFixed(0)} from it`);
  }
});

test('in the sim, a capital warped in heading at a planet turns off it (the world hands its course the bodies)', () => {
  const sim = createSim({ seed: 3, environment: 'belt' });
  sim.invincible = true;
  const planet = sim.bodies.find((b) => b.kind === 'planet');
  const out = planet.pos.clone().normalize();
  const at = planet.pos.clone().addScaledVector(out, -(planet.radius + 450 + 450 + 300));
  const cap = sim.warpCapital(at, new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), out), 'meridian');
  for (let i = 0; i < Math.round(120 / DT); i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (i % 30 === 0) assert.ok(clearance(cap, sim.bodies) >= CAPITAL_KEEP - 1e-6, `${clearance(cap, sim.bodies).toFixed(0)} at ${(i * DT).toFixed(1)} s`);
  }
  assert.ok(forwardOf(cap.flight.quaternion, new Vector3()).angleTo(out) > (20 * Math.PI) / 180, 'turned off it');
  assert.ok(cap.flight.velocity.length() > 1, 'and still under way');
});

test('clearBroadside: the plain broadside where it is clear; else its nose flipped or its frame turned, the nearest first', () => {
  const flight = { position: new Vector3(), quaternion: new Quaternion() };
  const hull = capitalHull(CAPITAL_PLANS.meridian);
  const plain = broadside(flight, 750);
  const [same] = clearBroadside(flight, [{ distance: 750, hull }], []);
  assert.ok(same.position.equals(plain.position) && same.quaternion.equals(plain.quaternion), 'no bodies: as it was');
  const star = { kind: 'star', pos: new Vector3(1500, 0, -750), radius: 400, harm: 640 }; // its heat across the plain line
  assert.ok(lineClearance(hull, plain.position, plain.quaternion, [star], CAPITAL_LINE) < CAPITAL_CLEAR);
  const [moved] = clearBroadside(flight, [{ distance: 750, hull }], [star]);
  assert.ok(lineClearance(hull, moved.position, moved.quaternion, [star], CAPITAL_LINE) >= CAPITAL_CLEAR);
  assert.ok(moved.position.distanceTo(plain.position) < 1e-6, 'the same spot, its nose flipped away from it');
  assert.ok(forwardOf(moved.quaternion, new Vector3()).x < -0.99);
  const [a, b] = clearBroadside(flight, [{ distance: -260, hull }, { distance: 1540, hull }], []);
  assert.ok(a.position.z > 0 && b.position.z < 0, 'a pair keeps its frame: one behind, one ahead');
});
