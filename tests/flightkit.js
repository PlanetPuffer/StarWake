// A rival flight fought in the sim by itself (the rival flights design, §8; the squadron duel design, §3), with no
// waves: the flight, you as tests/handskit.js's scripted hands, and your squadron's mates if any. For
// tests/flightsim.test.js and tests/tools/flightfight.mjs. Not a test file itself.
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { environmentOf } from '../src/gen/scene.js';
import { planWaves, sectorOptions } from '../src/sim/run.js';
import { drawFlight } from '../src/sim/seating.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { forwardOf } from '../src/sim/flight.js';
import { leaderOf } from '../src/sim/squad.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { TIER_XP, tierOf } from '../src/sim/pilots.js';
import { PILOTS, HANDS, squadronSim } from './handskit.js';
import { DT } from './simkit.js';

const AHEAD = 700; // the flight arrives this far ahead of you

/**
 * `size` pilots of the roster `side` fights, the leader first: drawn from a fresh cast (campaign `seed`: a veteran,
 * five regulars and two rookies), or all at `tier`.
 */
export function flightOf(side, size, seed, tier = null) {
  const { campaign } = newWar(seed), theirs = SIDE_IDS.find((s) => s !== side);
  const roster = tier ? campaign.rosters[theirs].map((p) => ({ ...p, xp: TIER_XP[tier] ?? 0 })) : campaign.rosters[theirs];
  const cast = castFor({ ...campaign, rosters: { ...campaign.rosters, [theirs]: roster } }, side), rng = createRng(seed).fork('flight fight');
  const pilots = Array.from({ length: size }, () => cast.splice(rng.int(0, cast.length - 1), 1)[0]);
  const leader = leaderOf(pilots);
  return [leader, ...pilots.filter((p) => p !== leader)];
}

/**
 * A fight ready to step: `{ sim, pilots, ships }`, a sector's sim with no waves, `wing` mates of yours and a flight of
 * `size` arriving AHEAD of you. `sworn`: its leader has a score to settle with you, and your first mate with them (story.js).
 */
export function flightSim({ side = 'compact', number = 8, size = 3, wing = 0, level = 3, seed = 1, tier = null, sworn = false } = {}) {
  const sim = squadronSim({ side, number, wing, level, seed });
  sim.phaseTimer = Infinity; // no wave ever starts
  const pilots = flightOf(side, size, seed, tier), f = sim.player.flight;
  if (sworn) {
    pilots[0] = { ...pilots[0], owes: 'you' };
    if (wing > 0) sim.wing[0].mate.deeds = [{ what: 'fell', who: pilots[0].id, name: pilots[0].callsign, at: 1 }];
  }
  const ships = sim.spawnFlight(pilots, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), AHEAD));
  return { sim, pilots, ships };
}

/**
 * A flight of `size` against `hands` (handskit.js PILOTS) with `wing` mates, for at most `seconds`: `{ result: 'won'
 * (the flight is gone), 'lost' (you are down) or 'undecided', seconds, downed (theirs, shot down), jumped (pulled out),
 * lost (your mates down), broke (whether the flight broke), hull (the share of yours left) }`. `log` is told every
 * event with the time and the sim.
 */
export function fightFlight({ hands = 'average', seconds = 300, log = null, ...opts } = {}) {
  const { sim, pilots } = flightSim({ level: HANDS[hands]?.level ?? 3, ...opts });
  const fly = PILOTS[hands](opts.seed ?? 1), p = sim.player;
  sim.invincible = false;
  const out = { result: 'undecided', seconds, downed: 0, jumped: 0, lost: 0, broke: false, hull: 1, pilots };
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, fly(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'pilotDown') out.downed++;
      else if (ev.type === 'pilotOut') out.jumped++;
      else if (ev.type === 'wingDown') out.lost++;
      else if (ev.type === 'flightBreaks') out.broke = true;
      log?.(ev, sim.time, sim);
    }
    const flying = sim.enemies.some((e) => e.alive && e.role === 'rival');
    if (!p.alive || !flying) {
      out.result = p.alive ? 'won' : 'lost';
      out.seconds = sim.time;
      break;
    }
  }
  out.hull = p.alive ? p.dmg.hull / p.dmg.hullMax : 0;
  return out;
}

/** The run's sector's rival flight as it stands, as the world draws it (see world.js createSim), or null. */
export function flightIn(run) {
  const { seed, sector: s } = sectorOptions(run);
  if (!s.pilots || s.battle || s.capital || s.mix?.duel || ['escort', 'defend', 'intercept'].includes(s.mix?.kind)) return null; // no waves of their own there
  const waves = planWaves(createRng(seed).fork('waves'), s.number, environmentOf(seed), {
    spaceWaves: s.spaceWaves, twist: s.twist, eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'),
    territory: s.territory, mix: s.mix, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), reaverRng: createRng(seed).fork('reaver'),
    finale: !s.boss && s.planet !== true,
  });
  return drawFlight(createRng(seed).fork('flight'), s.number, waves, s.pilots)?.flight ?? null;
}

/** What else advanceRun reads of a sector flown and nothing happening in it. */
export function quiet() {
  return {
    score: 0, kills: 0, battleOver: null, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
    scan: 0, wing: [], beacon: null, ship: { hull: 100 }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
  };
}
