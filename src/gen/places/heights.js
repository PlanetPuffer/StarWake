// A ground as one sheet of heights. A place's true height is a costly function, and a game's ground is asked for some 100,000 heights
// as it loads and hundreds a step: so it is worked out once at the corners of a grid, a square of cells at a time as each is first
// asked for, and read across the triangles between them. The sim and the picture read the same sheet, so they cannot differ.

/** How far apart the corners are: the spacing of the drawn ground's own points (render/surface.js), so what is drawn is the sheet itself. */
export const STEP = 10;
const CELLS = 32;  // a square's cells a side
const NEAR = 7;    // within this many squares of the middle, each way, its corners are so far apart: all a ship flies over…
const FAR = 2;     // …and past them this many times as far
const SPAN = 13;   // the squares kept lie within this many of the middle: past all that is drawn, or has scenery stood on it, from inside the arena

/**
 * The sheet over `heightOf(x, z)`: `{ step, at(x, z) (the height there), fill() (a generator that works out every square, yielding after
 * each: all a landing asks for), filled() (how many squares are worked out) }`.
 */
export function createHeights(heightOf, step = STEP) {
  const row = SPAN * 2, squares = new Array(row * row).fill(null);
  let count = 0;
  /** How many steps apart a square's corners are. */
  const coarse = (si, sj) => (si >= -NEAR && si < NEAR && sj >= -NEAR && sj < NEAR ? 1 : FAR);
  function square(si, sj) {
    const k = (sj + SPAN) * row + si + SPAN;
    if (squares[k]) return squares[k];
    const by = coarse(si, sj), n = CELLS / by + 1, high = new Float32Array(n * n); // (its last row and column are the next squares' first, so a cell never reads two)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) high[j * n + i] = heightOf((si * CELLS + i * by) * step, (sj * CELLS + j * by) * step);
    count++;
    return (squares[k] = high);
  }
  /** Across the two triangles of a cell, which meet from its (0, 1) corner to its (1, 0), as the drawn ground's do. */
  const between = (a, b, c, d, u, v) => (u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v));
  return {
    step,
    at(x, z) {
      const gx = x / step, gz = z / step, si = Math.floor(gx / CELLS), sj = Math.floor(gz / CELLS);
      if (!(si >= -SPAN && si < SPAN && sj >= -SPAN && sj < SPAN)) { // past the squares kept
        const i = Math.floor(gx), j = Math.floor(gz), H = (p, q) => Math.fround(heightOf(p * step, q * step));
        return between(H(i, j), H(i + 1, j), H(i, j + 1), H(i + 1, j + 1), gx - i, gz - j);
      }
      const high = square(si, sj), by = coarse(si, sj), n = CELLS / by + 1, u = (gx - si * CELLS) / by, v = (gz - sj * CELLS) / by, i = Math.floor(u), j = Math.floor(v), k = j * n + i;
      return between(high[k], high[k + 1], high[k + n], high[k + n + 1], u - i, v - j);
    },
    * fill() {
      for (let sj = -SPAN; sj < SPAN; sj++) for (let si = -SPAN; si < SPAN; si++) { square(si, sj); yield; }
    },
    filled: () => count,
  };
}
