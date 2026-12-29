// Landing on your side's capital ship (see docs/superpowers/specs/2026-11-26-landing-design.md): a bay's mouth crossed
// inward within CAPTURE_CONE of straight in, under LAND_SPEED against the capital, starts a guided glide of GLIDE_TIME
// to its deck that carries on from the speed you came in at and does the slowing and the lining up; aboard, the fight
// runs on while you repair and rearm; the launch flings you out of the bay. The approach is forgiving (the owner's
// feedback): any ship lands at full cruise, and only a boost is too fast, which the bay refuses softly, turning you
// away unhurt. A rival's bays are only openings in its hull. Here: the numbers, the bays' geometry, the approach the HUD
// reads, and what repair and rearm cost and give aboard. The world flies the glide, the stay and the launch (see
// world.js).
// A bay is its plan's (see gen/capitalplan.js): a box `center`, `half`, opening along the axis `open` (a unit axis of
// the capital's frame), its floor along the frame's -Y.
// What is bought aboard is the run's, paid on the warp shop's terms (see warpshop.js affords and pay): nothing aboard
// touches saved progress, and the run banks it at its end as it banks the warp shop's purchases.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { hullPoint, riding, toLocal } from './boss.js';
import { arriving } from './hyperspace.js';
import { statsFor } from './arsenal.js';
import { affords, pay, spendable, warpPrice } from './warpshop.js';
import { copyCarry } from './consumables.js';
import { darkReady } from './dark.js';
import { FLOWN_IDS, GIVEN_SHIP, SHIPS, armedLoadout, flyable, shipStats } from './progress.js';
import { works } from './capitalraid.js';
import { repairName } from './battlerepairs.js';

/**
 * The fastest a mouth can be crossed to land, against the capital: above the fastest full cruise of any ship with its
 * tracks maxed (the Compact's Interceptor, 82.8) closing on a capital crawling at it (6), and below the slowest boost
 * (the Hegemony's Mattock, 140), so only a boost is too fast.
 */
export const LAND_SPEED = 100;
const CAPTURE_CONE = (70 * Math.PI) / 180; // a mouth crossed within this of straight in takes you in (a skim across it does not)
const HEADING_CONE = (35 * Math.PI) / 180; // the HUD cues the bay whose mouth you are heading for within this
/** The HUD cues a mouth of your side's capital within this, out in front of it. */
export const APPROACH_RANGE = 250;
export const GLIDE_TIME = 2;   // seconds from the mouth to the deck
const EASE_LEAST = 2;  // the glide's ease (see glideAlong) at the least, so it always comes to rest on the deck…
const EASE_MOST = 12;  // …and at the most
export const FLING_SPEED = 110; // a launch flings you out of the bay at this against the capital…
export const LAUNCH_GUARD = 2;   // …and nothing can hurt you for this long
/** How long a landing lasts aboard, in sim time (so never while paused) from the moment you are on the deck: then the bay launches you. */
export const BAY_TIME = 60;

/** The seconds left on `sim`'s bay clock: all of BAY_TIME unless aboard (a fleet battle's opening has its own clock, see the world's stepOpening). */
export const bayLeft = (sim) => {
  const l = sim.player.landing;
  return l?.phase === 'aboard' ? Math.max(0, BAY_TIME - l.aboardT) : BAY_TIME;
};

/** Rearm's flat price, before the scaling (see landingFactor). */
export const REARM_PRICE = 60;
/** A change of ship's flat fee, before the scaling, on top of the full repair of the ship you leave (see swapQuote). */
export const SWAP_FEE = 150;
/** Hurrying your capital's crews, before the scaling (see hurryPrice). */
export const HURRY_PRICE = 100;
const SECTOR_STEP = 0.08; // landing's prices grow this share of themselves a sector past the first…
const VISIT_STEP = 0.5;   // …and this share each landing in the sector past the first
const ROUNDING = 1e-9;    // a price is rounded up, past this float error

/**
 * What landing's prices are multiplied by in sector `sector` (from 1) on its `visit`-th landing (from 1): a gentle
 * curve of its own with the sector (the warp shop's does not scale), and half as much again each landing in a sector.
 */
export const landingFactor = (sector, visit) => (1 + SECTOR_STEP * (sector - 1)) * (1 + VISIT_STEP * (visit - 1));

/** `sim`'s landing factor now: its sector (a free flight's as sector 1), on its latest landing. */
const factorOf = (sim) => landingFactor(sim.sector ?? 1, Math.max(1, sim.landings));

/** Repair's and rearm's factor in `sim` now: the landing factor less your rank's share off them (see ranks.js: Sergeant's, then Major's), and dearer with your capital's decks broken, cheaper with them improved (see capitalstate.js). */
const serviceFactor = (sim) => factorOf(sim) * (1 - sim.ship.perks.aboard) * sim.yours.service;

/**
 * What a hull point mended aboard costs in `sim` now: a warp-shop repair kit's price over the hull it restores on the
 * flown ship, so mending aboard and carrying kits cost about the same, times repair's `factor` (aboard: see serviceFactor).
 */
export const hullPointPrice = (sim, factor = serviceFactor(sim)) => (warpPrice('repairkit') / (statsFor('repairkit').heal * sim.player.dmg.hullMax)) * factor;

/**
 * Repair's quote: the hull `missing`, the price `toFull`, and what one press gives within the wallet: `points` mended
 * (all that is missing when the wallet holds its price, else the whole points it can pay for) at `price`.
 */
export function repairQuote(run, sim, progress, factor = serviceFactor(sim)) {
  const d = sim.player.dmg, missing = Math.max(0, d.hullMax - d.hull), pp = hullPointPrice(sim, factor);
  const toFull = Math.ceil(missing * pp - ROUNDING);
  if (affords(run, sim, progress, toFull)) return { missing, toFull, points: missing, price: toFull };
  const points = Math.min(missing, Math.floor(spendable(run, sim, progress) / pp));
  return { missing, toFull, points, price: Math.ceil(points * pp - ROUNDING) };
}

/**
 * Repair aboard (see repairQuote): `{ ok: true, run, hull }`, the run with its price paid and the hull it leaves, or
 * `{ ok: false, reason }`: 'full' with nothing to mend, 'credits' when not one point is affordable. Nothing passed in
 * is changed.
 */
export function repairAboard(run, sim, progress) {
  const q = repairQuote(run, sim, progress);
  if (q.missing === 0) return { ok: false, reason: 'full' };
  if (q.points === 0) return { ok: false, reason: 'credits' };
  return { ok: true, run: pay(run, q.price), hull: Math.min(sim.player.dmg.hullMax, sim.player.dmg.hull + q.points) };
}

/** Rearm's price in `sim` now: REARM_PRICE times rearm's factor (see serviceFactor), rounded. */
export const rearmPrice = (sim) => Math.round(REARM_PRICE * serviceFactor(sim));

/**
 * Hurrying the crews' price in `sim` now, to the ten: HURRY_PRICE on the sector's curve less your rank's share off what
 * is bought aboard, and no dearer for a second landing (the hangar command design, §3).
 */
export const hurryPrice = (sim) => flatPrice(sim, HURRY_PRICE);
/** The rescue shuttle's price in `sim` now (see flatPrice). */
export const fetchPrice = (sim) => flatPrice(sim, SHUTTLE_PRICE);

/** What a job that never climbs costs from `base` in `sim` now, to the ten: on the sector's curve less your rank's share off, no dearer for a second landing. */
const flatPrice = (sim, base) => Math.round((base * landingFactor(sim.sector ?? 1, 1) * (1 - sim.ship.perks.aboard)) / 10) * 10;
/**
 * A named pilot's, by the tier they fly at (as the owner approved them in the hangar command design): a
 * player's ship and guns, their own mind, and they may be asked for by name again.
 */
export const PILOT_PRICES = Object.freeze({ rookie: 350, regular: 500, veteran: 800 });
/** The rescue shuttle's, for one pod (see rescue.js). */
export const SHUTTLE_PRICE = 300;
const ORDER_STEP = 0.5; // each further order in a sector costs this share of its own price more

/**
 * Order `id`'s price in `sim` now, to the ten: its own (see bayorders.js SOLD) on the sector's curve less your rank's share off what is bought
 * aboard, half as much again each order placed here (none the dearer with your capital's bays improved, and Regrow free with the ark's sacs improved twice: capitalstate.js), no dearer for a second landing; Fighters with one place left sells
 * one at half price (the hangar command design, §3). `who` is the named pilot asked for, by id. Null where nothing is
 * sent out, and for a pilot who may not be asked.
 */
export function orderPrice(sim, id, who = null) {
  const status = sim.orderStatus(), base = id === 'pilot' ? PILOT_PRICES[status?.hires.find((m) => m.id === who)?.tier] : status?.orders[id]?.price;
  if (!status || !base) return null;
  if (id === 'regrow' && sim.yours.freeRegrow) return 0;
  const full = Math.round((base * landingFactor(sim.sector ?? 1, 1) * (1 - sim.ship.perks.aboard) * (sim.yours.flatOrders ? 1 : 1 + ORDER_STEP * status.placed)) / 10) * 10;
  return id === 'fighters' && status.orders.fighters.count === 1 ? Math.round(full / 20) * 10 : full;
}

/**
 * Send order `id` out flying `way` (`who` the named pilot asked for), the run's part (the sim's is sim.send): `{ ok:
 * true, run }`, the run with its price paid, or `{ ok: false, reason }`: bayorders.js's (its `status`) or 'credits'.
 */
export function orderAboard(run, sim, progress, id, way, who = null) {
  const reason = sim.orderStatus()?.orders[id]?.reason ?? null, price = orderPrice(sim, id, who);
  if (reason) return { ok: false, reason };
  if (price === null || !affords(run, sim, progress, price)) return { ok: false, reason: price === null ? 'late' : 'credits' };
  return sim.send(id, way, price, who) ? { ok: true, run: pay(run, price) } : { ok: false, reason: 'late' };
}

/**
 * What `status` (the sim's repairStatus) asks for `job` in `sim` now, to the ten: as an order's, half as much again each
 * repair placed here (counted apart from the orders), and the first one times the battle's own `first`.
 */
export const mendPrice = (sim, { placed, first }, job) => Math.round((job.price * landingFactor(sim.sector ?? 1, 1) * (1 - sim.ship.perks.aboard) * (placed === 0 ? first : 1 + ORDER_STEP * placed)) / 10) * 10;

/**
 * Have your capital's crews repair `id` of it (see battlerepairs.js), the run's part (the sim's is sim.mend): `{ ok: true,
 * run }`, the run with its price paid, or `{ ok: false, reason }`: its status's, 'late' with no such job now, or 'credits'.
 */
export function mendAboard(run, sim, progress, id) {
  const status = sim.repairStatus(), job = status?.jobs.find((j) => j.id === id);
  if (!job || status.reason) return { ok: false, reason: status?.reason ?? 'late' };
  const price = mendPrice(sim, status, job);
  if (!affords(run, sim, progress, price)) return { ok: false, reason: 'credits' };
  return sim.mend(id, price) ? { ok: true, run: pay(run, price) } : { ok: false, reason: 'late' };
}

/**
 * Send the shuttle for the pod of ship `id`, the run's part (the sim's is sim.fetchPod): `{ ok: true, run }`, the run
 * with its price paid, or `{ ok: false, reason }`: 'credits', or 'late' with no pod of theirs to fetch now.
 */
export function fetchAboard(run, sim, progress, id) {
  const price = fetchPrice(sim);
  if (!affords(run, sim, progress, price)) return { ok: false, reason: 'credits' };
  return sim.fetchPod(id, price) ? { ok: true, run: pay(run, price) } : { ok: false, reason: 'late' };
}

/**
 * Hurry the crews, the run's part (the sim's is sim.hurryCrews): `{ ok: true, run }`, the run with its price paid, or
 * `{ ok: false, reason }`: 'hurried' once they are, 'credits' short of the whole price.
 */
export function hurryAboard(run, sim, progress) {
  if (sim.homeStatus()?.hurried !== false) return { ok: false, reason: 'hurried' };
  const price = hurryPrice(sim);
  if (!affords(run, sim, progress, price)) return { ok: false, reason: 'credits' };
  return { ok: true, run: pay(run, price) };
}

/** What a rearm takes from the wallet now: its price (see rearmPrice), or what can be spent (see spendable) when that is less. */
const rearmCharge = (run, sim, progress) => Math.min(rearmPrice(sim), spendable(run, sim, progress));

/** Whether the player in `sim` has nothing for sim.rearm to refill: every secondary charged, every module, the side ability and a Nightjar's dark ready (none running, no strike open), the boost full. */
const armed = (sim) => {
  const p = sim.player;
  return p.secondaries.every((s) => s.charges >= s.stats.charges && s.rechargeT <= 0)
    && [...p.modules, p.ability].every((m) => !m || (m.active <= 0 && m.cooldown <= 0))
    && (!p.dark || darkReady(p.dark))
    && p.flight.boost >= sim.playerParams.boostMax;
};

/**
 * The carry restocked: each kind carried up to the ship's carry from the stock less what the run has taken, at no
 * charge; `{ consumables, took, added }`, the restock added to what the run took and how many it adds in all.
 */
function restock(run, sim, progress) {
  const consumables = copyCarry(sim.player.consumables), took = { ...run.took };
  let added = 0;
  for (const c of consumables) {
    const spare = Math.max(0, (progress.stock[c.id] ?? 0) - (took[c.id] ?? 0));
    const add = Math.min(spare, Math.max(0, sim.ship.carry.each - c.count));
    c.count += add;
    added += add;
    if (add > 0) took[c.id] = (took[c.id] ?? 0) + add;
  }
  return { consumables, took, added };
}

/**
 * Rearm aboard, the run's part (the sim's, refilling secondaries, modules and boost and carrying the restock, is
 * sim.rearm): `{ ok: true, run, consumables, price }`, the run with its price paid (or, short of it, what the wallet
 * holds: only a ship change is ever refused for want of credits) and the carry restocked (see restock), or
 * `{ ok: false, reason: 'full' }` with nothing to refill or restock. Nothing passed in is changed.
 */
export function rearmAboard(run, sim, progress) {
  const { consumables, took, added } = restock(run, sim, progress);
  if (added === 0 && armed(sim)) return { ok: false, reason: 'full' };
  const price = rearmCharge(run, sim, progress);
  return { ok: true, run: { ...pay(run, price), took }, consumables, price };
}

/** The kinds `loadout` (armed) carries on a ship with `kinds` kind slots, in order: as launchCarry takes them. */
const kindsOf = (loadout, kinds) => loadout.consumables.slice(0, kinds).filter((id) => id !== null);

/**
 * A refit aboard, the run's part (the sim's is sim.refit): the run's own loadout of the ship flown becomes `picked`
 * (as the loadout screen saves it), never the saved one. When its consumable kinds change, a kind taken out goes back
 * to the stock (off what the run took) and a kind put in comes aboard empty, for Rearm to restock: a refit is free and
 * never a Rearm. `{ run, loadout, consumables }`: the run, `picked` armed, the carry. Nothing passed in is changed.
 */
export function refitAboard(run, sim, progress, picked) {
  const ship = sim.ship, loadout = armedLoadout(progress, picked, ship.id), next = { ...run, loadouts: { ...run.loadouts, [ship.id]: picked } };
  const kinds = kindsOf(loadout, ship.carry.kinds);
  if (kinds.join() === kindsOf(sim.loadout, ship.carry.kinds).join()) return { run: next, loadout, consumables: copyCarry(sim.player.consumables) };
  const took = { ...run.took };
  for (const c of sim.player.consumables) if (!kinds.includes(c.id)) took[c.id] = (took[c.id] ?? 0) - c.count;
  const consumables = kinds.map((id) => ({ id, count: sim.player.consumables.find((c) => c.id === id)?.count ?? 0 }));
  return { run: { ...next, took }, loadout, consumables };
}

/**
 * The run's own loadout of the ship flown when it is not what the ship is armed with (picked on the pause screen in
 * flight, waiting for the next sector), or null. Landing fits it (main.js enterBay, a refit): aboard, the loadout the
 * dock shows is the one fitted.
 */
export function pendingRefit(run, sim, progress) {
  const picked = run.loadouts[run.ship] ?? null;
  return JSON.stringify(armedLoadout(progress, picked, run.ship)) === JSON.stringify(sim.loadout) ? null : picked;
}

/**
 * A change of ship's quote, to ship `id`: its `price`, the full repair of the ship you leave at this landing's rates
 * (what its missing hull would cost, see repairQuote) and SWAP_FEE times the landing factor (none for a Major and
 * above: see ranks.js); and the `reason` it is refused, or null: 'ship' for a ship you cannot fly (see flyable) or the one flown,
 * 'swapped' once the ship has changed on this landing, 'credits' short of the whole price (it is never paid in part).
 */
export function swapQuote(run, sim, progress, id) {
  const price = repairQuote(run, sim, progress).toFull + (sim.ship.perks.changeFee ? Math.round(SWAP_FEE * factorOf(sim)) : 0);
  const reason = !flyable(progress, id) || id === sim.ship.id ? 'ship'
    : sim.player.landing?.swapped ? 'swapped'
      : affords(run, sim, progress, price) ? null : 'credits';
  return { price, reason };
}

/**
 * A change of ship aboard, the run's part (the sim's is sim.changeShip): `{ ok: true, run, ship, loadout,
 * consumables }`, the run with its price paid and flying ship `id`, that ship as it flies (shipStats), the run's own
 * loadout of it armed, and the carry rebuilt for its kinds: what the ship you leave carried goes back to the stock and
 * each of its kinds is taken from the stock, less what the run has taken, up to its carry, as at launch (free, added
 * to what the run took). Or `{ ok: false, reason }` (see swapQuote). Nothing passed in is changed.
 */
export function swapAboard(run, sim, progress, id) {
  const { price, reason } = swapQuote(run, sim, progress, id);
  if (reason) return { ok: false, reason };
  const next = flying(run, sim, progress, id);
  return { ok: true, ...next, run: pay(next.run, price) };
}

/** `run` in `sim` flying ship `id` from here, whatever it costs: `{ run, ship, loadout, consumables }` (see swapAboard). */
export function flying(run, sim, progress, id) {
  const ship = shipStats(progress, id), loadout = armedLoadout(progress, run.loadouts[id] ?? null, id);
  const took = { ...run.took };
  for (const c of sim.player.consumables) took[c.id] = (took[c.id] ?? 0) - c.count;
  const consumables = kindsOf(loadout, ship.carry.kinds).map((kind) => {
    const count = Math.min(ship.carry.each, Math.max(0, (progress.stock[kind] ?? 0) - (took[kind] ?? 0)));
    took[kind] = (took[kind] ?? 0) + count;
    return { id: kind, count };
  });
  return { run: { ...run, ship: id, given: run.given || id === GIVEN_SHIP, took }, ship, loadout, consumables };
}

/** A price as its place in the bay shows it. */
const priceText = (n) => n.toLocaleString('en-US');

/** A ship's card in the bay: its name, and in the price's place its price or why it can't be had. */
function swapCard(id, { price, reason }) {
  const said = reason === 'swapped' ? 'Changed' : reason === 'credits' ? `${priceText(price)}, short` : priceText(price);
  return { id, name: SHIPS[id].name, price: said, disabled: reason !== null };
}

/** Repair's (a repairQuote): its price to full; what the wallet holds mends, when it falls short of that; or why it mends nothing. */
function repairJob(q) {
  if (q.missing === 0) return { price: 'Hull full', note: '', disabled: true };
  if (q.points === 0) return { price: `${priceText(q.toFull)}, short`, note: '', disabled: true };
  const part = q.points < q.missing;
  return { price: priceText(q.price), note: part ? `Mends ${Math.floor(q.points)} of ${Math.ceil(q.missing)}` : '', disabled: false };
}

/** Rearm's: what it takes, with its full price when that is more; or that there is nothing to rearm. */
function rearmJob(full, price, disabled) {
  if (disabled) return { price: 'Fully armed', note: '', disabled };
  return { price: priceText(price), note: price < full ? `of ${priceText(full)}` : '', disabled };
}

/** What a button asking `price` (0: free) says of it, and whether it is disabled: short of it, both say so. */
function asked(run, sim, progress, price) {
  if (price === 0) return { price: 'Free', disabled: false };
  const short = !affords(run, sim, progress, price);
  return { price: short ? `${priceText(price)}, short` : priceText(price), disabled: short };
}

/** Your wing and fleet (see the sim's homeStatus) with hurrying the crews, or null with no capital of yours to take them. */
function homeModel(run, sim, progress) {
  const home = sim.homeStatus();
  if (!home) return null;
  const { hurried, rows, ...rest } = home, price = hurryPrice(sim), fetch = asked(run, sim, progress, fetchPrice(sim));
  const crews = hurried ? { price: priceText(price), disabled: true } : asked(run, sim, progress, price);
  return { ...rest, rows: rows.map((r) => (r.act === 'fetch' ? { ...r, ...fetch } : r)), crews: { ...crews, done: hurried } };
}

const ORDER_NAMES = Object.freeze({ fighters: 'Fighters', elite: 'Elite', bombers: 'Bombers', regrow: 'Regrow' });
/** The ranks the orders open at, by name (bayorders.js SOLD). */
const AT_RANK = Object.freeze({ elite: 'At Corporal', pilot: 'At Sergeant', bombers: 'At Lieutenant' });
/** The few words that stand in a refused order's price's place. */
const REFUSED = Object.freeze({ battle: 'Battles only', sent: 'Already sent', full: 'Wing full', late: 'Too late', bays: 'Bays broken', sacs: 'Sacs broken', none: 'No one free', fallen: 'None fallen' });
/** How many went, in a word, for the orders past the last one (capitalstate.js ORDERS). */
const SENT = Object.freeze({ 2: 'Two', 3: 'Three' });
/** Where an elite and a pilot may not both go (a squadron sector), what went in place of each. */
const INSTEAD = Object.freeze({ elite: 'Pilot sent', pilot: 'Elite sent' });

/**
 * What can be sent out (see the sim's orderStatus), or null with nothing of yours that sends: `ways`, whether what goes
 * flies a way you choose (a brood takes no orders), and `cover`, whether there is a capital fight to cover yours in; a
 * button per order, its `name` and what goes in its `price`'s place; and a card per named pilot who may be asked for
 * (`pilots`: `who`, their id, their `tier` as they fly and the rest as an order's), or one that says why there is none
 * (none at all from the Hive-ark).
 */
function sendModel(run, sim, progress) {
  const status = sim.orderStatus();
  if (!status) return null;
  const refused = (id) => {
    const { reason } = status.orders[id];
    return reason && { price: { rank: AT_RANK[id], other: INSTEAD[id], limit: `${SENT[status.placed]} sent` }[reason] ?? REFUSED[reason], disabled: true };
  };
  const priced = (id, who) => asked(run, sim, progress, orderPrice(sim, id, who));
  const nameOf = (id, no) => {
    if (id === 'fighters' && status.orders.fighters.count === 1 && !no) return 'Fighter';
    return id === 'regrow' && status.fallen ? `Regrow ${status.fallen.name}` : ORDER_NAMES[id];
  };
  const nobody = status.orders.pilot && refused('pilot');
  return {
    ways: !status.maw, cover: status.cover,
    orders: Object.keys(status.orders).filter((id) => id !== 'pilot').map((id) => {
      const no = refused(id);
      return { id, name: nameOf(id, no), ...(no ?? priced(id)) };
    }),
    pilots: status.maw ? [] : nobody ? [{ who: null, name: 'Named pilot', tier: '', ...nobody }] : status.hires.map((m) => ({ who: m.id, name: m.callsign, tier: m.tier, ...priced('pilot', m.id) })),
  };
}

/** What a repair risks (battlerepairs.js LOST_BACK). */
const STOPPED = 'If the enemy stops it, half comes back';

/**
 * What of your capital can be repaired (see the sim's repairStatus), or null with nothing broken or no fleet battle: a
 * card per job (`jobs`: its `id`, `name`, how long it takes in its `tier`'s place and the rest as an order's), or one that
 * says why there is none (`id` null: the work under way with its seconds left, or that all are used); and the `best`'s id.
 */
function mendModel(run, sim, progress) {
  const status = sim.repairStatus();
  if (!status) return null;
  const { work, reason, best } = status, named = (verb, j) => `${verb} ${repairName(j)}`;
  if (work) return { best: null, jobs: [{ id: null, name: named('Repairing', work), tier: '', price: `${Math.ceil(work.left)} s`, note: STOPPED, disabled: true }] };
  if (reason) return { best: null, jobs: [{ id: null, name: 'Repairs', tier: '', price: 'Three done', disabled: true }] };
  return { best, jobs: status.jobs.map((j) => {
    const price = mendPrice(sim, status, j), card = { id: j.id, name: named('Repair', j), tier: j.time ? `${j.time} s` : '', note: j.time ? STOPPED : '' };
    return { ...card, ...asked(run, sim, progress, price) };
  }) };
}

/**
 * The bay panel as it stands (see ui/bay.js): what the `wallet` can spend (see spendable); `repair` and `rearm`, each
 * with what goes in its `price`'s place (a price, or the few words that refuse it), a `note` and whether it is
 * `disabled`; what of your capital can be repaired (`mend`, see mendModel);
 * a card for each other ship you can fly (`ships`: its `id`, `name`, `price` and `disabled`, see swapQuote), in
 * the fleet's order; your wing and fleet to call home (`home`, see homeModel); the fight's `strip`: the `enemies` left
 * (a host's parts counted with it), your `allies` out (the wing, a distress call's freighter and your side's fleet
 * ships), and in a fleet battle both hull bars (`battle`: `ours` and `theirs`, each its capital's `side` and its `hull`
 * share; null with no battle); the `timeLeft` on the bay's clock, in seconds (see BAY_TIME); and whether this is a `maw`.
 */
export function bayModel(run, sim, progress) {
  const q = repairQuote(run, sim, progress), price = rearmCharge(run, sim, progress);
  const fullyArmed = !rearmAboard(run, sim, progress).ok;
  return {
    wallet: spendable(run, sim, progress),
    repair: repairJob(q),
    rearm: rearmJob(rearmPrice(sim), price, fullyArmed),
    timeLeft: bayLeft(sim),
    maw: Boolean((sim.player.landing?.cap ?? sim.home?.cap)?.plan.maw), // the Hive-ark's maw, which the panel names as it is
    ships: FLOWN_IDS.filter((id) => id !== sim.ship.id && flyable(progress, id)).map((id) => swapCard(id, swapQuote(run, sim, progress, id))),
    home: homeModel(run, sim, progress),
    send: sendModel(run, sim, progress),
    mend: mendModel(run, sim, progress),
    strip: {
      enemies: sim.enemies.filter((e) => e.alive && !riding(e) && !e.friendly).length,
      allies: sim.wing.filter((w) => w.alive).length + sim.freighters.filter((f) => f.alive).length + sim.enemies.filter((e) => e.alive && e.friendly).length,
      battle: stripBars(sim.battleStatus?.() ?? null),
    },
  };
}

/** A fleet battle's state (the sim's battleStatus) as the strip shows it: each capital's side and hull share, or null. */
const stripBars = (s) => (s ? { ours: { side: s.ours.side, hull: s.ours.hp / s.ours.max }, theirs: { side: s.theirs.side, hull: s.theirs.hp / s.theirs.max } } : null);

const ORIGIN = new Vector3();
const UP = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _n = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _e = new Vector3();
const _q = new Quaternion();
const _m = new Matrix4();

/** How deep bay `bay` goes in from its mouth to its middle: how far its mouth lies from its centre along its opening. */
export const depthOf = (bay) => Math.abs(bay.open[0]) * bay.half[0] + Math.abs(bay.open[1]) * bay.half[1] + Math.abs(bay.open[2]) * bay.half[2];

/** How far the capital-frame point `local` lies outside bay `bay`'s mouth (negative inside it). */
const outside = (bay, local) => (local.x - bay.center[0]) * bay.open[0] + (local.y - bay.center[1]) * bay.open[1] + (local.z - bay.center[2]) * bay.open[2] - depthOf(bay);

/** Whether the capital-frame point `local` lies within the bay's opening grown by `pad`, across its mouth. */
function inOpening(bay, local, pad) {
  const d = [local.x - bay.center[0], local.y - bay.center[1], local.z - bay.center[2]];
  return d.every((v, i) => bay.open[i] !== 0 || Math.abs(v) <= bay.half[i] + pad);
}

/**
 * Whether `cap` keeps a ship flying for `side` aboard: one of that side's, not fallen (its bar down, its core exposed
 * in a fleet fight, see capitalfight.js: the fleet battles design, §6, "you cannot land: your capital is gone"), nor
 * `closed` to everyone (the story's standoff, whose peace you keep from outside it: see standoff.js). One
 * aboard that stops keeping you throws you out; one jumping in carries you (a fleet battle opens with you aboard, see
 * the world's openBattle).
 */
export const holdsAboard = (cap, side) => cap.alive && !cap.core && !cap.closed && side !== null && cap.side === side;

/** Whether `cap` takes in a ship flying for `side`: one that holds it aboard (see holdsAboard), here (not still jumping in). */
export const takesIn = (cap, side) => holdsAboard(cap, side) && !arriving(cap);

/**
 * Whether bay `i` of capital `cap`'s plan is open: always, unless the capital carries its parts (see the world's
 * armParts) and the bay's part is down, when its mouth is only an opening in the hull, for a fighter or for you. A bay
 * is one thing: its plan's slot, its part at the back of it; fighters and you use the same mouth and deck.
 */
export const bayOpen = (cap, i) => !cap.parts || cap.parts.some((p) => works(p) && p.mount.bay === i);

/**
 * The mouths of capital plan `plan` you and your side's ships dock in: its bays, or a living one's maw alone (its bays
 * are the sacs its fighters grow in).
 */
export function docksOf(plan) {
  if (!plan.maw) return plan.bays;
  if (!maws.has(plan)) maws.set(plan, [plan.maw]); // asked several times a step
  return maws.get(plan);
}
const maws = new WeakMap();

/** Whether `pad` round the world point `p` reaches into bay `bay` of capital `cap` (its box). */
export function inBay(cap, bay, p, pad) {
  const local = toLocal(cap, p, _a);
  return [local.x, local.y, local.z].every((v, i) => Math.abs(v - bay.center[i]) <= bay.half[i] + pad);
}

/**
 * Whether `p` has come to capital `cap`'s side at bay `bay` and missed the mouth: behind the mouth's plane, and more
 * than `pad` outside the bay's cross-section.
 */
export function besideBay(cap, bay, p, pad) {
  const local = toLocal(cap, p, _a).toArray(), from = local.map((v, i) => v - bay.center[i]);
  const way = bay.open.findIndex((v) => v !== 0);
  return from[way] * bay.open[way] < bay.half[way] && from.some((v, i) => i !== way && Math.abs(v) > bay.half[i] + pad);
}

/** Whether `rel` (a velocity against capital `cap`) goes into bay `bay`'s mouth within CAPTURE_CONE of straight in. */
export function straightIn(cap, bay, rel) {
  const inward = -_n.fromArray(bay.open).applyQuaternion(cap.flight.quaternion).dot(rel);
  return inward > 0 && inward >= Math.cos(CAPTURE_CONE) * rel.length();
}

/**
 * Where along the world segment p0 → p1 (0–1) a ship of collide radius `pad` moving along it reaches bay `bay` of
 * capital `cap`'s mouth inward, its sphere over the opening: it reaches the mouth's plane there, before it can touch
 * the hull round the opening, and a ship grazing the opening's rim is taken in, not shoved off it. Null when it does
 * not.
 */
export function mouthCrossing(cap, bay, p0, p1, pad = 0) {
  const a0 = outside(bay, toLocal(cap, p0, _a)) - pad, a1 = outside(bay, toLocal(cap, p1, _b)) - pad;
  if (!(a0 > 0 && a1 <= 0)) return null;
  const t = a0 / (a0 - a1);
  return inOpening(bay, _a.lerp(_b, t), pad) ? t : null;
}

/** The deck pose in the capital's own frame for a ship of `radius`: the bay's middle, on its floor, nose out of the mouth. */
export function deckLocal(bay, radius, pos, q) {
  pos.set(bay.center[0], bay.center[1] - bay.half[1] + radius, bay.center[2]);
  q.setFromRotationMatrix(_m.lookAt(ORIGIN, _n.fromArray(bay.open), UP));
  return pos;
}

/** The deck pose (see deckLocal) in the world, into `pos` and `q`. */
export function deckPose(cap, bay, radius, pos, q) {
  deckLocal(bay, radius, pos, q);
  hullPoint(cap, pos, pos);
  q.premultiply(cap.flight.quaternion);
  return pos;
}

/**
 * Whether `rel` (a velocity against capital `cap`) from the capital-frame point `local`, `out` in front of bay `bay`'s
 * mouth, would carry a ship into its opening (`local` is changed).
 */
function aimsInto(cap, bay, local, rel, out) {
  const v = _e.copy(rel).applyQuaternion(_q.copy(cap.flight.quaternion).invert());
  const closing = -v.dot(_n.fromArray(bay.open));
  return closing > 0 && inOpening(bay, local.addScaledVector(v, out / closing), 0);
}

/**
 * The approach the HUD cues (see APPROACH_RANGE): the mouth of a capital of your side's you are heading for (your
 * velocity against it carrying you into its opening, or within HEADING_CONE of the way to its middle; of several, the
 * most nearly), out in front of it and within range: the capital (`cap`), the `bay`'s index in its plan, its `mouth`
 * in the world (a new vector), the `distance` to it, your closing `speed` against the capital, the `limit` and whether
 * you are over it (`fast`); null with none.
 */
export function approachOf(sim) {
  const p = sim.player;
  if (!p.alive || p.landing) return null;
  let best = null, bestAngle = HEADING_CONE;
  for (const cap of sim.capitals) {
    if (!takesIn(cap, sim.ship.side)) continue;
    const rel = _c.copy(p.flight.velocity).sub(cap.flight.velocity), speed = rel.length();
    if (speed < 1e-6) continue;
    docksOf(cap.plan).forEach((bay, i) => {
      const out = outside(bay, toLocal(cap, p.flight.position, _a));
      if (out <= 0) return;
      const mouth = hullPoint(cap, _b.fromArray(bay.center).addScaledVector(_n.fromArray(bay.open), depthOf(bay)), new Vector3());
      const distance = mouth.distanceTo(p.flight.position);
      if (distance > APPROACH_RANGE || !bayOpen(cap, i)) return; // its parts looked through last: a capital has dozens
      const angle = aimsInto(cap, bay, _a, rel, out) ? 0 : rel.angleTo(_d.copy(mouth).sub(p.flight.position));
      if (angle > bestAngle) return;
      bestAngle = angle;
      best = { cap, bay: i, mouth, distance, speed, limit: LAND_SPEED, fast: speed > LAND_SPEED };
    });
  }
  return best;
}

/**
 * The glide's ease for a ship coming in at `speed` (against the capital) a `way` from the deck: how hard its glide
 * eases out (see glideAlong), so it leaves the mouth at about the speed it came in at, within EASE_LEAST to EASE_MOST.
 */
export const glideEase = (speed, way) => Math.min(EASE_MOST, Math.max(EASE_LEAST, way > 0 ? (speed * GLIDE_TIME) / way : EASE_MOST));

/**
 * The glide's share of the way from the mouth to the deck at `t` of GLIDE_TIME, eased out by `ease`: 1 − (1 − s)^ease,
 * so it starts at `ease` × the way a glide's length (the speed it came in at) and comes to rest on the deck, never past.
 */
export function glideAlong(t, ease) {
  const s = Math.min(1, Math.max(0, t / GLIDE_TIME));
  return 1 - (1 - s) ** ease;
}

/** The glide's share of the turn from the ship's at the mouth to the deck's, at `t` of GLIDE_TIME: eased in and out. */
function glideShare(t) {
  const s = Math.min(1, Math.max(0, t / GLIDE_TIME));
  return s * s * (3 - 2 * s);
}

/** A ship's turn in capital `cap`'s frame (into `out`). */
const localTurn = (cap, q, out) => out.copy(cap.flight.quaternion).invert().multiply(q);

/**
 * The bay of `bays`, those of `cap` (anything with a `flight`: a capital, or your base's strip, takeoff.js), whose mouth
 * `flight`'s ship crossed on its way from `was` (against the capital, as it now stands), moving at `rel` against it: in its opening, a ship of collide
 * radius `pad`, and within CAPTURE_CONE of straight in; `open(bay, i)` last, whether it takes anyone.
 */
export const bayCrossed = (cap, bays, was, flight, rel, pad, open = () => true) =>
  bays.find((b, i) => mouthCrossing(cap, b, was, flight.position, pad) !== null && straightIn(cap, b, rel) && open(b, i));

/** The landing (the world's player.landing) of a ship of `radius` that comes into bay `bay` of `cap` as `flight` has it, at `speed` against it: its glide eases out from there (see glideEase). */
export function startGlide(cap, bay, flight, radius, speed) {
  const from = toLocal(cap, flight.position, new Vector3());
  const ease = glideEase(speed, from.distanceTo(deckLocal(bay, radius, _dock, _dockTurn)));
  return { cap, bay, phase: 'glide', t: 0, aboardT: 0, from, ease, turn: localTurn(cap, flight.quaternion, new Quaternion()), swapped: false }; // swapped: the ship changed on this landing
}

/** One step of landing `l` in place of the ship's flight `f`: eased from the mouth to the deck (see glideAlong) and turned to face out (see deckLocal); aboard, on the deck, carried with its host. */
export function stepGlide(l, f, radius, dt) {
  const { cap } = l;
  _gone.copy(f.position);
  l.t += dt;
  deckLocal(l.bay, radius, _dock, _dockTurn);
  hullPoint(cap, _dock.lerp(l.from, 1 - glideAlong(l.t, l.ease)), f.position);
  f.quaternion.copy(cap.flight.quaternion).multiply(_glide.copy(l.turn).slerp(_dockTurn, glideShare(l.t)));
  if (l.phase === 'aboard') f.velocity.copy(cap.flight.velocity);
  else f.velocity.copy(f.position).sub(_gone).divideScalar(dt);
}
const _dock = new Vector3(), _gone = new Vector3(), _dockTurn = new Quaternion(), _glide = new Quaternion();
