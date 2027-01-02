// How well the lava country's steep faces as they are drawn fit the ground a ship meets there, by the distance between the two.
//   node tests/tools/rockfit.mjs [seeds, e.g. 2,8] [points]
// `unseen`: points of the sim's ground, spread evenly over its ledges and cliffs, and how far each stands out of everything drawn;
// `proud`: points of the columns that can be seen, and how far each stands out of the sim's ground. 0 where it lies inside.
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createRng } from '../../src/core/rng.js';
import { planSurface, createTerrain } from '../../src/gen/terrain.js';
import { planLava } from '../../src/gen/places/lava.js';
import { buildColumns, buildGround } from '../../src/render/places/lavaland.js';

const run = (making) => { let s; do s = making.next(); while (!s.done); return s.value; };
const EDGE = 2200, CELL = 12, REACH = 24, SIDE = Math.sqrt(3) / 2;

/** How far (x, y, z) lies over the heights `of(x, z)`, to the nearest point of them, or `most` if that is less. */
function over(of, x, y, z, most) {
  let best = Math.min(most, y - of(x, z));
  for (let r = 0.5; r < best; r += r < 4 ? 0.5 : 1) {
    const n = Math.max(8, Math.ceil(r * 5));
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, up = y - of(x + Math.cos(a) * r, z + Math.sin(a) * r); best = Math.min(best, up <= 0 ? r : Math.hypot(r, up)); }
  }
  return Math.max(0, best);
}

/** The columns as solids: `from(x, y, z, most, but)`, how far it is from a point to the nearest of them (0 inside one), leaving out the column `but`. */
function standing(meshes) {
  const all = [], by = new Map(), m = new THREE.Matrix4(), key = (i, j) => i * 4096 + j;
  for (const mesh of meshes) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m); const e = m.elements, c = { x: e[12], z: e[14], top: e[13], r: Math.hypot(e[0], e[1], e[2]), long: e[5] }, k = key(Math.floor(c.x / CELL), Math.floor(c.z / CELL));
    all.push(c); if (!by.has(k)) by.set(k, []); by.get(k).push(c);
  }
  const wide = (c, y) => c.r * (0.88 + 0.12 * Math.min(1, Math.max(0, (c.top - y) / c.long)));
  /** From (dx, dz) to a hexagon of radius r, a corner at +z. */
  const aside = (dx, dz, r) => {
    let x = Math.abs(dx), z = Math.abs(dz); const s = x * 0.5 + z * SIDE; // (a quarter of it, folded again onto the side that faces +x)
    if (s > x) { const t = x * SIDE - z * 0.5; x = s; z = Math.abs(t); }
    return Math.hypot(Math.max(0, x - r * SIDE), x > r * SIDE ? Math.max(0, z - r / 2) : 0);
  };
  const from = (x, y, z, most, but = null) => {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), far = Math.ceil(Math.min(most, REACH) / CELL); let best = most;
    for (let i = ci - far; i <= ci + far; i++) for (let j = cj - far; j <= cj + far; j++) for (const c of by.get(key(i, j)) ?? []) if (c !== but) best = Math.min(best, Math.hypot(Math.max(0, y - c.top), aside(x - c.x, z - c.z, wide(c, y))));
    return best;
  };
  return { all, from, wide };
}

/** What a list of [distance, weight] comes to. */
function told(list, limits) {
  list.sort((a, b) => a[0] - b[0]); const whole = list.reduce((t, p) => t + p[1], 0); let sum = 0, median = 0;
  for (const [d, w] of list) { sum += w; if (sum >= whole / 2) { median = d; break; } }
  return { points: list.length, median, worst: list.at(-1)[0], ...Object.fromEntries(limits.map((l) => [`over${l}`, list.reduce((t, [d, w]) => t + (d > l ? w : 0), 0) / whole])) };
}

/** `{ kind, unseen, proud, triangles }` of the lava country of `seed`. */
export function rockFit(seed, points = 20000) {
  const country = planLava(seed), terrain = createTerrain(planSurface(seed, 'lava', null, country)), at = (x, z) => terrain.heightAt(x, z), { level } = country.liquid, r = createRng(seed).fork('rockfit');
  const ground = run(buildGround(at, country, null)), columns = run(buildColumns(at, ground, createRng(seed).fork('columns'), null)), { near, drawnAt } = ground, rock = standing(columns);
  const { n, step, half, high, drawn } = near, cells = [], unseen = [], proud = [], rim = (half - EDGE) / step;
  for (let j = rim; j < n - 1 - rim; j++) for (let i = rim; i < n - 1 - rim; i++) { const k = j * n + i; if ([k, k + 1, k + n, k + n + 1].some((c) => high[c] - drawn[c] > 0.5)) cells.push([i, j]); }
  while (unseen.length < points) {
    const [i, j] = r.pick(cells), x = (i + r.next()) * step - half, z = (j + r.next()) * step - half, y = at(x, z);
    if (y < level) continue;
    const near2 = rock.from(x, y, z, REACH);
    unseen.push([over(drawnAt, x, y, z, near2), Math.hypot(at(x + 0.5, z) - at(x - 0.5, z), 1, at(x, z + 0.5) - at(x, z - 0.5))]);
  }
  const sums = []; let sum = 0;
  for (const c of rock.all) { c.tall = Math.max(1, c.top - Math.max(level, drawnAt(c.x, c.z)) + 6); c.flat = 3 * SIDE * (0.88 * c.r) ** 2; sums.push(sum += c.flat + 6 * c.r * c.tall); }
  for (let tries = 0; tries < points * 12 && proud.length < points; tries++) {
    const s = r.next() * sum; let a = 0, b = sums.length - 1; while (a < b) { const m = (a + b) >> 1; if (sums[m] < s) a = m + 1; else b = m; }
    const c = rock.all[a], flat = r.next() * (c.flat + 6 * c.r * c.tall) < c.flat, y = flat ? c.top : c.top - r.next() * c.tall, wide = rock.wide(c, y), k = r.int(0, 5), t = r.next(), in_ = flat ? Math.sqrt(r.next()) : 1;
    const p = (q) => (q * Math.PI) / 3, x = c.x + wide * in_ * (Math.sin(p(k)) * (1 - t) + Math.sin(p(k + 1)) * t), z = c.z + wide * in_ * (Math.cos(p(k)) * (1 - t) + Math.cos(p(k + 1)) * t);
    if (y < level || y < drawnAt(x, z) || rock.from(x, y, z, 1, c) === 0) continue;
    proud.push([over(at, x, y, z, 60), 1]);
  }
  return { kind: country.region.kind, unseen: told(unseen, [2, 3]), proud: told(proud, [2, 4]), columns: rock.all.length, triangles: columns.reduce((t, m) => t + m.count * m.geometry.index.count / 3, 0) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const show = (o) => Object.entries(o).map(([k, v]) => `${k} ${k.startsWith('over') ? `${(v * 100).toFixed(1)}%` : +v.toFixed(2)}`).join(', ');
  for (const seed of (process.argv[2] ?? '2,8,5,10,1,3').split(',').map(Number)) { const f = rockFit(seed, Number(process.argv[3] ?? 20000)); console.log(`seed ${seed} ${f.kind}, ${f.columns} columns of ${f.triangles} triangles\n  unseen: ${show(f.unseen)}\n  proud:  ${show(f.proud)}`); }
}

