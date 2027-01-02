// The lava country's shapes (see lava.js), all worked out from the land's own heights, `heightAt(x, z)`, as the sim meets it: the ground,
// the columns its cliffs stand in, the scree under them, the falls, and the pictures of where its fire lies and of its crust's plates.
import * as THREE from 'three';
import { smooth } from '../../core/noise.js';
import { tearInto } from '../surface.js';
import { thinned } from './thin.js';

const NEAR = 2240, STEP = 10;         // the ground a ship can come near, and its points: the sheet's own (gen/places/heights.js)
export const SPAN = 8320;             // how far across the picture of the fire lies: as far as the sheet is kept
const MOLTEN = 0.75;                  // how hot the floor of a great pit is, gone through the crust
const FLAT = [1.5, 4, 20];            // how far off the land's own shape Low may leave out a point (see thinned), in units: near, out to the fire's picture, and beyond
const OUT = 12000;                    // …and where the ground ends, in the haze
const PITCH = 9.5, ROW = PITCH * 0.866; // from one column to the next, and from one row of them to the next: what a ship meets is the land's slope, so the wider, the further off it they stand
const RISE = 0.6, UNEVEN = [-2, 4];   // a column's top: so far from the land's height at its middle to the highest under it, then by chance so much lower or higher
const OVER = 2;                      // a column hides the side of the one beside it that is at least this much lower: the worn edges of the two leave a gap between them
const BARE = 5, FOOT = 19;            // a column stands where the ground is drawn this much under the land, or so much at a corner uphill of its middle
const CLIFF = [30, 46];               // ground that falls this far within two of its points stands in columns: a little, all of it
const LEDGE = [11, 16];               // …and so does ground that falls this far for each step to a point beside it, however low the face
const SQUARE = 640;                   // columns and scree are kept by squares of this side, so those behind you are not drawn

/** A square grid of heights `step` apart out to `half` each way: `{ step, half, n (points a side), high, drawn }`. */
function* gridOf(heightAt, step, half) {
  const n = (half / step) * 2 + 1, high = new Float32Array(n * n);
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) high[j * n + i] = heightAt(i * step - half, j * step - half); if (j % 12 === 0) yield; }
  return { step, half, n, high, drawn: high };
}

/** Where the land is a cliff the ground is drawn at the cliff's foot, and the columns stand on it to the land's true height. Cones are heaps, not cliffs. */
function* footed(grid, cones, level) {
  const { n, step, half, high } = grid, drawn = high.slice(), R = 2;
  for (let j = R; j < n - R; j++) {
    for (let i = R; i < n - R; i++) {
      const k = j * n + i, top = high[k]; let low = top;
      if (low < level) continue;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (high[k + b * n + a] < low) low = high[k + b * n + a];
      const drop = top - low;
      if (drop < LEDGE[0]) continue;
      const beside = Math.min(high[k - 1], high[k + 1], high[k - n], high[k + n]), corner = Math.min(high[k - n - 1], high[k - n + 1], high[k + n - 1], high[k + n + 1]);
      const stands = Math.max(smooth(...CLIFF, drop), smooth(...LEDGE, Math.max(top - beside, (top - corner) * Math.SQRT1_2)));
      if (stands === 0) continue;
      const x = i * step - half, z = j * step - half;
      if (cones.some((c) => Math.hypot(x - c.x, z - c.z) < c.size)) continue;
      drawn[k] = top - drop * stands;
    }
    if (j % 24 === 0) yield;
  }
  grid.drawn = drawn;
}

/** `grid` across its triangles, as they are drawn. */
const across = ({ n, step, half, drawn }) => (x, z) => {
  const u = (x + half) / step, v = (z + half) / step, i = Math.min(n - 2, Math.max(0, Math.floor(u))), j = Math.min(n - 2, Math.max(0, Math.floor(v))), a = u - i, b = v - j, k = j * n + i;
  return a + b < 1 ? drawn[k] + (drawn[k + 1] - drawn[k]) * a + (drawn[k + n] - drawn[k]) * b : drawn[k + n + 1] + (drawn[k + n] - drawn[k + n + 1]) * (1 - a) + (drawn[k + 1] - drawn[k + n + 1]) * (1 - b);
};

/** `grid` as meshes of `cells` a side, none within `hole` of the middle nor where it is `torn` (see dugUp); its edge lies along the points of the next grid out, `coarse` times as far apart. */
function* sheets({ n, step, half, drawn }, material, { cells, hole = 0, coarse = 1, torn = () => false }) {
  const at = (i, j) => drawn[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))], out = [], there = new Uint8Array((n - 1) * (n - 1));
  const lined = (i, j, along, other) => { const k = Math.floor(along / coarse) * coarse, t = (along - k) / coarse; return other ? at(i, k) * (1 - t) + at(i, k + coarse) * t : at(k, j) * (1 - t) + at(k + coarse, j) * t; };
  for (let cj = 0; cj < n - 1; cj += cells) for (let ci = 0; ci < n - 1; ci += cells) {
    const w = Math.min(cells, n - 1 - ci), d = Math.min(cells, n - 1 - cj), position = new Float32Array((w + 1) * (d + 1) * 3), normal = new Float32Array(position.length), index = [];
    for (let b = 0, o = 0; b <= d; b++) for (let a = 0; a <= w; a++, o += 3) {
      const i = ci + a, j = cj + b, x = i * step - half, z = j * step - half;
      position[o] = x; position[o + 2] = z; position[o + 1] = i === 0 || i === n - 1 ? lined(i, j, j, true) : j === 0 || j === n - 1 ? lined(i, j, i, false) : at(i, j);
      const gx = (at(i - 1, j) - at(i + 1, j)) / (2 * step), gz = (at(i, j - 1) - at(i, j + 1)) / (2 * step), l = Math.hypot(gx, 1, gz);
      normal[o] = gx / l; normal[o + 1] = 1 / l; normal[o + 2] = gz / l;
      if (a === w || b === d || Math.max(Math.abs(x + step / 2), Math.abs(z + step / 2)) < hole || torn(i, j)) continue;
      there[j * (n - 1) + i] = 1;
      const k = b * (w + 1) + a; index.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2);
    }
    if (index.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setIndex(index);
      out.push({ mesh: new THREE.Mesh(g, material), tile: [ci, cj, w, d] });
    }
    yield;
  }
  return { meshes: out.map((o) => o.mesh), tiles: out.map((o) => o.tile), there, grid: { n, high: drawn } };
}

const PLOT = 32, TWICE = 2; // the ground a battle has dug up is drawn in plots of so many of the grid's cells, each so many a side: a trench is narrower than one
const _soil = {}, _tone = new THREE.Color();
/** Which cells of `near` lie in a plot `field` (gen/battlefield.js) has dug up. */
function plotsOf({ n, step, half }, field) {
  const side = (n - 1) / PLOT, plots = new Set(), mid = (k) => (k + 0.5) * PLOT * step - half;
  for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) if (field?.torn(mid(a), mid(b), PLOT * step * 0.72)) plots.add(b * side + a);
  const of = (i, j) => plots.has(Math.floor(j / PLOT) * side + Math.floor(i / PLOT));
  return { side, plots, torn: (i, j) => plots.size > 0 && i >= 0 && j >= 0 && i < n - 1 && j < n - 1 && of(i, j) };
}
/** Those plots as meshes, in the colours of a battle's `earth` (warland.js); a side that meets the grid lies along it. */
function* dugUp(heightAt, near, drawnAt, { side, plots, torn }, field, earth, material) {
  const { step, half } = near, fine = step / TWICE, n = PLOT * TWICE + 1, out = [];
  for (const plot of plots) {
    const ci = (plot % side) * PLOT, cj = Math.floor(plot / side) * PLOT, x0 = ci * step - half, z0 = cj * step - half;
    const open = [torn(ci - 1, cj), torn(ci + PLOT, cj), torn(ci, cj - 1), torn(ci, cj + PLOT)], g = n + 2, high = new Float32Array(g * g); // (a border, for its normals)
    for (let b = -1; b <= n; b++) for (let a = -1; a <= n; a++) {
      const x = x0 + a * fine, z = z0 + b * fine, meets = (a === 0 && !open[0]) || (a === n - 1 && !open[1]) || (b === 0 && !open[2]) || (b === n - 1 && !open[3]);
      high[(b + 1) * g + a + 1] = meets ? drawnAt(x, z) : heightAt(x, z);
    }
    const position = new Float32Array(n * n * 3), normal = new Float32Array(n * n * 3), on = new Float32Array(n * n * 4), tone = new Float32Array(n * n * 3), index = [];
    for (let b = 0, k = 0; b < n; b++) for (let a = 0; a < n; a++, k++) {
      const q = (b + 1) * g + a + 1, x = x0 + a * fine, z = z0 + b * fine, gx = (high[q - 1] - high[q + 1]) / (2 * fine), gz = (high[q - g] - high[q + g]) / (2 * fine), l = Math.hypot(gx, 1, gz);
      position.set([x, high[q], z], k * 3); normal.set([gx / l, 1 / l, gz / l], k * 3);
      const soil = field.soil(x, z, _soil); _tone.setRGB(0, 0, 0); if (soil.own > 0) tearInto(_tone, earth, soil);
      on.set([soil.own, 0, soil.own * soil.deep * MOLTEN, 1], k * 4); tone.set([_tone.r, _tone.g, _tone.b], k * 3);
      if (a < n - 1 && b < n - 1) index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
    const shape = new THREE.BufferGeometry(); shape.setIndex(index);
    for (const [name, array, size] of [['position', position, 3], ['normal', normal, 3], ['aOn', on, 4], ['aTone', tone, 3]]) shape.setAttribute(name, new THREE.BufferAttribute(array, size));
    out.push(new THREE.Mesh(shape, material));
    yield;
  }
  return out;
}

/** The points of a grid under `circles`, and those next to them. */
function under({ n, step, half }, circles) {
  const out = [], of = (v) => Math.min(n - 1, Math.max(0, Math.round((v + half) / step)));
  for (const { x, z, r } of circles) for (let j = of(z - r - step); j <= of(z + r + step); j++) for (let i = of(x - r - step); i <= of(x + r + step); i++) out.push(j * n + i);
  return out;
}

/** The whole ground: `{ meshes, drawnAt(x, z), near (its grid), draw(few) }`; `dug` ({ field, earth, material }): where a battle has torn it; `flat` ([{ x, z, r }]): what lies flat on it, and would be buried were it drawn there with fewer points. */
export function* buildGround(heightAt, { cones, liquid }, material, dug = null, flat = []) {
  const near = yield* gridOf(heightAt, STEP, NEAR);
  yield* footed(near, cones, liquid.level);
  const mid = yield* gridOf(heightAt, STEP * 2, SPAN / 2), far = yield* gridOf(heightAt, 160, OUT);
  const plots = plotsOf(near, dug?.field), drawnAt = across(near);
  const parts = [yield* sheets(near, material, { cells: 64, coarse: 2, torn: plots.torn }), yield* sheets(mid, material, { cells: 96, hole: NEAR, coarse: 8 }), yield* sheets(far, material, { cells: 75, hole: SPAN / 2 })];
  const torn = dug ? yield* dugUp(heightAt, near, drawnAt, plots, dug.field, dug.earth, dug.material) : [], whole = parts.map((p) => p.meshes.map((m) => m.geometry.index));
  let fewer = null, drawn = false;
  /** Draws it with the points its shape needs (`few`) or with all of them: a point is left out by FLAT, and none by what lies `flat`. */
  function* draw(few) {
    if (few === drawn) return;
    drawn = few;
    if (few && !fewer) { fewer = []; for (const [i, p] of parts.entries()) fewer.push((yield* thinned(p.grid, p.there, p.tiles, FLAT[i], i ? [] : under(near, flat))).map((index) => new THREE.Uint16BufferAttribute(index, 1))); }
    parts.forEach((p, i) => p.meshes.forEach((m, k) => m.geometry.setIndex((few ? fewer : whole)[i][k])));
  }
  return { meshes: [...parts.flatMap((p) => p.meshes), ...torn], drawnAt, near, draw };
}

/** A six-sided post of radius 1 from y 0 down to -1, its upper edge worn off; flat faces, a corner kept once for each; `open`: without the two sides that meet at its first corner (+z). */
function post(open) {
  const ring = (r, y) => Array.from({ length: 6 }, (_, k) => [r * Math.sin((k * Math.PI) / 3), y, r * Math.cos((k * Math.PI) / 3)]), a = ring(0.88, 0), b = ring(1, -1), out = [...a], index = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5];
  const slant = Math.hypot(1, 0.12 * Math.cos(Math.PI / 6)), up = (0.12 * Math.cos(Math.PI / 6)) / slant, normal = out.map(() => [0, 1, 0]);
  for (let k = open ? 1 : 0; k < (open ? 5 : 6); k++) {
    const n = (k + 1) % 6, o = out.length, turn = ((k + 0.5) * Math.PI) / 3, face = [Math.sin(turn) / slant, up, Math.cos(turn) / slant];
    index.push(o, o + 1, o + 2, o, o + 2, o + 3); out.push(a[k], b[k], b[n], a[n]); normal.push(face, face, face, face);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal.flat(), 3)); g.setIndex(index);
  return g;
}

/** `shape` at each of `list` ([x, z, matrix]), by squares of the country. */
export function* strewn(shape, list, material) {
  const by = new Map(), meshes = [];
  for (const [x, z, m] of list) { const key = `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`; if (!by.has(key)) by.set(key, []); by.get(key).push(m); }
  for (const ms of by.values()) { const mesh = new THREE.InstancedMesh(shape, material, ms.length); ms.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.computeBoundingSphere(); meshes.push(mesh); }
  yield;
  return meshes;
}

/** Columns wherever the ground of `near` (see buildGround) is drawn lower than the land is, as high as the land there (RISE, UNEVEN). */
export function* buildColumns(heightAt, { near, drawnAt }, r, material) {
  const whole = [], backed = [], radius = PITCH / Math.sqrt(3) * 0.985, { n, step, half, high, drawn } = near, corner = [0, 1, 2, 3, 4, 5].map((k) => [Math.sin(k * Math.PI / 3), Math.cos(k * Math.PI / 3)]);
  const lowered = (x, z) => { const i = Math.floor((x + half) / step), j = Math.floor((z + half) / step); for (let b = j - 1; b < j + 3; b++) for (let a = i - 1; a < i + 3; a++) if (drawn[b * n + a] < high[b * n + a]) return true; return false; };
  // Every column and its top first, by its place (a row, and how many half pitches along it): which two sides one can leave out is read from how high those beside it came out.
  const stand = new Map(), place = (half, row) => row * 4096 + half;
  for (let j = 0, z = 30 - NEAR; z < NEAR - 30; z += ROW, j++) {
    for (let x = 30 - NEAR + (j % 2) * PITCH / 2; x < NEAR - 30; x += PITCH) {
      if (!lowered(x, z)) continue;
      const h = heightAt(x, z), up = Math.max(0, h - drawnAt(x, z)); let stands = up >= BARE, most = h, back = 0;
      corner.forEach(([a, b], k) => { const cx = x + a * radius, cz = z + b * radius, q = heightAt(cx, cz), gap = q - drawnAt(cx, cz); if (gap >= (q < h ? BARE : FOOT)) stands = true; if (q > most) { most = q; back = k; } });
      if (!stands) continue;
      const top = h + (most - h) * RISE + (UNEVEN[0] + r.next() * (UNEVEN[1] - UNEVEN[0])) * Math.min(1, up / 15), along = Math.round((x - 30 + NEAR) / PITCH * 2);
      stand.set(place(along, j), { x, z, along, j, top, tall: top - h + up + 30, back });
    }
    if (j % 12 === 0) yield;
  }
  /** Whether the column beside `c`, on the side `k` and a half sixths of a turn round from +z, hides that side of it. */
  const over = (c, k) => { const t = (k + 0.5) * Math.PI / 3, by = stand.get(place(c.along + Math.round(2 * Math.sin(t)), c.j + Math.round(Math.cos(t) * PITCH / ROW))); return by !== undefined && by.top >= c.top + OVER; };
  for (const c of stand.values()) { // (on a steep face two of its sides are behind higher ones)
    const hid = over(c, c.back - 1) && over(c, c.back);
    (hid ? backed : whole).push([c.x, c.z, new THREE.Matrix4().makeRotationY(hid ? c.back * Math.PI / 3 : 0).scale(new THREE.Vector3(radius, c.tall, radius)).setPosition(c.x, c.top, c.z)]);
  }
  yield;
  return [...(yield* strewn(post(false), whole, material)), ...(yield* strewn(post(true), backed, material))];
}

/** Broken rock where a cliff has shed it and along the lava's edge: small, for nothing stops at it. None lies in `clear` ({ x, z, r }). */
export function* buildScree({ n, step, half, high, drawn }, drawnAt, level, clear, r, material) {
  const list = [], turn = new THREE.Quaternion(), way = new THREE.Euler();
  for (let i = 0; i < 60000 && list.length < 9000; i++) {
    const a = r.int(4, n - 5), b = r.int(4, n - 5), k = b * n + a, h = high[k];
    if (h < level + 1 || h - drawn[k] > 1) continue;
    const cliff = Math.max(high[k + 3], high[k - 3], high[k + 3 * n], high[k - 3 * n]) - h > 40, shore = Math.min(high[k + 2], high[k - 2], high[k + 2 * n], high[k - 2 * n]) < level;
    if (!cliff && !shore && r.next() > 0.03) continue;
    const x = a * step - half + r.range(-5, 5), z = b * step - half + r.range(-5, 5), size = 1.2 + 4.2 * r.next() ** 2.5;
    way.set(r.range(0, 6), r.range(0, 6), r.range(0, 6));
    if (clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
    list.push([x, z, new THREE.Matrix4().compose(new THREE.Vector3(x, drawnAt(x, z) + size * 0.2, z), turn.setFromEuler(way), new THREE.Vector3(size * r.range(0.8, 1.7), size * 0.7, size))]);
    if (i % 4000 === 0) yield;
  }
  return yield* strewn(new THREE.IcosahedronGeometry(1, 0), list, material);
}

/** Where lava comes down a cliff into lava: from the notches in a caldera's crest, else wherever a high wall stands over it. Each `{ x, z (in the lava), dx, dz (the way to the wall), wide }`. */
export function fallsOf({ great, liquid }, heightAt, r) {
  const wet = (x, z) => heightAt(x, z) < liquid.level, out = [];
  const add = (x, z, dx, dz, wide) => {
    let q = 0;
    while (q < 320 && wet(x + dx * q, z + dz * q)) q += 5; // on to the shore
    const sx = x + dx * (q - 10), sz = z + dz * (q - 10), rise = Math.max(...[40, 80, 120, 160].map((s) => heightAt(sx + dx * s, sz + dz * s))) - liquid.level;
    if (q > 5 && q < 320 && rise > 70 && Math.max(Math.abs(sx), Math.abs(sz)) < NEAR - 200 && out.every((o) => Math.hypot(o.x - sx, o.z - sz) > 260)) out.push({ x: sx, z: sz, dx, dz, wide });
  };
  for (const f of great?.falls ?? []) { const dx = Math.sin(f.turn), dz = -Math.cos(f.turn), from = great.lake.size - 200; add(great.lake.x + dx * from, great.lake.z + dz * from, dx, dz, f.wide * 1.3); }
  for (let i = 0; i < 9000 && out.length < 5; i++) {
    const x = r.range(-1900, 1900), z = r.range(-1900, 1900), turn = r.range(0, Math.PI * 2), wide = r.range(26, 70);
    if (wet(x, z)) add(x, z, Math.sin(turn), Math.cos(turn), wide);
  }
  return out;
}

/** The falls' sheets: each down what steps its wall has, a little before them, from some way behind the lip to the lava. */
export function buildFalls(falls, heightAt, level) {
  const position = [], on = [], index = [], nu = 12, nv = 72, LONG = 250, D = 4;
  for (const { x, z, dx, dz, wide } of falls) {
    const base = position.length / 3, cols = [];
    for (let i = 0; i <= nu; i++) {
      const off = (i / nu - 0.5) * wide, line = []; let high = level, peak = 0;
      const H = (q) => heightAt(x + dx * q - dz * off, z + dz * q + dx * off);
      for (let q = -10; q <= LONG; q += D) { const h = Math.max(high, H(q + 9) + 3, H(q + 5) + 3); if (h > high + 0.5) peak = line.length; high = h; line.push([q, h]); }
      const end = Math.min(line.length, peak + 14), path = line.slice(0, end), far = [0]; // (from its foot up: as long as it climbs, and a little behind the lip)
      for (let k = 1; k < end; k++) far.push(far[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
      const total = far[end - 1], lip = far[peak] || 1, col = [];
      for (let k = 0, s = 0; k <= nv; k++) { const d = (k / nv) * total; while (s < end - 2 && far[s + 1] < d) s++; const t = (d - far[s]) / (far[s + 1] - far[s] || 1); col.push([path[s][0] + (path[s + 1][0] - path[s][0]) * t, path[s][1] + (path[s + 1][1] - path[s][1]) * t, total - d, d < lip ? 1 - d / lip : -(d - lip) / (total - lip || 1)]); }
      cols.push(col);
    }
    for (let k = 0; k <= nv; k++) for (let i = 0; i <= nu; i++) {
      let q = 0, y = 0, c = 0; for (let a = Math.max(0, i - 1); a <= Math.min(nu, i + 1); a++) { q += cols[a][k][0]; y += cols[a][k][1]; c++; }
      const [, , along, down] = cols[i][k], off = (i / nu - 0.5) * wide * (1 + 0.25 * Math.max(0, down)); q /= c;
      position.push(x + dx * q - dz * off, y / c, z + dz * q + dx * off); on.push(i / nu, along, down, wide);
      if (k < nv && i < nu) { const a = base + k * (nu + 1) + i, b = a + nu + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

/** The fire as a picture of the country: in red how much lies near, for the light it throws; in green how near the lava's shore is. */
export function* glowOf(heightAt, level, falls) {
  const n = 520, step = SPAN / n, map = new Float32Array(n * n);
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) map[j * n + i] = heightAt((i + 0.5) * step - SPAN / 2, (j + 0.5) * step - SPAN / 2) < level ? 1 : 0; if (j % 24 === 0) yield; }
  /** `from` with each point the mean of those within `w` of it, twice over. */
  const spread = (from, w) => {
    let a = from;
    for (const s of [1, n, 1, n]) { const b = new Float32Array(n * n), t = s === 1 ? n : 1; for (let j = 0; j < n; j++) { let sum = 0; for (let k = -w; k < n; k++) { if (k + w < n) sum += a[j * t + (k + w) * s]; if (k - w - 1 >= 0) sum -= a[j * t + (k - w - 1) * s]; if (k >= 0) b[j * t + k * s] = sum / (w * 2 + 1); } } a = b; }
    return a;
  };
  const wet = map.slice();
  for (const f of falls) { const a = Math.floor((f.x + SPAN / 2) / step), b = Math.floor((f.z + SPAN / 2) / step), w = Math.ceil(f.wide / step); for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) wet[(b + j) * n + a + i] = 1.6; }
  const close = spread(wet, 2); yield;
  const wide = spread(wet, 7); yield;
  const shore = spread(map, 5), data = new Uint8Array(n * n * 4);
  for (let k = 0; k < n * n; k++) { data[k * 4] = 255 * Math.min(1, 0.55 * close[k] + 0.6 * wide[k]); data[k * 4 + 1] = 255 * Math.min(1, 1.6 * (1 - shore[k])); data[k * 4 + 3] = 255; }
  return Object.assign(new THREE.DataTexture(data, n, n), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}

/** Cracked crust, 16 plates each way, over and over: in red how far from the crack between two, in green and blue two numbers of the plate's own. */
export function* platesOf(r) {
  const side = 1024, cells = 16, spots = Array.from({ length: cells * cells }, () => [r.next(), r.next(), r.next(), r.next()]), data = new Uint8Array(side * side * 4), near = new Float64Array(27);
  for (let j = 0, o = 0; j < side; j++) {
    for (let i = 0; i < side; i++, o += 4) {
      const x = (i / side) * cells, y = (j / side) * cells, ci = Math.floor(x), cj = Math.floor(y);
      if (i % (side / cells) === 0) for (let k = 0; k < 9; k++) { const a = ci - 1 + (k % 3), b = cj - 1 + Math.floor(k / 3), s = ((b + cells) % cells) * cells + ((a + cells) % cells); near[k * 3] = a + spots[s][0]; near[k * 3 + 1] = b + spots[s][1]; near[k * 3 + 2] = s; }
      let first = Infinity, next = Infinity, who = 0;
      for (let k = 0; k < 27; k += 3) { const dx = x - near[k], dy = y - near[k + 1], d = dx * dx + dy * dy; if (d < first) { next = first; first = d; who = near[k + 2]; } else if (d < next) next = d; }
      data[o] = 255 * Math.min(1, Math.sqrt(next) - Math.sqrt(first)); data[o + 1] = 255 * spots[who][2]; data[o + 2] = 255 * spots[who][3]; data[o + 3] = 255;
    }
    if (j % 48 === 0) yield;
  }
  return Object.assign(new THREE.DataTexture(data, side, side), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, needsUpdate: true });
}
