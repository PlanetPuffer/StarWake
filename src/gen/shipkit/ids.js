const same = (a, b) => a === b || (a !== a && b !== b); // (NaN is itself, as it is in a text key)

/**
 * Numbers for `size` numbers at a time (2 to 6 of them), from 0 up in the order they are first asked for: the same ones give the same
 * number, as text keys of them in a Map would (-0 is 0), at a tenth of the cost. `ids(a, b, ...)` gives theirs, `ids.size()` how many there are.
 */
export function createIds(size) {
  let room = 64, at = new Int32Array(room).fill(-1), held = new Float64Array(size * room / 2), count = 0;
  const spread = (a, b, c, d, e, f) => {
    let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d, 49979687) ^ Math.imul(e, 86028121) ^ Math.imul(f, 15485863);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    return h ^ (h >>> 13);
  };
  /** Twice the room, before it is more than half full. */
  const grow = () => {
    room *= 2;
    at = new Int32Array(room).fill(-1);
    const was = held;
    held = new Float64Array(size * room / 2);
    held.set(was);
    for (let n = 0, o = 0; n < count; n++, o += size) {
      let k = spread(held[o], held[o + 1], size > 2 ? held[o + 2] : 0, size > 3 ? held[o + 3] : 0, size > 4 ? held[o + 4] : 0, size > 5 ? held[o + 5] : 0) & (room - 1);
      while (at[k] >= 0) k = (k + 1) & (room - 1);
      at[k] = n;
    }
  };
  const ids = (a, b, c = 0, d = 0, e = 0, f = 0) => {
    let k = spread(a, b, c, d, e, f) & (room - 1);
    for (; at[k] >= 0; k = (k + 1) & (room - 1)) {
      const o = size * at[k];
      if (same(held[o], a) && same(held[o + 1], b) && (size < 3 || same(held[o + 2], c)) && (size < 4 || same(held[o + 3], d)) && (size < 5 || same(held[o + 4], e)) && (size < 6 || same(held[o + 5], f))) return at[k];
    }
    if (2 * count === room) { grow(); return ids(a, b, c, d, e, f); }
    const o = size * count;
    held[o] = a;
    held[o + 1] = b;
    if (size > 2) held[o + 2] = c;
    if (size > 3) held[o + 3] = d;
    if (size > 4) held[o + 4] = e;
    if (size > 5) held[o + 5] = f;
    return (at[k] = count++);
  };
  ids.size = () => count;
  return ids;
}
