// The warp gate opens clear of a downed capital and of a dead boss's wreck (the owner's play, 2026-12-10: "check for
// nearby things in the way, then spawn"). Shooting a capital's core, or killing a boss, you face the wreck, so the spot
// ahead where the gate looks first is in it. The gate's one test of room (world.js gateRoom) counts every capital's
// hull and its breaking sections, with as far as they may yet drift, so the gate is clear as it opens and nothing of
// the wreck drifts into it after. A boss's wreck hulks were already counted (rocks of the obstacle grid); its test
// keeps them so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, GATE_AHEAD, GATE_CLEAR, GATE_RADIUS, createSim } from '../src/sim/world.js';
import { CORE_WINDOW, coreOf } from '../src/sim/capitalfight.js';
import { BREAKUP_TIME } from '../src/sim/capitalbreak.js';
import { HULK_LIFE } from '../src/sim/wreck.js';
import { CAPITAL_ARRIVAL, capitalDrift } from '../src/sim/capital.js';
import { forwardOf } from '../src/sim/flight.js';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { DT, controls } from './simkit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';
import { breakPart, raidSector } from './capitalkit.js';

const GATE_FAR = 550; // the farthest of world.js GATE_DISTANCES: a gate no farther came from a turn of the nose
const facing = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));

/** Put the player at `at`, still, its nose on `to`. */
function aim(sim, at, to) {
  const f = sim.player.flight;
  f.position.copy(at);
  f.velocity.set(0, 0, 0);
  f.quaternion.copy(facing(at, to));
}

/** The spot ahead where the gate looks first: GATE_AHEAD along the player's nose. */
const ahead = (sim) => {
  const f = sim.player.flight;
  return f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), GATE_AHEAD);
};

/**
 * Step `sim` `seconds` on, the gate standing, and the nearest any solid hull (a capital's, a section's) came to the
 * gate's centre, less the gate's radius: below 0, it was inside the ring.
 */
function nearestHull(sim, seconds) {
  const g = sim.gate.pos;
  let nearest = Infinity;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const x of [...sim.capitals, ...sim.capitalWrecks.filter((s) => s.solid)]) nearest = Math.min(nearest, hullGap(x, g) - GATE_RADIUS);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  return nearest;
}

test("a rival capital downed as you face its core: the gate opens clear of its hull and its sections never drift into it", () => {
  for (const seed of [3, 5]) {
    const sim = battleSector({ seed });
    launched(sim);
    fly(sim, 20);
    const { ours, theirs } = capitalsOf(sim);
    theirs.hullBar.hp = 1;
    assert.ok(fly(sim, 60, () => Boolean(theirs.core)), `seed ${seed}: its core lies exposed`);
    const core = coreOf(theirs, new Vector3()), above = hullPoint(theirs, new Vector3(...theirs.plan.core).add(new Vector3(0, GATE_AHEAD, 0)), new Vector3());
    aim(sim, above, core); // the core where the gate looks first
    assert.ok(hullGap(theirs, ahead(sim)) < GATE_RADIUS + GATE_CLEAR, `seed ${seed}: no room ahead, by its hull`);
    theirs.fall.finish();
    let down = false;
    assert.ok(fly(sim, 5, (e) => {
      if (e.type === 'capitalDown' && e.id === theirs.id) down = e.by === 'player';
      return e.type === 'gateOpen';
    }), `seed ${seed}: the gate opens`);
    assert.ok(down, `seed ${seed}: you finished its core`);
    const label = `seed ${seed}`;
    assert.ok(hullGap(theirs, sim.gate.pos) >= GATE_RADIUS + GATE_CLEAR, `${label}: the gate opens ${hullGap(theirs, sim.gate.pos).toFixed(0)} from the wreck's hull`);
    assert.ok(hullGap(ours, sim.gate.pos) >= GATE_RADIUS + GATE_CLEAR, `${label}: and clear of your capital`);
    const to = sim.gate.pos.clone().sub(sim.player.flight.position), nose = forwardOf(sim.player.flight.quaternion, new Vector3());
    assert.ok(to.length() <= GATE_FAR && to.angleTo(nose) <= Math.PI / 2 + 1e-9, `${label}: the nearest turn of the nose with room, beside you, not behind (${to.length().toFixed(0)} away, ${(to.angleTo(nose) * 180 / Math.PI).toFixed(0)} degrees off)`);
    const gap = nearestHull(sim, BREAKUP_TIME + HULK_LIFE.capital + 1);
    assert.ok(sim.capitalWrecks.length === 0, `${label}: the sections are gone`);
    assert.ok(gap >= 0, `${label}: a section came ${(-gap).toFixed(0)} inside the gate's ring`);
  }
});

test("as your capital goes down, a warp hole with the room the world asks of it is never reached by its torn shells or its sections; with none for their drift, it is", () => {
  const ways = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) ways.push(new Vector3(x, y, z).normalize());
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    let met = 0;
    for (const seed of [1, 2, 3]) met += downed(side, rival, seed);
    assert.ok(met, `${side}: with no room for the drift it would be reached`);
  }
  /** A battle of `seed` with `side`'s capital down, its wreck never at a spot with the room asked: whether it came to one without the room for its drift. */
  function downed(side, rival, seed) {
    const sim = battleSector({ side, rival, seed });
    launched(sim);
    fly(sim, 12);
    const { ours, theirs } = capitalsOf(sim);
    ours.hullBar.hp = 1;
    assert.ok(fly(sim, 60, () => Boolean(ours.core)), `${ours.design}: down`);
    theirs.alive = false; // only the wreck is asked about here
    /** The spots `gap` off its hull, each way out from its middle. */
    const spots = (gap) => ways.map((w) => {
      let near = 0, far = 3000;
      const at = (d) => ours.flight.position.clone().addScaledVector(w, d);
      while (far - near > 0.5) hullGap(ours, at((near + far) / 2)) < gap ? near = (near + far) / 2 : far = (near + far) / 2;
      return at(far);
    });
    const drift = capitalDrift(ours), allowed = spots(drift + GATE_RADIUS + GATE_CLEAR), close = spots(GATE_RADIUS + GATE_CLEAR); // as world.js gateRoom asks, with the drift and without
    let nearest = Infinity, met = false;
    const you = sim.player.flight, still = you.position.clone();
    for (let i = 0; i < Math.round((CORE_WINDOW + 3 + BREAKUP_TIME + HULK_LIFE.capital) / DT); i++) {
      you.position.copy(still); // where you were, so that you do not drift out through the way that opens
      you.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (i % 15) continue;
      for (const x of sim.capitalWrecks) {
        if (!x.solid) continue;
        for (const p of allowed) nearest = Math.min(nearest, hullGap(x, p)); // the middle: a long section's turning can still clip the ring (docs/backlog.md)
        met ||= close.some((p) => hullGap(x, p) < 0);
      }
    }
    assert.ok(nearest >= 0, `${ours.design} ${seed}: it came ${(-nearest).toFixed(0)} past the hole's middle, ${drift.toFixed(0)} allowed`);
    return met;
  }
});

test("a raid's capital finished as you face it: the gate opens clear of its sections and torn shells, and none drifts into it", () => {
  for (const seed of [3, 4]) {
    const sim = raidSector(seed);
    fly(sim, CAPITAL_ARRIVAL + 1);
    const [cap] = sim.capitals;
    sim.skipWave(); // crippled at once
    assert.ok(fly(sim, 1, (e) => e.type === 'finisherOpen'), `seed ${seed}: the finisher opens`);
    for (const part of sim.finisher.parts) breakPart(sim, part); // each ring torn loose, then the ship breaks up
    const middle = cap.flight.position.clone(), up = new Vector3(0, 1, 0).applyQuaternion(cap.flight.quaternion);
    aim(sim, middle.clone().addScaledVector(up, cap.hull.max.y + 150), middle);
    assert.ok(fly(sim, BREAKUP_TIME + 1, (e) => e.type === 'gateOpen'), `seed ${seed}: the gate opens`);
    const gap = nearestHull(sim, BREAKUP_TIME + HULK_LIFE.capital + 1);
    assert.ok(gap >= 0, `seed ${seed}: a section came ${(-gap).toFixed(0)} inside the gate's ring`);
  }
});

/** Skip a sector's waves until its boss has arrived. */
function toBoss(sim) {
  for (let w = 0; w < sim.waveTotal; w++) {
    fly(sim, ARRIVE_TIME + BREATHER + 1, (e) => e.type === 'waveStart');
    sim.skipWave();
    fly(sim, DT);
  }
  assert.ok(fly(sim, BOSS_DELAY + 1, (e) => e.type === 'bossArrive'), 'the boss arrives');
}

test("a boss killed as you face it: the gate opens clear of its wreck's hulks and they never drift into it", () => {
  let hulked = 0;
  for (const boss of ['carrier', 'dreadnought', 'stormfort', 'prism', 'ironmaw', 'ovarch']) {
    for (const seed of [1, 2]) {
      const sim = createSim({ seed, environment: 'belt', sector: { number: 1, boss } });
      sim.invincible = true;
      toBoss(sim);
      const b = sim.boss, label = `${boss} seed ${seed}`;
      b.flight.velocity.set(0, 0, 0);
      const back = b.flight.position.clone().sub(sim.player.flight.position).normalize();
      aim(sim, b.flight.position.clone().addScaledVector(back, -GATE_AHEAD), b.flight.position); // its middle where the gate looks first
      sim.skipWave();
      assert.ok(fly(sim, 1, (e) => e.type === 'gateOpen'), `${label}: the gate opens`);
      const g = sim.gate.pos, hulks = [...sim.wreckHulks];
      if (hulks.length) hulked++;
      for (const h of hulks) {
        const gap = h.pos.distanceTo(g) - h.radius;
        assert.ok(gap >= GATE_RADIUS + GATE_CLEAR, `${label}: the gate opens ${gap.toFixed(0)} from a hulk of its wreck`);
      }
      let nearest = Infinity;
      for (let i = 0; i < Math.round((HULK_LIFE.capital + 1) / DT); i++) {
        for (const h of hulks) if (h.alive) nearest = Math.min(nearest, h.pos.distanceTo(g) - h.radius - GATE_RADIUS);
        sim.step(DT, controls(sim));
        sim.drainEvents();
      }
      assert.ok(nearest >= 0, `${label}: a hulk came ${(-nearest).toFixed(0)} inside the gate's ring`);
    }
  }
  assert.ok(hulked >= 6, `most bosses leave hulks (${hulked})`);
});
