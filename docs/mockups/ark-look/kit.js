// The kit the Hive-ark is built with: hulls drawn through stations along their length with hard edges where they
// are folded (as the Starwake's are), an old warship's skin of flat plates over its frames, some gone, grown plates that
// lap over one another like a carapace, curved beams, cables and seams of light. Everything is painted by vertex, so a
// whole ship is one mesh; nothing here is an even random texture: every piece is placed.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, painted } from '../../../src/render/hivewreck.js';

export { hash, painted };
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v) => Math.min(1, Math.max(0, v));

/** Section outlines from the top round the right side to the bottom, [x, y] of the half width and half height. */
const SECTIONS = {
  slab: [[0, 1], [0.4, 1], [0.72, 1], [0.92, 0.8], [1, 0.52], [1, 0.1], [1, -0.32], [0.94, -0.68], [0.7, -1], [0.35, -1], [0, -1]],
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

const colour = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));
export const shade = (c, k) => colour(c).clone().multiplyScalar(k);
export const blend = (a, b, t) => colour(a).clone().lerp(colour(b), t);

/** A geometry of `rows` of points (each a list of [x, y, z]), painted by `paint(row, column)`; `flip` turns it over. */
export function grid(rows, paint, flip = false, crease = 0.45) {
  const n = rows[0].length, position = rows.flat(2), index = [], color = [];
  rows.forEach((row, i) => row.forEach((_, j) => { const c = paint(i, j); color.push(c.r, c.g, c.b); }));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + n;
    index.push(...(flip ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  const out = toCreasedNormals(g, crease);
  out.setIndex([...Array(out.attributes.position.count).keys()]);
  return out;
}

/**
 * A hull through `keys` ([z, half width, top, bottom, x, y], z rising from the nose). `point(z, u, off)`: on its skin,
 * `u` round it (0 the top, 0.25 its right flank, 0.5 its keel), `off` out from it. `normal(z, u)`. `skin(paint, off)`:
 * its geometry, `paint(z, u)` a colour.
 */
export function hull(keys, section, { steps = 40 } = {}) {
  const half = SECTIONS[section], ring = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  ring.push(ring[0]);
  const n = ring.length - 1, z0 = keys[0][0], z1 = keys[keys.length - 1][0];
  const at = (z) => { const [w, t, b, x = 0, y = 0] = curve(keys, z); return { w, t, b, x, y }; };
  const flat = (z, u) => {
    const { w, t, b, x, y } = at(z), k = (((u % 1) + 1) % 1) * n, i = Math.floor(k), f = k - i;
    const [ax, ay] = ring[i], [bx, by] = ring[i + 1], px = ax + (bx - ax) * f, py = ay + (by - ay) * f;
    const p = [x + px * w, y + py * (py > 0 ? t : b)];
    let nx = (by - ay) * (py > 0 ? t : b), ny = -(bx - ax) * w; // the edge's own normal, blended toward its corners
    const m = Math.hypot(nx, ny) || 1;
    nx = -nx / m; ny = -ny / m;
    return { p, n: [nx, ny] };
  };
  const point = (z, u, off = 0) => {
    const { p, n: way } = flat(z, u);
    return [p[0] + way[0] * off, p[1] + way[1] * off, z];
  };
  const normal = (z, u) => {
    const a = new THREE.Vector3(...point(z, u + 0.004)).sub(new THREE.Vector3(...point(z, u - 0.004)));
    const e = 2, b = new THREE.Vector3(...point(Math.min(z1, z + e), u)).sub(new THREE.Vector3(...point(Math.max(z0, z - e), u)));
    return a.cross(b).negate().normalize();
  };
  const skin = (paint, off = 0, caps = true) => {
    const rows = [], zs = Array.from({ length: steps + 1 }, (_, i) => z0 + ((z1 - z0) * i) / steps);
    for (const z of zs) rows.push(Array.from({ length: n + 1 }, (_, j) => point(z, j / n, off)));
    const out = [grid(rows, (i, j) => paint(zs[i], j / n), true)];
    if (caps) for (const [row, z, front] of [[rows[0], z0, true], [rows[steps], z1, false]]) {
      const mid = row.slice(0, -1).reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, z], [0, 0, z]);
      out.push(grid([row, row.map(() => mid)], (_, j) => shade(paint(z, j / n), 0.7), !front));
    }
    return out;
  };
  /** Its outline along the ship at `u`, for a seam or a cable: points every `step`. */
  const line = (from, to, u, off = 0, step = 20) => {
    const count = Math.max(2, Math.round(Math.abs(to - from) / step));
    return Array.from({ length: count + 1 }, (_, i) => { const z = mix(from, to, i / count); return point(z, typeof u === 'function' ? u(i / count) : u, off); });
  };
  return { point, normal, skin, line, at, z0, z1 };
}

/**
 * An old warship's skin on hull `h`: flat plates `long` by one of `strips` round it, each its own tone, over the dark
 * inside and its frames; `gone(z, u, seed)` true where a plate has been torn away. `paint(z, u, seed)` a plate's colour.
 */
export function oldSkin(h, { from = h.z0, to = h.z1, long = 22, strips = 26, gone = () => false, paint, inside, frame, deep = 6 }) {
  const count = Math.max(1, Math.round((to - from) / long)), step = (to - from) / count, out = [];
  out.push(...h.skin(() => colour(inside), -deep));
  const pos = [], col = [];
  const quad = (a, b, c, d, k) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(k.r, k.g, k.b); } };
  const plate = (za, zb, ua, ub, c, rise) => {
    const p = (z, u, off = rise) => h.point(Math.min(to, Math.max(from, z)), u, off), su = 0.0011, sz = 0.45;
    quad(p(za + sz, ua + su), p(zb - sz, ua + su), p(zb - sz, ub - su), p(za + sz, ub - su), c);
    const edge = shade(c, 0.5); // its lip toward the bow and aft: a plate has a thickness
    quad(p(zb - sz, ub - su), p(zb - sz, ua + su), p(zb - sz, ua + su, -2), p(zb - sz, ub - su, -2), edge);
    quad(p(za + sz, ua + su), p(za + sz, ub - su), p(za + sz, ub - su, -2), p(za + sz, ua + su, -2), edge);
  };
  for (let i = 0; i < count; i++) for (let j = 0; j < strips; j++) {
    const z = from + i * step, u = j / strips, du = 1 / strips, seed = i * 131 + j * 17;
    if (gone(z + step / 2, (u + du / 2) % 1, seed)) continue;
    const c = paint(z + step / 2, (u + du / 2) % 1, seed), rise = 0.4 + 0.9 * hash(seed, 5), cut = hash(seed, 21);
    if (cut < 0.22) { // two, end to end
      plate(z, z + step * 0.5, u, u + du, c, rise);
      plate(z + step * 0.5, z + step, u, u + du, shade(c, 0.86), rise * 0.7);
    } else if (cut < 0.4) { // two, side by side
      plate(z, z + step, u, u + du / 2, c, rise);
      plate(z, z + step, u + du / 2, u + du, shade(c, 0.9), rise * 1.3);
    } else plate(z, z + step, u, u + du, c, rise);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.setIndex([...Array(pos.length / 3).keys()]);
  out.push(g);
  if (frame) for (let i = 0; i <= count; i += 1) { // frames, seen where plates are gone
    const z = from + i * step;
    let bare = false;
    for (let j = 0; j < strips && !bare; j++) bare = gone(z - step / 2, (j + 0.5) / strips, (i - 1) * 131 + j * 17) || gone(z + step / 2, (j + 0.5) / strips, i * 131 + j * 17);
    if (bare) out.push(hoop(h, z, 3, 5, frame, -5));
  }
  return out;
}

/** Across a plate: how far out from its middle, and how high it stands there: a ridge down it, two flats, a bevel each side. */
const FLATS = [[-1, 0], [-0.86, 0.62], [0, 1], [0.86, 0.62], [1, 0]];
/** A band round hull `h` at `z`, `wide` along it and standing `tall` from `off` out of its skin. */
function hoop(h, z, wide, tall, color, off) {
  const rows = [[-wide / 2, off], [-wide / 2, off + tall], [wide / 2, off + tall], [wide / 2, off]].map(([dz, o]) => Array.from({ length: 41 }, (_, j) => h.point(z + dz, j / 40, o)));
  const c = colour(color);
  return grid(rows, (i) => (i === 0 || i === 3 ? shade(c, 0.55) : c), true, 0.3);
}

/**
 * One grown plate over hull `h`, its nose at `z` and its tail `long` aft, `wide` (a share of the way round) about `u`: it
 * lies close at its nose and stands `lift` off the skin at its tail, `swell` higher along its ridge, its after corners
 * cut; dark at its root, pale at its lip. Straight edges and flats: armour that grew, not a scale of a fish.
 */
export function scale(h, z, long, u, wide, { lift = 7, swell = 1.6, root, lip, blunt = 0.92, point = 0.03 }) {
  const rows = [], a = colour(root), b = colour(lip), tone = 0.72 + 0.42 * hash(z + u * 99, 3), steps = [0, 0.45, 0.93, 1];
  const width = (t) => (t <= 0.93 ? 1 : mix(1, blunt, (t - 0.93) / 0.07));
  const at = (t, v, off) => h.point(Math.min(h.z1, z + long * t * (1 - point * Math.abs(v))), u + (width(t) * wide * v) / 2, off);
  for (const t of steps) {
    const off = mix(0.4, lift, t);
    rows.push([at(t, -1, -1), ...FLATS.map(([v, k]) => at(t, v, off + swell * k * (0.35 + 0.65 * t))), at(t, 1, -1)]);
  }
  rows.push(rows[3].map((_, j) => at(1, [-1, ...FLATS.map(([v]) => v), 1][j], -1)));
  const edge = shade(root, 0.3);
  return grid(rows, (i, j) => {
    if (i > 3 || j === 0 || j === 6) return edge;
    return blend(a, b, clamp([0.22, 0.3, 0.38, 0.38][i] + (j === 1 || j === 5 || i === 3 ? 0.3 : 0))).multiplyScalar(tone);
  }, true, 0.12);
}

/** Rows of grown plates over `h` from `z0` to `z1`, `count` round `arc` ([from, to] of the way round), each row half a plate on. */
export function carapace(h, { z0, z1, rows, count, arc = [0, 1], keep = () => true, over = 1.5, grafts = 0.1, ...look }) {
  const long = (z1 - z0) / rows, [u0, u1] = arc, whole = u1 - u0 > 0.999, du = (u1 - u0) / count, out = [];
  for (let i = rows - 1; i >= 0; i--) for (let j = 0; j < count; j++) {
    const u = u0 + (j + (i % 2 && whole ? 1 : 0.5)) * du, z = z0 + i * long;
    if (!keep(z + long / 2, ((u % 1) + 1) % 1)) continue;
    const graft = hash(i * 7 + j, z0 + 11) < grafts; // here and there it laid a plate of the old ship's over itself
    out.push(scale(h, z, long * over * (0.94 + 0.12 * hash(i, j)), u, du * 0.97, graft ? { ...look, root: 0x4a4845, lip: 0x8f8b80 } : look));
  }
  return out;
}

/** A flat-sided beam through `points`, `wide(t)` across along `side` and `deep(t)` the other way, painted from `root` to `tip`. */
export function beam(points, wide, deep, root, tip = root, { side = [0, 0, 1], n = 14, ridge = 0.5 } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), across = new THREE.Vector3(...side), p = new THREE.Vector3(), t = new THREE.Vector3(), out = new THREE.Vector3(), rows = [];
  const get = (v, k) => (typeof v === 'function' ? v(k) : v);
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    line.getPointAt(k, p); line.getTangentAt(k, t);
    out.crossVectors(across, t).normalize();
    const w = get(wide, k) / 2, d = get(deep, k) / 2;
    rows.push([[-w, -d], [-w, d * ridge], [0, d], [w, d * ridge], [w, -d], [-w, -d]].map(([a, b]) => [p.x + across.x * a + out.x * b, p.y + across.y * a + out.y * b, p.z + across.z * a + out.z * b]));
  }
  const a = colour(root), b = colour(tip), g = [grid(rows, (i, j) => blend(a, b, i / n).multiplyScalar(j === 2 ? 1.18 : j === 0 || j >= 4 ? 0.7 : 0.95), false, 0.3)];
  for (const [row, flip] of [[rows[0], true], [rows[n], false]]) {
    const mid = row.slice(0, 5).reduce((s, q) => s.map((v, k) => v + q[k] / 5), [0, 0, 0]);
    g.push(grid([row, row.map(() => mid)], () => shade(flip ? a : b, 0.8), !flip));
  }
  return g;
}

/** A round cable through `points`, `from` to `to` across. */
export function cable(points, from, to, color, sides = 6, per = 4) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = points.length * per, g = new THREE.TubeGeometry(line, n, 1, sides), p = g.attributes.position, c = new THREE.Vector3();
  for (let k = 0; k <= n; k++) {
    line.getPointAt(k / n, c);
    const r = mix(from, to, k / n) / 2;
    for (let q = 0; q <= sides; q++) { const i = k * (sides + 1) + q; p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); }
  }
  return painted(g, colour(color));
}

/** A box `size` at `at`, turned by `rot`. */
export function box(size, at, color, rot = null) {
  const g = new THREE.BoxGeometry(...size);
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  return painted(g.translate(...at), colour(color));
}

/** A drum standing out along `normal` from `at`: `r0` across its foot to `r1`, `tall`. */
export function drum(at, normal, r0, r1, tall, color, sides = 12, open = false) {
  const g = new THREE.CylinderGeometry(r1, r0, tall, sides, 1, open).translate(0, tall / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...normal).normalize()));
  const flat = toCreasedNormals(g.translate(...at), 0.6);
  return painted(flat, colour(color));
}

/** A ring standing in the plane across `normal` at `at`: a flat-sided collar between `inner` and `outer`, `tall`, of `sides` faces. */
export function collar(at, normal, inner, outer, tall, color, sides = 8, turn = 0, inside = shade(color, 0.45)) {
  const rows = [[outer * 1.06, 0], [outer, tall], [inner * 1.05, tall], [inner, -tall * 0.6]].map(([r, h]) => Array.from({ length: sides + 1 }, (_, j) => { const a = turn + (j / sides) * Math.PI * 2; return [Math.cos(a) * r, h, Math.sin(a) * r]; }));
  const c = colour(color), g = grid(rows, (i) => (i === 3 ? colour(inside) : i === 0 ? shade(c, 0.6) : c), true, 0.2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...normal).normalize()));
  return g.translate(...at);
}
