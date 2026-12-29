// The shop's stock: a card for every side you can fly for, and for every ship, upgrade track, item, consumable and
// slot, each with what it costs or what it is, in the sections the dock's Shop tab draws (see ui/dock.js). The tracks
// and slots are the viewed ship's own: the one flown, or another picked in the Ships section.
import { CONSUMABLE_IDS, ITEMS, MAX_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, abilitiesOf, commonIds, gearOf, itemFor, ownAbility } from '../sim/arsenal.js';
import { BROOD_KINDS, SEEDS } from '../sim/brood.js';
import { seedQuote } from '../sim/broodshop.js';
import { KIND_TEXT } from './broodmodel.js';
import { mysteryCard, veiled } from './mystery.js';
import { GIVEN_SHIP, PRICES, SHIPS, TRACKS, flyable, levelOf, listedShips, milestoneMet, ownsShip, priceOf, refusalOf, shipRecord, standingOf, trackIds } from '../sim/progress.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyText } from '../input/bindings.js';
import { kindOf, matchupLine } from '../sim/matchups.js';
import { sideShipReason, trackEffect } from './dockmodel.js';
import { row } from './loadout.js';
import { PLAYABLE_SIDES, RANK_TITLES, SIDES, SIDE_IDS, STANDING_RANKS, standingRank, standingText } from '../sim/sides.js';
import { wornPaints } from '../gen/palettes.js';
import { RANKS } from '../sim/ranks.js';
import { lineFor } from '../sim/campaign.js';
import { leftLine } from './capitalmodel.js';
import { standsText } from './warmodel.js';
import { hasHistory } from '../sim/pilots.js';

/** A card's purchase fields: what buying it would cost, whether you can, and the button that says so. */
function offer(progress, purchase, verb) {
  const price = priceOf(progress, purchase);
  if (price === null) return { purchase: null, price: null, affordable: false, action: null, label: 'Max' };
  return { purchase, price, affordable: progress.credits >= price, action: 'buy', label: `${verb} ${price}` };
}

/** A card's fields when it can't be bought because the viewed ship is not owned. */
const LOCKED = Object.freeze({ owned: false, purchase: null, price: null, affordable: false, action: null, label: 'Locked' });

/**
 * Side `id`'s ladder as its card lists it: each rank's `rank`, `title`, the standing it is reached `at`, whether you
 * have `earned` it, the text of each of its perk's parts (`perks`) and the names of
 * the items it `unlocks` (the side's gear and abilities of that rank, and the common gun sold from it: the new primaries).
 */
function ladderOf(progress, id) {
  const held = standingRank(standingOf(progress, id));
  return RANKS.map(({ rank, title, at, parts }) => ({
    rank, title, at, earned: rank <= held,
    perks: parts.map((p) => p.text),
    unlocks: Object.values(ITEMS).filter((i) => (i.side ?? id) === id && i.rank === rank).map((i) => i.name),
  }));
}

/** Callsigns in words: `KITE`, `KITE and ORCA`, `KITE, ORCA and LARK`. */
const listText = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/**
 * What switching to side `id` does to the war (the war design, §5), or null when it does nothing: flying for one side
 * at war, the other's card says the war goes on from its end of the line, where the line stands for it, and which of
 * your side's pilots know you (pilots.js hasHistory: they flew on your wing, or you fought them) and so will be rivals
 * of yours who come for you.
 */
function switchLine(progress, id) {
  const c = progress.war.campaign, to = lineFor(c, id), from = lineFor(c, progress.side);
  if (id === progress.side) return null;
  if (to === null && from !== null) { // a side not at war (the Bloom): the war waits while you fly for it
    return `The ${SIDES[id].short} fights in no navy's war: while you fly for it the campaign waits, its line ${standsText(from)} for the ${SIDES[progress.side].short}.`;
  }
  if (to !== null && from === null && progress.side) return `Flying for the ${SIDES[id].short} takes the war up from its end, where the line stands ${standsText(to)}.`;
  if (to === null || from === null) return null;
  const known = c.rosters[progress.side].filter(hasHistory).map((p) => p.callsign);
  const against = known.length > 0 ? ` ${listText(known)} ${known.length === 1 ? 'knows' : 'know'} you: they will come for you.` : '';
  return `Switching keeps the war: you fight it from the ${SIDES[id].short}'s end, where the line stands ${standsText(to)}.${against}`;
}

/**
 * A side's card: how it fights, its refit (`effect`), your standing with it (`standing`), its ladder (`ranks`, see
 * ladderOf), what switching to it does to the war (`war`, see switchLine) and what becomes of the capital ship you leave (`ship`, or null); the side you fly for says so, and any
 * other is a free switch (`action` 'side').
 */
function sideCard(progress, id) {
  const chosen = progress.side === id;
  return {
    key: `side:${id}`, name: SIDES[id].name, blurb: SIDES[id].fights, effect: SIDES[id].refitLine, standing: standingText(standingOf(progress, id)),
    ranks: ladderOf(progress, id), war: switchLine(progress, id), ship: chosen ? null : leftLine(progress, SIDE_IDS.includes(id)),
    level: null, maxLevel: null, owned: chosen, chosen, purchase: null, price: null, affordable: false,
    action: chosen ? null : 'side', label: chosen ? 'Flying for' : 'Fly for',
  };
}

function shipCard(progress, id, viewed) {
  const owned = ownsShip(progress, id);
  const chosen = progress.ship === id;
  const base = { key: `ship:${id}`, name: SHIPS[id].name, blurb: SHIPS[id].blurb, level: null, maxLevel: null, owned, chosen, viewed: id === viewed };
  if (chosen) return { ...base, purchase: null, price: null, affordable: false, action: null, label: 'Flying' };
  const { side, rank } = SHIPS[id];
  if (owned && !flyable(progress, id)) { // a side ship of a side you have left
    return { ...base, effect: sideShipReason(id), purchase: null, price: null, affordable: false, action: null, label: `${SIDES[side].short} only` };
  }
  if (owned) return { ...base, purchase: null, price: null, affordable: false, action: 'loadout-ships', label: 'Choose in Loadout' };
  if (refusalOf(progress, { kind: 'ship', id }) === 'rank') { // its price and rank shown before it is sold
    const price = PRICES.ship[id];
    return { ...base, effect: `${RANK_TITLES[rank]} with the ${SIDES[side].short}`, purchase: null, price, affordable: false, action: null, label: `Buy ${price}` };
  }
  if (!milestoneMet(progress, id)) { // its price shown, but not on sale until its boss is down
    const price = PRICES.ship[id];
    return { ...base, blurb: `Down the ${SHIPS[id].milestone} first.`, purchase: null, price, affordable: false, action: null, label: `Buy ${price}` };
  }
  return { ...base, ...offer(progress, { kind: 'ship', id }, 'Buy') };
}

function trackCard(progress, ship, id) {
  const base = {
    key: `track:${id}`, name: TRACKS[id].name, blurb: TRACKS[id].blurb, effect: trackEffect(progress, ship, id),
    level: shipRecord(progress, ship).tracks[id], maxLevel: MAX_LEVEL, chosen: false,
  };
  if (!ownsShip(progress, ship)) return { ...base, ...LOCKED };
  return { ...base, owned: true, ...offer(progress, { kind: 'track', ship, id }, 'Upgrade') };
}

function itemCard(progress, id) {
  const level = levelOf(progress, id);
  const owned = level !== null;
  return {
    key: `item:${id}`, name: ITEMS[id].name, blurb: ITEMS[id].blurb, level, maxLevel: MAX_LEVEL, owned, chosen: false,
    matchup: matchupLine(kindOf(id)),
    ...(owned ? offer(progress, { kind: 'level', id }, 'Level up') : offer(progress, { kind: 'unlock', id }, 'Unlock')),
  };
}

/**
 * A ship's own ability at your level and the next, each number that changes at both ("Starfall 1 → 2 · Holds 3 s →
 * 3.5 s"); at its most, the level and every number.
 */
export function ownLine(progress, id) {
  const level = levelOf(progress, id), at = (l) => row('ability', 0, { id, level: l }, null, null).stats;
  if (level >= MAX_LEVEL) return [`${ITEMS[id].name} ${level}`, ...at(level).map(([label, text]) => `${label} ${text}`)].join(' · ');
  const next = at(level + 1);
  const changed = at(level).flatMap(([label, text], i) => (text === next[i][1] ? [] : [`${label} ${text} → ${next[i][1]}`]));
  return [`${ITEMS[id].name} ${level} → ${level + 1}`, ...changed].join(' · ');
}

const KIND_NAMES = { primary: 'Primary', secondary: 'Secondary', shield: 'Shield', module: 'Module', ability: 'Side ability' };

/**
 * A side gear, side ability or ranked common item's card (a new primary: any side's): an item's card, with what it is
 * and the rank it is sold from (`effect`). Off its side (unaligned, for a common one) it says to fly for it, and below
 * its rank which rank it waits for, each with the price it will cost (as a ship waiting on its
 * milestone shows its price).
 */
function gearCard(progress, id) {
  const { side, rank, kind } = ITEMS[id];
  const card = { ...itemCard(progress, id), effect: `${KIND_NAMES[kind]} · from rank ${rank} with ${side ? `the ${SIDES[side].short}` : 'any side'}` };
  const purchase = card.owned ? { kind: 'level', id } : { kind: 'unlock', id };
  const reason = refusalOf(progress, purchase);
  if (reason !== 'side' && reason !== 'rank') return card;
  const price = card.owned ? null : PRICES.unlock[id]; // what it will cost, shown while it waits (its levels' price shows once on sale)
  const wait = reason === 'side' ? (side ? `Fly for the ${SIDES[side].short}` : 'Fly for a side first') : `Rank ${rank} first`;
  return { ...card, price, label: price === null ? wait : `${wait} · ${price}` };
}

/** A seed's card (the Bloom's): a kind hatched into your brood, or why not yet (your rank, or a full brood). */
function seedCard(progress, kind) {
  const q = seedQuote(progress, kind), { rank, price } = SEEDS[kind];
  const card = {
    key: `seed:${kind}`, name: `${kind[0].toUpperCase()}${kind.slice(1)} seed`, blurb: `Hatches a ${kind} into your brood. ${KIND_TEXT[kind]}.`,
    effect: `From rank ${rank} with the Bloom`, level: null, maxLevel: null, owned: false, chosen: false,
  };
  if (q.reason) return { ...card, purchase: null, price, affordable: false, action: null, label: q.reason === 'rank' ? `Rank ${rank} first · ${price}` : 'Brood full' };
  return { ...card, purchase: { kind: 'seed', id: kind }, price, affordable: progress.credits >= price, action: 'buy', label: `Buy ${price}` };
}

/** A consumable's card: always on sale, one a click, at its base price, with how many you hold (`held`). */
function consumableCard(progress, id) {
  return {
    key: `consumable:${id}`, name: itemFor(id, progress.side).name, blurb: itemFor(id, progress.side).blurb, level: null, maxLevel: null, owned: false, chosen: false,
    held: progress.stock[id] ?? 0, ...offer(progress, { kind: 'consumable', id }, 'Buy'),
  };
}

const SLOT_GROUPS = [
  { group: 'secondary', field: 'secondarySlots', name: 'Secondary slot', key: (n) => keyText(SECONDARY_ACTIONS[n - 1]) },
  { group: 'module', field: 'moduleSlots', name: 'Module slot', key: (n) => keyText(MODULE_ACTIONS[n - 1]) },
];

/**
 * One card per slot `ship` can buy, from the first past those it comes with to its most: owned, the next one on sale,
 * or a later one waiting for it; for a ship not owned, each locked until the ship is bought.
 */
function slotCards(progress, ship) {
  const owned = ownsShip(progress, ship);
  return SLOT_GROUPS.flatMap(({ group, field, name, key }) => {
    const open = shipRecord(progress, ship)[field];
    const [stock, most] = SHIPS[ship].slots[group];
    const cards = [];
    for (let n = stock + 1; n <= most; n++) {
      const base = { key: `slot:${group}:${n}`, name: `${name} ${n}`, level: null, maxLevel: null, chosen: false };
      const blurb = `Another ${group} on key ${key(n)}.`;
      if (!owned) cards.push({ ...base, blurb: `Buy the ${SHIPS[ship].name} first.`, ...LOCKED });
      else if (n <= open) cards.push({ ...base, blurb, owned: true, purchase: null, price: null, affordable: false, action: null, label: 'Owned' });
      else if (n === open + 1) cards.push({ ...base, blurb, owned: false, ...offer(progress, { kind: 'slot', ship, group }, 'Buy') });
      else {
        const price = PRICES.slot[group][n - 2];
        cards.push({ ...base, blurb: `Buy slot ${n - 1} first.`, owned: false, purchase: null, price, affordable: false, action: null, label: `Buy ${price}` });
      }
    }
    return cards;
  });
}

/**
 * The shop's sections in order, the sides first (the war has a tab of its own: see dock.js), then each side's
 * gear and its abilities (sold only while you fly for it, from their ranks; the item sections list none of them), each
 * with its cards as the dock's Shop tab draws them; the Upgrades and Slots are `viewed`'s (a ship id: the flown ship
 * unless another is being viewed), and say whose in their titles.
 */
export function hangarSections(progress, viewed = progress.ship) {
  const items = (ids) => commonIds(ids).map((id) => (ITEMS[id].rank === undefined ? itemCard(progress, id) : gearCard(progress, id)));
  const ship = SHIPS[viewed] ? viewed : progress.ship; // (none is sold for the ship nobody knows: see mystery.js)
  const whose = SHIPS[ship].name;
  const own = ownsShip(progress, ship) && !veiled(progress) ? ownAbility(ship) : null;
  return [
    { title: 'Side', cards: PLAYABLE_SIDES.map((id) => sideCard(progress, id)) },
    ...PLAYABLE_SIDES.flatMap((id) => [ // a section with no cards is not shown
      { title: `${SIDES[id].name} gear`, cards: gearOf(id).map((g) => gearCard(progress, g)) },
      { title: `${SIDES[id].name} abilities`, cards: abilitiesOf(id).map((a) => gearCard(progress, a)) },
    ].filter((section) => section.cards.length > 0)),
    { title: 'Ships', cards: [...listedShips(progress).map((id) => shipCard(progress, id, viewed)), veiled(progress) ? mysteryCard(progress, viewed) : shipCard(progress, GIVEN_SHIP, viewed)] },
    { title: `Upgrades · ${whose}`, cards: trackIds(ship).map((id) => trackCard(progress, ship, id)) },
    ...(own ? [{ title: `Ability · ${whose}`, cards: [{ ...itemCard(progress, own), effect: ownLine(progress, own) }] }] : []),
    { title: 'Primaries', cards: items(PRIMARY_IDS) },
    { title: 'Secondaries', cards: items(SECONDARY_IDS) },
    { title: 'Shields', cards: items(SHIELD_IDS) },
    { title: 'Modules', cards: items(MODULE_IDS) },
    { title: 'Consumables', cards: CONSUMABLE_IDS.map((id) => consumableCard(progress, id)) },
    ...(progress.side === 'bloom' ? [{ title: `${SIDES.bloom.name} seeds`, cards: BROOD_KINDS.map((kind) => seedCard(progress, kind)) }] : []),
    { title: `Slots · ${whose}`, cards: slotCards(progress, ship) },
  ];
}

// ---- The Shop by category (the dock redesign, docs/superpowers/specs/2026-12-06-dock-redesign-design.md) ----

/** A colour as CSS writes it. */
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

/**
 * The Shop's categories in the rail's order, each `{ id, title, group, sections, count }`: Your side (only the side
 * you fly for: its gear and its abilities, those it has; none unaligned), Ships, Upgrades (`viewed`'s
 * tracks and slots), Weapons, Shields and modules, Consumables. The side cards are not here: they are the head's
 * dialog's (see switchCards). `count` is how many cards a category lists.
 */
export function shopCategories(progress, viewed = progress.ship) {
  const by = Object.fromEntries(hangarSections(progress, viewed).map((s) => [s.title, s]));
  const whose = (SHIPS[viewed] ?? SHIPS[progress.ship]).name, side = progress.side;
  const titled = (title, s) => ({ ...s, title });
  const own = side ? [titled('Gear', by[`${SIDES[side].name} gear`]), titled('Abilities', by[`${SIDES[side].name} abilities`])].filter((s) => s.cards) : [];
  const sideShips = by.Ships.cards.filter((c) => side && SHIPS[c.key.slice('ship:'.length)]?.side === side);
  if (sideShips.length) own.push({ title: 'Ship', cards: sideShips });
  if (by[`${SIDES.bloom.name} seeds`] && side === 'bloom') own.push(titled('Seeds', by[`${SIDES.bloom.name} seeds`]));
  const cats = [
    { id: 'side', title: side ? `${SIDES[side].short} gear` : '', group: 'Your side', sections: own }, // named for its gear, as every playable side has
    { id: 'ships', title: 'Ships', group: 'Your ship', sections: [by.Ships] },
    { id: 'upgrades', title: 'Upgrades', group: 'Your ship', sections: [by[`Upgrades · ${whose}`], by[`Ability · ${whose}`], by[`Slots · ${whose}`]].filter(Boolean) },
    { id: 'weapons', title: 'Weapons', group: 'Arsenal', sections: [by.Primaries, by.Secondaries] },
    { id: 'defence', title: 'Shields and modules', group: 'Arsenal', sections: [by.Shields, by.Modules] },
    { id: 'consumables', title: 'Consumables', group: 'Arsenal', sections: [by.Consumables] },
  ];
  return cats.map((c) => ({ ...c, sections: c.sections.filter((s) => s.cards.length > 0) })).filter((c) => c.sections.length > 0) // (the given ship has none but its ability)
    .map((c) => ({ ...c, count: c.sections.reduce((n, s) => n + s.cards.length, 0) }));
}

/**
 * The side you fly for as the dock's head shows it, or null unaligned: its `side`, `name`, three `swatches` (its
 * first paint's hull, trim and lights), your `title` and `points` of standing with it, and the `next` rank as
 * `Lieutenant at 60` (null at the top).
 */
export function sideBadge(progress) {
  const side = progress.side;
  if (!side) return null;
  const points = standingOf(progress, side), rank = standingRank(points), [paint] = wornPaints(side);
  return {
    side, name: SIDES[side].name, swatches: [paint.body, paint.accent, paint.glow].map(css), title: RANK_TITLES[rank], points,
    next: rank < STANDING_RANKS.length ? `${RANK_TITLES[rank + 1]} at ${STANDING_RANKS[rank]}` : null,
  };
}

/**
 * The side you fly for's ladder as the Your side category's track draws it, or null unaligned: `ranks` (each rank's
 * ladder row, see ladderOf: its `rank`, `title`, the standing it is reached `at`, whether it is `earned`, its `perks`
 * and what it `unlocks`) and the `next` rank to earn (its `title`, `at` and `unlocks`; null at the top).
 */
export function rankTrack(progress) {
  if (!progress.side) return null;
  const ranks = ladderOf(progress, progress.side), next = ranks.find((r) => !r.earned) ?? null;
  return { ranks, next: next && { title: next.title, at: next.at, unlocks: next.unlocks } };
}

/** The side cards for the head's Switch side dialog: each playable side's card (see sideCard), without its ladder. */
export const switchCards = (progress) => PLAYABLE_SIDES.map((id) => {
  const { ranks, ...card } = sideCard(progress, id);
  return card;
});

