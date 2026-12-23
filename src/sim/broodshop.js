// What a Bloom pilot buys for the brood (docs/superpowers/specs/2026-12-07-brood-design.md §2 and §6): seeds in the
// Shop, and the Squadron page's upgrades as far as they fit a creature, at the squadron's prices. Pure. The roster is
// brood.js's; a regrown creature keeps what was bought for it, and loses its stage.
import { BOUGHT, SEEDS, STAGES, STAGE_FOOD, broodCapacity, broodOf, hatch, stageOf } from './brood.js';
import { PRICES, shipStats, standingOf } from './progress.js';
import { standingRank } from './sides.js';
import { ARMOUR_STEP, MATE_PRICE, TRAIN_PRICE } from './squadron.js';
import { MIN_LEVEL } from './arsenal.js';

/** Your rank with the Bloom, what the brood holds at it, and your places in it. */
export function broodRoom(progress) {
  const rank = standingRank(standingOf(progress, 'bloom'));
  return { rank, capacity: broodCapacity(rank), slots: shipStats(progress).perks.squadSlots };
}

/** What a seed of `kind` costs now: `{ price }`, or why not: `'side'`, `'rank'`, or `'full'`. */
export function seedQuote(progress, kind) {
  if (progress.side !== 'bloom' || !Object.hasOwn(SEEDS, kind)) return { reason: 'side' };
  const { rank, capacity } = broodRoom(progress);
  if (rank < SEEDS[kind].rank) return { reason: 'rank' };
  return broodOf(progress).length >= capacity ? { reason: 'full' } : { price: SEEDS[kind].price };
}

/** Buy a seed of `kind`: it hatches at once, between runs. A new progress, or why not. */
export function buySeed(progress, kind) {
  const q = seedQuote(progress, kind);
  if (q.reason) return { ok: false, reason: q.reason };
  if (progress.credits < q.price) return { ok: false, reason: 'credits' };
  const brood = hatch(broodOf(progress), kind, progress.shipSeed + progress.credits, broodRoom(progress));
  return { ok: true, progress: { ...progress, credits: progress.credits - q.price, brood } };
}

/** The tracks, in the page's order (the squadron's training and armour, and its field medic, as they fit a creature). */
export const BROOD_TRACKS = Object.freeze({
  feeding: Object.freeze({ name: 'Feeding', blurb: 'Food to its next stage: tougher and hits harder. Lost if it falls.', max: STAGES.length }),
  hide: Object.freeze({ name: 'Hide', blurb: `+${ARMOUR_STEP * 100}% hull a level. Kept when it regrows.`, max: BOUGHT.hide }),
  regrowth: Object.freeze({ name: 'Regrowth', blurb: 'A sector less to regrow a level, never under one. Kept when it regrows.', max: BOUGHT.regrowth }),
});
/** Feeding's price by the stage fed from: the squadron's training from a rookie and from a regular. */
const FEED_PRICE = Object.freeze({ hatchling: TRAIN_PRICE.rookie, grown: TRAIN_PRICE.regular });

const levelOf = (m, track) => (track === 'feeding' ? STAGES.indexOf(stageOf(m)) + 1 : m[track] ?? MIN_LEVEL);

/** What raising `track` of creature `id` costs: `{ price, level, next }`, or `{ level, reason }`. */
export function broodQuote(progress, id, track) {
  const m = progress.side === 'bloom' ? broodOf(progress).find((x) => x.id === id) : null;
  if (!m || !Object.hasOwn(BROOD_TRACKS, track)) return { reason: 'unknown' };
  const level = levelOf(m, track);
  if (level >= BROOD_TRACKS[track].max) return { level, reason: 'max' };
  if (track !== 'feeding') return { price: MATE_PRICE * PRICES.track[level - MIN_LEVEL], level, next: level + 1 };
  return m.regrow > 0 ? { level, reason: 'regrowing' } : { price: FEED_PRICE[stageOf(m)], level, next: level + 1 };
}

/** Raise `track` of creature `id`: a new progress with the credits paid, or why not. */
export function buyBrood(progress, id, track) {
  const q = broodQuote(progress, id, track);
  if (q.reason) return { ok: false, reason: q.reason };
  if (progress.credits < q.price) return { ok: false, reason: 'credits' };
  const raise = (m) => (track === 'feeding' ? { ...m, xp: STAGE_FOOD[STAGES[q.next - 1]] } : { ...m, [track]: q.next });
  return { ok: true, progress: { ...progress, credits: progress.credits - q.price, brood: broodOf(progress).map((m) => (m.id === id ? raise(m) : m)) } };
}
