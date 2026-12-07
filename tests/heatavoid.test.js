// A star's heat is an obstacle to the pilots (the owner's report, 2026-12-07; see
// docs/superpowers/specs/2026-11-19-sector-variety-design.md "Built: pilots keep out of a star's heat"): every NPC
// that steers by ai.js avoidance (enemies, bosses, your wing, mates and allies, freighters) treats a body's harm, a
// star's heat and a planet's surface, as what it steers off, so it turns away rather than in. A graze is fine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { avoidance } from '../src/sim/ai.js';
import { STAR_HEAT_RANGE } from '../src/gen/scene.js';
import { DT } from './simkit.js';

/** A quiet corona sim (no sector: nothing spawns), the player out of the way. */
function corona(seed = 2) {
  const sim = createSim({ seed, environment: 'corona' });
  sim.invincible = true;
  return sim;
}

const starOf = (sim) => sim.bodies.find((b) => b.kind === 'star');
const heatOf = (star) => star.radius * STAR_HEAT_RANGE;

test("every body carries its harm: a planet's surface, a star's heat", () => {
  for (const environment of ['belt', 'corona', 'ringed']) for (let seed = 1; seed <= 4; seed++) {
    const sim = createSim({ seed, environment });
    for (const b of sim.bodies) assert.equal(b.harm, b.kind === 'star' ? b.radius * STAR_HEAT_RANGE : b.radius, `${environment} ${seed} ${b.kind}`);
  }
});

test("a ship heading into a star's heat is pushed off it before it gets there; one heading past it is not", () => {
  const sim = corona();
  const star = starOf(sim);
  const out = sim.player.flight.position.clone().sub(star.pos).normalize();
  const dart = sim.spawnEnemy('dart', star.pos.clone().addScaledVector(out, heatOf(star) + 60));
  dart.flight.velocity.copy(out).multiplyScalar(-80); // straight in
  const push = avoidance(dart, sim, new Vector3());
  assert.ok(push.dot(out) > 0.5, `pushed back out of the heat: ${push.dot(out).toFixed(2)}`);
  const across = new Vector3(0, 1, 0).cross(out).normalize();
  dart.flight.position.copy(star.pos).addScaledVector(out, heatOf(star) + 200);
  dart.flight.velocity.copy(across).multiplyScalar(80); // along its rim, well outside
  assert.equal(avoidance(dart, sim, new Vector3()).length(), 0, 'no push flying past it');
});

test("a planet is still an obstacle by its surface only: no push from its sky", () => {
  const sim = createSim({ seed: 3, environment: 'belt' });
  const planet = sim.bodies.find((b) => b.kind === 'planet');
  const out = sim.player.flight.position.clone().sub(planet.pos).normalize();
  const dart = sim.spawnEnemy('dart', planet.pos.clone().addScaledVector(out, planet.radius + 200));
  dart.flight.velocity.copy(out).multiplyScalar(-60); // 120 in two seconds: short of its surface by a margin
  assert.equal(avoidance(dart, sim, new Vector3()).length(), 0);
});

/**
 * Corona sectors of `seeds`, `seconds` each, the player (unhurt, not firing) flying round the star just outside its
 * heat, so every enemy chasing them cuts across it unless it steers off (with `squadron`, your wing of three fighting
 * them): the share of the NPCs' seconds alive spent in the heat, their deaths and those inside it.
 */
function orbitStar(seeds, seconds, squadron = false) {
  let alive = 0, hot = 0, deaths = 0, burned = 0;
  const mix = squadron ? { mix: { kind: 'squadron', role: 'attack', wing: 3 }, territory: { kind: 'rival', sides: ['hegemony'], wing: 3 } } : {};
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = createSim({ seed, environment: 'corona', sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0, ...mix } });
    sim.invincible = true;
    const star = starOf(sim), f = sim.player.flight, up = new Vector3(0, 1, 0);
    const heat = heatOf(star), ring = heat + 60;
    const out = f.position.clone().sub(star.pos).normalize();
    f.position.copy(star.pos).addScaledVector(out, ring);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), up.clone().cross(out).normalize());
    f.velocity.set(0, 0, 0);
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const r = f.position.clone().sub(star.pos), d = r.length();
      r.divideScalar(d);
      const aimDir = up.clone().cross(r).normalize().addScaledVector(r, (ring - d) / 100).normalize();
      sim.step(DT, { aimDir, aimUp: up, throttle: 0.3, boost: false, fire: false, secondary: false, select: null });
      for (const e of sim.drainEvents()) {
        if (e.type !== 'explode' || e.id < 0 || e.id === sim.player.id) continue;
        deaths++;
        if (e.pos.distanceTo(star.pos) < heat) burned++;
      }
      for (const s of [...sim.enemies, ...sim.wing]) {
        if (!s.alive) continue;
        alive += DT;
        if (s.flight.position.distanceTo(star.pos) < heat) hot += DT;
      }
    }
  }
  return { share: hot / alive, deaths, burned };
}

test("enemies chasing you round a star keep out of its heat: a graze at most, and none dies in it", () => {
  // Measured on main before this fix (6 seeds of 60 s, nobody firing): 22% of their time in the heat, and 77 of 78
  // deaths inside it. After: about 0.01%, none.
  const { share, deaths, burned } = orbitStar(6, 60);
  assert.ok(share < 0.005, `in the heat ${(share * 100).toFixed(2)}% of the time`);
  assert.equal(burned, 0, `${burned} of ${deaths} deaths in the heat`);
});

test("your wing fighting them round a star keeps out of its heat too", () => {
  // Measured on main before this fix (24 seeds of 90 s): 17% of the time, 387 of 746 deaths in the heat.
  const { share, deaths, burned } = orbitStar(4, 60, true);
  assert.ok(share < 0.005, `in the heat ${(share * 100).toFixed(2)}% of the time`);
  assert.equal(burned, 0, `${burned} of ${deaths} deaths in the heat`);
});

test("past the arena's edge beyond a star, a ship's turn for home goes round its heat, not through it", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = corona(seed);
    const star = starOf(sim), heat = heatOf(star);
    const home = sim.startPoint.clone().sub(star.pos).normalize();
    const across = new Vector3(0, 1, 0).cross(home).normalize();
    const at = star.pos.clone().addScaledVector(home, -(heat + 40)); // behind the star from home, outside its heat and the arena
    assert.ok(at.length() > sim.plan.arena, `seed ${seed}: outside the arena`);
    const dart = sim.spawnEnemy('dart', at);
    dart.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), across);
    dart.flight.velocity.copy(across).multiplyScalar(60); // heading on out
    dart.stun = 1e9; // limp: its own steering (and avoidance) out of it, so only the edge's turn for home flies it
    let deepest = 0, back = false;
    for (let i = 0; i < Math.round(45 / DT); i++) {
      sim.step(DT, { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, fire: false, secondary: false, select: null });
      sim.drainEvents();
      deepest = Math.max(deepest, heat - dart.flight.position.distanceTo(star.pos));
      back ||= dart.flight.position.length() < sim.plan.arena;
    }
    assert.ok(dart.alive, `seed ${seed}: it lives`);
    assert.ok(deepest < 20, `seed ${seed}: ${deepest.toFixed(0)} into the heat`);
    assert.ok(back, `seed ${seed}: never home inside the arena`);
  }
});

test("your autopilot home from past the edge goes round a star's heat too", () => {
  const sim = corona(1);
  const star = starOf(sim), heat = heatOf(star), f = sim.player.flight;
  const home = sim.startPoint.clone().sub(star.pos).normalize();
  f.position.copy(star.pos).addScaledVector(home, -(heat + 40));
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), home.clone().negate());
  f.velocity.set(0, 0, 0);
  let deepest = 0, back = false;
  for (let i = 0; i < Math.round(45 / DT); i++) {
    sim.step(DT, { aimDir: home.clone().negate(), aimUp: new Vector3(0, 1, 0), throttle: 1, boost: false, fire: false, secondary: false, select: null });
    sim.drainEvents();
    deepest = Math.max(deepest, heat - f.position.distanceTo(star.pos));
    back ||= f.position.length() < sim.plan.arena;
  }
  assert.ok(deepest < 20, `${deepest.toFixed(0)} into the heat`);
  assert.ok(back, 'never home inside the arena');
});
