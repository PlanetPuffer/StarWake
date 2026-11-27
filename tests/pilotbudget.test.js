// The named pilots in budget (the war design, §2): a pilot flies their tier's kit at their tier's toughness, and their
// traits only soften it, so a rookie deals no more than an elite, a regular an elite, and a veteran an ace's kit and
// no further. Measured here as the elites' budget is (elitewaves.test.js), at the sharpest traits a pilot of the tier
// can reach (the top of a fresh pilot's draw, grown to the last experience short of the next tier; a veteran's at 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { TIER_XP, TRAIT_BASE, TRAIT_GROWTH, TRAIT_IDS, kitFor, pilotFlying } from '../src/sim/pilots.js';
import { ELITE_THREAT, PILOT_THREAT } from './curvekit.js';
import { DT, arena, controls } from './simkit.js';

/** The sharpest traits a pilot of each tier can have (see pilots.js traitsOf). */
const at = (xp) => Object.freeze(Object.fromEntries(TRAIT_IDS.map((t) => [t, Math.min(1, TRAIT_BASE[1] + TRAIT_GROWTH * xp)])));
const SHARPEST = Object.freeze({ rookie: at(TIER_XP.regular - 1), regular: at(TIER_XP.veteran - 1), veteran: at(Infinity) });
const ROLES = ['dart', 'strafer', 'gunboat', 'sniper', 'frigate', 'minelayer', 'rammer'];
const SEEDS = [1, 2, 3, 4, 5, 6];

/** The damage per second `role` deals to a still player with a huge hull over `seconds`, as a pilot of `tier` (kit from `seed`), or plain. */
function dealtBy(role, tier, seed, seconds = 60) {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e7;
  d.shield = d.shieldMax = 0;
  const f = sim.player.flight;
  const e = sim.spawnEnemy(role, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 300));
  if (tier) {
    e.elite = true;
    const traits = SHARPEST[tier];
    e.pilot = { id: 'p', role, tier, habit: 'stubborn', traits, fly: pilotFlying(traits), broke: false, breakT: 0, opened: false, hurtBy: -1 };
    sim.pilotLog.p = { downed: null, killedYou: false, kills: 0 }; // logged, as the world's seatPilot logs them
    sim.armKit(e, kitFor(seed * 31 + 7, role, tier));
  }
  e.dmg.hull = e.dmg.hullMax = 1e7; // it fights the whole time
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  return (1e7 - d.hull) / seconds;
}
const mean = (f) => SEEDS.reduce((t, s) => t + f(s), 0) / SEEDS.length;

test("each tier's damage stays in its budget, the harness's threat for it: a rookie and a regular an elite's, a veteran an ace's", (t) => {
  assert.equal(PILOT_THREAT.rookie, ELITE_THREAT);
  assert.equal(PILOT_THREAT.regular, ELITE_THREAT);
  assert.ok(Object.values(PILOT_THREAT.veteran).every((v) => v >= 1));
  for (const role of ROLES) {
    const plain = mean((s) => dealtBy(role, null, s));
    const by = Object.fromEntries(['rookie', 'regular', 'veteran'].map((tier) => [tier, mean((s) => dealtBy(role, tier, s)) / plain]));
    t.diagnostic(`${role}: rookie ${by.rookie.toFixed(2)}×, regular ${by.regular.toFixed(2)}×, veteran ${by.veteran.toFixed(2)}× its plain role`);
    const budget = { ...PILOT_THREAT, veteran: PILOT_THREAT.veteran[role] };
    for (const tier of ['rookie', 'regular', 'veteran']) assert.ok(by[tier] <= budget[tier], `${role} ${tier}: ${by[tier].toFixed(2)}×`);
  }
});
