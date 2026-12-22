// Named foes in the sim: a rival (docs/superpowers/specs/2026-12-08-rival-flights-design.md, §4 and §8) or a bounty's
// ace (2026-12-21-bounty-ace-design.md, §6) met alone in open space, for the harness's terms (tests/rivals.test.js,
// tests/aces.test.js). Not a test file itself.
import { Vector3 } from 'three';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { shipStats } from '../src/sim/progress.js';
import { createRng } from '../src/core/rng.js';
import { aceKitAt, gunsAtSector, planKit } from '../src/sim/kits.js';
import { ACE_ROLES, difficulty, roleMix } from '../src/sim/run.js';
import { HYPERSPACE_TIME } from '../src/sim/hyperspace.js';
import { DT, arena, controls } from './simkit.js';

/** The reference pilot's Wayfarer at full upgrades (as curvekit.js GUNNED: every track at 5, the gun tracks too). */
const shipAt = (level) => {
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  return Object.freeze(shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: { wayfarer: { tracks, secondarySlots: 1, moduleSlots: 1 } }, mastery: {}, side: null, standing: {} }));
};
export const MAXED_SHIP = shipAt(5);
const SHIPS = { 1: shipAt(1), 3: shipAt(3), 5: MAXED_SHIP }; // by `level`: nothing bought, half upgraded and full (see duel)

/**
 * The traits a rival of each tier has on the mean, every one: a fresh cast's draw (pilots.js TRAIT_BASE, 0.425 on the
 * mean) grown by the experience the tier is met at (TRAIT_GROWTH a point: a rookie's 0 to 2, a regular's 4 to 9 and a
 * veteran's 12 to 16, and on from there), rounded.
 */
export const TIER_TRAIT = Object.freeze({ rookie: 0.45, regular: 0.6, veteran: 0.8 });
/**
 * A rival of `tier` with `kit`, `habit` and every trait at `trait` (TIER_TRAIT's by default), as castFor gives them:
 * their player ship is their `seed`'s (squadron.js mateShip).
 */
export const rivalOf = ({ tier, kit, trait = TIER_TRAIT[tier], habit = 'stubborn', seed = 1 }) => ({
  id: 'rv', seed, side: 'hegemony', given: 'Test', family: 'Rival', callsign: 'TEST', habit, tier, kit, rival: false,
  traits: { accuracy: trait, aggression: trait, nerve: trait, reflexes: trait },
});

/** Sector `sector`'s bounty ace, its kit drawn from `seed` as planWaves draws one: the role it flies there (run.js ACE_ROLES). */
export function aceOf(sector, seed) {
  const mix = roleMix(sector), role = ACE_ROLES.find((r) => mix.some(([m, p]) => m === r && p > 0));
  return { ace: true, sector, role, kit: planKit(createRng(seed * 7).fork('ace kit'), role, aceKitAt(sector), gunsAtSector(sector)) };
}

/** `foe` (rivalOf's or aceOf's) arriving at `at` in `sim`, as the world brings one: an ace a rogue, at its sector's difficulty. */
function arrive(sim, foe, at) {
  if (!foe.ace) return sim.spawnRival(foe, at);
  sim.difficulty = difficulty(foe.sector);
  sim.curve = foe.sector; // its dodge goes by it
  const e = sim.spawnEnemy(foe.role, at, undefined, undefined, { side: 'rogue' });
  sim.makeAce(e);
  sim.armKit(e, foe.kit);
  e.arrival = HYPERSPACE_TIME;
  return e;
}

/**
 * The reference pilot at full upgrades (curvekit.js GUNNED's reach: every item at 5, the gun tracks maxed) on `primary`,
 * flying a still course at half throttle, or weaving across it (`weave`), its aim on the rival's lead point (the aim
 * assist's) and firing while on it, against `foe` (rivalOf's or aceOf's) arriving `range` ahead, for at most `seconds`: `{ kill
 * (seconds to down it, or null), shots (fired), hits (the hits it took), onTarget (the share of the time the pilot had
 * it lined up: the aim assist on its lead), dealt (what the foe landed a second on the pilot's hull and shield) }`.
 *
 * `dodge` false flies the foe without dodging; `aim` false flies on without turning to the foe or firing, as if on
 * others. The pilot's hull is too deep to fall, so it fights the whole time; with `deep` the foe's too (for what it
 * lands). `level` 1 flies a pilot with nothing upgraded in that pilot's place and 3 one half upgraded, both on the
 * starting pulse blasters at that level.
 */
export function duel(foe, { level = 5, primary = level < 5 ? 'pulse' : 'rail', seconds = 90, seed = 5, weave = true, range = 350, fire = true, deep = false, dodge = true, aim: onIt = true } = {}) {
  if (!SHIPS[level]) throw new RangeError(`duel: no ship at level ${level}, only ${Object.keys(SHIPS).join(', ')}`);
  const sim = arena({ primary: { id: primary, level }, shield: { id: 'standard', level } }, {}, seed, { ship: SHIPS[level] });
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e7;
  const f = sim.player.flight;
  const e = arrive(sim, foe, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), range));
  if (!dodge) e.flying.dodge = null; // flown as before the owner's dodging (2026-12-08), for the comparison
  if (deep) e.dmg.hull = e.dmg.hullMax = 1e7; // it fights the whole time
  let shots = 0, hits = 0, kill = null, lost = 0, was = d.hull + d.shield, on = 0, steps = 0;
  const aim = new Vector3();
  for (let i = 0; i < Math.round(seconds / DT) && kill === null; i++) {
    const p = sim.player;
    if (onIt) aim.copy(p.hasLead ? p.lead : e.flight.position).sub(f.position).normalize();
    else forwardOf(f.quaternion, aim);
    const c = controls(sim, { aimDir: aim, aimUp: upOf(f.quaternion, new Vector3()), throttle: 0.5, fire: onIt && fire && p.onTarget });
    if (weave) c.aimDir.applyAxisAngle(c.aimUp, 0.25 * Math.sin(i * DT * 1.3));
    sim.step(DT, c);
    steps++;
    if (p.onTarget && p.target === e) on++;
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'shot' && ev.owner === 'player') shots++;
      if (ev.type === 'hit' && ev.targetId === e.id) hits++;
    }
    const now = d.hull + d.shield;
    if (now < was) lost += was - now;
    was = now;
    if (!e.alive) kill = (i + 1) * DT;
  }
  return { kill, shots, hits, onTarget: on / steps, dealt: lost / (kill ?? seconds), sim, foe: e };
}
