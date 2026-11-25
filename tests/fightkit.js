// Shared helpers for the boss-fight harness (not a test file itself): a boss fought in each of its phases by scripted
// pilots at the damage scale of the sector it is first met in, and what got through to them (see the boss rework's
// design, The harness).
import { Vector3 } from 'three';
import { difficulty } from '../src/sim/run.js';
import { BOSS_PHASES, shipGap } from '../src/sim/boss.js';
import { CORE_FLAK } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls } from './simkit.js';

/** Each boss is fought at the damage scale of the first sector it can come in (run.js's BOSS_FROM)… */
export const FIGHT_SECTORS = Object.freeze({ dreadnought: 1, leviathan: 3, ringfort: 4 });
const FIGHT_TIME = 60;   // …each phase is fought this long…
const FIGHT_SEEDS = [1, 2, 3, 4, 5, 6]; // …over these seeds
const DEEP = 1e6;               // the player's hull, so they never die and every point lost is counted
const START = new Vector3(0, 0, -420); // the boss spawns this far ahead of the player
const RING = 400;               // the pilots circle the boss this far out…
const RING_AXIS = new Vector3(0.3, 1, 0.2).normalize(); // …about this axis…
const RING_PULL = 100;          // …steering back onto the ring by their miss over this
const NEAR = 250;               // the ace, closing on a battery, turns back to the ring this close to the boss
const FIRE_CONE = 0.998;        // …and fires with its nose this near its target (the cosine)
const FLARE_NEAR = 160;         // it throws flares at a missile homing on it this close
const ACE_LOADOUT = Object.freeze({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] });
const JINK = 1.5;               // the ace, as a ringfort's shell leaves, turns off its line and boosts this long
const HIT_SCALE = 0.9;          // a blast reaches a ship this far into its radius (world.js's)

/** The way round the boss on the ring, steering back onto it (into `out`). */
function roundTheRing(sim, boss, out) {
  const outward = sim.player.flight.position.clone().sub(boss.flight.position);
  const d = outward.length();
  outward.divideScalar(d);
  return out.crossVectors(RING_AXIS, outward).normalize().addScaledVector(outward, (RING - d) / RING_PULL).normalize();
}

/** An enemy missile homing on the player within FLARE_NEAR. */
function missileClose(sim) {
  let close = false;
  sim.ordnance.forEachActive((o) => {
    if (o.owner === 'enemy' && o.kind === 'missile' && o.target === sim.player && o.pos.distanceTo(sim.player.flight.position) < FLARE_NEAR) close = true;
  });
  return close;
}

/**
 * The pilots, each `(sim, boss, mind) => controls` (`mind` is the pilot's own, one a fight), with the loadout each
 * flies (merged over the stock one):
 * - the strafer circles at cruise, never shooting, never reacting to anything;
 * - the ace reads every tell: as a dreadnought's beam charges, it turns square to the beam's plane (the arc's axis,
 *   the way it already leans) and boosts until the sweep ends; as a ringfort's shell leaves (its cannon's clock
 *   jumping back up), it turns square to its own motion and the line to the core, on the side of its last jink,
 *   and boosts for JINK; with an enemy missile homing on it close, it throws flares; otherwise it shoots the nearest
 *   standing battery (a dreadnought's) or turret (a ringfort's), turning back to the ring when it gets NEAR the
 *   boss, and circles once none stands.
 */
const PILOTS = {
  strafer: {
    loadout: {},
    fly: (sim, boss) => controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1 }),
  },
  ace: {
    loadout: ACE_LOADOUT,
    fly(sim, boss, mind) {
      const p = sim.player.flight, modules = [missileClose(sim)];
      if (boss.role === 'dreadnought' && boss.ai.mode !== 'idle') {
        const square = boss.ai.arcAxis.clone();
        if (square.dot(p.velocity) < 0) square.negate();
        return controls(sim, { aimDir: square, throttle: 1, boost: true, modules });
      }
      if (boss.role === 'ringfort') {
        const cannon = boss.ai.cannon, fired = cannon > (mind.cannon ?? Infinity) + CORE_FLAK.tell; // more than its hold could raise it
        mind.cannon = cannon;
        if (fired) {
          const square = p.velocity.clone().cross(boss.flight.position.clone().sub(p.position)).normalize();
          mind.jink = mind.jink?.dot(square) < 0 ? square.negate() : square; // the same side as its last
          mind.until = sim.time + JINK;
        }
        if (sim.time < (mind.until ?? -Infinity)) return controls(sim, { aimDir: mind.jink, throttle: 1, boost: true, modules });
      }
      const battery = boss.parts.filter((x) => x.alive && x.role === (boss.role === 'ringfort' ? 'turret' : 'broadside'))
        .sort((a, b) => a.flight.position.distanceTo(p.position) - b.flight.position.distanceTo(p.position))[0];
      if (!battery || p.position.distanceTo(boss.flight.position) < NEAR) {
        return controls(sim, { aimDir: roundTheRing(sim, boss, new Vector3()), throttle: 1, modules });
      }
      const toward = battery.flight.position.clone().sub(p.position).normalize();
      const fire = toward.dot(forwardOf(p.quaternion, new Vector3())) > FIRE_CONE;
      return controls(sim, { aimDir: toward, throttle: 1, fire, modules });
    },
  },
};

/** The sources a leviathan's damage is put to (see sourcesOf). */
export const LEVIATHAN_SOURCES = Object.freeze(['bite', 'glob', 'body', 'cloud', 'other']);

/**
 * The sources of a step's losses against a leviathan, from its events: a bite, a glob (enemy ordnance on the player), a
 * body hit, any other hit (a spore); with no hit at all, the cloud (its acid drains, as a leech does, with no hit). A
 * step with a hit and the cloud both puts the cloud's drain to the hit, so the cloud is counted short, never long.
 */
function sourcesOf(events, playerId) {
  const out = new Set();
  let hit = false;
  for (const ev of events) {
    if (ev.type === 'leviathanBite') out.add('bite');
    else if (ev.type === 'ordnanceHit' && ev.targetId === playerId) out.add('glob');
    else if (ev.type === 'leviathanBody') out.add('body');
    else if (ev.type === 'playerHit') hit = true;
  }
  if (out.size === 0) out.add(hit ? 'other' : 'cloud');
  return [...out];
}

/**
 * Fight a `role` boss in `phase` for FIGHT_TIME with `pilot` (a PILOTS name, or a pilot of their shape), at its
 * FIGHT_SECTORS difficulty, in a bare field: the boss's hull held at the top of the phase's band (so it never leaves
 * it), the player a stock Wayfarer, mortal, whose hull never runs out. `setup(sim, boss)` runs once first. Returns a
 * minute's worth: `taken` (damage before the shield) and `hull` (hull lost), and the hits of each kind (`beam`,
 * `missiles`, `bolts`) with the beam's `passes`. Against a leviathan, also each of LEVIATHAN_SOURCES' damage taken,
 * hull lost and steps that hurt (`biteTaken`, `biteHull`, `biteHits`, …; a step put to two sources splits its loss).
 * And the enemy's flak `shells` fired, with how many `landed` (burst with the player in their blast; not counted
 * among the bolts).
 */
function fight(role, phase, name, seed, setup = () => {}) {
  const pilot = typeof name === 'string' ? PILOTS[name] : name;
  const sim = createSim({ seed, environment: 'belt', bare: {}, loadout: mergeLoadout(pilot.loadout) }); // open space: no rocks, no bodies' heat
  sim.difficulty = difficulty(FIGHT_SECTORS[role]);
  sim.invincible = false;
  const boss = sim.spawnBoss(START.clone(), role);
  const top = BOSS_PHASES[role][phase - 1].at;
  const d = sim.player.dmg, id = sim.player.id;
  d.hull = d.hullMax = DEEP;
  setup(sim, boss);
  const tally = { taken: 0, hull: 0, beam: 0, passes: 0, missiles: 0, bolts: 0, shells: 0, landed: 0 };
  const bySource = role === 'leviathan';
  if (bySource) for (const s of LEVIATHAN_SOURCES) tally[`${s}Taken`] = tally[`${s}Hull`] = tally[`${s}Hits`] = 0;
  const mind = {}; // the pilot's own, for this fight
  let mode = null, pass = 0, burned = false;
  for (let i = 0; i < Math.round(FIGHT_TIME / DT); i++) {
    boss.dmg.hull = Math.min(boss.dmg.hull, boss.dmg.hullMax * top);
    boss.phase = phase;
    const before = d.hull + d.shield, hullBefore = d.hull;
    sim.step(DT, pilot.fly(sim, boss, mind));
    const taken = Math.max(0, before - d.hull - d.shield);
    tally.taken += taken;
    const events = sim.drainEvents();
    if (bySource && taken > 0) {
      const from = sourcesOf(events, id);
      for (const s of from) {
        tally[`${s}Taken`] += taken / from.length;
        tally[`${s}Hull`] += (hullBefore - d.hull) / from.length;
        tally[`${s}Hits`]++;
      }
    }
    let hits = 0, beam = 0, missiles = 0, landed = 0;
    for (const ev of events) {
      if (ev.type === 'hit' && ev.targetId === id) hits++;
      if (ev.type === 'ordnanceHit' && ev.targetId === id) missiles++;
      if (ev.type === 'flakFire' && ev.owner === 'enemy') tally.shells++;
      if (ev.type === 'burst' && ev.kind === 'flak' && shipGap(sim.player, ev.pos, HIT_SCALE) < ev.radius) landed++; // the pilots fire no flak
    }
    const ai = boss.ai;
    if (role === 'dreadnought' && ai.mode === 'sweep') {
      if (mode !== 'sweep' || ai.pass !== pass) { burned = false; tally.passes++; } // a new pass
      if (ai.burned && !burned) { burned = true; beam = 1; }
    }
    mode = ai.mode;
    pass = ai.pass;
    tally.beam += beam;
    tally.missiles += missiles;
    tally.landed += landed;
    tally.bolts += hits - beam - missiles - landed;
  }
  const perMinute = 60 / FIGHT_TIME;
  tally.hull = DEEP - d.hull;
  for (const k of Object.keys(tally)) tally[k] *= perMinute;
  return tally;
}

/** `fight` averaged over FIGHT_SEEDS. */
export function averaged(role, phase, name, setup) {
  const runs = FIGHT_SEEDS.map((seed) => fight(role, phase, name, seed, setup));
  const out = {};
  for (const k of Object.keys(runs[0])) out[k] = runs.reduce((n, r) => n + r[k], 0) / runs.length;
  return out;
}
