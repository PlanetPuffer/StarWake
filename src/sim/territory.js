// Territory on the route (the sides design, §3): who holds a sector. Whether you fly it alone or with a squadron is
// the sector's mix (sectormix.js), drawn apart, and decides part of it: a squadron's defence is fought in your space,
// its attack in your rival's. A solo sector's is drawn from the map, the same for every pilot, as "rival 1 / rival 2 /
// border / open", then filled in from your side:
// - yours: a squadron's defence, against one rival, the attacker, drawn per card (a Bloom pilot's, its home sector);
// - a rival's: that side's waves (alone, or a squadron's attack);
// - a border: waves from both rivals, who fight each other as well as you;
// - a Bloom incursion: the Bloom's own space, a card you may take and never one you must (see run.js keepAWayOn);
// - open space: no one's, rogues (and, as everywhere, the field's creatures, the Bloom's);
// - rogue space: the rogues' own ground (ROGUE_HELD), on no map: a card of its own, dealt apart (see roguecard.js).
// Flying for a side, rival 1 is the other playable side and rival 2 the Bloom (the creature expansion, §4): its space is
// an infestation, not a navy (see run.js planWaves), and a border is your rival and the Bloom. The Bloom holds space
// only from BLOOM_FROM; before it rival 2's place is the rogues' (a sector of rival 2's is open space). Its own space
// is met as an incursion (the incursion design). Unaligned you hold no territory and the two rivals are the two playable
// sides: your map (UNALIGNED_MAP) takes its incursions and each navy's borders with the Bloom out of open space. Flying
// for the Bloom you meet neither: your rivals are the two navies.
import { PLAYABLE_SIDES, SIDE_IDS } from './sides.js';
import { objectiveSlot } from './objectives.js';

/** A solo sector's map: its slots and their odds, the same along the whole run and wherever the war's line stands. */
export const TERRITORY_MAP = Object.freeze([['rival1', 5 / 14], ['rival2', 3 / 14], ['border', 3 / 14], ['open', 3 / 14]]);

/**
 * An unaligned pilot's map: the same first three slots as TERRITORY_MAP, so the same draws fall on them, and open
 * space's share split between a Bloom incursion, a navy's border with the Bloom, and open space.
 */
export const UNALIGNED_MAP = Object.freeze([...TERRITORY_MAP.slice(0, 3), ['incursion', 3 / 28], ['bloomBorder', 3 / 56], ['open', 3 / 56]]);

/**
 * A border opens from this sector: the clash of two rivals is a late-run sector. Before it, its slot is rival 1's
 * space. (Measured: a border's infighting draws the darts and strafers off you, so the creatures that take their room
 * from sector 7 on (see run.js mixShift) would make its step into sector 7 a wall in the curve's harness.)
 */
export const BORDER_FROM = 7;
/** The Bloom holds space from this sector, the first a planet may be (its alien world: see gen/scene.js planSector). */
export const BLOOM_FROM = 3;
/** A Bloom incursion cleared pays its sector's clear bonus, its standing and a capital's pay this many times. */
export const INCURSION_PAY = 1.5;

/** A border is a bigger battle, two forces at once: its field holds this many more (see sectormix.js fieldRoom). */
export const BORDER_FIELD = 3;
/** Bloom space is crowded: its field holds this many more of its smaller, softer bodies at once (see fieldRoom). */
export const BLOOM_FIELD = 3;

/** The rogues' own ground (gen/roguespace.js), whoever flies there. */
export const ROGUE_HELD = Object.freeze({ kind: 'rogue', sides: Object.freeze(['rogue']) });
/** Whether `territory` (null: none) is that. */
export const rogueHeld = (territory) => territory?.kind === ROGUE_HELD.kind;

/** Whether `territory` (null: none) is the Bloom's own space (a border with it is not). */
export const bloomHeld = (territory) => territory?.kind === 'rival' && territory.sides[0] === 'bloom';
/** Whether the Bloom holds `territory` (null: none) or a part of it: its own space or a border with it. */
export const bloomIn = (territory) => territory?.sides.includes('bloom') ?? false;
/** Whether a planet in `territory` is a Bloom pilot's (`you`) own ground: their home sector, a navy attacking it. */
export const homeGround = (territory, you) => you === 'bloom' && territory?.kind === 'yours';
/** Whether a planet in `territory` is the alien world for a pilot flying for `you`: where the Bloom is, or their own ground. */
export const alienWorld = (territory, you) => bloomIn(territory) || homeGround(territory, you);

/**
 * The side that builds the raider roles no wave plans for in a sector held by `territory` (a boss's fighters, a
 * caller's pack, a surface's fliers and defences, a distress call's raid): its holder, or the rogues in no one's space
 * and in the Bloom's, or over your base where it attacks (its fusions are planned in its waves alone: see run.js planWaves).
 */
export const raiderSide = (territory) => (!territory || territory.sides[0] === 'bloom' ? 'rogue' : territory.sides[0]);

/** Whether a pilot flying for `side` flies for no one (null: unaligned): not for a navy, nor for the Bloom. */
const unaligned = (side) => !PLAYABLE_SIDES.includes(side);

/** The slot `x` (0 to 1) falls in on `map`. */
function slotAt(x, map) {
  for (const [slot, p] of map) {
    x -= p;
    if (x < 0) return slot;
  }
  return map[map.length - 1][0];
}

/**
 * Slot `slot` (one of TERRITORY_MAP's or UNALIGNED_MAP's, or `yours`) filled in for a pilot flying for `side` (null:
 * unaligned, who holds no space, so `yours` is open space for them): `{ kind, sides }`. `kind` is `yours`, `rival`,
 * `border` or `open`; `sides` the sides its waves' raiders fly for, the first the holder (the side its boss and
 * objectives are on: in your space the `attacker`, since your own side's never fight you). Flying for a side rival 2 is
 * the Bloom while it holds space (`bloom`), else the rogues', whose slot is open space and whose border is your rival
 * and the rogues. An unaligned `incursion` is the Bloom's space while it holds any, and `bloomBorder` the `attacker`'s
 * border with it.
 */
export function fillTerritory(slot, side, attacker, { bloom = true } = {}) {
  const aligned = SIDE_IDS.includes(side);
  const rivals = SIDE_IDS.filter((id) => id !== side);
  const rival1 = rivals[0], rival2 = aligned ? (bloom ? 'bloom' : 'rogue') : rivals[1];
  if (slot === 'yours' && (aligned || side === 'bloom')) return { kind: 'yours', sides: [attacker] };
  const held = slot === 'rival1' ? rival1 : slot === 'rival2' && rival2 !== 'rogue' ? rival2 : slot === 'incursion' && bloom ? 'bloom' : null;
  if (held) return { kind: 'rival', sides: [held] };
  if (slot === 'border') return { kind: 'border', sides: [rival1, rival2] };
  if (slot === 'bloomBorder' && bloom) return { kind: 'border', sides: [attacker, 'bloom'] };
  return { kind: 'open', sides: ['rogue'] };
}

/**
 * Who holds sector `sector` of mix `mix` (see sectormix.js) for a pilot flying for `side`, from `rng` (see
 * fillTerritory): drawSlot's two draws, placed by territoryFor. Always the same two draws, so one card's never shift
 * another's.
 */
export const drawTerritory = (rng, side, sector, mix) => territoryFor(drawSlot(rng, side), side, sector, mix);

/**
 * A territory's two draws from `rng` for a pilot flying for `side`: the map's slot and your space's attacker (one of
 * your playable rivals). Without `incursions`, from the rest of the map: no slot that is the Bloom's own space.
 */
export function drawSlot(rng, side, { incursions = true } = {}) {
  const whole = unaligned(side) ? UNALIGNED_MAP : TERRITORY_MAP;
  const bloomSlot = unaligned(side) ? 'incursion' : SIDE_IDS.includes(side) ? 'rival2' : null;
  const map = incursions ? whole : whole.filter(([slot]) => slot !== bloomSlot);
  const drawn = slotAt(rng.next() * map.reduce((n, [, p]) => n + p, 0), map);
  return { drawn, attacker: rng.pick(SIDE_IDS.filter((id) => id !== side)) };
}

/**
 * The territory a `draw` (see drawSlot) places sector `sector` of mix `mix` in: a squadron's defence your space, its
 * attack rival 1's, a fleet battle's rival 1's (the side whose capital yours fights, see battleroute.js), an objective
 * that names its slot that one (a defend's your space, see objectives.js objectiveSlot), any other sector's its slot on
 * the map (before BORDER_FROM a border is rival 1's and an unaligned pilot's Bloom border open space; the Bloom's own
 * space is open space before BLOOM_FROM). Draws nothing, so a card turned from one mix to another is placed again from
 * the same draw.
 */
export function territoryFor({ drawn, attacker }, side, sector, mix) {
  const placed = mix.kind === 'squadron' ? (mix.role === 'defence' ? 'yours' : 'rival1') : mix.kind === 'battle' ? 'rival1' : objectiveSlot(mix);
  const early = sector < BORDER_FROM ? { border: 'rival1', bloomBorder: 'open' }[drawn] : undefined;
  return fillTerritory(placed ?? early ?? drawn, side, attacker, { bloom: sector >= BLOOM_FROM });
}
