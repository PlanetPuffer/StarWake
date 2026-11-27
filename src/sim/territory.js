// Territory on the route (the sides design, §3): who holds a sector. The map is drawn the same for every pilot, as
// "yours / rival 1 / rival 2 / border / open", then filled in from your side, so which sides appear depends on it:
// - yours: a front line. Your side's wing flies with you against one rival, the attacker, drawn per card.
// - a rival's: a solo sector against that side's waves.
// - a border: a solo sector with waves from both rivals, who fight each other as well as you.
// - open space: no one's, a solo sector of rogues (and, as everywhere, the field's creatures, the Bloom's).
// Flying for a side, rival 1 is the other playable side and rival 2 the Bloom (the creature expansion, §4): its space is
// an infestation, not a navy (see run.js planWaves), and a border is your rival and the Bloom. The Bloom holds space
// only from BLOOM_FROM; before it rival 2's place is the rogues' (a sector of rival 2's is open space). Its own space
// is off the route for now (BLOOM_SPACE): its slot is open space, and only its borders are met. Unaligned you hold no
// territory, so your slot is open space, and the two rivals are the two playable sides.
import { SIDE_IDS } from './sides.js';
import { LINE_END } from './campaign.js';

/** The map's slots and their odds, the same along the whole run. */
export const TERRITORY_MAP = Object.freeze([['yours', 0.3], ['rival1', 0.25], ['rival2', 0.15], ['border', 0.15], ['open', 0.15]]);

/**
 * A border opens from this sector: the clash of two rivals is a late-run sector. Before it, its slot is rival 1's
 * space. (Measured: a border's infighting draws the darts and strafers off you, so the creatures that take their room
 * from sector 7 on (see run.js mixShift) would make its step into sector 7 a wall in the curve's harness.)
 */
export const BORDER_FROM = 7;
/** The Bloom holds space from this sector, the first a planet may be (its alien world: see gen/scene.js planSector). */
export const BLOOM_FROM = 3;
/**
 * Whether the route sends a side pilot into the Bloom's own space (rival 2's slot). Off: measured, no tuning inside
 * the creature expansion's shapes held the harness bands there (Bloom space flew about 1.35× its attrition ceiling for
 * the Compact while the borders held; see that spec's "Built: PR 1" and docs/backlog.md), so the slot is open space
 * until the owner decides how Bloom space's limits are measured. Its borders are on the route either way, and the
 * debug territory key flies Bloom space whatever this says.
 */
export const BLOOM_SPACE = false;
/** The first sector the route meets the Bloom's territory in: its own space's, or its borders' while that is off. */
export const BLOOM_MET_FROM = BLOOM_SPACE ? BLOOM_FROM : BORDER_FROM;

/** A front line's wing: two to four wingmen of your side (see world.js wingArrival). */
export const FRONT_WING = Object.freeze([2, 4]);

/**
 * A front line is a bigger battle: its field holds FRONT_FIELD more enemies at once (over world.js MAX_ENEMIES) for
 * each of its wingmen, who keep them busy. (It held one more besides until the harness counted the wing's elites:
 * see the rank perks design, "Built".)
 */
export const FRONT_FIELD = 1;
/** A border is a bigger battle too, two forces at once: its field holds this many more. */
export const BORDER_FIELD = 3;
/** Bloom space is crowded: its field holds this many more of its smaller, softer bodies at once. */
export const BLOOM_FIELD = 3;
/** The most room any territory adds to the field: a front line's with its biggest wing, a border's or Bloom space's. */
export const MAX_FIELD_ROOM = Math.max(FRONT_FIELD * FRONT_WING[1], BORDER_FIELD, BLOOM_FIELD);

/** Whether `territory` (null: none) is the Bloom's own space (a border with it is not). */
export const bloomHeld = (territory) => territory?.kind === 'rival' && territory.sides[0] === 'bloom';
/** Whether the Bloom holds `territory` (null: none) or a part of it: its own space or a border with it. */
export const bloomIn = (territory) => territory?.sides.includes('bloom') ?? false;

/** The room a sector held by `territory` (null: none) adds to the field: a front line's, a border's and Bloom space's. */
export function fieldRoom(territory) {
  if (territory?.kind === 'yours') return FRONT_FIELD * territory.wing;
  if (territory?.kind === 'border') return BORDER_FIELD;
  return bloomHeld(territory) ? BLOOM_FIELD : 0;
}

/**
 * The side that builds the raider roles no wave plans for in a sector held by `territory` (a boss's fighters, a
 * caller's pack, a surface's fliers and defences, a distress call's raid): its holder, or the rogues in no one's space
 * and in the Bloom's (its fusions are planned in its waves alone: see run.js planWaves).
 */
export const raiderSide = (territory) => (!territory || bloomHeld(territory) ? 'rogue' : territory.sides[0]);

/**
 * The war (the war design, §1): at either end of the front line this much of the map's odds has moved between your
 * space and rival 1's, toward the rival's pushed forward and toward yours pushed back, evenly along the line. The
 * flanks (rival 2, the border, open space) are the same at any line.
 */
export const LINE_SWING = 0.15;

/**
 * The map's slots and their odds with the front line at `line` (−LINE_END to LINE_END, your side's view; see
 * campaign.js): TERRITORY_MAP in the middle, LINE_SWING moved from your space into rival 1's at the forward end and
 * the other way at the back.
 */
export function territoryMap(line) {
  const swing = LINE_SWING * (Math.max(-LINE_END, Math.min(LINE_END, line)) / LINE_END);
  return TERRITORY_MAP.map(([slot, p]) => [slot, slot === 'yours' ? p - swing : slot === 'rival1' ? p + swing : p]);
}

/** The slot `x` (0 to 1) falls in on `map`. */
function slotAt(x, map) {
  for (const [slot, p] of map) {
    x -= p;
    if (x < 0) return slot;
  }
  return map[map.length - 1][0];
}

/**
 * Map slot `slot` (one of TERRITORY_MAP's) filled in for a pilot flying for `side` (null: unaligned): `{ kind, sides,
 * wing }`. `kind` is `yours` (a front line), `rival`, `border` or `open`; `sides` the sides its waves fly for, the
 * first the holder (the side its boss and objectives are on: a front line's `attacker`, since your own side's never
 * fight you); `wing` a front line's wingmen, else 0. Flying for a side rival 2 is the Bloom while it holds space
 * (`bloom`), else the rogues', whose slot is open space and whose border is your rival and the rogues. The Bloom's own
 * space is its slot only with `bloomSpace` (BLOOM_SPACE), else that slot is open space too.
 */
export function fillTerritory(slot, side, { attacker, wing, bloom = true, bloomSpace = BLOOM_SPACE }) {
  const aligned = SIDE_IDS.includes(side);
  const rivals = SIDE_IDS.filter((id) => id !== side);
  const rival1 = rivals[0], rival2 = aligned ? (bloom ? 'bloom' : 'rogue') : rivals[1];
  if (slot === 'yours' && aligned) return { kind: 'yours', sides: [attacker], wing };
  const held = slot === 'rival1' ? rival1 : slot === 'rival2' && (rival2 === 'bloom' ? bloomSpace : rival2 !== 'rogue') ? rival2 : null;
  if (held) return { kind: 'rival', sides: [held], wing: 0 };
  if (slot === 'border') return { kind: 'border', sides: [rival1, rival2], wing: 0 };
  return { kind: 'open', sides: ['rogue'], wing: 0 };
}

/**
 * Who holds sector `sector`, for a pilot flying for `side` with the front line at `line` (see territoryMap; 0, the
 * middle, for a run not at war), from `rng` (see fillTerritory): its slot (a border's rival 1's before BORDER_FROM; the
 * Bloom's open space before BLOOM_FROM), a front line's attacker (one of your playable rivals) and its wing
 * (FRONT_WING), always the same three draws, so one card's never shift another's.
 */
export function drawTerritory(rng, side, sector, line = 0) {
  const drawn = slotAt(rng.next(), territoryMap(line));
  const attacker = rng.pick(SIDE_IDS.filter((id) => id !== side));
  const wing = rng.int(...FRONT_WING);
  return fillTerritory(drawn === 'border' && sector < BORDER_FROM ? 'rival1' : drawn, side, { attacker, wing, bloom: sector >= BLOOM_FROM });
}
