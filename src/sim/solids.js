// The simple solids a compound hull is made of (see boss.js hullOf): a box, a cylinder (round its own z) and a ring
// (an annulus round its own z: a cylinder with a hole down its axis). Each sits at `center` in its host's frame,
// perhaps turned by `turn`; every point and segment here is in the host's frame. A cylinder is a ring with no hole.
// Pure: no state but scratch vectors.
import { Matrix4, Vector3 } from 'three';

const AXES = ['x', 'y', 'z'];
const _p = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _m = new Matrix4();

/**
 * A solid from its spec: `{ type: 'box', center, half: [hx, hy, hz] }`, `{ type: 'cylinder', center, radius, half }`
 * or `{ type: 'ring', center, inner, outer, half }` (`half` its half-length along its z), each with an optional `turn`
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
  else throw new Error(`no solid of type ${spec.type}`);
  s.extent = solidExtent(s);
  return s;
}

/** How far a solid's farthest point is from its centre. */
export const solidExtent = (s) => (s.type === 'box' ? s.half.length() : Math.hypot(s.outer, s.half));

/** Host point `p` in the solid's own frame, from its centre and unturned (into `out`). */
function own(s, p, out) {
  out.copy(p).sub(s.center);
  return s.inv ? out.applyQuaternion(s.inv) : out;
}

/** A round solid's (a ring's or cylinder's) distances past its outer face (`r`) and its caps (`z`), at own point `o`. */
function roundQ(s, o) {
  const rho = Math.hypot(o.x, o.y);
  return { rho, r: s.inner > 0 ? Math.max(s.inner - rho, rho - s.outer) : rho - s.outer, z: Math.abs(o.z) - s.half }; // a cylinder has no hole
}

/** How far host point `p` is outside the solid (negative inside). */
export function solidGap(s, p) {
  const o = own(s, p, _p);
  if (s.type === 'box') {
    const qx = Math.abs(o.x) - s.half.x, qy = Math.abs(o.y) - s.half.y, qz = Math.abs(o.z) - s.half.z;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
  }
  const q = roundQ(s, o);
  return Math.hypot(Math.max(q.r, 0), Math.max(q.z, 0)) + Math.min(Math.max(q.r, q.z), 0);
}

/**
 * How far host point `p` is outside the solid (negative inside), with the way out of it at `p`, in the host's frame,
 * into `normal`: straight away from the solid outside it, out through its nearest face inside it (a ring's hole is a
 * face, its inner one, pointing to its axis; a cylinder's axis is none).
 */
export function solidOut(s, p, normal) {
  const gap = solidGap(s, p);
  const o = own(s, p, _a);
  if (s.type === 'box') {
    const h = s.half;
    if (gap > 0) {
      normal.set(Math.sign(o.x) * Math.max(Math.abs(o.x) - h.x, 0), Math.sign(o.y) * Math.max(Math.abs(o.y) - h.y, 0), Math.sign(o.z) * Math.max(Math.abs(o.z) - h.z, 0));
    } else {
      let axis = 'x';
      for (const k of AXES) if (Math.abs(o[k]) - h[k] > Math.abs(o[axis]) - h[axis]) axis = k;
      normal.set(0, 0, 0)[axis] = o[axis] < 0 ? -1 : 1;
    }
  } else {
    const { rho } = roundQ(s, o);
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

/** Where (0–1) the host segment a → b first enters the solid grown by `pad`, or null. */
export function solidEntry(s, a, b, pad) {
  const p = own(s, a, _a), q = own(s, b, _b);
  if (s.type === 'box') return slabs(p, q, _c.copy(s.half).addScalar(pad).negate(), s.half.x + pad, s.half.y + pad, s.half.z + pad);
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
  const span = (rad) => {
    if (A < 1e-12) return C <= rad * rad ? [-Infinity, Infinity] : null;
    const disc = B * B - 4 * A * (C - rad * rad);
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    return [(-B - sq) / (2 * A), (-B + sq) / (2 * A)];
  };
  const outer = span(R);
  if (!outer) return null;
  t0 = Math.max(t0, outer[0]);
  t1 = Math.min(t1, outer[1]);
  if (t0 > t1) return null;
  // …and outside its hole.
  if (r > 0) {
    const hole = span(r);
    if (hole && t0 > hole[0] && t0 < hole[1]) t0 = hole[1];
    if (t0 > t1) return null;
  }
  return t0;
}

/** Where (0–1) the segment p → q first enters the box from `lo` to (hx, hy, hz), or null. */
function slabs(p, q, lo, hx, hy, hz) {
  let t0 = 0, t1 = 1;
  for (const k of AXES) {
    const hi = k === 'x' ? hx : k === 'y' ? hy : hz, d = q[k] - p[k];
    if (Math.abs(d) < 1e-12) {
      if (p[k] < lo[k] || p[k] > hi) return null;
      continue;
    }
    const u = (lo[k] - p[k]) / d, v = (hi - p[k]) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  return t0;
}

/** Grow the host-frame box `min`–`max` to hold the solid. */
export function solidBounds(s, min, max) {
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
  return slabs(a, b, _c.copy(min).subScalar(pad), max.x + pad, max.y + pad, max.z + pad) !== null;
}

