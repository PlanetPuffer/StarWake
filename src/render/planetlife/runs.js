// Which way water runs from a place: over the drawn ground's own corners, always on to the lowest that it has reached, filling a hollow until it spills.
// So a stream only ever goes down, and ends where water would lie: at a river's edge, or in a pool of its own.
import { CELL } from './land.js';

const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], WAY = 4096;

/**
 * The run of water from the corner nearest (x, z), a generator that yields for each height it reads: `{ ends, points: [{ x, z, y, bed }] }` from there down, `y` the water's face
 * and `bed` the ground under it. `ends`: 'river' (it met the liquid at `level`), 'pool' (a hollow deeper than `fill`; `pool`: `{ level, corners: [{ x, z, bed }] }`, all of the
 * ground's corners under its water and those round them), or 'far' (longer than `most` corners).
 */
export function* runOf(terrain, x, z, { level = -Infinity, fill = 4, most = 90 }) {
  const from = { a: Math.round(x / CELL), b: Math.round(z / CELL) }, known = new Map(), rim = [];
  const reach = (a, b, back) => { const key = a * WAY + b; if (known.has(key)) return false; const at = { a, b, back, bed: terrain.heightAt(a * CELL, b * CELL), n: back ? back.n + 1 : 0 }; known.set(key, at); rim.push(at); return true; };
  reach(from.a, from.b, null);
  yield;
  let low = null, ends = 'far', last = null;
  while (rim.length && known.size < 12 * most) {
    let k = 0;
    for (let i = 1; i < rim.length; i++) if (rim[i].bed < rim[k].bed) k = i;
    const at = rim[k];
    rim[k] = rim[rim.length - 1];
    rim.pop();
    if (!low || at.bed < low.bed) low = at; else if (at.bed > low.bed + fill) { ends = 'pool'; last = low; break; }
    last = at;
    if (at.bed < level) { ends = 'river'; break; }
    if (at.n >= most) break;
    for (const [i, j] of ROUND) if (reach(at.a + i, at.b + j, at)) yield;
  }
  const points = [];
  for (let at = last; at; at = at.back) points.push({ x: at.a * CELL, z: at.b * CELL, bed: at.bed, y: at.bed });
  points.reverse();
  for (let i = points.length - 2; i >= 0; i--) points[i].y = Math.max(points[i].bed, points[i + 1].y); // a hollow on its way is full
  if (ends !== 'pool') return { ends, points, pool: null };
  // Everything lower than the water's face that it has reached is under it: the rim was all higher when it stopped.
  const face = low.bed + fill, under = new Set();
  const queue = [low], seen = new Set([low]);
  while (queue.length) {
    const at = queue.pop();
    under.add(at);
    if (at.bed < face) for (const [i, j] of ROUND) { const next = known.get((at.a + i) * WAY + at.b + j); if (next && !seen.has(next)) { seen.add(next); queue.push(next); } }
  }
  for (const p of points) p.y = Math.max(p.y, face);
  return { ends, points, pool: { level: face, corners: [...under].map((c) => ({ x: c.a * CELL, z: c.b * CELL, bed: c.bed })) } };
}
