// Your side's refit on your wing (the wing fixes, 2026-12-07): a wingman of your side carries your side's refit hull
// and shield edits on the wing system's stats (sides.js wingRefit), a plain wingman, an elite and a squadron mate alike,
// as your ship carries them on its own. The Bloom's wing is fused (fusion.js fuse, the creature expansion's PR 4a),
// which stands for its refit on a wingman: it takes no second flesh and no shield cut. Unaligned, none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/world.js';
import { SIDES, wingRefit } from '../src/sim/sides.js';
import { FLESH_SHARE } from '../src/sim/fusion.js';
import { statsFor } from '../src/sim/arsenal.js';
import { ELITE_WING_HULL, ELITE_WING_SHIELD, WING_HULL, WING_REGEN, WING_SHIELD, wingGrowth } from '../src/sim/wing.js';
import { mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { landed } from './simkit.js';

const KIT = Object.freeze({ primary: 'scatter', secondaries: ['flak'], module: 'repair', shield: 'bulwark', level: 3 });
const flying = (side) => createSim({ seed: 5, environment: 'belt', ship: shipStats(side === 'bloom' ? mergeProgress({ side }, 0) : { ...startingProgress(5), side }) });
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} against ${b}`);

test("wingRefit is each side's refit hull and shield edits; the Bloom's and an unaligned pilot's are none", () => {
  assert.deepEqual(wingRefit('compact'), { hull: 0.9, shield: 1.15 });
  assert.deepEqual(wingRefit('hegemony'), { hull: 1.1, shield: 1 });
  assert.deepEqual(wingRefit('bloom'), { hull: 1, shield: 1 }, 'fused instead (see fusion.js fuse)');
  assert.deepEqual(wingRefit(null), { hull: 1, shield: 1 });
  for (const side of ['compact', 'hegemony']) {
    const shipEdits = Object.fromEntries(SIDES[side].refit.filter(([path]) => path === 'hull' || path === 'shield').map(([path, , v]) => [path, v]));
    assert.deepEqual({ hull: 1, shield: 1, ...shipEdits }, wingRefit(side), `${side}: the very edits your ship takes`);
  }
});

test("a plain wingman of your side carries your side's refit hull and shield, its shield's regen as it was", () => {
  for (const side of [null, 'compact', 'hegemony']) {
    const sim = flying(side), g = wingGrowth(sim.difficulty.hull), r = wingRefit(side);
    for (const w of landed(sim.callWing({ elite: false }))) {
      close(w.dmg.hullMax, WING_HULL * g * r.hull, `${side} hull`);
      close(w.dmg.shieldMax, WING_SHIELD * r.shield, `${side} shield`);
      assert.equal(w.dmg.hull, w.dmg.hullMax);
      assert.equal(w.dmg.shield, w.dmg.shieldMax);
      assert.equal(w.dmg.regenRate, WING_REGEN, `${side}: the regen is the wing's, as your own shield's regen is your gear's`);
    }
  }
});

test("an elite wingman of your side carries it on its own toughness (a squadron mate's: tests/squadmates.test.js)", () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = flying(side), g = wingGrowth(sim.difficulty.hull), r = wingRefit(side);
    const [w] = landed(sim.callWing({ kit: KIT }));
    close(w.dmg.hullMax, ELITE_WING_HULL * WING_HULL * g * r.hull, `${side} elite hull`);
    close(w.dmg.shieldMax, statsFor('bulwark', 3).capacity * ELITE_WING_SHIELD * r.shield, `${side} elite shield`);
  }
});

test("the Bloom's wing is fused as before: its toughness kept, FLESH_SHARE of it flesh, no shield, no refit on top", () => {
  const sim = flying('bloom'), total = WING_HULL * wingGrowth(sim.difficulty.hull) + WING_SHIELD;
  for (const w of landed(sim.callWing({ elite: false }))) {
    close(w.dmg.fleshMax, FLESH_SHARE * total, 'flesh');
    close(w.dmg.hullMax, (1 - FLESH_SHARE) * total, 'hull');
    assert.equal(w.dmg.shieldMax, 0);
  }
});
