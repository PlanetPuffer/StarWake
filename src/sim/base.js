// What the save says of your base (the player reads Cairn): for now only how often you have taken off from it. The rest of
// the home-planet design's §8 joins it as it can be bought.

/** Take-offs flown while the comms still say how. */
export const TAUGHT = 3;

export const newBase = () => ({ starts: 0 });

/** `saved` made whole: an old save, or a broken one, takes off as a new pilot does. */
export function mergeBase(saved) {
  const starts = Number(saved?.starts);
  return { starts: Number.isFinite(starts) ? Math.min(TAUGHT, Math.max(0, Math.floor(starts))) : 0 };
}

/** `base` with another take-off flown. */
export const tookOff = (base) => ({ ...base, starts: Math.min(TAUGHT, base.starts + 1) });

/** How many things of a base in `state` (see render/base.js) are broken. */
export const brokenIn = ({ lots, walls, spots, tower }) =>
  [lots, walls, spots].reduce((n, things) => n + Object.values(things).filter((t) => t.broken).length, tower.hurt || tower.broken ? 1 : 0);
