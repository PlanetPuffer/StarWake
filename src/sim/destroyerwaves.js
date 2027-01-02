// The navies' destroyers in ordinary sectors (the destroyers design, section 3): which of a planned sector's waves has one, and
// what of that wave it stands for. The last step of run.js planWaves, on a stream of its own, so that no other draw shifts.

/** From this sector one may come… */
export const DESTROYER_FROM = 5;
/** …from this one oftener, and perhaps two… */
export const TWO_FROM = 8;
/** …in this share of sectors, before and from TWO_FROM. They are the result: there is always a wave for it. */
export const DESTROYER_ODDS = Object.freeze([0.4, 0.6]);
/** The share of those sectors with a second one, in another wave. */
export const SECOND_ODDS = 0.25;
/** The role of each navy's. */
const ROLE = Object.freeze({ hegemony: 'destroyerhegemony', compact: 'destroyercompact' });
/** What the wave it comes in keeps beside it, at the least. */
const BESIDE = 2;

// `weights`, all through here, is run.js WAVE_WEIGHT, handed in by planWaves.
const weightOf = (weights, g) => g.count * (weights[g.role] ?? 1);
const weigh = (weights, groups) => groups.reduce((n, g) => n + weightOf(weights, g), 0);

/**
 * The navy whose destroyer a wave would bring: of `navies`, the one with the most of it (the first, where they are even); null
 * with no navy in it.
 */
function navyOf(weights, groups, navies) {
  const most = navies.map((side) => [side, weigh(weights, groups.filter((g) => g.side === side))]).filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1])[0];
  return most ? most[0] : null;
}

/** Of a wave, what goes first to make room: gunboats and frigates, then the heaviest group; its elite's own last. */
const SHIPS = ['gunboat', 'frigate'];
const leavesAt = (weights, g) => (g.lead ? 1e3 : 0) - (SHIPS.includes(g.role) ? 1e2 : 0) - weightOf(weights, g);

/** `groups` with `side`'s destroyer first in it, in place of its own weight of them: whole groups go, and what is freed past that comes back as darts. */
function withDestroyer(weights, groups, side) {
  const role = ROLE[side], takes = weights[role], left = groups.map(({ lead, kit, ...g }) => (lead ? g : { ...g, ...(kit && { kit }) })); // it takes the place of a lone elite, which flies plain
  let free = 0;
  for (const [, i] of groups.map((g, i) => [leavesAt(weights, g), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    if (free >= takes) break;
    free += weightOf(weights, groups[i]);
    left[i] = null;
  }
  const back = free > takes ? [{ role: 'dart', count: free - takes, side }] : [];
  return [{ role, count: 1, side }, ...left.filter(Boolean), ...back];
}

/**
 * Sector `s`'s `waves` (planWaves's, with sides) with its destroyers, if it has any, drawn from `rng`: of `sides`, those you
 * fight here, a navy's. Never in the last wave, one before `from` (a trap's first, met twice), or one with an elite wave's ships, a
 * bounty's ace or the rogues in it. A wave with no lone elite is taken first; where every one has one, it stands in its place.
 */
export function withDestroyers(rng, s, waves, { sides, weights, from = 0 }) {
  const navies = sides.filter((side) => Object.hasOwn(ROLE, side));
  if (s < DESTROYER_FROM || navies.length === 0) return waves;
  const late = s >= TWO_FROM, out = [...waves], taken = new Set();
  const comes = rng.chance(DESTROYER_ODDS[late ? 1 : 0]), two = late && rng.chance(SECOND_ODDS);
  for (let n = comes ? (two ? 2 : 1) : 0; n > 0; n--) {
    const may = waves.flatMap((groups, w) => {
      if (w < from || w === waves.length - 1 || taken.has(w) || groups.some((g) => g.ace || g.elite || g.side === 'rogue')) return [];
      const side = navyOf(weights, groups, navies);
      return side && weigh(weights, groups) >= weights[ROLE[side]] + BESIDE ? [{ w, side, led: groups.some((g) => g.lead) }] : [];
    });
    const plain = may.filter((m) => !m.led), pool = plain.length ? plain : may;
    if (pool.length === 0) break;
    const { w, side } = rng.pick(pool);
    taken.add(w);
    out[w] = withDestroyer(weights, waves[w], side);
  }
  return out;
}
