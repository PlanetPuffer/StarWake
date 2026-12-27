// What a grazer does with somebody on its tail, and where it pops up (src/sim/grazer.js; docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { GRAZER } from '../src/sim/grazer.js';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';

/** Whether the ground stands between `a` and `b`. */
function between(terrain, a, b) {
  for (let k = 1; k < 40; k++) { const s = k / 40; if (terrain.surfaceAt(a.x + (b.x - a.x) * s, a.z + (b.z - a.z) * s) > a.y + (b.y - a.y) * s) return true; }
  return false;
}

test('it pops up only where it will see you over the ground, even low among mountains', () => {
  let pops = 0, blind = 0;
  const later = (f) => f.position.clone().addScaledVector(f.velocity, GRAZER.lamps);
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const sim = surfaceSim({ biome: 'rocky', seed }), pair = sim.spawnGroup('grazer'), f = sim.player.flight, was = new Map(), top = (x, z) => sim.terrain.surfaceAt(x, z);
    sim.invincible = true;
    for (let s = 0; s < 40 / DT; s++) { // you go round low
      const a = (s * DT) / 7 + seed, x = Math.cos(a) * 450, z = Math.sin(a) * 450;
      f.position.set(x, top(x, z) + 40, z);
      f.velocity.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(64);
      f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), f.velocity.clone().normalize());
      const you = later(f), its = pair.map((e) => later(e.flight));
      sim.step(DT, controls(sim));
      sim.drainEvents();
      pair.forEach((e, k) => {
        if (e.alive && e.ai.mode === 'rise' && was.get(e) === 'graze' && e.ai.quarry === sim.player) { pops++; if (between(sim.terrain, its[k].setY(top(its[k].x, its[k].z) + GRAZER.high + e.radius), you)) blind++; }
        was.set(e, e.ai.mode);
      });
    }
  }
  assert.ok(pops >= 8 && blind <= pops * 0.08, `${blind} of ${pops} behind a hill`);
});

/** A sim of `biome` with a pair, `seconds` with `who(sim)` carried close behind the first of them, their nose on it, you far off when it is not you: `each(sim, it)` told of every step. */
function tailed({ biome, seed, seconds, who, each }) {
  const sim = surfaceSim({ biome, seed, wing: true }), pair = sim.spawnGroup('grazer'), it = pair[0], w = who(sim), you = sim.player.flight;
  sim.invincible = true;
  for (const e of pair) e.dmg.hull = e.dmg.hullMax = 1e9;
  for (const m of sim.wing) if (m !== w) m.stun = 1e9;
  for (let s = 0; s < seconds / DT; s++) {
    if (w !== sim.player) you.position.set(it.flight.position.x > 0 ? -900 : 900, 500, 0);
    const v = it.flight.velocity.clone().setY(0).normalize(), f = w.flight;
    f.position.copy(it.flight.position).addScaledVector(v, -130);
    f.position.y = Math.max(it.flight.position.y + 25, sim.terrain.surfaceAt(f.position.x, f.position.z) + 20);
    f.velocity.copy(it.flight.position).sub(f.position).setLength(80);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (it.ai.mode === 'graze') each(sim, it);
  }
}

test('with you or a wingman on its tail it turns hard one way and the other, and no faster: a wing can still catch it', () => {
  for (const who of [(sim) => sim.player, (sim) => sim.wing[0]]) {
    let steps = 0, chased = 0, turned = 0, was = null;
    const ways = new Set();
    tailed({ biome: 'desert', seed: 3, seconds: 14, who, each(sim, it) {
      const { velocity: v } = it.flight, a = Math.atan2(v.x, -v.z);
      steps++;
      if (it.ai.chased) chased++;
      if (it.ai.bend) ways.add(it.ai.bend.side);
      if (was !== null) turned += Math.abs(Math.atan2(Math.sin(a - was), Math.cos(a - was)));
      was = a;
      assert.ok(sim.time < 5 || v.length() < GRAZER.cruise + 12, `${v.length().toFixed(0)}`);
    } });
    assert.ok(chased > steps * 0.8, `${chased} of ${steps}`);
    assert.ok(turned / (steps * DT) > 0.35, `it turns ${(turned / (steps * DT)).toFixed(2)} radians a second`);
    assert.equal(ways.size, 2);
  }
});

test('with ground standing over it near by it turns round that, and swings from side to side only where there is none', () => {
  let round = 0, swings = 0;
  for (const biome of ['rocky', 'ocean']) for (const seed of [1, 2]) tailed({ biome, seed, seconds: 10, who: (sim) => sim.player, each(sim, it) {
    if (!it.ai.bend) return;
    if (it.ai.bend.r < 0) { if (biome === 'ocean') swings++; } else if (biome === 'rocky') round++;
  } });
  assert.ok(round > 100 && swings > 100, `${round} steps round a rise, ${swings} swinging over the sea`);
});
