// Seeded random numbers. Everything procedural draws from these so a seed
// reproduces the same world.

/** FNV-1a over the joined parts, finished with a murmur-style mix. */
export function hashSeed(...parts) {
  const s = parts.join('␟');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A fresh seed for a new world: any uint32, unseeded. */
export function randomSeed() {
  return (Math.random() * 2 ** 32) >>> 0;
}

/** mulberry32 generator. `fork(label)` derives an independent stream from the seed and label. */
export function createRng(seed) {
  const origin = seed >>> 0;
  let state = origin;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seed: origin,
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, maxInclusive) => min + Math.floor(next() * (maxInclusive - min + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    fork: (label) => createRng(hashSeed(origin, label)),
  };
}
