// The warp shop: on the route screen at each warp, a few consumables at a markup, paid from one wallet, the bank
// plus what the run has earned so far (see run.js runCredits). A purchase is added to what the run has spent and goes
// into the carry at once; saved progress is untouched until the run banks, and the bank can never fall below 0, since
// a price above what can be spent is refused (see spendable: landing spends mid-sector, see landing.js). Pure.
import { createRng, hashSeed } from '../core/rng.js';
import { CONSUMABLE_IDS } from './arsenal.js';
import { PRICES } from './progress.js';
import { runCredits } from './run.js';
import { addOne, carryRefusal, copyCarry } from './consumables.js';

/** The warp shop's prices are the hangar's times this… */
const WARP_MARKUP = 1.25;
const PRICE_STEP = 5; // …rounded up to a multiple of this
const OFFERS = 3;     // a warp offers this many kinds…
const FULL_LIST = 6;  // …and once the list has this many, one more…
const MORE_ODDS = 1 / 2; // …with these odds

/** What one of consumable `id` costs in the warp shop. */
export const warpPrice = (id) => Math.ceil((PRICES.consumable[id] * WARP_MARKUP) / PRICE_STEP) * PRICE_STEP;

/**
 * The kinds a warp offers from `ids`, drawn from `rng`: OFFERS, or once `ids` has FULL_LIST kinds one more with
 * MORE_ODDS, so a warp never shows the whole list; none twice, in the order of `ids`.
 */
export function drawOffers(rng, ids) {
  const count = ids.length >= FULL_LIST && rng.chance(MORE_ODDS) ? OFFERS + 1 : OFFERS;
  const pool = [...ids];
  for (let i = 0; i < count; i++) {
    const j = rng.int(i, pool.length - 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = new Set(pool.slice(0, count));
  return ids.filter((id) => chosen.has(id));
}

/**
 * What the warp into the run's next sector offers, `[{ id, price }]`: drawn from its own fork of the run seed, the
 * next sector and the route so far, so it replays with the run and no other draw (the route cards' among them) shifts.
 */
export function warpOffers(run) {
  const rng = createRng(hashSeed(run.seed, 'warp shop', run.sector + 1, run.route.join('.')));
  return drawOffers(rng, CONSUMABLE_IDS).map((id) => ({ id, price: warpPrice(id) }));
}

/**
 * What can be spent in the warp shop: the `bank` (saved progress's credits) plus what the `run` has earned so far,
 * the sector in `sim` counted (runCredits; negative once the run has spent more than it earned), and their `total`.
 */
export function walletOf(run, sim, progress) {
  const earned = runCredits(run, sim);
  return { bank: progress.credits, run: earned, total: progress.credits + earned };
}

/**
 * The payment rule, the warp shop's and anything else the run pays for mid-run (landing's, see landing.js): what can
 * be spent is the wallet's total (see walletOf), never below nothing, and a price can be paid while it is within that,
 * so the bank never falls below 0 when the run banks.
 */
export const spendable = (run, sim, progress) => Math.max(0, walletOf(run, sim, progress).total);

/** Whether `price` can be paid now (see spendable). */
export const affords = (run, sim, progress, price) => price <= spendable(run, sim, progress);

/** The run with `price` paid: added to what it has spent, taken from what it earns when it banks (see runCredits). */
export const pay = (run, price) => ({ ...run, spent: run.spent + price });

/**
 * Why one of `id` can't be bought now, or null when it can: 'unknown' when this warp doesn't offer it, 'full' when
 * the kind is carried at the ship's cap of each, 'slots' when it is not carried, every kind slot is taken and every kind
 * carried has one left (see consumables.js carryRefusal), and 'credits' when its price is above the wallet. The carry is checked first, since no
 * credits would get past it.
 */
export function offerRefusal(run, sim, progress, id) {
  const offer = warpOffers(run).find((o) => o.id === id);
  if (!offer) return 'unknown';
  return carryRefusal(sim.player.consumables, id, sim.ship.carry)
    ?? (affords(run, sim, progress, offer.price) ? null : 'credits');
}

/**
 * The shop strip as it stands: the `wallet` (see walletOf) and each offer with how many of it you carry (`held`) and
 * why it can't be bought now (`reason`, null when it can; see offerRefusal).
 */
export function warpShop(run, sim, progress) {
  return {
    wallet: walletOf(run, sim, progress),
    side: sim.ship.side, // whose names its offers go by (see arsenal.js itemFor)
    offers: warpOffers(run).map((o) => ({
      ...o, held: sim.player.consumables.find((c) => c.id === o.id)?.count ?? 0, reason: offerRefusal(run, sim, progress, o.id),
    })),
  };
}

/**
 * Buy one of `id` in the warp of `run`, frozen in `sim`: `{ ok: true, run, consumables }`, the run with the price
 * added to what it spent and the carry with one more (a kind not carried joins at the end, or takes the place of one
 * that is out), or `{ ok: false, reason }` (see offerRefusal). Nothing passed in is changed, saved progress included.
 */
export function buyOffer(run, sim, progress, id) {
  const reason = offerRefusal(run, sim, progress, id);
  if (reason) return { ok: false, reason };
  const consumables = copyCarry(sim.player.consumables);
  addOne(consumables, id, sim.ship.carry);
  return { ok: true, run: pay(run, warpPrice(id)), consumables };
}
