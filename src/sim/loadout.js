// The loadout: the primary, which secondaries and modules sit in which slots, the
// shield, every item's level, how many secondary and module slots are open, the
// consumable kinds you carry into a run, and the side ability picked for each side.
// A saved loadout may come from an older build or be garbage, so mergeLoadout
// repairs it field by field and slot by slot rather than throwing it all away.
import { CONSUMABLE_IDS, MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, abilitiesOf, ownAbility } from './arsenal.js';
import { PLAYABLE_SIDES } from './sides.js';

/** The most slots any ship has (each ship's own most is in progress.js SHIPS): the loadout keeps a pick for each. */
export const MAX_SECONDARY_SLOTS = 4;
export const MAX_MODULE_SLOTS = 3;
/** The most consumable kinds any ship carries (see progress.js shipStats): one kind slot each in the loadout. */
export const MAX_CONSUMABLE_KINDS = 4;

/** The abilities a loadout keeps a pick of: one for each side you may fly for, and `none` for a ship with an ability of its own flown for no side. */
export const ABILITY_SEATS = Object.freeze([...PLAYABLE_SIDES, 'none']);
/** The seat whose pick a ship flying for `side` (null: none) carries. */
export const seatOf = (side) => side ?? 'none';

const item = (id) => Object.freeze({ id, level: MIN_LEVEL });

export const DEFAULT_LOADOUT = Object.freeze({
  primary: item('pulse'),
  secondarySlots: 1,
  secondaries: Object.freeze([item('seeker'), null, null, null]),
  shield: item('standard'),
  moduleSlots: 1,
  modules: Object.freeze([item('cloak'), null, null]),
  consumables: Object.freeze([null, null, null, null]),
  abilities: Object.freeze(Object.fromEntries(ABILITY_SEATS.map((seat) => [seat, null]))),
});

/** A level is a number, floored and clamped to 1–5; anything else is level 1. */
function cleanLevel(level) {
  if (typeof level !== 'number' || !Number.isFinite(level)) return MIN_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.floor(level)));
}

/** A fresh `{ id, level }` if `entry` names one of `ids`, else null. */
function cleanItem(entry, ids) {
  return entry !== null && typeof entry === 'object' && ids.includes(entry.id) ? { id: entry.id, level: cleanLevel(entry.level) } : null;
}

const cleanCount = (n, max, fallback) => (Number.isInteger(n) && n >= 1 && n <= max ? n : fallback);

/**
 * `count` slots from `entries`: each a known item at a clean level, or empty. An item already in an earlier slot
 * leaves later ones empty. `first`, if given, fills slot 0 when it would be empty.
 */
function cleanSlots(entries, ids, count, first = null) {
  const used = new Set();
  const out = [];
  for (let i = 0; i < count; i++) {
    let slot = cleanItem(entries[i], ids);
    if (!slot && i === 0 && first) slot = { ...first };
    if (slot && used.has(slot.id)) slot = null;
    if (slot) used.add(slot.id);
    out.push(slot);
  }
  return out;
}

/** MAX_CONSUMABLE_KINDS kind slots from `ids`: each a consumable's id or null, a kind already in an earlier slot leaving later ones null. */
function cleanKinds(ids) {
  const src = Array.isArray(ids) ? ids : [];
  const out = [];
  for (let i = 0; i < MAX_CONSUMABLE_KINDS; i++) {
    const id = CONSUMABLE_IDS.includes(src[i]) && !out.includes(src[i]) ? src[i] : null;
    out.push(id);
  }
  return out;
}

/** The one ability that is a ship's own. */
const OWN = ownAbility('starwake');

/**
 * The abilities from whatever was saved: for each seat one of its side's at a clean level, the Starwake's own (which any
 * side's pilot may pick on that ship: see progress.js armedLoadout), or none. One pick per side, so a pick made flying for one side never displaces another's, and switching back finds it.
 */
function cleanAbilities(saved) {
  const src = saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  return Object.fromEntries(ABILITY_SEATS.map((seat) => [seat, cleanItem(src[seat], [...abilitiesOf(seat), OWN])]));
}

/**
 * A fresh, valid loadout from whatever was saved. The primary and shield fall back to the defaults. Secondary
 * slot 0 is never empty (it falls back to the seeker); module slots may all be empty, but a saved loadout with no
 * module list at all (one from before modules) gets the default modules. Slot counts are whole numbers in range,
 * else 1. The consumable kinds are kept slot by slot (see cleanKinds); one from before consumables carries none. The
 * abilities are kept side by side (see cleanAbilities); one from before abilities has none.
 */
export function mergeLoadout(saved) {
  const src = saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const d = DEFAULT_LOADOUT;
  return {
    primary: cleanItem(src.primary, PRIMARY_IDS) ?? { ...d.primary },
    secondarySlots: cleanCount(src.secondarySlots, MAX_SECONDARY_SLOTS, d.secondarySlots),
    secondaries: cleanSlots(Array.isArray(src.secondaries) ? src.secondaries : [], SECONDARY_IDS, MAX_SECONDARY_SLOTS, d.secondaries[0]),
    shield: cleanItem(src.shield, SHIELD_IDS) ?? { ...d.shield },
    moduleSlots: cleanCount(src.moduleSlots, MAX_MODULE_SLOTS, d.moduleSlots),
    modules: cleanSlots(Array.isArray(src.modules) ? src.modules : d.modules, MODULE_IDS, MAX_MODULE_SLOTS),
    consumables: cleanKinds(src.consumables),
    abilities: cleanAbilities(src.abilities),
  };
}
