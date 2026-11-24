// The consumables a ship carries through a run: a list of kinds in order, each `{ id, count }` with at least one left,
// and the one selected (`pick`, an index into it). F uses the selected one and R moves on to the next. A kind holds its
// place only while one is left, so using the last of it frees the place. Pure; the world applies the effects.

/** A fresh copy of the carry `consumables`. */
export const copyCarry = (consumables) => consumables.map(({ id, count }) => ({ id, count }));

/** `pick` as an index into `carry`: itself while it names a kind carried, else the first. */
export const cleanPick = (carry, pick) => (Number.isInteger(pick) && pick >= 0 && pick < carry.length ? pick : 0);

/** The selection after R: the next kind carried, round to the first. */
export const nextPick = (carry, pick) => (carry.length === 0 ? 0 : (pick + 1) % carry.length);

/**
 * Spend one of the selected kind in `carry` (changed in place) and return the selection after it: the same kind while
 * one is left; once its last is used it leaves the carry and the selection moves to the kind after it, round to the
 * first.
 */
export function spendOne(carry, pick) {
  if (--carry[pick].count > 0) return pick;
  carry.splice(pick, 1);
  return carry.length === 0 ? 0 : pick % carry.length;
}

/**
 * Why one more of `id` has no room in `carry` under `caps` (`{ kinds, each }`, see progress.js shipStats), or null when
 * it has: 'full' when the kind is carried at the cap of each, 'slots' when it is not carried and every kind slot is
 * taken.
 */
export function carryRefusal(carry, id, { kinds, each }) {
  const held = carry.find((c) => c.id === id);
  if (held) return held.count >= each ? 'full' : null;
  return carry.length >= kinds ? 'slots' : null;
}

/** One more of `id` in `carry` (changed in place; check carryRefusal first): a kind not carried joins at the end. */
export function addOne(carry, id) {
  const held = carry.find((c) => c.id === id);
  if (held) held.count++;
  else carry.push({ id, count: 1 });
}
