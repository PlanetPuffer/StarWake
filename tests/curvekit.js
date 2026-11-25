// The difficulty curve's model (not a test file itself): each sector's waves and boss as work for the player's guns,
// the threat of the field they keep full, and what a sector costs a stock or a maxed Wayfarer. It reads the real
// planWaves, difficulty, ROLE_STATS, bossParts and ITEMS; the threat table below is the model's own, worked out from
// each role's numbers. See the spec, docs/superpowers/specs/2026-11-24-difficulty-curve-design.md, "The harness".
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { ROLE_STATS, SHOAL_SIZE, SHOAL_EVERY, SHOAL_TELL, SHOAL_RUN, VEIL_EVERY, VEIL_TELL, SHELL_EVERY, SHELL_TELL, SHELL_OPEN, MIMIC_GAP } from '../src/sim/ai.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createPrimary, primaryShot } from '../src/sim/guns.js';
import { classOf, kindOf, multiplier } from '../src/sim/matchups.js';
import { shieldFor } from '../src/sim/modules.js';
import { shipStats } from '../src/sim/progress.js';
import { bossPool, difficulty, planWaves } from '../src/sim/run.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import {
  BARB_COUNT, BARB_DAMAGE, BROOD, ELITE_HULL, FIN_NIP, FINS_PER_SLOT, MAX_ENEMIES, RAKE_DAMAGE,
} from '../src/sim/world.js';

/** The sector a stock Wayfarer finds fair today: every band is a multiple of its numbers there. */
export const REFERENCE_SECTOR = 3;
/** Seeds averaged per sector and environment. */
export const SEEDS = 120;
/** A sector planned with no mix shift (see run.js mixShift): the creatures' shares and the elites' odds as they were. */
export const NO_SHIFT = Object.freeze({ creatures: 1, secondElite: 0 });

/** A lone elite deals up to this many times its role's damage: the elites design's kit budget. */
const ELITE_THREAT = 1.75;
/** Of what an attack deals, the share that lands on a player who keeps moving, by how it is dealt. */
const LANDS = { bolt: 0.25, beam: 0.5, missile: 0.4, mine: 0.15, blast: 0.3, latch: 0.3, contact: 0.5, ring: 0.6, barb: 0.2 };
const BOLT = TUNING_DEFAULTS.enemyBoltDamage;
const at = (damage, every, lands) => (damage / every) * LANDS[lands];
/**
 * Each role's damage per second on the field, before the sector's damage multiplier: one cycle of its attack over the
 * cycle's length (the AI's numbers, in ai.js and world.js), times the share that lands. Not exported by the sim, and
 * so written here: SNIPE_DAMAGE 30, RAMMER_BLAST_DAMAGE 40, ENEMY_MINE 22, ENEMY_MISSILE 18, LEECH_DRAIN 10,
 * RING_DAMAGE 12, JELLY_PULSE 4, SPORE_DAMAGE 8, BITE_DAMAGE 16, and the cycles' timers.
 */
const THREAT = Object.freeze({
  dart: at(BOLT * (2 / ROLE_STATS.dart.fireInterval), 2 + 4, 'bolt'),      // attacks 2 s (REARM_TIME), breaks off about 4
  strafer: at(BOLT * 4, 1.5 + 4, 'bolt'),                                  // a burst of four on a run, then 3–5 s on its ring
  gunboat: at(BOLT, ROLE_STATS.gunboat.fireInterval, 'bolt'),              // its turret, held on the player
  rammer: at(40, 8, 'blast'),                                              // one blast a run-up (RUN_UP 8 s)
  sniper: at(30, 1.6 + 4, 'beam'),                                         // aims 1.6 s (AIM_TIME), rests 3–5
  minelayer: at(22 * 4, 4 + 8, 'mine'),                                    // four mines a 4 s lay, then the run-up
  frigate: at(2 * 18, 6, 'missile'),                                       // a pair of missiles a 5–7 s reload
  shielder: 0,                                                             // it wards; it never fires
  leech: at(10, 1, 'latch'),                                               // its drain while latched
  jelly: at(12, 4, 'ring'),                                                // a shock ring each pulse
  spore: at(8, 6, 'contact'),                                              // pops once, about halfway through its life
  needlefin: at(FIN_NIP, SHOAL_EVERY + SHOAL_TELL + SHOAL_RUN, 'contact'), // one fin's nip on each of its shoal's runs
  veilwing: at(RAKE_DAMAGE, VEIL_EVERY + VEIL_TELL + 2.5, 'contact'),     // a rake a pass (RAKE_TIME 2.5)
  barbshell: at(BARB_COUNT * BARB_DAMAGE, SHELL_EVERY + SHELL_TELL + SHELL_OPEN, 'barb'), // a volley each time it opens
  mimic: at(16, MIMIC_GAP + 2.5, 'contact'),                               // a bite a lunge (LUNGE_TIME 2.5)
});

/**
 * A Wayfarer with every level at `level` (the upgrade tracks, the pulse blasters and the standard shield): its
 * primary's damage kind and damage per second, and its effective hull (hull plus shield).
 */
export function pilot(level) {
  const ship = shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: { wayfarer: { tracks: { hull: level, engines: level, boost: level }, secondarySlots: 1, moduleSlots: 1 } } });
  const shot = primaryShot(createPrimary('pulse', level), TUNING_DEFAULTS);
  const shield = shieldFor({ id: 'standard', level }, TUNING_DEFAULTS).capacity * ship.shield;
  return { kind: kindOf('pulse'), dps: (shot.damage * shot.pellets) / shot.period, hull: TUNING_DEFAULTS.playerHull * ship.hull + shield };
}
export const STOCK = pilot(1);
export const MAXED = pilot(5);

/** How much of the player's damage (of `kind`) a `role` at hull multiplier `tough` soaks: its shield, then its class. */
const soak = (role, tough, kind) => {
  const { hull, shield } = ROLE_STATS[role];
  return tough * (shield / multiplier(kind, 'shield') + hull / multiplier(kind, classOf(role)));
};

/** The ships a planned group puts on the field: [role, count, elite] rows, a jelly's brood beside it. */
function shipsOf(g) {
  const ships = g.role === 'needlefin' ? [['needlefin', SHOAL_SIZE, false]] : [[g.role, g.count, g.elite === true]];
  if (g.lead) ships.splice(0, 1, [g.role, 1, true], [g.role, g.count - 1, false]);
  if (ROLE_STATS[g.role].brood) ships.push([ROLE_STATS[g.role].brood, BROOD * g.count, false]);
  return ships;
}
/** The room under MAX_ENEMIES `count` of `role` take, as the world counts it: a shoal by its fins. */
const slotsOf = (role, count) => (role === 'needlefin' ? Math.ceil(SHOAL_SIZE / FINS_PER_SLOT) : count);

/**
 * What a planned group `g` puts on the field, against the player's damage `kind`: `soak` (at hull multiplier 1),
 * `threat` (damage per second before the damage multiplier) and `slots` (its room under MAX_ENEMIES, its brood's too).
 */
export function groupCost(g, kind = STOCK.kind) {
  let work = 0, threat = 0;
  for (const [role, n, elite] of shipsOf(g)) {
    work += n * soak(role, elite ? ELITE_HULL : 1, kind);
    threat += n * THREAT[role] * (elite ? ELITE_THREAT : 1);
  }
  return { soak: work, threat, slots: slotsOf(g.role, g.count) + (ROLE_STATS[g.role].brood ? BROOD * g.count : 0) };
}

/**
 * Sector `s`'s waves over SEEDS seeds in every environment (no twist, space sectors), as the world plans them (the
 * `waves` and `elites` forks): `waves`, each `{ soak, slots }` against `kind` (soak at hull multiplier 1), and
 * `perSlot`, the average threat of one field slot before the damage multiplier. `shift` plans it without the sector's
 * own mix shift (NO_SHIFT).
 */
export function sectorWaves(s, { kind = STOCK.kind, shift } = {}) {
  const waves = [];
  let threat = 0, slots = 0;
  for (const env of ENVIRONMENTS) {
    for (let seed = 0; seed < SEEDS; seed++) {
      const plan = planWaves(createRng(seed).fork('waves'), s, env, { eliteRng: createRng(seed).fork('elites'), ...(shift ? { shift } : {}) });
      for (const groups of plan) {
        let work = 0, room = 0;
        for (const g of groups) {
          const c = groupCost(g, kind);
          work += c.soak;
          threat += c.threat;
          room += c.slots;
        }
        waves.push({ soak: work, slots: room });
        slots += room;
      }
    }
  }
  return { waves, perSlot: threat / slots, plans: ENVIRONMENTS.length * SEEDS };
}

/** The boss's soak in sector `s` at hull multiplier 1: host and parts, averaged over its pool and `looks` looks each. */
export function bossSoak(s, { kind = STOCK.kind, looks = 6 } = {}) {
  const pool = bossPool(s);
  let total = 0;
  for (const role of pool) {
    for (let look = 1; look <= looks; look++) {
      const plan = planShip(createRng(look), role);
      total += soak(role, 1, kind) + bossParts(plan, look).reduce((n, p) => n + soak(p.role, 1, kind), 0);
    }
  }
  return total / (pool.length * looks);
}

/**
 * What sector `s` costs `player` (STOCK, MAXED or one like them): `work` (the waves' soak a sector, at the sector's
 * hull multiplier), `bossWork`, `threat` (a full field's damage per second, at its damage multiplier), `killTime` (the
 * waves' work over the player's damage per second), `bossTime`, and `attrition`: for each wave its kill time times
 * the threat of the field it keeps, full or not, over the player's effective hull. An index to compare sectors by,
 * not a prediction of deaths. `waves` and `boss` reuse a sectorWaves and a bossSoak.
 */
export function cost(s, player, { waves = sectorWaves(s, { kind: player.kind }), boss = bossSoak(s, { kind: player.kind }) } = {}) {
  const { hull, damage } = difficulty(s);
  let work = 0, exposure = 0;
  for (const w of waves.waves) {
    work += w.soak;
    exposure += w.soak * Math.min(w.slots, MAX_ENEMIES);
  }
  work = (work * hull) / waves.plans;
  exposure = (exposure * hull) / waves.plans;
  const perSlot = waves.perSlot * damage;
  return {
    work, bossWork: boss * hull, threat: perSlot * MAX_ENEMIES,
    killTime: work / player.dps, bossTime: (boss * hull) / player.dps,
    attrition: ((exposure / player.dps) * perSlot) / player.hull,
  };
}
