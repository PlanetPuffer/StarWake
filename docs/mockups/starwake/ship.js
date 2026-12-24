// The Starwake, a broad heavy fighter (the shape the owner chose, 2026-12-23), and the kit that builds it: a hull drawn through stations along
// its length with hard edges where it is folded, thick wings with a real section, engine housings with nozzles, plates that
// lie over the skin like tiles, and seams of light along the joints. Its moving parts are hinged in the vertex shader (MOVES).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../../../src/core/rng.js';

/** What moves, by name, each its own angle or slide (`pose`): a flap is two leaves, and a plate stands at its front edge. */
const NAMES = ['flapTopR', 'flapLowR', 'flapTopL', 'flapLowL', 'finR', 'finL', 'nozzle', 'gunInR', 'gunOutR', 'gunInL', 'gunOutL', 'ventInR', 'ventOutR', 'ventInL', 'ventOutL', 'spine0', 'spine1', 'spine2',
  ...['R', 'L'].flatMap((s) => [0, 1, 2, 3, 4, 5].map((i) => `scale${i}${s}`))];
export const MOVES = Object.freeze(Object.fromEntries(NAMES.map((n, i) => [n, i])));
const across = (name) => MOVES[name.replace(/R$/, 'L')]; // the same part on the other side

const CREASE = 0.5; // faces that meet at more than this (radians) meet in an edge

/** Section outlines from the top round the right side to the bottom, [x, y] of the half width and half height. */
const SECTIONS = {
  fold: [[0, 1], [0.3, 0.97], [0.62, 0.72], [0.93, 0.16], [1, 0], [0.9, -0.2], [0.55, -0.86], [0.26, -1], [0, -1]], // a chine down each flank
  slab: [[0, 1], [0.45, 1], [0.8, 0.9], [0.96, 0.62], [1, 0.2], [1, -0.3], [0.92, -0.72], [0.6, -1], [0, -1]],
  round: Array.from({ length: 13 }, (_, i) => [Math.sin((Math.PI * i) / 12), Math.cos((Math.PI * i) / 12)]),
};

/** `keys` ([z, ...values], z rising) at z: a smooth curve through them that never overshoots. */
function curve(keys, z) {
  const last = keys.length - 1;
  if (z <= keys[0][0]) return keys[0].slice(1);
  if (z >= keys[last][0]) return keys[last].slice(1);
  let i = 0;
  while (z > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], d = b[0] - a[0], t = (z - a[0]) / d;
  return a.slice(1).map((v, k) => {
    const slope = (j) => (keys[j + 1][k + 1] - keys[j][k + 1]) / (keys[j + 1][0] - keys[j][0]);
    const here = slope(i), at = (j, l, r) => (j < 0 || j > last - 1 ? here : l * r <= 0 ? 0 : (2 * l * r) / (l + r));
    const m0 = i ? at(i - 1, slope(i - 1), here) : here, m1 = i < last - 1 ? at(i + 1, here, slope(i + 1)) : here;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * d * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * d * m1;
  });
}

/** A skin over `rows` of points, its ends `closed` ([row, is it the front]); `around` for rows that run round a hull, not over a wing. */
function mesh(rows, uvs, closed = [], around = false) {
  const n = rows[0].length, position = rows.flat(2), index = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; index.push(a, a + 1, b, b, a + 1, b + 1); }
  for (const [row, front] of closed) { // a flat end
    const c = position.length / 3, r = rows[row], mid = [0, 1, 2].map((k) => r.reduce((s, p) => s + p[k], 0) / r.length);
    position.push(...mid);
    uvs.push(0, 0);
    for (let j = 0; j < n - 1; j++) index.push(...(front ? [c, row * n + j + 1, row * n + j] : [c, row * n + j, row * n + j + 1]));
  }
  if (around) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return toCreasedNormals(g, CREASE);
}

/** A hull through `keys` ([z, half width, top, bottom, x, y], z rising from the nose): its skin, and points on it. */
function hull(keys, section = 'fold') {
  const half = SECTIONS[section], ring = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  ring.push(ring[0]);
  const n = ring.length - 1, z0 = keys[0][0], z1 = keys[keys.length - 1][0];
  /** The point at z, `u` round the section (0 the top, 0.25 the right flank, 0.5 the keel), `off` out from the skin. */
  const point = (z, u, off = 0) => {
    const [w, t, b, x = 0, y = 0] = curve(keys, z), k = ((((u % 1) + 1) % 1) * n), i = Math.floor(k), f = k - i;
    const [ax, ay] = ring[i], [bx, by] = ring[i + 1], px = ax + (bx - ax) * f, py = ay + (by - ay) * f;
    const q = [px * w, py * (py > 0 ? t : b)], len = Math.hypot(px / Math.max(w, 0.05), py / Math.max(t, 0.05)) || 1;
    return [x + q[0] + (off * px) / Math.max(w, 0.05) / len, y + q[1] + (off * py) / Math.max(t, 0.05) / len, z];
  };
  const steps = 64, rows = [], uvs = [];
  for (let i = 0; i <= steps; i++) {
    const z = z0 + ((z1 - z0) * i) / steps, [w, t, b, x = 0, y = 0] = curve(keys, z);
    rows.push(ring.map(([px, py]) => [x + px * w, y + py * (py > 0 ? t : b), z]));
    ring.forEach((_, j) => uvs.push((j / n) * 6, z)); // six across, whatever the girth: panels narrow with the hull
  }
  return { geometry: mesh(rows, uvs, [[0, true], [steps, false]], true), point, z0, z1 };
}

/** A plate over `h`'s skin from z0 to z1 and u0 to u1 (each a number, or a function of how far along it is), `rise` proud of it at its nose and `lift` at its tail, its lip closed; a grown one also `swell`s in its middle. */
function tile(h, [z0, z1], [u0, u1], rise = 0.03, lift = 0.14, swell = 0) {
  const nz = 14, nu = 14, rows = [], uvs = [];
  const edge = (u, i) => (typeof u === 'function' ? u(i / nz) : u);
  const at = (i, j, off) => { const from = edge(u0, i), u = from + ((edge(u1, i) - from) * j) / nu; return h.point(z0 + ((z1 - z0) * i) / nz, u, off); };
  for (let i = 0; i <= nz; i++) {
    const off = rise + (lift - rise) * (i / nz), row = [at(i, 0, -0.03)];
    for (let j = 0; j <= nu; j++) row.push(at(i, j, off + swell * Math.sin((Math.PI * j) / nu) * Math.sin(Math.PI * Math.min(1, 0.15 + (0.85 * i) / nz))));
    row.push(at(i, nu, -0.03));
    rows.push(row);
    row.forEach((p, j) => uvs.push(j * 0.2, p[2]));
  }
  rows.push(rows[nz].map((_, j) => at(nz, Math.min(nu, Math.max(0, j - 1)), -0.03))); // its lip, down to the skin
  rows[nz + 1].forEach((p) => uvs.push(0, p[2]));
  rows.unshift(rows[0].map((_, j) => at(0, Math.min(nu, Math.max(0, j - 1)), -0.03)));
  uvs.unshift(...rows[0].flatMap((p) => [0, p[2]]));
  return mesh(rows, uvs, [], true);
}

/** A wing through `keys` ([x, y, lead z, trail z, thickness], x rising outward): flat faces and a sharp leading edge. */
function wing(keys) {
  const section = [[0, 0], [0.12, 0.55], [0.34, 1], [0.7, 0.8], [1, 0.12], [1, -0.12], [0.7, -0.6], [0.34, -0.8], [0.12, -0.5], [0, 0]];
  const rows = keys.map(([x, y, lead, trail, thick]) => section.map(([c, t]) => [x, y + (t * thick) / 2, lead + (trail - lead) * c]));
  const uvs = rows.flatMap((row) => row.map(([x, , z]) => [x * 0.9, z]).flat());
  return mesh(rows, uvs, [[0, true], [rows.length - 1, false]]);
}
/** A point on that wing's upper face: `x` out, `c` of the way back along it. */
function onWing(keys, x, c, off = 0.03) {
  const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((k) => k[0] >= x) - 1)), t = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const [y, lead, trail, thick] = [1, 2, 3, 4].map((k) => keys[i][k] + (keys[i + 1][k] - keys[i][k]) * t);
  const up = c < 0.12 ? 0.55 * (c / 0.12) : c < 0.34 ? 0.55 + 0.45 * ((c - 0.12) / 0.22) : c < 0.7 ? 1 - 0.2 * ((c - 0.34) / 0.36) : 0.8 - 0.68 * ((c - 0.7) / 0.3);
  return [x, y + (up * thick) / 2 + off, lead + (trail - lead) * c];
}

/** A skin laid over a wing's upper face from x0 to x1, its front and back edges `front(t)` and `back(t)` of the way back along it. */
function layer(keys, [x0, x1], front, back, swell = 0.13, off = 0.05) {
  const nx = 26, nc = 14, rows = [], uvs = [];
  for (let i = 0; i <= nx; i++) {
    const t = i / nx, x = x0 + (x1 - x0) * t, f = front(t), b = back(t), row = [];
    for (let j = 0; j <= nc + 2; j++) { const c = f + ((b - f) * Math.min(nc, Math.max(0, j - 1))) / nc; row.push(onWing(keys, x, c, j === 0 || j === nc + 2 ? -0.02 : off + swell * (1 - t) * Math.sin((Math.PI * (j - 1)) / nc))); }
    rows.push(row);
    row.forEach((p) => uvs.push(p[0], p[2]));
  }
  const g = mesh(rows, uvs), up = g.attributes.normal;
  let sum = 0;
  for (let i = 0; i < up.count; i++) sum += up.getY(i);
  return sum < 0 ? flipped(g) : g;
}
/** `g` with its triangles wound the other way. */
function flipped(g) {
  for (const { array, itemSize } of Object.values(g.attributes)) for (let t = 0; t < array.length; t += itemSize * 3) for (let k = 0; k < itemSize; k++) [array[t + itemSize + k], array[t + 2 * itemSize + k]] = [array[t + 2 * itemSize + k], array[t + itemSize + k]];
  const n = g.attributes.normal.array;
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return g;
}
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/** A seam of light through `points`, `wide` across at its start and `end` of that at its end, as a vein thins. */
const seam = (points, wide = 0.05, end = 0.35) => {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = points.length * 6, g = new THREE.TubeGeometry(line, n, wide * 0.72, 5);
  const p = g.attributes.position, c = new THREE.Vector3();
  for (let k = 0; k <= n; k++) {
    line.getPointAt(k / n, c);
    const thin = 1 - (1 - end) * (k / n);
    for (let q = 0; q <= 5; q++) { const at = k * 6 + q; p.setXYZ(at, c.x + (p.getX(at) - c.x) * thin, c.y + (p.getY(at) - c.y) * thin, c.z + (p.getZ(at) - c.z) * thin); }
  }
  return g.toNonIndexed();
};
const turned = (g, rot, pos) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
const mirrored = (g) => {
  const m = g.clone();
  m.scale(-1, 1, 1);
  for (const { array, itemSize } of Object.values(m.attributes)) for (let t = 0; t < array.length; t += itemSize * 3) for (let k = 0; k < itemSize; k++) { const a = t + itemSize + k, b = a + itemSize; [array[a], array[b]] = [array[b], array[a]]; }
  return m;
};

/** `g` marked as moving part `name`, turning about `axis` at `at` (or, `slide`, moving along it); unmarked, it stays. */
function hinged(g, move, left = false) {
  const n = g.attributes.position.count, id = new Float32Array(n), at = new Float32Array(n * 3), axis = new Float32Array(n * 3), slide = new Float32Array(n);
  id.fill(move ? (left ? across(move.name) : MOVES[move.name]) : -1);
  if (move) for (let i = 0; i < n; i++) {
    at.set([left ? -move.at[0] : move.at[0], move.at[1], move.at[2]], i * 3);
    const [x, y, z] = move.axis; // a turn's axis mirrors the other way about from a slide's
    axis.set(left ? (move.slide ? [-x, y, z] : [x, -y, -z]) : [x, y, z], i * 3);
    slide[i] = move.slide ? 1 : 0;
  }
  g.setAttribute('aMove', new THREE.BufferAttribute(id, 1));
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 3));
  g.setAttribute('aAxis', new THREE.BufferAttribute(axis, 3));
  g.setAttribute('aSlide', new THREE.BufferAttribute(slide, 1));
  return g;
}

/** The ship as it is put together: its pieces by material, each with the part it moves with. */
function kit() {
  const by = {}, engines = [];
  const add = (material, geometry, both = false, move = null) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    (by[material] ??= []).push(hinged(g, move));
    if (both) by[material].push(hinged(mirrored(g), move, true));
  };
  /**
   * An engine: a housing that swells and narrows, a lip and a dark mouth at its front, the fire set back inside it, and
   * a nozzle of hinged plates that stand open or closed round it.
   */
  const engine = ([x, y, z], r, length, flat) => {
    const f = z - length;
    const can = hull([[f, r * 0.84, r * 0.84 * flat, r * 0.84 * flat, x, y], [f + length * 0.12, r * 0.98, r * 0.98 * flat, r * 0.98 * flat, x, y], [f + length * 0.5, r * 1.06, r * 1.06 * flat, r * 1.06 * flat, x, y], [z, r * 0.9, r * 0.9 * flat, r * 0.9 * flat, x, y]], 'round');
    add('body', can.geometry, true);
    const ring = (at, wide, thick, m) => add(m, new THREE.TorusGeometry(wide, thick, 8, 28).scale(1, flat, 1).translate(x, y, at), true);
    ring(f + 0.03, r * 0.8, r * 0.09, 'accent');
    add('dark', new THREE.CylinderGeometry(r * 0.76, r * 0.3, r * 0.5, 24).rotateX(-Math.PI / 2).scale(1, flat, 1).translate(x, y, f + r * 0.2), true);
    ring(z + r * 0.02, r * 0.93, r * 0.07, 'accent');
    const plates = 14, long = r * 0.86, step = (Math.PI * 2) / plates;
    for (let k = 0; k < plates; k++) { // each hinged on the housing's end, a hair wider than its share so none gapes when they open
      const a = k * step, at = [x + Math.sin(a) * r * 0.9, y + Math.cos(a) * r * 0.9 * flat, z + r * 0.05], axis = [-Math.cos(a), Math.sin(a), 0], w = r * 0.225;
      const leaf = (m, thick, off) => {
        const g = new THREE.BoxGeometry(w * 2, thick, long).translate(0, off, long / 2), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getZ(i) > long / 2) p.setX(i, p.getX(i) * 0.8);
        g.computeVertexNormals();
        add(m, g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-a)).translate(...at), true, { name: 'nozzle', at, axis });
      };
      leaf(k % 2 ? 'dark' : 'accent', r * 0.05, k % 2 ? 0 : r * 0.02);
      leaf('inner', r * 0.02, -r * 0.05);
    }
    add('core', new THREE.CircleGeometry(r * 0.72, 28).scale(1, flat, 1).translate(x, y, z + r * 0.12), true);
    for (const s of [1, -1]) engines.push([s * x, y, z + r * 0.35, r * 0.3]);
    return can;
  };
  /** A gun at `[x, y]`, its barrel from `z` forward: a tube, its muzzle and three rings, all sliding back as `name`; `muzzles` gains its end. */
  const muzzles = [];
  const gun = ([x, y, z], long, r, name) => {
    const move = name && { name, at: [0, 0, 0], axis: [0, 0, 1], slide: true };
    const tube = (from, to, wide, m = 'gun') => add(m, new THREE.CylinderGeometry(wide, wide, to - from, 16).rotateX(Math.PI / 2).translate(x, y, z - (from + to) / 2), true, move);
    tube(-0.7, long, r * 0.62);
    tube(long * 0.86, long + 0.06, r);
    for (const k of [0.16, 0.3, 0.44]) tube(long * k, long * k + 0.09, r * 0.95);
    if (name) for (const s of [1, -1]) muzzles.push([s * x, y, z - long - 0.1]);
  };
  return { by, engines, muzzles, add, engine, gun };
}

/** Grown skin over wing `keys` from x0 to x1, light along its back edge. */
function grow(k, keys, [x0, x1], front, back) {
  k.add('grown', layer(keys, [x0, x1], front, back), true);
  k.add('light', seam([0, 0.15, 0.3, 0.45, 0.6, 0.8, 1].map((t) => onWing(keys, mix(x0, x1, t), back(t), 0.05)), 0.075, 0.5), true);
}

/** The ship: swept wings with a break in them, two great engines set through the wing, two tails. */
function heavy() {
  const k = kit();
  const body = hull([[-7.0, 0.07, 0.06, 0.06, 0, -0.1], [-6.0, 0.34, 0.26, 0.22, 0, -0.06], [-4.0, 0.72, 0.6, 0.44, 0, 0], [-1.4, 1.0, 0.86, 0.56, 0, 0], [1.4, 1.14, 0.78, 0.6, 0, 0], [3.8, 1.02, 0.62, 0.5, 0, 0], [5.3, 0.84, 0.46, 0.4, 0, 0]]);
  k.add('body', body.geometry);
  const w = [[0.6, -0.06, -4.2, 4.6, 0.5], [1.7, -0.08, -1.9, 4.6, 0.6], [4.3, -0.1, 0.0, 4.6, 0.54], [4.6, -0.1, 0.1, 4.6, 0.5], [7.3, -0.1, 3.0, 5.0, 0.26]];
  k.add('body', wing(w), true);
  // The tail, drawn in to a wedge.
  k.add('accent', hull([[5.25, 0.8, 0.43, 0.38, 0, 0], [5.9, 0.6, 0.2, 0.18, 0, 0], [6.3, 0.46, 0.06, 0.06, 0, 0]]).geometry);
  // The canopy, framed.
  const canopy = hull([[-4.7, 0.1, 0.04, 0.2, 0, 0.42], [-3.8, 0.36, 0.42, 0.2, 0, 0.5], [-2.6, 0.42, 0.52, 0.2, 0, 0.62], [-1.0, 0.24, 0.3, 0.2, 0, 0.74]], 'round');
  k.add('glass', canopy.geometry);
  for (const z of [-3.9, -2.7]) k.add('dark', tile(canopy, [z, z + 0.09], [-0.27, 0.27], 0.03, 0.03));
  k.add('dark', seam([-4.6, -3.8, -2.6, -1.2].map((z) => canopy.point(z, 0, 0.01)), 0.07));
  // The spine behind it: plates lapped to the tail, light at each lip and more of it under them, shown as they lift.
  for (const [i, z] of [-1.1, 0.5, 2.1].entries()) {
    const at = body.point(z, 0, 0), move = { name: `spine${i}`, at: [0, at[1], z], axis: [-1, 0, 0] };
    k.add(i === 1 ? 'accent' : 'body', tile(body, [z, z + 1.75], [-0.12, 0.12], 0.05, 0.19), false, move);
    k.add('light', seam([0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((t) => body.point(z + 1.79, -0.12 + 0.24 * t, 0.11)), 0.06, 1), false, move);
    k.add('under', tile(body, [z + 0.9, z + 1.72], [-0.1, 0.1], 0.015, 0.02));
  }
  // Engines through the wing, their mouths ahead of its edge.
  const can = k.engine([2.55, 0.02, 5.0], 0.88, 6.2, 0.86);
  k.add('grown', tile(can, [-0.2, 4.6], [(t) => mix(-0.03, -0.24, ease(t)), (t) => mix(0.03, 0.12, ease(t))], 0.04, 0.08, 0.12), true);
  k.add('light', seam([-0.7, 0.8, 2.4, 4.7].map((z) => can.point(z, 0.03, 0.02)), 0.05), true);
  const fin = { name: 'finR', at: [2.75, 0.62, 4.1], axis: [Math.cos(1.2), Math.sin(1.2), 0] };
  k.add('body', turned(wing([[0, 0, 0, 2.3, 0.2], [2.1, 0, 1.8, 2.9, 0.08]]), [0, 0, 1.2], [2.75, 0.62, 2.7]), true, fin);
  k.add('accent', turned(wing([[1.62, 0, 1.4, 2.82, 0.125], [2.12, 0, 1.82, 2.95, 0.1]]), [0, 0, 1.2], [2.75, 0.62, 2.7]), true, fin);
  // Seams that run out along the wing's joints from the root.
  grow(k, w, [0.95, 1.85], (t) => mix(0.16, 0.2, t), (t) => mix(0.8, 0.62, ease(t)));
  grow(k, w, [3.3, 6.6], (t) => mix(0.14, 0.3, ease(t)), (t) => mix(0.7, 0.42, ease(Math.min(1, t * 1.25))));
  // The flaps, along the wing's back edge from the engine to the tip: two leaves each, that turn as one or split to brake.
  const near = [3.62, -0.1, 4.62], far = [6.95, -0.1, 4.95], hinge = { at: near, axis: new THREE.Vector3(near[0] - far[0], 0, near[2] - far[2]).normalize().toArray() };
  for (const [name, s] of [['flapTopR', 1], ['flapLowR', -1]]) {
    const leaf = new THREE.BufferGeometry(), edge = (p, back, y) => [p[0], p[1] + y * s, p[2] + back];
    const [a, b, c, d] = [edge(near, 0, 0.1), edge(far, 0, 0.08), edge(far, 0.85, 0.025), edge(near, 1.1, 0.03)], [e, f, g, h] = [edge(near, 0, 0.004), edge(far, 0, 0.004), edge(far, 0.85, 0.004), edge(near, 1.1, 0.004)];
    const faces = [[a, d, c, b], [e, f, g, h], [d, h, g, c], [a, e, h, d], [b, c, g, f]].flatMap(([p, q, u, v]) => (s > 0 ? [p, q, u, p, u, v] : [p, u, q, p, v, u]));
    leaf.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3));
    leaf.setAttribute('uv', new THREE.Float32BufferAttribute(faces.flatMap((p) => [p[0] * 0.9, p[2]]), 2));
    leaf.computeVertexNormals();
    k.add('accent', leaf, true, { name, ...hinge });
  }
  k.add('under', new THREE.CylinderGeometry(0.05, 0.05, Math.hypot(far[0] - near[0], far[2] - near[2]), 8).rotateZ(Math.PI / 2).rotateY(-Math.atan2(far[2] - near[2], far[0] - near[0])).translate((near[0] + far[0]) / 2, -0.1, (near[2] + far[2]) / 2 + 0.12), true); // lit inside, seen when they split
  // The scales: six plates a side, lapped in a row ahead of the flaps, that lift, and stand open over a wound until it closes.
  for (let i = 0; i < 6; i++) {
    const x0 = 3.55 + i * 0.56, x1 = x0 + 0.56, chord = (x, z) => { const f = onWing(w, x, 0)[2]; return (z - f) / (onWing(w, x, 1)[2] - f); };
    const front = (t) => chord(mix(x0, x1, t), 3.5 + i * 0.05), rear = (t) => chord(mix(x0, x1, t), 4.5 + i * 0.05), lift = i % 2 ? 0.12 : 0.08;
    const from = onWing(w, x0, front(0), 0.04), to = onWing(w, x1, front(1), 0.04), lap = i % 2 ? 0.05 : 0;
    const move = { name: `scale${i}R`, at: from, axis: new THREE.Vector3(from[0] - to[0], from[1] - to[1], from[2] - to[2]).normalize().toArray() };
    k.add('body', layer(w, [x0 - lap, x1 + lap], front, rear, 0.04, lift), true, move);
    k.add('light', seam([0.04, 0.33, 0.66, 0.96].map((t) => onWing(w, mix(x0, x1, t), rear(t), lift + 0.01)), 0.055, 1), true, move);
    k.add('scorch', layer(w, [x0 + 0.03, x1 - 0.03], (t) => front(t) + 0.03, (t) => rear(t) - 0.03, 0, 0.03), true);
  }
  // The guns: two long ones set into each wing, in housings that swell out of its leading edge, and a pair in the chin.
  for (const [x, z, name] of [[4.35, 0.0, 'gunInR'], [5.6, 1.2, 'gunOutR']]) {
    const tail = 3.4 - z, pod = hull([[z - 1.5, 0.2, 0.2, 0.2, x, -0.1], [z - 1.2, 0.27, 0.27, 0.27, x, -0.1], [z + 0.2 * tail, 0.36, 0.42, 0.42, x, -0.1], [z + 0.65 * tail, 0.29, 0.34, 0.36, x, -0.1], [3.4, 0.08, 0.08, 0.12, x, -0.1]], 'round');
    k.add('body', pod.geometry, true);
    k.add('accent', tile(pod, [z - 1.48, z - 0.95], [0, 1], 0.03, 0.04), true); // the collar the barrel runs through
    // The vent on its back, that snaps open as the gun fires: what you see of it from behind.
    const top = z + 0.2 * tail - 0.35, end = top + 1.0, vent = { name: name.replace('gun', 'vent'), at: pod.point(top, 0), axis: [-1, 0, 0] };
    k.add('accent', tile(pod, [top, end], [-0.13, 0.13], 0.03, 0.06), true, vent);
    k.add('light', seam([-0.12, -0.06, 0, 0.06, 0.12].map((u) => pod.point(end, u, 0.05)), 0.05, 1), true, vent);
    k.gun([x, -0.1, z - 1.3], 1.5, 0.17, name);
  }
  k.gun([0.36, -0.42, -4.7], 1.0, 0.1, null);
  // The wingtips: a rail, the wake's slot at its end.
  const rail = hull([[1.6, 0.08, 0.08, 0.08, 7.4, -0.1], [2.8, 0.28, 0.26, 0.26, 7.4, -0.1], [4.8, 0.3, 0.28, 0.28, 7.4, -0.1], [6.0, 0.22, 0.2, 0.2, 7.4, -0.1]], 'slab');
  k.add('accent', tile(rail, [3.0, 3.9], [-0.34, 0.34], 0.03, 0.06), true);
  k.add('body', rail.geometry, true);
  k.add('fire', new THREE.PlaneGeometry(0.32, 0.22).translate(7.4, -0.1, 6.02), true);
  return { ...k, tip: [7.4, -0.1, 5.95] };
}

/** The painted skin: clean plates split again and again, a hair apart in tone, with thin joints and a few hatches. */
function skin() {
  const size = 1024, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), r = createRng(11);
  const cut = (l, t, w, h, depth) => {
    if (depth > 0 && (w > 190 || h > 190)) {
      const k = r.range(0.35, 0.65), down = h > w * r.range(0.8, 2.2);
      if (down) { cut(l, t, w, h * k, depth - 1); cut(l, t + h * k, w, h * (1 - k), depth - 1); } else { cut(l, t, w * k, h, depth - 1); cut(l + w * k, t, w * (1 - k), h, depth - 1); }
      return;
    }
    const tone = Math.round(r.range(238, 251));
    x.fillStyle = `rgb(${tone},${tone},${tone})`;
    x.fillRect(l, t, w, h);
    x.strokeStyle = 'rgba(52,58,68,0.4)';
    x.lineWidth = 2;
    x.strokeRect(l, t, w, h);
    if (w > 90 && h > 90 && r.chance(0.3)) { x.strokeStyle = 'rgba(52,58,68,0.28)'; x.strokeRect(l + w * 0.3, t + h * 0.35, Math.min(70, w * 0.4), Math.min(46, h * 0.3)); }
  };
  cut(0, 0, size, size, 7);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.14, 0.14);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The grown skin: smooth, with fine fibres that run and part along it like grain. White on black: what of it glows. */
function fibres() {
  const w = 512, h = 1024, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d'), r = createRng(23);
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  x.lineCap = 'round';
  for (let i = 0; i < 44; i++) {
    let at = r.range(0, w), y = r.range(-200, h), lean = 0;
    const long = r.int(8, 22), bright = r.range(0.15, 0.6);
    for (let k = 0; k < long; k++) {
      lean = Math.max(-1, Math.min(1, lean + r.range(-0.5, 0.5)));
      const to = at + lean * 11, down = y + 26;
      x.strokeStyle = `rgba(255,255,255,${bright * Math.sin((Math.PI * (k + 0.5)) / long)})`;
      x.lineWidth = 2.4;
      for (const dx of [-w, 0, w]) { x.beginPath(); x.moveTo(at + dx, y); x.lineTo(to + dx, down); x.stroke(); }
      at = to; y = down;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.34, 0.17);
  t.anisotropy = 8;
  return t;
}

/** An engine's fire: white at its heart, falling off to its rim. */
function embers() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, tone] of [[0, 255], [0.35, 205], [0.75, 95], [1, 40]]) g.addColorStop(at, `rgb(${tone},${tone},${tone})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export const SHIP = heavy();
let map = null, grain = null, ember = null;

const HEAD = `attribute float aMove, aSlide; attribute vec3 aAt, aAxis; uniform vec2 uMove[${NAMES.length}]; varying float vLit;
  vec3 turnedBy(vec3 v, float a) { return v * cos(a) + cross(aAxis, v) * sin(a) + aAxis * dot(aAxis, v) * (1.0 - cos(a)); }`;
/** `m`, its vertices posed by `pose`: each moving part's angle (or slide), and how much brighter its light burns. */
function posed(m, pose) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uMove = pose;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (aMove > -0.5 && aSlide < 0.5) objectNormal = turnedBy(objectNormal, uMove[int(aMove + 0.5)].x);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLit = 1.0;
        if (aMove > -0.5) { vec2 by = uMove[int(aMove + 0.5)]; vLit += by.y; transformed = aSlide > 0.5 ? transformed + aAxis * by.x : aAt + turnedBy(transformed - aAt, by.x); }`);
    if (m.name === 'light') shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vLit;');
  };
  m.customProgramCacheKey = () => `posed-${m.name}`;
  return m;
}

/** The ship's meshes in `paint` ({ body, accent, grown, light }), without its flames (the game's own); `userData.pose` holds each part's [angle, light]. */
export function hullGroup(paint) {
  map ??= skin();
  grain ??= fibres();
  ember ??= embers();
  const lit = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
  const materials = {
    body: new THREE.MeshStandardMaterial({ color: paint.body, map, roughness: 0.42, metalness: 0.18 }),
    accent: new THREE.MeshStandardMaterial({ color: paint.accent, map, roughness: 0.4, metalness: 0.22 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2f37, roughness: 0.5, metalness: 0.45 }),
    gun: new THREE.MeshStandardMaterial({ color: 0x5d6673, roughness: 0.42, metalness: 0.5 }),
    scorch: new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 1, emissive: 0xff5a1c, emissiveMap: grain, emissiveIntensity: 1.6 }),
    under: lit(paint.light, 1.0),
    inner: new THREE.MeshBasicMaterial({ color: new THREE.Color(paint.light).multiplyScalar(0.3) }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.06, metalness: 0.5 }),
    grown: new THREE.MeshStandardMaterial({ color: paint.grown, roughness: 0.28, metalness: 0.2, emissive: paint.light, emissiveMap: grain, emissiveIntensity: 0.55 }),
    light: lit(paint.light, 1.25), fire: lit(paint.light, 1.15),
    core: new THREE.MeshBasicMaterial({ color: new THREE.Color(paint.light).multiplyScalar(0.95), map: ember, toneMapped: false }),
  };
  const group = new THREE.Group(), pose = { value: NAMES.map(() => new THREE.Vector2()) };
  for (const [name, m] of Object.entries(materials)) { m.name = name; posed(m, pose); }
  for (const [key, list] of Object.entries(SHIP.by)) {
    const flat = list.map((g) => { const h = g.clone(); for (const a of Object.keys(h.attributes)) if (!['position', 'normal', 'uv', 'aMove', 'aAt', 'aAxis', 'aSlide'].includes(a)) h.deleteAttribute(a); return h; });
    const m = new THREE.Mesh(mergeGeometries(flat), materials[key]);
    m.name = key;
    m.frustumCulled = false; // its parts move outside its bounds
    group.add(m);
  }
  group.userData = { pose: pose.value, core: materials.core, under: materials.under };
  return group;
}
