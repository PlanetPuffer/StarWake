// The economy's model (not a test file itself): what a clearing run banks, sector by sector, from the real wave plans,
// the score's bonuses, the chips and the boss pay, and what the hangar asks for a whole ship. It reads planWaves,
// bossPool, bossPay, bossParts, POINTS and PRICES; nothing here is retyped. See the spec,
// docs/superpowers/specs/2026-11-25-boss-pay-design.md, "The pacing test".
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { ROLE_STATS, SHOAL_SIZE } from '../src/sim/ai.js';
import { bossParts } from '../src/sim/bossparts.js';
import { bossPay } from '../src/sim/bosspay.js';
import { GUN_TRACKS, PRICES, SHIPS, trackIds } from '../src/sim/progress.js';
import { OPENING, SECTOR_CREDITS, bossPool, planWaves } from '../src/sim/run.js';
import { BROOD, CHIP_CREDITS, CLEAR_BONUS, DROP_CHIP, ELITE_POINTS, POINTS } from '../src/sim/world.js';

/** Seeds averaged per sector and environment. */
const SEEDS = 120;
/** The average combo on ordinary kills that the consumables design's economy assumed (its "The economy, checked"). */
export const SPEC_COMBO = Object.freeze([1.5, 2.5]);

/**
 * Sector `s`'s ordinary kills as the world plans them (the `waves`, `elites` and `kits` forks; no twist, a space
 * sector), averaged over SEEDS seeds in each environment it can be (sector 1: the OPENING ones): `points` before any
 * combo (a lone elite at ELITE_POINTS), `plain` kills and `elites` (each always drops a chip).
 */
function sectorKills(s) {
  const envs = s === 1 ? OPENING : ENVIRONMENTS;
  let points = 0, plain = 0, elites = 0;
  for (const env of envs) {
    for (let seed = 0; seed < SEEDS; seed++) {
      const waves = planWaves(createRng(seed).fork('waves'), s, env, { eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits') });
      for (const g of waves.flat()) {
        const size = g.role === 'needlefin' ? SHOAL_SIZE : g.count, lead = g.lead ? 1 : 0;
        points += POINTS[g.role] * (size - lead + ELITE_POINTS * lead);
        plain += size - lead;
        elites += lead;
        if (ROLE_STATS[g.role].brood) { // each of the group bursts into its brood
          points += BROOD * g.count * POINTS[ROLE_STATS[g.role].brood];
          plain += BROOD * g.count;
        }
      }
    }
  }
  const n = envs.length * SEEDS;
  return { points: points / n, plain: plain / n, elites: elites / n };
}

/** The kills a boss of `role` is worth in parts that can die (a leviathan's coils and a ringfort's rings never do), and itself. */
const bossKills = (role) => 1 + bossParts(planShip(createRng(1), role), 1).filter((p) => ROLE_STATS[p.role].relay === undefined).length;

const average = (list, f) => list.reduce((n, x) => n + f(x), 0) / list.length;

/**
 * What a cleared space sector `s` banks on average, by source, in credits: `kills` (ordinary kills, at `combo`),
 * `clear` (the clear bonus, not flawless), `sector` (SECTOR_CREDITS), `chips` (the ordinary kills' and the elites'),
 * `bossChips` (the boss's and its parts'), and `boss` (bossPay, averaged over the sector's pool, every part killed);
 * `total`. Left out: twists, bounties, rescues, derelicts, a boss's fighters and broods, and the flawless bonus, so it
 * is a floor.
 */
export function sectorCredits(s, { combo = 1 } = {}) {
  const k = sectorKills(s), pool = bossPool(s);
  const kills = (k.points * combo) / 10;
  const clear = (CLEAR_BONUS * s) / 10;
  const chips = CHIP_CREDITS * (DROP_CHIP * k.plain + k.elites);
  const bossChips = CHIP_CREDITS * DROP_CHIP * average(pool, bossKills);
  const boss = average(pool, (role) => bossPay(role, s));
  const total = kills + clear + SECTOR_CREDITS + chips + bossChips + boss;
  return { kills, clear, sector: SECTOR_CREDITS, chips, bossChips, boss, total };
}

/** A run that clears sectors 1 to `n`: each sector's sectorCredits, `total` and `boss` (the bosses' share of it, summed). */
export function runCredits(n, opts) {
  const sectors = Array.from({ length: n }, (_, i) => sectorCredits(i + 1, opts));
  return { sectors, total: sectors.reduce((t, x) => t + x.total, 0), boss: sectors.reduce((t, x) => t + x.boss, 0) };
}

/** What the hangar asks to max ship `id`: every track (gun tracks at their own prices), every slot it can open, and its unlock. */
export function shipMaxCost(id) {
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const tracks = sum(trackIds(id).map((t) => sum(GUN_TRACKS.includes(t) ? PRICES.gunTrack : PRICES.track)));
  const slots = sum(Object.entries(SHIPS[id].slots).map(([kind, [from, to]]) => sum(PRICES.slot[kind].slice(from - 1, to - 1))));
  return tracks + slots + (PRICES.ship[id] ?? 0);
}
