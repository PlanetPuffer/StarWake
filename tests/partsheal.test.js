// A battle capital's damaged parts heal (src/sim/partsheal.js; the fleet war design, "Built: the parts heal").
import test from 'node:test';
import assert from 'node:assert/strict';
import { HEAL_RATE, HEAL_WAIT } from '../src/sim/partsheal.js';
import { battleDesign } from '../src/sim/battle.js';
import { MENDING } from '../src/sim/battlerepairs.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';
import { DT } from './simkit.js';

/** A battle just opened, its two capitals, with nobody left to shoot at them: every other ship is taken off. */
function quiet(options) {
  const sim = launched(battleSector(options));
  return { sim, ...capitalsOf(sim) };
}
/** Fly `seconds` with every fleet ship and named pilot held still, so nothing hits a part but what the test does. */
function rest(sim, seconds, each) {
  fly(sim, seconds, (e) => each?.(e), () => {
    for (const e of sim.enemies) if (!e.mount) e.stun = 9;
    return { throttle: 0 };
  });
}
/** Part `p` left with `share` of its hull by a hit now. */
function hit(sim, p, share) {
  p.dmg.hull = share * p.dmg.hullMax;
  p.dmg.shield = p.dmg.shieldMax;
  p.hurtAt = sim.time;
}
const engine = (cap) => cap.parts.find((p) => p.role === 'engine');
const near = (a, b, give, what) => assert.ok(Math.abs(a - b) <= give, `${what}: ${a} against ${b}`);

test('a damaged part of either capital waits, then heals at its rate, never past full', () => {
  const { sim, ours, theirs } = quiet();
  for (const cap of [ours, theirs]) hit(sim, engine(cap), 0.5);
  rest(sim, HEAL_WAIT - 1);
  for (const cap of [ours, theirs]) assert.equal(engine(cap).dmg.hull, 0.5 * engine(cap).dmg.hullMax, 'not yet');
  rest(sim, 11);
  for (const cap of [ours, theirs]) near(engine(cap).dmg.hull / engine(cap).dmg.hullMax, 0.5 + 10 * HEAL_RATE, 2 * DT * HEAL_RATE, cap.side);
  for (const cap of [ours, theirs]) engine(cap).dmg.hull = engine(cap).dmg.hullMax * (1 - HEAL_RATE / 2);
  rest(sim, 2);
  for (const cap of [ours, theirs]) assert.equal(engine(cap).dmg.hull, engine(cap).dmg.hullMax, 'full, and no more');
});
