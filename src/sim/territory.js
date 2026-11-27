// Territory on the route (the sides design, §3): who holds a sector. The map is drawn the same for every pilot, as
// "yours / rival 1 / rival 2 / border / open", then filled in from your side, so which sides appear depends on it:
// - yours: a front line. Your side's wing flies with you against one rival, the attacker, drawn per card.
// - a rival's: a solo sector against that side's waves.
// - a border: a solo sector with waves from both rivals, who fight each other as well as you.
// - open space: no one's, a solo sector of rogues (and, as everywhere, the field's creatures, the Bloom's).
// Until the creature expansion the Bloom holds no territory, so the rivals are the other playable sides: one, for a
// pilot who flies for a side. The missing second rival's place is the rogues': a sector of rival 2's is open space,
// and a border is the one rival and the rogues. Unaligned you hold no territory, so your slot is open space, and the
// two rivals are the two playable sides.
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
/** The most room any territory adds to the field: a front line's with its biggest wing, or a border's. */
export const MAX_FIELD_ROOM = Math.max(FRONT_FIELD * FRONT_WING[1], BORDER_FIELD);
/** The room a sector held by `territory` (null: none) adds to the field: a front line's and a border's. */
export const fieldRoom = (territory) => (territory?.kind === 'yours' ? FRONT_FIELD * territory.wing : territory?.kind === 'border' ? BORDER_FIELD : 0);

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
 * wing }`. `kind` is `yours` (a front line), `rival`, `border` or `open`; `sides` the sides its waves' raiders fly for,
 * the first the holder (the side its boss and objectives are on: a front line's `attacker`, since your own side's
 * never fight you); `wing` a front line's wingmen, else 0.
 */
export function fillTerritory(slot, side, { attacker, wing }) {
  const rivals = SIDE_IDS.filter((id) => id !== side);
  const rival1 = rivals[0], rival2 = rivals[1] ?? 'rogue';
  if (slot === 'yours' && SIDE_IDS.includes(side)) return { kind: 'yours', sides: [attacker], wing };
  if (slot === 'rival1' || (slot === 'rival2' && rival2 !== 'rogue')) return { kind: 'rival', sides: [slot === 'rival1' ? rival1 : rival2], wing: 0 };
  if (slot === 'border') return { kind: 'border', sides: [rival1, rival2], wing: 0 };
  return { kind: 'open', sides: ['rogue'], wing: 0 };
}

/**
 * Who holds sector `sector`, for a pilot flying for `side` with the front line at `line` (see territoryMap; 0, the
 * middle, for a run not at war), from `rng` (see fillTerritory): its slot (a border's rival 1's before BORDER_FROM), a
 * front line's attacker (one of your playable rivals) and its wing (FRONT_WING), always the same three draws, so one
 * card's never shift another's.
 */
export function drawTerritory(rng, side, sector, line = 0) {
  const drawn = slotAt(rng.next(), territoryMap(line));
  const attacker = rng.pick(SIDE_IDS.filter((id) => id !== side));
  const wing = rng.int(...FRONT_WING);
  return fillTerritory(drawn === 'border' && sector < BORDER_FROM ? 'rival1' : drawn, side, { attacker, wing });
}
