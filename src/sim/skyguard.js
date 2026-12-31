// The Bloom's sky guard (the design of its attack on Cairn, section 6): a gun for the sky that goes with a pack of soldiers (packs.js), whose place in the pod it has for three of them.

/** So many of a pod's soldiers have to stay behind for one (baseattack.js podsFor); and no more of them are out at once. */
export const SKYGUARD_COMES = Object.freeze({ for: 3, most: 2 });

/** Which pod of a wave of `n` has one, on `draw`: one of those that are not in `taken` (the places of the bulwark's and the digger's, -1: none), or -1. */
export function skyguardOf(draw, n = 1, ...taken) {
  const free = Array.from({ length: n }, (_, i) => i).filter((i) => !taken.includes(i));
  return free.length > 0 ? free[draw.int(0, free.length - 1)] : -1;
}
