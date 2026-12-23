// The three shapes offered for the Starwake (D, E and F), and the kit that builds them: a hull drawn through stations along
// its length with hard edges where it is folded, thick wings with a real section, engine housings with nozzles, plates that
// lie over the skin like tiles, and seams of light along the joints. Guns and small fittings are the game's own parts.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cannon, part } from '../../../src/gen/parts.js';
import { createRng } from '../../../src/core/rng.js';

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
function tile(h, [z0, z1], [u0, u1], rise = 0.03, lift = 0.14, slant = 0, swell = 0) {
  const nz = 14, nu = 14, rows = [], uvs = [];
  const edge = (u, i) => (typeof u === 'function' ? u(i / nz) : u);
  const at = (i, j, off) => { const from = edge(u0, i), u = from + ((edge(u1, i) - from) * j) / nu, lean = slant * Math.abs(((j / nu) * 2 - 1)); return h.point(z0 + ((z1 - z0) * i) / nz + lean, u, off); };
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

/** Wing `keys` drawn as a smooth curve from root to tip: an edge that bends as if it grew that way. */
const bent = (keys, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const x = keys[0][0] + ((keys[keys.length - 1][0] - keys[0][0]) * i) / n; return [x, ...curve(keys, x)]; });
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
  const m = g.clone().toNonIndexed();
  m.scale(-1, 1, 1);
  for (const { array, itemSize } of Object.values(m.attributes)) for (let t = 0; t < array.length; t += itemSize * 3) for (let k = 0; k < itemSize; k++) { const a = t + itemSize + k, b = a + itemSize; [array[a], array[b]] = [array[b], array[a]]; }
  return m;
};

/** Everything of one shape as it is put together, by material. */
function kit() {
  const by = {}, fittings = [], engines = [];
  const add = (material, geometry, both = false) => { (by[material] ??= []).push(geometry.index ? geometry.toNonIndexed() : geometry); if (both) by[material].push(mirrored(geometry)); };
  /**
   * An engine: a housing that swells and narrows, a lip and a dark mouth at its front if `mouth`, a ringed nozzle of dark
   * metal with the fire set back inside it.
   */
  const engine = ([x, y, z], r, length, { mouth = true, both = x > 0, material = 'body', flat = 1 } = {}) => {
    const f = z - length;
    const can = hull([[f, r * 0.84, r * 0.84 * flat, r * 0.84 * flat, x, y], [f + length * 0.12, r * 0.98, r * 0.98 * flat, r * 0.98 * flat, x, y], [f + length * 0.5, r * 1.06, r * 1.06 * flat, r * 1.06 * flat, x, y], [z, r * 0.9, r * 0.9 * flat, r * 0.9 * flat, x, y]], 'round');
    add(material, can.geometry, both);
    const ring = (at, wide, thick, m) => add(m, new THREE.TorusGeometry(wide, thick, 8, 28).scale(1, flat, 1).translate(x, y, at), both);
    if (mouth) {
      ring(f + 0.03, r * 0.8, r * 0.09, 'accent');
      add('dark', new THREE.CylinderGeometry(r * 0.76, r * 0.3, r * 0.5, 24).rotateX(-Math.PI / 2).scale(1, flat, 1).translate(x, y, f + r * 0.2), both);
    }
    add('dark', new THREE.CylinderGeometry(r * 0.74, r * 0.92, r * 0.7, 24, 1, true).rotateX(Math.PI / 2).scale(1, flat, 1).translate(x, y, z + r * 0.3), both);
    add('inner', new THREE.CylinderGeometry(r * 0.7, r * 0.88, r * 0.7, 24, 1, true).rotateX(Math.PI / 2).scale(1, flat, 1).translate(x, y, z + r * 0.3), both);
    ring(z + r * 0.02, r * 0.93, r * 0.07, 'accent');
    ring(z + r * 0.36, r * 0.84, r * 0.05, 'dark');
    ring(z + r * 0.64, r * 0.75, r * 0.05, 'dark');
    add('fire', new THREE.CircleGeometry(r * 0.68, 28).scale(1, flat, 1).translate(x, y, z + r * 0.18), both);
    for (const s of both ? [1, -1] : [1]) engines.push([s * x, y, z + r * 0.55, r * 0.3]);
    return can;
  };
  return { by, fittings, engines, add, engine };
}

/** Grown skin over wing `keys` from x0 to x1, light along its back edge, and a seam that runs on from it. */
function grow(k, keys, [x0, x1], front, back, branches = true) {
  const at = (t, c, off = 0.03) => onWing(keys, mix(x0, x1, t), c, off), steps = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1];
  k.add('grown', layer(keys, [x0, x1], front, back), true);
  k.add('light', seam(steps.map((t) => at(t, back(t), 0.05)), 0.075, 0.5), true);
  if (!branches) return;
  // One seam that leaves the skin and runs on straight along the panels' joint to the wing's end.
  k.add('light', seam([[0.3, 0], [0.42, 0.1], [0.56, 0.16], [0.76, 0.16], [1, 0.16]].map(([t, more]) => at(t, Math.min(0.94, back(t) + more))), 0.055, 0.6), true);
}

/** D: a long hull drawn out to a point, like a warship made small: the bridge far back, short wings, three engines. */
function lance() {
  const k = kit();
  const body = hull([[-8.6, 0.08, 0.06, 0.06, 0, -0.12], [-7.4, 0.3, 0.2, 0.2, 0, -0.1], [-4.6, 0.66, 0.46, 0.44, 0, -0.02], [-1.6, 0.98, 0.72, 0.6, 0, 0.02], [1.2, 1.36, 0.86, 0.7, 0, 0], [3.8, 1.42, 0.78, 0.66, 0, 0], [5.2, 1.2, 0.68, 0.6, 0, 0]]);
  k.add('body', body.geometry);
  // The keel: a second blade under the first, a lit slot between them.
  const keel = hull([[-6.6, 0.05, 0.05, 0.05, 0, -0.62], [-4.2, 0.26, 0.16, 0.3, 0, -0.78], [0, 0.46, 0.2, 0.42, 0, -0.98], [3.4, 0.5, 0.2, 0.36, 0, -0.96], [4.8, 0.3, 0.1, 0.16, 0, -0.86]]);
  k.add('accent', keel.geometry);
  k.add('light', seam([[0.2, -0.56, -5.2], [0.4, -0.68, -3], [0.6, -0.74, 0], [0.62, -0.74, 3]], 0.07), true);
  // The bridge, its glass, and the grown spine that runs from it to the engines.
  const bridge = hull([[-1.9, 0.12, 0.05, 0.3, 0, 0.72], [-1.1, 0.42, 0.42, 0.3, 0, 0.8], [0.2, 0.52, 0.56, 0.3, 0, 0.84], [2.2, 0.42, 0.5, 0.3, 0, 0.82], [4.9, 0.2, 0.22, 0.3, 0, 0.66]]);
  k.add('body', bridge.geometry);
  k.add('glass', tile(bridge, [-1.6, 0.1], [-0.2, 0.2], 0.05, 0.06));
  k.add('dark', tile(bridge, [0.08, 0.24], [-0.22, 0.22], 0.09, 0.09));
  k.add('dark', tile(bridge, [-0.74, -0.66], [-0.205, 0.205], 0.085, 0.085));
  k.add('light', seam([bridge.point(0.6, 0, 0.02), bridge.point(2.4, 0, 0.02), bridge.point(4.7, 0, 0.02)], 0.07));
  // The shoulders: three plates lapped over one another, light under each lip.
  for (const [i, z] of [-5.9, -4.5, -2.9].entries()) {
    for (const s of [0.13, 0.63]) k.add(i === 1 ? 'accent' : 'body', tile(body, [z, z + 1.75 + i * 0.35], [s, s + 0.24], 0.03, 0.13 + i * 0.02, -0.3));
    for (const u of [0.13, 0.63]) k.add('light', seam([0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((t) => body.point(z + 1.78 + i * 0.35 - 0.3 * Math.abs(t * 2 - 1), u + 0.24 * t, 0.08)), 0.045));
  }
  // The grown skin: it wells up from the spine, sweeps down the flanks and runs out over the wings' roots.
  k.add('grown', tile(body, [-2.6, 5.1], [(t) => mix(0.1, 0.03, ease(t)), (t) => mix(0.12, 0.235, ease(Math.min(1, t * 1.5)))], 0.04, 0.08, 0, 0.14), true);
  k.add('light', seam([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => body.point(mix(-2.6, 5.1, t), mix(0.12, 0.235, ease(Math.min(1, t * 1.5))), 0.08)), 0.08, 0.6), true);
  const w = bent([[0.9, -0.2, -2.4, 4.7, 0.42], [2.0, -0.28, 0.9, 5.0, 0.32], [4.5, -0.5, 3.1, 5.5, 0.18]]);
  k.add('body', wing(w), true);
  grow(k, w, [1.0, 4.2], (t) => mix(0.1, 0.42, ease(t)), (t) => mix(0.86, 0.5, ease(Math.min(1, t * 1.2))));
  // The wing pods: a gun ahead, and behind it the slot the wake runs from.
  const pod = hull([[1.0, 0.1, 0.1, 0.1, 4.6, -0.5], [2.2, 0.26, 0.24, 0.24, 4.6, -0.5], [4.4, 0.32, 0.28, 0.28, 4.6, -0.5], [6.2, 0.22, 0.16, 0.16, 4.6, -0.5]], 'slab');
  k.add('body', pod.geometry, true);
  k.add('accent', tile(pod, [2.6, 3.4], [-0.32, 0.32], 0.03, 0.05), true);
  k.add('fire', new THREE.PlaneGeometry(0.34, 0.16).translate(4.6, -0.5, 6.22), true);
  cannon(k.fittings, [4.6, -0.5, 0.6], 2.0, 0.11, { mirror: true });
  cannon(k.fittings, [1.62, -0.24, -1.2], 3.0, 0.15, { mirror: true });
  k.fittings.push(part('shroud', 'chamfer', [0.5, 0.42, 1.9], [1.62, -0.26, 0.4], { mirror: true, material: 'dark', taper: [0.6, 0.7] }));
  k.engine([0, 0, 5.3], 0.8, 1.5, { mouth: false });
  k.engine([1.72, -0.12, 5.2], 0.52, 3.2);
  // Two tail fins, swept, leaning out.
  for (const s of [1]) k.add('body', turned(wing([[0, 0, 0, 2.0, 0.16], [1.5, 0, 1.35, 2.35, 0.08]]), [0, 0, s * 1.15], [1.0, 0.55, 3.0]), true);
  return { ...k, tip: [4.6, -0.5, 6.1] };
}

/** E: a broad heavy fighter: swept wings with a break in them, two great engines set through the wing, two tails. */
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
  // The spine behind it: plates lapped to the tail, light at each lip.
  for (const [i, z] of [-1.1, 0.5, 2.1].entries()) {
    k.add(i === 1 ? 'accent' : 'body', tile(body, [z, z + 1.75], [-0.12, 0.12], 0.05, 0.19));
    k.add('light', seam([0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((t) => body.point(z + 1.79, -0.12 + 0.24 * t, 0.11)), 0.06, 1));
  }
  // Engines through the wing, their mouths ahead of its edge.
  const can = k.engine([2.55, 0.02, 5.0], 0.88, 6.2, { flat: 0.86 });
  k.add('grown', tile(can, [-0.2, 4.6], [(t) => mix(-0.03, -0.24, ease(t)), (t) => mix(0.03, 0.12, ease(t))], 0.04, 0.08, 0, 0.12), true);
  k.add('light', seam([-0.7, 0.8, 2.4, 4.7].map((z) => can.point(z, 0.03, 0.02)), 0.05), true);
  k.add('body', turned(wing([[0, 0, 0, 2.3, 0.2], [2.1, 0, 1.8, 2.9, 0.08]]), [0, 0, 1.2], [2.75, 0.62, 2.7]), true);
  k.add('accent', turned(wing([[1.62, 0, 1.4, 2.82, 0.125], [2.12, 0, 1.82, 2.95, 0.1]]), [0, 0, 1.2], [2.75, 0.62, 2.7]), true);
  // Seams that run out along the wing's joints from the root.
  grow(k, w, [0.95, 1.85], (t) => mix(0.16, 0.2, t), (t) => mix(0.8, 0.62, ease(t)), false);
  grow(k, w, [3.3, 6.6], (t) => mix(0.14, 0.3, ease(t)), (t) => mix(0.8, 0.5, ease(Math.min(1, t * 1.25))));
  // The guns: two long ones in housings under each wing, and a pair in the chin.
  for (const [x, z] of [[4.35, 0.1], [5.5, 1.3]]) {
    k.fittings.push(part('shroud', 'chamfer', [0.62, 0.56, 2.9], [x, -0.44, z + 1.3], { mirror: true, material: 'dark', taper: [0.55, 0.65] }));
    cannon(k.fittings, [x, -0.46, z - 0.9], 2.4, 0.15, { mirror: true });
  }
  cannon(k.fittings, [0.36, -0.42, -4.9], 1.6, 0.1, { mirror: true });
  // The wingtips: a rail, the wake's slot at its end.
  const rail = hull([[1.6, 0.08, 0.08, 0.08, 7.4, -0.1], [2.8, 0.28, 0.26, 0.26, 7.4, -0.1], [4.8, 0.3, 0.28, 0.28, 7.4, -0.1], [6.0, 0.22, 0.2, 0.2, 7.4, -0.1]], 'slab');
  k.add('accent', tile(rail, [3.0, 3.9], [-0.34, 0.34], 0.03, 0.06), true);
  k.add('body', rail.geometry, true);
  k.add('fire', new THREE.PlaneGeometry(0.32, 0.22).translate(7.4, -0.1, 6.02), true);
  return { ...k, tip: [7.4, -0.1, 5.95] };
}

/** F: two long hulls side by side, the bridge and the core held between them. */
function twin() {
  const k = kit(), X = 2.75;
  const side = hull([[-7.6, 0.07, 0.05, 0.05, X - 0.35, -0.1], [-6.2, 0.32, 0.26, 0.24, X - 0.28, -0.08], [-3.6, 0.66, 0.54, 0.5, X - 0.12, 0], [-0.4, 0.86, 0.74, 0.62, X, 0], [2.8, 0.92, 0.76, 0.66, X, 0], [5.0, 0.8, 0.7, 0.62, X, 0]]);
  k.add('body', side.geometry, true);
  for (const [i, z] of [-4.9, -3.3, -1.5].entries()) {
    k.add(i === 1 ? 'accent' : 'body', tile(side, [z, z + 1.95 + i * 0.25], [0.02, 0.23], 0.03, 0.14 + 0.015 * i, -0.25), true);
    k.add('light', seam([0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((t) => side.point(z + 1.97 + i * 0.25 - 0.25 * Math.abs(t * 2 - 1), 0.02 + 0.21 * t, 0.08)), 0.045), true);
  }
  for (const flank of [1, -1]) { // the grown skin, down both flanks of each hull to the wings that join it
    k.add('grown', tile(side, [0.2, 4.95], flank > 0 ? [(t) => mix(0.09, 0.02, ease(t)), (t) => mix(0.11, 0.235, ease(Math.min(1, t * 1.6)))] : [(t) => -mix(0.11, 0.235, ease(Math.min(1, t * 1.6))), (t) => -mix(0.09, 0.02, ease(t))], 0.04, 0.08, 0, 0.12), true);
  }
  k.add('light', seam([0, 0.25, 0.5, 0.75, 1].map((t) => side.point(mix(0.2, 4.95, t), 0, 0.07)), 0.07), true);
  // The wing that joins them, and the bridge on it.
  const join = bent([[0, 0.02, -1.5, 4.4, 0.7], [1.2, 0.02, -1.1, 4.3, 0.6], [2.4, 0, -2.6, 4.9, 0.6]]);
  k.add('body', wing(join), true);
  k.add('grown', layer(join, [0.7, 2.2], (t) => mix(0.24, 0.12, ease(t)), (t) => mix(0.56, 0.84, ease(t)), 0.06), true);
  for (const [c, d] of [[0.24, 0.12], [0.56, 0.84]]) k.add('light', seam([0, 0.33, 0.66, 1].map((t) => onWing(join, mix(0.7, 2.2, t), mix(c, d, ease(t)), 0.05)), 0.06, 1), true);
  const bridge = hull([[-4.4, 0.09, 0.06, 0.06, 0, 0.02], [-3.3, 0.5, 0.38, 0.32, 0, 0.06], [-1.4, 0.86, 0.72, 0.5, 0, 0.1], [0.8, 0.9, 0.7, 0.54, 0, 0.1], [3.0, 0.78, 0.6, 0.52, 0, 0.06], [5.0, 0.66, 0.56, 0.5, 0, 0.04]]);
  k.add('body', bridge.geometry);
  k.add('glass', tile(bridge, [-3.5, -1.0], [-0.18, 0.18], 0.05, 0.07));
  k.add('dark', tile(bridge, [-1.02, -0.84], [-0.195, 0.195], 0.1, 0.1));
  k.add('dark', tile(bridge, [-2.4, -2.31], [-0.185, 0.185], 0.085, 0.085));
  k.add('accent', tile(bridge, [-0.6, 1.0], [-0.13, 0.13], 0.04, 0.14));
  // The core, seen through one long slit along the bridge's back.
  k.add('fire', tile(bridge, [1.3, 4.5], [-0.032, 0.032], 0.05, 0.05));
  for (const u of [-0.075, 0.03]) k.add('accent', tile(bridge, [1.3, 4.5], [u, u + 0.045], 0.09, 0.09));
  k.engine([0, 0.06, 5.0], 0.6, 0.6, { mouth: false, material: 'dark' });
  // The outer wings, short and square, with their guns.
  const out = bent([[3.3, 0, -2.0, 4.4, 0.42], [4.2, -0.07, 0.7, 4.5, 0.34], [6.6, -0.28, 3.1, 5.2, 0.16]]);
  k.add('body', wing(out), true);
  grow(k, out, [3.45, 6.0], (t) => mix(0.1, 0.36, ease(t)), (t) => mix(0.86, 0.46, ease(Math.min(1, t * 1.2))));
  k.fittings.push(part('shroud', 'chamfer', [0.62, 0.56, 2.9], [4.6, -0.42, 1.6], { mirror: true, material: 'dark', taper: [0.55, 0.65] }));
  cannon(k.fittings, [4.6, -0.44, -0.7], 2.6, 0.15, { mirror: true });
  cannon(k.fittings, [1.62, -0.3, -2.7], 2.2, 0.12, { mirror: true });
  k.engine([X, 0, 5.0], 0.84, 1.4, { mouth: false });
  k.add('body', turned(wing([[0, 0, 0, 2.1, 0.18], [1.7, 0, 1.6, 2.6, 0.08]]), [0, 0, 1.42], [X + 0.12, 0.6, 2.6]), true);
  const rail = hull([[2.4, 0.07, 0.07, 0.07, 6.65, -0.28], [3.4, 0.18, 0.16, 0.16, 6.65, -0.28], [5.7, 0.16, 0.12, 0.12, 6.65, -0.28]], 'slab');
  k.add('body', rail.geometry, true);
  k.add('fire', new THREE.PlaneGeometry(0.26, 0.15).translate(6.65, -0.28, 5.72), true);
  return { ...k, tip: [6.65, -0.28, 5.65] };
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

export const SHAPES = { D: lance(), E: heavy(), F: twin() };
let map = null, grain = null;

/** The shape's meshes in `paint` ({ body, accent, grown, light }), without its guns and flames (the game's own parts). */
export function shapeGroup(name, paint) {
  map ??= skin();
  grain ??= fibres();
  const lit = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
  const materials = {
    body: new THREE.MeshStandardMaterial({ color: paint.body, map, roughness: 0.42, metalness: 0.18 }),
    accent: new THREE.MeshStandardMaterial({ color: paint.accent, map, roughness: 0.4, metalness: 0.22 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2f37, roughness: 0.5, metalness: 0.45 }),
    inner: new THREE.MeshBasicMaterial({ color: new THREE.Color(paint.light).multiplyScalar(0.3), side: THREE.BackSide }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.06, metalness: 0.5 }),
    grown: new THREE.MeshStandardMaterial({ color: paint.grown, roughness: 0.28, metalness: 0.2, emissive: paint.light, emissiveMap: grain, emissiveIntensity: 0.55 }),
    light: lit(paint.light, 1.25), fire: lit(paint.light, 1.15),
  };
  const group = new THREE.Group();
  for (const [key, list] of Object.entries(SHAPES[name].by)) {
    const flat = list.map((g) => { const h = g.clone(); for (const a of Object.keys(h.attributes)) if (!['position', 'normal', 'uv'].includes(a)) h.deleteAttribute(a); return h; });
    const m = new THREE.Mesh(mergeGeometries(flat), materials[key]);
    m.name = key;
    group.add(m);
  }
  return group;
}
