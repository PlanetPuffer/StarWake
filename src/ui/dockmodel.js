// The dock's pure parts: its tabs, which ship the Shop views, what a track's next level does, the ship sheet and the
// mastery panel, how each slot is named,
// where on your ship each open slot's hardware sits (so the Loadout tab's blueprint can pin a label to it), and the
// Encounters tab's pages, tiles and kinds of damage.
import { BASE_NAME } from '../sim/base.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyText } from '../input/bindings.js';
import { loadoutRows } from './loadout.js';
import { MARKS, UNKNOWN, linesOf, mysterySheet, veiled } from './mystery.js';
import { ABILITY_SEATS } from '../sim/loadout.js';
import { ENCOUNTER_IDS } from '../sim/encounters.js';
import { FRONT_PAGE } from '../sim/warunits.js';
import { encounterFacts } from '../sim/encounterfacts.js';
import { ENCOUNTER_PAGES, entrySide, pageOf } from '../sim/encounterpages.js';
import { ITEMS, MAX_LEVEL, ownAbility } from '../sim/arsenal.js';
import { WEAPON_KINDS } from '../sim/matchups.js';
import { BOSS_PHASES } from '../sim/boss.js';
import { BASE_SHIP, FLOWN_IDS, GIVEN_SHIP, RANKS, SHARED_SHIPS, SHIPS, SHIP_IDS, TRACKS, chosenPerks, flyable, listedShips, ownsShip, perksOf, rankOf, shipRecord, shipStats, startingProgress, trackIds } from '../sim/progress.js';
import { PLAYABLE_SIDES, SIDES, sideCopy } from '../sim/sides.js';
import { anchorsOf } from '../render/kitbuild.js';

/** The bay clock as the panels read it (see landing.js BAY_TIME): whole seconds, rounded up, so it never reads 0 s while aboard. */
export const clockText = (seconds) => `Bay clears you out in ${Math.max(1, Math.ceil(seconds))} s`;

const KIND_NAMES = { energy: 'Energy', kinetic: 'Kinetic', explosive: 'Explosive', acid: 'Acid' };

/** The dock's tabs in order. Mid-run the shop and the capital are closed (buying happens between runs); the rest only show. */
export function dockTabs({ midRun }) {
  return [
    { id: 'shop', label: 'Shop', disabled: midRun },
    { id: 'loadout', label: 'Loadout', disabled: false },
    { id: 'capital', label: 'Capital', disabled: midRun },
    { id: 'cairn', label: BASE_NAME, disabled: false },
    { id: 'encounters', label: 'Encounters', disabled: false },
    { id: 'war', label: 'War', disabled: false },
    { id: 'log', label: 'Log', disabled: false },
  ];
}

/**
 * The tab a key moves to from tab `id` (open or closed: a click focuses a closed one) along `tabs` (from dockTabs), as
 * a tab bar's keys do: the arrows to the next or previous open tab, wrapping round, Home and End to the first and
 * last open one. Null for any other key.
 */
export function tabStep(tabs, id, key) {
  const open = tabs.filter((t) => !t.disabled).map((t) => t.id);
  const step = (dir) => { // from tab `id`, open or not, to the next open one that way
    const i = tabs.findIndex((t) => t.id === id);
    for (let k = 1; k <= tabs.length; k++) {
      const t = tabs[stepVariant(i, tabs.length, dir * k)];
      if (!t.disabled) return t.id;
    }
    return null;
  };
  switch (key) {
    case 'ArrowRight': return step(1);
    case 'ArrowLeft': return step(-1);
    case 'Home': return open[0];
    case 'End': return open.at(-1);
    default: return null;
  }
}

/**
 * The ship the Shop views (`viewed`, a ship id) once the progress changes from `before` to `after`: a ship just
 * bought; else the flown ship if the one viewed was sold (a reset); else the one viewed, owned or not.
 */
export function viewAfter(viewed, before, after) {
  const bought = SHIP_IDS.find((id) => ownsShip(after, id) && !ownsShip(before, id));
  if (bought) return bought;
  if (viewed === UNKNOWN || viewed === GIVEN_SHIP) return veiled(after) ? UNKNOWN : GIVEN_SHIP; // what stands at the list's end
  return (ownsShip(before, viewed) && !ownsShip(after, viewed)) || !listedShips(after).includes(viewed) ? after.ship : viewed;
}

/** A ship number as a percentage of the stock Wayfarer's (whose every number is 1). */
const percent = (v) => `${Math.round(v * 100)}%`;

/**
 * The eight numbers the ship sheet shows, in its order: each its label, its value on a shipStats record (a multiple of
 * the stock Wayfarer's) and the tracks that raise it.
 */
const SHEET_STATS = [
  { stat: 'hull', label: 'Hull', tracks: ['hull'] },
  { stat: 'shield', label: 'Shield', tracks: ['plating'] },
  { stat: 'speed', label: 'Speed', tracks: ['engines'] },
  { stat: 'turn', label: 'Turn', tracks: ['engines'] },
  { stat: 'boost', label: 'Boost', tracks: ['boost'] },
  { stat: 'fireRate', label: 'Fire rate', tracks: ['rate'] },
  { stat: 'range', label: 'Range', tracks: ['range'] },
  { stat: 'damage', label: 'Damage', tracks: ['damage'] },
].map((row) => ({ ...row, of: (s) => s[row.stat], text: percent }));

/** What each signature track outside the eight raises, as its card says it. */
const SIGNATURE_MEASURES = {
  tractor: { label: 'Pickup reach', of: (s) => s.magnet, text: percent },
  afterburner: { label: 'Boost speed', of: (s) => s.speed * s.boostSpeed, text: percent },
  workshop: { label: 'Module cooldowns', of: (s) => s.modules.cooldown, text: percent },
  baffles: { label: 'Cloak / recharge', of: (s) => s.cloak, text: (c) => `${Number(c.time.toFixed(2))} s / ${Number(c.cooldown.toFixed(2))} s` },
  hangar: { label: 'Drone damage', of: (s) => s.pack.damage, text: percent },
  mounts: { label: 'Turret damage', of: (s) => s.turrets.damage, text: percent },
  sap: { label: 'Stolen gun damage', of: (s) => s.rack.damage, text: percent },
  hinges: { label: 'Damage taken, open', of: (s) => s.wings.open.taken, text: percent },
  loaders: { label: 'Secondary recharge', of: (s) => s.secondaries.recharge, text: percent },
};

/** What track `id` raises: the sheet's rows it raises, then its own measure if it is a signature track outside them. */
const measuresOf = (id) => [...SHEET_STATS.filter((row) => row.tracks.includes(id)), ...(SIGNATURE_MEASURES[id] ? [SIGNATURE_MEASURES[id]] : [])];

/** `progress` with ship `ship`'s tracks set as `tracks` (`{ [id]: level }`) says, owned or not, for its numbers there. */
function withTracks(progress, ship, tracks) {
  const record = shipRecord(progress, ship);
  return { ...progress, fleet: { ...progress.fleet, [ship]: { ...record, tracks: { ...record.tracks, ...tracks } } } };
}

/**
 * A track card's effect line: track `id` of ship `ship` at its level and the next, and what each number it raises
 * comes to at both ("Engines 3 → 4 · Speed 110% → 115% · Turn 110% → 115%"); at its most, the level and numbers alone.
 */
export function trackEffect(progress, ship, id) {
  const level = shipRecord(progress, ship).tracks[id];
  const now = shipStats(progress, ship);
  const measures = measuresOf(id);
  if (level >= MAX_LEVEL) return [`${TRACKS[id].name} ${level}`, ...measures.map((m) => `${m.label} ${m.text(m.of(now))}`)].join(' · ');
  const next = shipStats(withTracks(progress, ship, { [id]: level + 1 }), ship);
  return [`${TRACKS[id].name} ${level} → ${level + 1}`, ...measures.map((m) => `${m.label} ${m.text(m.of(now))} → ${m.text(m.of(next))}`)].join(' · ');
}

/** `progress` with every track ship `id` has at its most, for what level 5 would give. */
const maxedOut = (progress, id) => withTracks(progress, id, Object.fromEntries(trackIds(id).map((t) => [t, MAX_LEVEL])));

/** Every choice of perks a ship with all three ranks can fly with ('a' or 'b' for each). */
const PERK_CHOICES = Array.from({ length: 2 ** RANKS.length }, (_, n) => RANKS.map((_, i) => ((n >> i) & 1 ? 'b' : 'a')));

/**
 * The fleet's scale for each sheet row: its highest "most" (every ship maxed, with whichever perks and side's refit
 * raise it most) and its average base.
 */
const FLEET = Object.fromEntries(SHEET_STATS.map(({ stat }) => {
  const stock = startingProgress(0);
  const best = (id) => Math.max(...[null, ...PLAYABLE_SIDES].flatMap((side) => PERK_CHOICES.map((perks) => {
    const ranked = { ...stock, side, mastery: { [id]: { points: RANKS.at(-1), perks } } };
    return shipStats(maxedOut(ranked, id), id)[stat];
  })));
  return [stat, {
    scale: Math.max(...SHIP_IDS.map(best)),
    mean: SHARED_SHIPS.reduce((sum, id) => sum + SHIPS[id][stat], 0) / SHARED_SHIPS.length, // the six's, a side ship moving no one's sheet
  }];
}));

/** A swing-wing ship's two stances side by side, on `stats` (progress.js shipStats): each number that changes, folded and open, and which is the better. Null for a ship with no wings. */
function stancesOf(stats) {
  if (!stats.wings) return null;
  const { folded, open } = stats.wings;
  return [['Speed', stats.speed, 'speed', 1], ['Damage', stats.damage, 'damage', 1], ['Damage taken', 1, 'taken', -1]].map(([label, own, key, better]) => ({
    label, folded: percent(own * folded[key]), open: percent(own * open[key]), best: (open[key] - folded[key]) * better > 0 ? 'open' : 'folded',
  }));
}

/** A slot group's layout: what the ship comes with, to the most it can open ("1–2 secondaries", "1 module"). */
const layoutOf = ([stock, most], one, many) => `${stock === most ? '' : `${stock}–`}${most} ${most === 1 ? one : many}`;

/**
 * Ship `id`'s sheet, as the dock draws it: its name and role; its slot layout; what it carries, where that is more than
 * every ship's; its traits, each with its rule (then, on a ship with a pack, what its chosen perks teach it); its
 * signature track and what it does; on a swing-wing ship its two `stances` (stancesOf); and its eight stat rows (SHEET_STATS). Each row has the ship's own multiplier (`base`), it with the levels bought and the perks chosen
 * (`now`: the base for a ship you do not own), with every track that raises it at level 5 and those perks (`most`, for
 * a ship you do not own the perks its kept mastery would bring), what the next level of each track that raises
 * it would give (`next`, by track), the fleet's highest "most" and average base (`scale`, `mean`), whether the base is
 * above that average (`above`), and `now` as a percentage of the stock Wayfarer (`value`).
 */
export function shipSheet(progress, id) {
  if (id === UNKNOWN) return mysterySheet(SHEET_STATS);
  const s = SHIPS[id];
  const owned = ownsShip(progress, id);
  const now = owned ? shipStats(progress, id) : null;
  const most = shipStats(maxedOut(progress, id), id);
  const own = trackIds(id), levels = shipRecord(progress, id).tracks;
  const nextOf = (track) => (levels[track] >= MAX_LEVEL ? now : shipStats(withTracks(progress, id, { [track]: levels[track] + 1 }), id));
  const rows = SHEET_STATS.map(({ stat, label, tracks }) => {
    const base = s[stat], at = owned ? now[stat] : base;
    const next = owned ? Object.fromEntries(tracks.filter((t) => own.includes(t)).map((t) => [t, nextOf(t)[stat]])) : {};
    const { scale, mean } = FLEET[stat];
    return { stat, label, base, now: at, most: most[stat], next, scale: Math.max(scale, most[stat]), mean, above: base > mean + 1e-9, value: percent(at) };
  });
  const sig = TRACKS[s.signature], does = sig?.blurb.replace(/ per level\.$/, '');
  const { carry } = most; // the same whatever the levels
  const more = carry.kinds !== BASE_SHIP.carry.kinds || carry.each !== BASE_SHIP.carry.each;
  return {
    id, name: s.name, role: s.role,
    layout: `${layoutOf(s.slots.secondary, 'secondary', 'secondaries')} · ${layoutOf(s.slots.module, 'module', 'modules')}`,
    carry: more ? `Carries ${carry.kinds} kinds of ${carry.each}` : null,
    traits: [...s.traits, ...(now?.pack ? chosenPerks(progress, id) : []), ...(ownAbility(id) ? [{ name: ITEMS[ownAbility(id)].name, rule: ITEMS[ownAbility(id)].blurb }] : [])].map((t) => ({ name: t.name, rule: t.rule })),
    stances: stancesOf(now ?? shipStats(startingProgress(0), id)),
    signature: sig ? `Signature track: ${sig.name}, ${does[0].toLowerCase()}${does.slice(1)}` : 'It comes complete: nothing on it is bought.',
    rows,
  };
}

/**
 * Ship `id`'s mastery panel: its `points` and `rank`, the points of its `next` rank (null at the last), how far its
 * bar has filled from the last rank toward that (`fill`, 0–1), a line saying so (`text`), and each of its `ranks`: the
 * points it comes at (`at`), whether it is `reached`, and its two perks, each its choice ('a' or 'b'), name and rule,
 * and whether it is the one `chosen` (none on a rank not reached). Null for a ship with no mastery: the given one.
 */
export function masteryPanel(progress, id) {
  if (!SHIP_IDS.includes(id)) return null;
  const points = Object.hasOwn(progress.mastery, id) ? progress.mastery[id].points : 0;
  const rank = rankOf(points), next = RANKS[rank] ?? null, from = RANKS[rank - 1] ?? 0;
  const chosen = perksOf(progress, id);
  const named = rank === 0 ? 'Unranked' : `Rank ${rank}`;
  return {
    points, rank, next,
    fill: next === null ? 1 : (points - from) / (next - from),
    text: next === null ? `${named} · ${points} mastery · mastered` : `${named} · ${points} / ${next} mastery`,
    ranks: SHIPS[id].perks.map((pair, i) => ({
      rank: i + 1, at: RANKS[i], reached: i < rank,
      perks: pair.map((p, k) => {
        const choice = k === 0 ? 'a' : 'b';
        return { choice, name: p.name, rule: p.rule, chosen: chosen[i] === choice };
      }),
    })),
  };
}

/** Why a side ship you own is not yours to fly now, as the Shop and the Loadout say it. */
export const sideShipReason = (id) => `Fly for the ${SIDES[SHIPS[id].side].short} to fly it`;

/**
 * The ships the Loadout offers in place of `flown`: each you own, its `id`, `name` and `role`, whether it is the one
 * `flying`, why it may not be flown now (`refused`, else null) and the sheet's numbers it has that differ from the
 * flown one's (`differs`, each a label and value). Null mid-run (`midRun`), paused or aboard: the dock changes no ship
 * then (aboard, the bay panel does, for a fee: see landing.js swapAboard).
 */
export function shipChoices(progress, flown, { midRun = false } = {}) {
  if (midRun) return null;
  const mine = shipStats(progress, flown);
  const known = FLOWN_IDS.filter((id) => ownsShip(progress, id) && !(id === GIVEN_SHIP && veiled(progress))).map((id) => {
    const stats = shipStats(progress, id);
    return {
      id, name: SHIPS[id].name, role: SHIPS[id].role, flying: id === flown,
      refused: flyable(progress, id) ? null : sideShipReason(id),
      differs: SHEET_STATS.filter((row) => row.text(row.of(stats)) !== row.text(row.of(mine)))
        .map((row) => ({ label: row.label, value: row.text(row.of(stats)) })),
    };
  });
  if (!veiled(progress)) return known;
  const differs = [...SHEET_STATS, { label: 'Ability' }].map(({ label }) => ({ label, value: MARKS }));
  return [...known, { id: UNKNOWN, name: MARKS, role: '', flying: false, refused: linesOf(progress).at(-1) ?? '', differs }]; // last, and never to be chosen
}

/** The Shop pane's caption: the viewed ship's name, and whether you fly it, would fly it, or do not own it. */
export function paneCaption(progress, viewed) {
  if (viewed === UNKNOWN) return MARKS;
  const state = viewed === progress.ship ? 'as it launches' : !ownsShip(progress, viewed) ? 'not owned'
    : flyable(progress, viewed) ? 'as it would launch' : `${SIDES[SHIPS[viewed].side].short} only`;
  return `${SHIPS[viewed].name} · ${state}`;
}

const keyName = (slot) => keyText(MODULE_ACTIONS[slot]);

/**
 * How the dock names each group's slots: each slot's title, the first slot that may be empty (none for the primary
 * and the shield), and for the slotted groups what a card already in another open slot says instead of its blurb.
 */
export const SLOT_GROUPS = {
  primary: { title: () => 'Primary · left mouse' },
  secondary: { title: (slot) => `Slot ${slot + 1} · key ${keyText(SECONDARY_ACTIONS[slot])}`, emptyFrom: 1, taken: (slot) => `In slot ${slot + 1}` },
  shield: { title: () => 'Shield' },
  module: { title: (slot) => `Module ${slot + 1} · key ${keyName(slot)}`, emptyFrom: 0, taken: (slot) => `On key ${keyName(slot)}` },
  ability: { title: (seat) => `${ABILITY_SEATS[seat] === 'none' ? 'Ability' : 'Side ability'} · key ${keyText('ability')}`, emptyFrom: 0 }, // one slot: nothing is ever "taken"
};

/**
 * What a dock button does, as one string, so the same button can be found again after a redraw: a shop card's button
 * by its card and where it is (a row's, or the pane's `at: 'detail'`), whatever it does now (buying a ship turns Buy
 * into Choose in Loadout), any other (a row's chooser among them: it carries `pick`, not `key`) by all it says.
 */
export const focusKey = (dataset) => (dataset.key === undefined ? JSON.stringify(dataset) : dataset.at ? `${dataset.at} ${dataset.key}` : dataset.key);

/** The slot tag a loadout row's hardware carries on the plan (see gen/hardware.js). */
const slotTag = ({ group, slot }) => (group === 'secondary' || group === 'module' ? `${group}-${slot + 1}` : group);

/**
 * The blueprint's labels: one per open slot, in the loadout panel's order, with its slot tag, group and index, its
 * title, what is in it (or Empty), and where its hardware sits on `plan` (null if it has none).
 */
export function blueprintSlots(loadout, plan, tuning, ship) {
  const anchors = anchorsOf(plan);
  return loadoutRows(loadout, tuning, ship).map((row) => {
    const slot = slotTag(row);
    return { slot, group: row.group, index: row.slot, title: SLOT_GROUPS[row.group].title(row.slot), name: row.name, anchor: anchors[slot] ?? null };
  });
}

export const PIN_GAP = 40;   // px between the centres of labels stacked on one side of the blueprint
const CENTRE_PX = 6;         // px either side of the ship's centre line that count as on it

/**
 * Where the blueprint's labels go in a `width` × `height` box: for each of `points` (where its hardware is drawn,
 * [x, y] in px, or null with none) its column, `left` or `right`, and the y of its centre. Each label goes to the
 * side its hardware is on, stacked in the order of their hardware down the ship, as near level with it as the
 * labels above and below allow. One on the centre line, and one with nowhere to point (no WebGL, after those in
 * the panel's order), goes to the emptier side, so every slot stays one click away. Every label stays inside the
 * box; only a column with more labels than fit in it overlaps, evenly.
 */
export function pinLayout(points, width, height) {
  const out = points.map(() => null);
  const sides = { left: [], right: [] };
  const middle = [], free = [];
  points.forEach((at, i) => {
    if (!at) free.push(i);
    else if (at[0] < width / 2 - CENTRE_PX) sides.left.push(i);
    else if (at[0] > width / 2 + CENTRE_PX) sides.right.push(i);
    else middle.push(i);
  });
  middle.sort((a, b) => points[a][1] - points[b][1]);
  for (const i of [...middle, ...free]) (sides.left.length <= sides.right.length ? sides.left : sides.right).push(i);
  const top = PIN_GAP / 2, bottom = height - PIN_GAP / 2;
  for (const [side, list] of Object.entries(sides)) {
    list.sort((a, b) => (points[a]?.[1] ?? Infinity) - (points[b]?.[1] ?? Infinity)); // stable: the free ones keep their order, last
    const ys = [];
    for (const i of list) ys.push(Math.max(points[i]?.[1] ?? -Infinity, (ys.at(-1) ?? -Infinity) + PIN_GAP, top)); // down from the top
    for (let k = ys.length - 1; k >= 0; k--) ys[k] = Math.min(ys[k], k === ys.length - 1 ? bottom : ys[k + 1] - PIN_GAP); // up from the foot
    const n = ys.length;
    if (n && ys[0] < top) for (let k = 0; k < n; k++) ys[k] = n === 1 || bottom <= top ? height / 2 : top + (k * (bottom - top)) / (n - 1); // more than fit
    list.forEach((i, k) => { out[i] = { side, y: ys[k] }; });
  }
  return out;
}

/** How many of encounter `id` the record `defeated` holds (0 for any other id). */
export const timesDefeated = (defeated, id) => (Object.hasOwn(defeated, id) && defeated[id] > 0 ? defeated[id] : 0);

/** How many of type `id` the record by side `sideDefeats` holds as `side`'s (0 for none, or no side). */
const sideTimes = (sideDefeats, side, id) => (side && Object.hasOwn(sideDefeats, side) ? timesDefeated(sideDefeats[side], id) : 0);

/** A count in words: once, 12 times. */
const countWords = (n) => (n === 1 ? 'once' : `${n} times`);

/** Every type on page `page`. */
const pageIds = (page) => page.sections.flatMap((s) => s.ids);

/**
 * The Encounters tab's page bar: each page (encounterpages.js) by its title, with how many of its types you have met
 * (`defeated`); a side's Pilots page by its title alone (`met` and `total` null), its pilots no catalogue to complete.
 */
export const encounterPageTabs = (defeated) => ENCOUNTER_PAGES.map((page) => {
  if (page.kind === 'pilots') return { id: page.id, label: page.title, met: null, total: null, spoken: page.title };
  const ids = pageIds(page), met = ids.filter((id) => timesDefeated(defeated, id)).length;
  return { id: page.id, label: page.title, met, total: ids.length, spoken: `${page.title}: ${met} of ${ids.length} met` };
});

/**
 * The Encounters tab's rail: its pages (see encounterPageTabs) grouped by who they are to a pilot flying for `side`
 * (null: unaligned): `[{ group, pages }]`, in order: You fight (the roster of every side but yours, in the pages'
 * order), Pilots (the named pilots of every side at war but yours), Big game (the kinds no side builds), and Your side
 * (your own roster and pilots, last: you never fight them). A group with no pages is left out.
 */
export function encounterRail(defeated, side) {
  const tabs = new Map(encounterPageTabs(defeated).map((t) => [t.id, t]));
  const of = (keep) => ENCOUNTER_PAGES.filter(keep).map((p) => tabs.get(p.id));
  return [
    { group: 'You fight', pages: of((p) => p.side && p.side !== side && p.kind === 'roster') },
    { group: 'Pilots', pages: of((p) => p.side && p.side !== side && p.kind === 'pilots') },
    { group: 'Big game', pages: of((p) => !p.side) },
    { group: 'Your side', pages: of((p) => p.side && p.side === side) },
  ].filter((g) => g.pages.length > 0);
}

/**
 * Page `pageId` of the Encounters tab for the record `{ defeated, sideDefeats }`: a side's page opens with the side
 * (`intro`: who they are, how they fight, what beats them, from sides.js), once you have met anything on it; then its
 * tiles by section. A tile you have defeated shows its name and how many you have destroyed, and on its side's page,
 * once you have fought that side's, how many of them were that side's (`side`); one you have not is `???` and carries
 * nothing else, so a locked tile gives nothing away. `spoken` is what a screen reader says for it. A side's roster
 * page also records the fleet battles won against it (`battles`, from `battlesWon`), once there is one.
 */
export function encounterPage(pageId, { defeated, sideDefeats, battlesWon = {} }) {
  const page = pageOf(pageId);
  const met = pageIds(page).some((id) => timesDefeated(defeated, id));
  const intro = page.side && met ? (({ name, blurb, fights, counter }) => ({ name, blurb, fights, counter }))(sideCopy(page.side)) : null;
  const won = page.side && page.kind === 'roster' ? timesDefeated(battlesWon, page.side) : 0;
  const text = won ? `Fleet battles won against the ${sideCopy(page.side).short}: ${won}` : null;
  const battles = text && { text, spoken: text };
  const sections = page.sections.map(({ title, ids }) => ({
    title,
    tiles: ids.map((id) => {
      const count = timesDefeated(defeated, id);
      if (!count) return { id, locked: true, label: '???', spoken: 'Locked: not yet destroyed' };
      const { name } = encounterFacts(id);
      const side = entrySide(pageId, id), n = sideTimes(sideDefeats, side, id), short = side && sideCopy(side).short;
      const spoken = `${name}: destroyed ${countWords(count)}${n ? `, the ${short}’s ${countWords(n)}` : ''}`;
      return { id, locked: false, label: name, count, side: n ? { label: short, count: n } : null, spoken };
    }),
  }));
  return { id: page.id, title: page.title, side: page.side, kind: page.kind, intro, battles, sections };
}

/** The card's count of type `id` (from the record `{ defeated, sideDefeats }`), and `side`'s beside it once you have fought that side's. */
export function destroyedLine({ defeated, sideDefeats }, id, side) {
  const n = sideTimes(sideDefeats, side, id);
  return `${id === FRONT_PAGE ? 'Fought' : 'Destroyed'} ×${timesDefeated(defeated, id)}${n ? ` · ${sideCopy(side).short} ×${n}` : ''}`;
}

/**
 * An entry's Found line (`f` from encounterFacts): from which sector it is first met (a boss's place names its own),
 * then its places (one met later names its own sector), and its elites'.
 */
export function foundLine(f) {
  const from = f.found.from > 1 && f.section !== 'Bosses' ? `From sector ${f.found.from}: ` : '';
  return `${from}${f.found.places.join(' · ')}${f.elite ? ` · Elites from sector ${f.elite.from}` : ''}`;
}

/** An entry's colour chip (`f` from encounterFacts): its lights' name and meaning, and the colour as CSS. Null with none. */
export const colorChip = (f) => (f.color ? { text: `${f.color.name} lights · ${f.color.meaning}`, css: `#${f.color.hex.toString(16).padStart(6, '0')}` } : null);

/**
 * The Elite badge on a kit role's entry (`f` from encounterFacts), once `elites` (the record of kitted ships shot
 * down, aces too) holds one of it: the badge with the count, what its elites (and aces) carry and a tip. Null before
 * that, or for any other.
 */
export function eliteBadge(f, elites) {
  const count = f.elite ? timesDefeated(elites, f.id) : 0;
  if (!count) return null;
  return { badge: `Elite ×${count}`, carries: [`Its elites carry ${f.elite.carries}.`, f.elite.aces].filter(Boolean).join(' '), tip: f.elite.tip };
}

/**
 * The Encounters tab's variant bar, between its arrows: the entry's `name`, then with several `variants` (from
 * encounterVariants) the one at `index` and where it is among them; with one, a side's still names the side (the
 * entry may be from another page than the one shown).
 */
export function variantBar(name, variants, index) {
  if (variants.length > 1) return `${name} · ${variants[index].label} · ${index + 1} of ${variants.length}`;
  return variants[0]?.side ? `${name} · ${variants[0].label}` : name;
}

/** The variant an arrow steps to from `index`, `dir` (1 or -1) along `count` of them, wrapping round. */
export const stepVariant = (index, count, dir) => (((index + dir) % count) + count) % count;

/** The phases the Encounters tab's stepper offers for `id`'s show: a boss's, numbered from 1; none for anything else. */
export const bossPhases = (id) => (Object.hasOwn(BOSS_PHASES, id) ? BOSS_PHASES[id].map((_, i) => i + 1) : []);

/** The Encounters tab's header: how many of the encounters you have defeated. */
export const encounterHeader = (defeated) => `${ENCOUNTER_IDS.filter((id) => timesDefeated(defeated, id)).length} / ${ENCOUNTER_IDS.length} defeated`;

/** Each kind of damage your weapons deal, in WEAPON_KINDS order, its name and the weapons that deal it: what a weakness tells you to bring. */
export const damageKinds = () =>
  WEAPON_KINDS.map((kind) => ({ kind, name: KIND_NAMES[kind], weapons: Object.values(ITEMS).filter((item) => item.damageKind === kind).map((item) => item.name) }));
