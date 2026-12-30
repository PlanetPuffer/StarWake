// The simple solids a compound hull is made of (see boss.js hullOf): a box, a cylinder (round its own z) and a ring
// (an annulus round its own z: a cylinder with a hole down its axis), and a hull (a convex block of flat faces, for a
// sloped ship: see gen/capitals/loft.js). Each sits at `center` in its host's frame,
// perhaps turned by `turn`; every point and segment here is in the host's frame. A cylinder is a ring with no hole.
// Pure: no state but scratch vectors.
import { Matrix4, Vector3 } from 'three';
import { segmentSphereHit } from './collision.js';
import { hypot2, hypot3 } from './hypot.js';

const AXES = ['x', 'y', 'z'];
const _p = new Vector3();
const _away = new Vector3(); // hullGapAt's: the way out
const _a = new Vector3();
const _b = new Vector3();
const _m = new Matrix4();

/**
 * A solid from its spec: `{ type: 'box', center, half: [hx, hy, hz] }`, `{ type: 'cylinder', center, radius, half }`
 * or `{ type: 'ring', center, inner, outer, half }` (`half` its half-length along its z), or `{ type: 'hull', center,
 * planes: [[nx, ny, nz, d]], corners: [[x, y, z]] }` about its centre (inside where n . p <= d), each with an optional `turn`
 * (a Quaternion, or null). It carries its `extent` (see solidExtent), so a point farther than that from its centre
 * is known to be outside it without measuring.
 */
export function makeSolid(spec) {
  const center = new Vector3(...spec.center), turn = spec.turn ?? null;
  const base = { type: spec.type, center, turn, inv: turn ? turn.clone().invert() : null };
  let s;
  if (spec.type === 'box') s = { ...base, half: new Vector3(...spec.half) };
  else if (spec.type === 'cylinder') s = { ...base, inner: 0, outer: spec.radius, half: spec.half };
  else if (spec.type === 'ring') s = { ...base, inner: spec.inner, outer: spec.outer, half: spec.half };
  else if (spec.type === 'hull') s = { ...base, planes: squared(spec), corners: spec.corners, edges: edgesOf(spec) };
  else throw new Error(`no solid of type ${spec.type}`);
  s.extent = solidExtent(s);
  return s;
}

/**
 * The faces of the hull `spec`, four numbers each, and one square across each axis at its furthest corner where it has none there
 * (one that lies further out touches nothing of it):
 * they cut nothing off it, but keep it, grown by a pad, within its bounds grown by as much, however sharp its corners.
 */
function squared({ planes, corners }) {
  const all = planes.map((p) => [...p]);
  for (let c = 0; c < 3; c++) for (const way of [1, -1]) {
    const most = Math.max(...corners.map((p) => p[c] * way));
    if (!planes.some((p) => p[c] * way > 1 - 1e-9 && p[3] <= most + 1e-9)) all.push([0, 1, 2].map((k) => (k === c ? way : 0)).concat(most));
  }
  return Float64Array.from(all.flat());
}

/** The edges of the hull `spec`, six numbers each (an end, and the way to the other): two corners on two faces both. */
function edgesOf({ planes, corners }) {
  const on = corners.map((p) => new Set(planes.flatMap(([a, b, c, d], i) => (Math.abs(a * p[0] + b * p[1] + c * p[2] - d) < 1e-4 ? [i] : [])))), out = [];
  corners.forEach((p, i) => corners.slice(i + 1).forEach((q, j) => {
    if ([...on[i]].filter((f) => on[i + 1 + j].has(f)).length > 1) out.push(...p, q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  }));
  return Float64Array.from(out);
}

/** How far a solid's farthest point is from its centre. */
export const solidExtent = (s) => (s.type === 'box' ? s.half.length() : s.type === 'hull' ? Math.max(...s.corners.map((p) => hypot3(...p))) : hypot2(s.outer, s.half));

/**
 * How far `o`, in its frame, is out of hull `s` (in it, how far from its nearest face, negative): off a face, or off an
 * edge. The face it is furthest out of is the only one it can be straight over, and it is no nearer than any face it is
 * out of: Infinity, the rest unmeasured, at the first that is `most` or farther. The way there from the nearest of it goes into `_away`.
 */
function hullGapAt(s, o, most) {
  const { planes, edges } = s;
  let face = 0, d = -Infinity;
  for (let i = 0; i < planes.length; i += 4) {
    const off = planes[i] * o.x + planes[i + 1] * o.y + planes[i + 2] * o.z - planes[i + 3];
    if (off <= d) continue;
    if (off >= most) return Infinity;
    face = i;
    d = off;
  }
  _away.fromArray(planes, face);
  if (d <= 0) return d;
  if (within(planes, o.x - planes[face] * d, o.y - planes[face + 1] * d, o.z - planes[face + 2] * d)) return d;
  let least = Infinity;
  for (let i = 0; i < edges.length; i += 6) {
    const x = o.x - edges[i], y = o.y - edges[i + 1], z = o.z - edges[i + 2], u = edges[i + 3], v = edges[i + 4], w = edges[i + 5];
    const t = Math.min(1, Math.max(0, (x * u + y * v + z * w) / (u * u + v * v + w * w)));
    const dx = x - t * u, dy = y - t * v, dz = z - t * w, far = dx * dx + dy * dy + dz * dz;
    if (far < least) {
      least = far;
      _away.set(dx, dy, dz);
    }
  }
  return Math.sqrt(least);
}

/** Whether a point is in (or on) the block of `planes`. */
function within(planes, x, y, z) {
  for (let i = 0; i < planes.length; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z > planes[i + 3] + 1e-6) return false;
  return true;
}

/** Host point `p` in the solid's own frame, from its centre and unturned (into `out`). */
function own(s, p, out) {
  out.copy(p).sub(s.center);
  return s.inv ? out.applyQuaternion(s.inv) : out;
}

/** How far host point `p` is outside the solid (negative inside); a hull's may be Infinity where it is `most` or farther. */
export const solidGap = (s, p, most = Infinity) => ownGap(s, own(s, p, _p), most);

/** solidGap of a point `o` already in the solid's own frame. */
function ownGap(s, o, most = Infinity) {
  if (s.type === 'box') {
    const qx = Math.abs(o.x) - s.half.x, qy = Math.abs(o.y) - s.half.y, qz = Math.abs(o.z) - s.half.z;
    return hypot3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
  }
  if (s.type === 'hull') return hullGapAt(s, o, most);
  // A round solid's distances past its outer face (or its hole's: a cylinder has none) and its caps.
  const rho = hypot2(o.x, o.y), r = s.inner > 0 ? Math.max(s.inner - rho, rho - s.outer) : rho - s.outer, z = Math.abs(o.z) - s.half;
  return hypot2(Math.max(r, 0), Math.max(z, 0)) + Math.min(Math.max(r, z), 0);
}

/**
 * How far host point `p` is outside the solid (negative inside), with the way out of it at `p`, in the host's frame,
 * into `normal`: straight away from the solid outside it, out through its nearest face inside it (a ring's hole is a
 * face, its inner one, pointing to its axis; a cylinder's axis is none). A hull `most` or farther from it may be
 * Infinity, `normal` untouched.
 */
export function solidOut(s, p, normal, most = Infinity) {
  const o = own(s, p, _a), gap = ownGap(s, o, most);
  if (gap === Infinity) return gap;
  if (s.type === 'box') {
    const h = s.half;
    if (gap > 0) {
      normal.set(Math.sign(o.x) * Math.max(Math.abs(o.x) - h.x, 0), Math.sign(o.y) * Math.max(Math.abs(o.y) - h.y, 0), Math.sign(o.z) * Math.max(Math.abs(o.z) - h.z, 0));
    } else {
      let axis = 'x';
      for (const k of AXES) if (Math.abs(o[k]) - h[k] > Math.abs(o[axis]) - h[axis]) axis = k;
      normal.set(0, 0, 0)[axis] = o[axis] < 0 ? -1 : 1;
    }
  } else if (s.type === 'hull') normal.copy(_away); // as ownGap left it
  else {
    const rho = hypot2(o.x, o.y);
    const radial = rho > 1e-9 ? _b.set(o.x / rho, o.y / rho, 0) : _b.set(1, 0, 0);
    const out = rho - s.outer, inn = s.inner > 0 ? s.inner - rho : -Infinity, cap = Math.abs(o.z) - s.half;
    const zSign = o.z < 0 ? -1 : 1;
    if (gap > 0) {
      const r = out > 0 ? out : inn > 0 ? -inn : 0;
      normal.copy(radial).multiplyScalar(r).setZ(zSign * Math.max(cap, 0));
    } else if (cap >= out && cap >= inn) normal.set(0, 0, zSign);
    else if (out >= inn) normal.copy(radial);
    else normal.copy(radial).negate();
  }
  if (s.turn) normal.applyQuaternion(s.turn);
  normal.normalize();
  return gap;
}

/** Where (0–1) the segment p0 → p1 first meets obstacle `o` (`{ pos, radius }`, with a `box` where that is its true shape: a loose plate) grown by `pad`, or null. */
export const obstacleHit = (p0, p1, o, pad) => (o.box ? solidEntry(o.box, p0, p1, pad) : segmentSphereHit(p0, p1, o.pos, o.radius + pad));

/** Where (0–1) the host segment a → b first enters the solid grown by `pad`, or null. */
export function solidEntry(s, a, b, pad) {
  const p = own(s, a, _a), q = own(s, b, _b);
  if (s.type === 'box') {
    const hx = s.half.x + pad, hy = s.half.y + pad, hz = s.half.z + pad;
    return slabs(p.x, p.y, p.z, q.x, q.y, q.z, -hx, -hy, -hz, hx, hy, hz);
  }
  if (s.type === 'hull') {
    const { planes } = s;
    let t0 = 0, t1 = 1;
    for (let i = 0; i < planes.length; i += 4) {
      const from = planes[i] * p.x + planes[i + 1] * p.y + planes[i + 2] * p.z - planes[i + 3] - pad;
      const along = planes[i] * (q.x - p.x) + planes[i + 1] * (q.y - p.y) + planes[i + 2] * (q.z - p.z);
      if (Math.abs(along) < 1e-12) {
        if (from > 0) return null;
      } else if (along < 0) t0 = Math.max(t0, -from / along);
      else t1 = Math.min(t1, -from / along);
      if (t0 > t1) return null;
    }
    return t0;
  }
  // Between its caps…
  let t0 = 0, t1 = 1;
  const dz = q.z - p.z, hz = s.half + pad;
  if (Math.abs(dz) < 1e-12) {
    if (Math.abs(p.z) > hz) return null;
  } else {
    const u = (-hz - p.z) / dz, v = (hz - p.z) / dz;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  // …inside its outer face (ρ² ≤ R²: a quadratic in t)…
  const dx = q.x - p.x, dy = q.y - p.y;
  const A = dx * dx + dy * dy, B = 2 * (p.x * dx + p.y * dy), C = p.x * p.x + p.y * p.y;
  const R = s.outer + pad, r = Math.max(0, s.inner - pad);
  if (A < 1e-12) { // along its axis: inside the face all the way, or never
    if (C > R * R) return null;
  } else {
    const disc = B * B - 4 * A * (C - R * R);
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    t0 = Math.max(t0, (-B - sq) / (2 * A));
    t1 = Math.min(t1, (-B + sq) / (2 * A));
    if (t0 > t1) return null;
  }
  // …and outside its hole.
  if (r > 0) {
    if (A < 1e-12) return C <= r * r ? null : t0;
    const disc = B * B - 4 * A * (C - r * r);
    if (disc < 0) return t0;
    const sq = Math.sqrt(disc), out = (-B + sq) / (2 * A);
    if (t0 > (-B - sq) / (2 * A) && t0 < out) t0 = out;
    if (t0 > t1) return null;
  }
  return t0;
}

/** Where (0–1) the segment from (px, py, pz) to (qx, qy, qz) first enters the box from (lx, ly, lz) to (hx, hy, hz), or null. */
function slabs(px, py, pz, qx, qy, qz, lx, ly, lz, hx, hy, hz) {
  let t0 = 0, t1 = 1;
  const dx = qx - px, dy = qy - py, dz = qz - pz;
  if (Math.abs(dx) < 1e-12) {
    if (px < lx || px > hx) return null;
  } else {
    const u = (lx - px) / dx, v = (hx - px) / dx;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  if (Math.abs(dy) < 1e-12) {
    if (py < ly || py > hy) return null;
  } else {
    const u = (ly - py) / dy, v = (hy - py) / dy;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  if (Math.abs(dz) < 1e-12) {
    if (pz < lz || pz > hz) return null;
  } else {
    const u = (lz - pz) / dz, v = (hz - pz) / dz;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  return t0;
}

/** Grow the host-frame box `min`–`max` to hold the solid. */
export function solidBounds(s, min, max) {
  if (s.type === 'hull') {
    for (const p of s.corners) {
      _p.fromArray(p);
      if (s.turn) _p.applyQuaternion(s.turn);
      _p.add(s.center);
      min.min(_p);
      max.max(_p);
    }
    return;
  }
  const hx = s.type === 'box' ? s.half.x : s.outer, hy = s.type === 'box' ? s.half.y : s.outer, hz = s.type === 'box' ? s.half.z : s.half;
  for (let i = 0; i < 8; i++) {
    _p.set(i & 1 ? hx : -hx, i & 2 ? hy : -hy, i & 4 ? hz : -hz);
    if (s.turn) _p.applyQuaternion(s.turn);
    _p.add(s.center);
    min.min(_p);
    max.max(_p);
  }
}

/**
 * How far along any host axis a solid grown by 1 in its own frame reaches past its unpadded bounds: 1 unturned, up to
 * √3 turned (the largest row of its turn's rotation, summed in absolute value). A segment's entry grown by `pad` lies
 * within the bounds grown by `pad` times this.
 */
export function solidSpread(s) {
  if (!s.turn) return 1;
  const e = _m.makeRotationFromQuaternion(s.turn).elements; // column-major
  let most = 1;
  for (let r = 0; r < 3; r++) most = Math.max(most, Math.abs(e[r]) + Math.abs(e[r + 4]) + Math.abs(e[r + 8]));
  return most;
}

/** Whether the host segment a → b comes within `pad` of the box `min`–`max`. */
export function boundsEntry(min, max, a, b, pad) {
  return slabs(a.x, a.y, a.z, b.x, b.y, b.z, min.x - pad, min.y - pad, min.z - pad, max.x + pad, max.y + pad, max.z + pad) !== null;
}

