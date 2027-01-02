// Ground drawn with fewer triangles: a sheet of even points keeps those its shape needs and leaves out the rest, halving right triangles where the land bends.
const BLOCK = 32; // the cells a side of one piece of it, halved from there down

/** The triangles of a block, largest first, as [ax, az, bx, bz, cx, cz]: a to b its long side, c its corner. Each has its halves at 2i + 2 and 2i + 3. */
const SPLIT = (() => {
  const out = [[0, 0, BLOCK, BLOCK, BLOCK, 0], [BLOCK, BLOCK, 0, 0, 0, BLOCK]];
  for (let i = 0; out.length < BLOCK * BLOCK * 2 - 2; i++) { const [ax, az, bx, bz, cx, cz] = out[i], mx = (ax + bx) / 2, mz = (az + bz) / 2; out.push([cx, cz, ax, az, mx, mz], [bx, bz, cx, cz, mx, mz]); }
  return out;
})();

/**
 * For each of `tiles` ([i, j, w, d]: its first point and its cells each way) of a sheet `n` points a side with heights `high`, the corners to draw, numbered
 * within the tile, so that no point left out stands more than `off` from the middle of the long side it would have halved (each halving may add as much
 * again: a little more than `off` from what is drawn, here and there). `there`: which cells are drawn at all; `exact`: points (by number) that are drawn whatever their shape. What lies beside a cell that is not
 * keeps all its points, and so does the sheet's edge: it meets its neighbours without a gap.
 */
export function* thinned({ n, high }, there, tiles, off, exact = []) {
  const need = new Float32Array(n * n), cells = n - 1, blocks = [], whole = (i, j) => { for (let b = 0; b < BLOCK; b++) for (let a = 0; a < BLOCK; a++) if (!there[(j + b) * cells + i + a]) return false; return true; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!i || !j || i === cells || j === cells) need[j * n + i] = Infinity;
  for (const k of exact) need[k] = Infinity;
  const kept = tiles.map(([i0, j0, w, d]) => {
    const own = [];
    for (let j = 0; j < d; j += BLOCK) for (let i = 0; i < w; i += BLOCK) {
      const at = (j0 + j) * n + i0 + i, thin = i + BLOCK <= w && j + BLOCK <= d && whole(i0 + i, j0 + j);
      if (thin) blocks.push(at); else for (let b = 0; b <= Math.min(BLOCK, d - j); b++) for (let a = 0; a <= Math.min(BLOCK, w - i); a++) need[at + b * n + a] = Infinity;
      own.push([i, j, at, thin]);
    }
    return own;
  });
  yield;
  for (let t = SPLIT.length - 1; t >= 0; t--) { // the smallest first, over the whole sheet, so that two blocks agree on the points between them
    const [ax, az, bx, bz, cx, cz] = SPLIT[t], a = az * n + ax, b = bz * n + bx, m = ((az + bz) / 2) * n + (ax + bx) / 2, parent = t < SPLIT.length - BLOCK * BLOCK;
    const left = ((az + cz) / 2) * n + (ax + cx) / 2, right = ((bz + cz) / 2) * n + (bx + cx) / 2;
    for (const at of blocks) {
      let e = Math.max(need[at + m], Math.abs((high[at + a] + high[at + b]) / 2 - high[at + m]));
      if (parent) e = Math.max(e, need[at + left], need[at + right]);
      need[at + m] = e;
    }
    if (t % 256 === 0) yield;
  }
  const out = [];
  for (let q = 0; q < tiles.length; q++) {
    const [i0, j0, w, d] = tiles[q], index = [];
    for (const [i, j, at, thin] of kept[q]) {
      const k = (x, z) => (j + z) * (w + 1) + i + x;
      const draw = (t) => {
        const [ax, az, bx, bz, cx, cz] = SPLIT[t];
        if (need[at + ((az + bz) / 2) * n + (ax + bx) / 2] <= off) index.push(k(ax, az), k(bx, bz), k(cx, cz));
        else if (2 * t + 3 < SPLIT.length) { draw(2 * t + 2); draw(2 * t + 3); }
        else { const mx = (ax + bx) / 2, mz = (az + bz) / 2; index.push(k(cx, cz), k(ax, az), k(mx, mz), k(bx, bz), k(cx, cz), k(mx, mz)); }
      };
      if (thin) { draw(0); draw(1); continue; }
      for (let b = 0; b < Math.min(BLOCK, d - j); b++) for (let a = 0; a < Math.min(BLOCK, w - i); a++) if (there[(j0 + j + b) * cells + i0 + i + a]) index.push(k(a, b), k(a, b + 1), k(a + 1, b), k(a + 1, b), k(a, b + 1), k(a + 1, b + 1));
    }
    out.push(index);
    if (q % 8 === 7) yield;
  }
  return out;
}
