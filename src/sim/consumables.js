// The consumables a ship carries through a run: a list of kinds in order, each `{ id, count }`, and the one selected
// (`pick`, an index into it). F uses the selected one and R moves on to the next with one left. A kind keeps its place
// at 0, so the HUD shows it run out; only a kind not carried, with no kind slot free, takes the place of one that is
// out. Pure; the world applies the effects.

/** A fresh copy of the carry `consumables`. */
export const copyCarry = (consumables) => consumables.map(({ id, count }) => ({ id, count }));

/**
 * The kind after `pick` in `carry` with at least one left, round to the first and back to `pick` itself; `pick` when
 * none has one left.
 */
function nextStocked(carry, pick) {
  for (let step = 1; step <= carry.length; step++) {
    const i = (pick + step) % carry.length;
    if (carry[i].count > 0) return i;
  }
  return pick;
}

/**
 * `pick` as an index into `carry`: itself while it names a kind with one left, else the first kind with one left;
 * when none has one left, itself while it names a kind carried, else the first.
 */
export function cleanPick(carry, pick) {
  const valid = Number.isInteger(pick) && pick >= 0 && pick < carry.length;
  if (valid && carry[pick].count > 0) return pick;
  const first = carry.findIndex((c) => c.count > 0);
  return first >= 0 ? first : valid ? pick : 0;
}

/** The selection after R: the next kind with one left, round to the first; it stays put when no other has one. */
export const nextPick = (carry, pick) => (carry.length === 0 ? 0 : nextStocked(carry, pick));

/**
 * Spend one of the selected kind in `carry` (changed in place) and return the selection after it: the same kind while
 * one is left; once its last is used it stays in the carry at 0 and the selection moves on to the next kind with one
 * left (see nextPick), staying put when none has.
 */
export function spendOne(carry, pick) {
  return --carry[pick].count > 0 ? pick : nextStocked(carry, pick);
}

/**
 * Why one more of `id` has no room in `carry` under `caps` (`{ kinds, each }`, see progress.js shipStats), or null when
 * it has: 'full' when the kind is carried at the cap of each, 'slots' when it is not carried, every kind slot is taken
 * and every kind carried has one left.
 */
export function carryRefusal(carry, id, { kinds, each }) {
  const held = carry.find((c) => c.id === id);
  if (held) return held.count >= each ? 'full' : null;
  return carry.length >= kinds && carry.every((c) => c.count > 0) ? 'slots' : null;
}

/**
 * One more of `id` in `carry` (changed in place; check carryRefusal first, under the same `caps`): a kind carried
 * gains one; a kind not carried joins at the end while a kind slot is free, else takes the place of the first kind
 * that is out.
 */
export function addOne(carry, id, { kinds }) {
  const held = carry.find((c) => c.id === id);
  if (held) held.count++;
  else if (carry.length < kinds) carry.push({ id, count: 1 });
  else carry[carry.findIndex((c) => c.count === 0)] = { id, count: 1 };
}
