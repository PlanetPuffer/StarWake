// How much sky each point of the base sees, from a map of the highest thing over every place on the plateau: what lies deep
// between walls and terraces is darker there. Worked out as the base is built, for its shapes here and for its ground on the
// GPU (ground.js).

/** Half the map's side, in units; its side and its cells. */
export const HALF = 720, GRID = 1280;
const CELL = (2 * HALF) / GRID, NOTHING = -1e6;
/** The ways looked, and how far along each. */
export const LOOKS = 8, REACH = Object.freeze([2.2, 4.5, 8, 13, 21]);

/** The map: `clear()`, `add(triangles)` (their points, nine numbers each), `top(x, z)` the highest thing there, `open` a share of the sky (soup.js finish). `[ox, oz]`: its middle, for an outpost's own, `grid` cells for twice `half`. */
export function createShade([ox, oz] = [0, 0], half = HALF, grid = GRID) {
  const map = new Float32Array(grid * grid).fill(NOTHING);
  const steps = [];
  for (let i = 0; i < LOOKS; i++) for (const d of REACH) steps.push([Math.round((Math.cos((i / LOOKS) * Math.PI * 2) * d) / CELL), Math.round((Math.sin((i / LOOKS) * Math.PI * 2) * d) / CELL), d]);
  const cell = (v) => Math.floor((v + half) / CELL);
  const top = (x, z) => { const a = cell(x - ox), b = cell(z - oz); return a < 0 || b < 0 || a >= grid || b >= grid ? NOTHING : map[b * grid + a]; };
  function add(p) {
    for (let i = 0; i < p.length; i += 9) {
      const x0 = (p[i] - ox + half) / CELL, y0 = p[i + 1], z0 = (p[i + 2] - oz + half) / CELL, x1 = (p[i + 3] - ox + half) / CELL, y1 = p[i + 4], z1 = (p[i + 5] - oz + half) / CELL, x2 = (p[i + 6] - ox + half) / CELL, y2 = p[i + 7], z2 = (p[i + 8] - oz + half) / CELL;
      const d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
      if (Math.abs(d) < 1e-6) continue;
      const a1 = Math.min(grid - 1, Math.max(x0, x1, x2)), b1 = Math.min(grid - 1, Math.max(z0, z1, z2)), a0 = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 0.5));
      for (let b = Math.max(0, Math.floor(Math.min(z0, z1, z2) - 0.5)); b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const u = ((z1 - z2) * (a + 0.5 - x2) + (x2 - x1) * (b + 0.5 - z2)) / d, v = ((z2 - z0) * (a + 0.5 - x2) + (x0 - x2) * (b + 0.5 - z2)) / d;
        if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
        const y = u * y0 + v * y1 + (1 - u - v) * y2, k = b * grid + a;
        if (y > map[k]) map[k] = y;
      }
    }
  }
  /** The share of the sky a point sees past everything in the map, 1 in the open. */
  function sky(x, y, z) {
    const a = cell(x - ox), b = cell(z - oz);
    if (a < 24 || b < 24 || a >= grid - 24 || b >= grid - 24) return 1;
    const at = b * grid + a;
    let sum = 0;
    for (let i = 0, k = 0; i < LOOKS; i++) {
      let rise = 0;
      for (let j = 0; j < REACH.length; j++, k++) { const s = steps[k], r = (map[at + s[1] * grid + s[0]] - y) / s[2]; if (r > rise) rise = r; }
      sum += 1 - rise / Math.sqrt(1 + rise * rise);
    }
    return sum / LOOKS;
  }
  return {
    map, top, add,
    clear() { map.fill(NOTHING); },
    /** For a face at (x, y, z) that looks along (nx, ny, nz) or away from it: its lighter side's share, as it is painted. */
    open: (x, y, z, nx, ny, nz) => 0.42 + 0.58 * Math.max(sky(x + nx * 1.8, y + ny * 1.8 + 0.4, z + nz * 1.8), sky(x - nx * 1.8, y - ny * 1.8 + 0.4, z - nz * 1.8)) ** 0.8,
  };
}
