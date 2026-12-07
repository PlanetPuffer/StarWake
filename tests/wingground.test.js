// A wing low over a surface (the wing fixes, 2026-12-07): flying your wing while you hug a rocky surface, every
// wingman keeps clear of the ground, whichever of the six ships it flies, on every seed of twenty. Before the fix the
// pull-up (ai.js pullUp) looked only along a straight line cut short at the wingman's spot, so a dive at a low spot or
// a path the escort's steering bent onto a spire was caught too late (docs/backlog.md, Allies part 2 and Ships part 2).
// Seed 7 puts a spot in a slope beside you: it is lifted out (see wing.js spotPoint).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { forwardOf } from '../src/sim/flight.js';
import { LOW_CLEARANCE } from '../src/sim/ai.js';
import { SHIP_IDS } from '../src/sim/progress.js';
import { landed, run, controls } from './simkit.js';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** The least gap over the ground of a beacon wing in `ship` flying your wing for 25 s, you hugging a rocky surface 25 over it; and whether any was hurt. */
function escortLow(seed, ship) {
  const sim = createSim({ seed, surface: { biome: 'rocky' } });
  sim.invincible = true;
  const t = sim.terrain;
  const wing = landed(sim.callWing({ elite: false, ship }));
  let gap = Infinity;
  const fwd = new Vector3(), ahead = new Vector3();
  run(sim, 25, () => {
    const f = sim.player.flight;
    forwardOf(f.quaternion, fwd).setY(0).normalize();
    ahead.copy(f.position).addScaledVector(fwd, 120);
    ahead.y = t.surfaceAt(ahead.x, ahead.z) + 25;
    for (const w of sim.wing) {
      if (w.mind.doing !== 'escort') continue;
      const p = w.flight.position;
      gap = Math.min(gap, p.y - t.surfaceAt(p.x, p.z) - w.radius);
    }
    return controls(sim, { aimDir: ahead.sub(f.position).normalize(), aimUp: new Vector3(0, 1, 0), throttle: 0.6 });
  });
  return { gap, hurt: wing.some((w) => w.dmg.hull < w.dmg.hullMax) };
}

for (const ship of SHIP_IDS) {
  test(`a wing of ${ship}s flying your wing low over a rocky surface keeps its clearance, seeds 1 to 20`, () => {
    const low = [];
    for (const seed of SEEDS) {
      const { gap, hurt } = escortLow(seed, ship);
      if (!(gap > LOW_CLEARANCE * 0.9) || hurt) low.push(`seed ${seed}: ${gap.toFixed(1)}${hurt ? ', hurt' : ''}`);
    }
    assert.deepEqual(low, [], `it came near the ground: ${low.join('; ')}`);
  });
}

test('callWing flies the wing in the ship asked for, its other draws unchanged', () => {
  const plain = createSim({ seed: 9, environment: 'belt' }), forced = createSim({ seed: 9, environment: 'belt' });
  const a = plain.callWing({ elite: false }), b = forced.callWing({ elite: false, ship: 'mattock' });
  assert.deepEqual(b.map((w) => w.shipId), a.map(() => 'mattock'));
  assert.deepEqual(b.map((w) => [w.callsign, w.look, w.temper]), a.map((w) => [w.callsign, w.look, w.temper]));
});
