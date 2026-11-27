// Geometry helpers for ship tests (not a test file itself: npm test runs tests/*.test.js).
import { partGeometries } from '../src/render/ships.js';
import { buildersOf, planRole } from '../src/gen/sidekits.js';

/** `role`'s plan as the game builds it: a raider role (which has no design of its own) in the first look of a side that builds it. */
export const planBuilt = (rng, role) => planRole(rng, role, buildersOf(role)[0]);

const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

function boxOf(points) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const v of points) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
  return { lo, hi };
}

/** Distance between two boxes (0 when they overlap). */
const boxGap = (A, B) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, A.lo[k] - B.hi[k], B.lo[k] - A.hi[k])));

/** A geometry's triangles, each with its box, and the whole mesh's box. */
function meshOf(g) {
  const a = g.attributes.position.array, tris = [];
  for (let t = 0; t < a.length; t += 9) {
    const tri = [[a[t], a[t + 1], a[t + 2]], [a[t + 3], a[t + 4], a[t + 5]], [a[t + 6], a[t + 7], a[t + 8]]];
    tri.box = boxOf(tri);
    tris.push(tri);
  }
  const points = tris.flat();
  return { tris, points, box: boxOf(points) };
}

/** Squared distance from point p to triangle abc (Ericson, Real-Time Collision Detection 5.1.5). */
function pointTriangle2(p, [a, b, c]) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  const at = (base, e, s) => [base[0] + e[0] * s, base[1] + e[1] * s, base[2] + e[2] * s];
  let q;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
  if (d1 <= 0 && d2 <= 0) q = a;
  else if (d3 >= 0 && d4 <= d3) q = b;
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) q = at(a, ab, d1 / (d1 - d3));
  else if (d6 >= 0 && d5 <= d6) q = c;
  else if (vb <= 0 && d2 >= 0 && d6 <= 0) q = at(a, ac, d2 / (d2 - d6));
  else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) q = at(b, sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
  else {
    const den = 1 / (va + vb + vc);
    q = at(at(a, ab, vb * den), ac, vc * den);
  }
  const d = sub(p, q);
  return dot(d, d);
}

/** Is p inside the closed mesh m? Counts crossings of a skewed ray. */
function inside(p, m) {
  const dir = [1, 0.1234, 0.0567];
  let n = 0;
  for (const [a, b, c] of m.tris) {
    const e1 = sub(b, a), e2 = sub(c, a), h = cross(dir, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det, s = sub(p, a), u = f * dot(s, h);
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = f * dot(dir, q);
    if (v < 0 || u + v > 1) continue;
    if (f * dot(e2, q) > 0) n++;
  }
  return n % 2 === 1;
}

/** Does the segment pq cross triangle abc (Möller–Trumbore, limited to the segment)? */
function crosses(p, q, [a, b, c]) {
  const dir = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(dir, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-12) return false;
  const f = 1 / det, s = sub(p, a), u = f * dot(s, h);
  if (u < 0 || u > 1) return false;
  const k = cross(s, e1), v = f * dot(dir, k);
  if (v < 0 || u + v > 1) return false;
  const t = f * dot(e2, k);
  return t >= 0 && t <= 1;
}

const near = (p, box, eps) => [0, 1, 2].every((k) => p[k] >= box.lo[k] - eps && p[k] <= box.hi[k] + eps);

/** Do meshes A and B touch: a corner of one inside the other, or within `eps` of its surface? */
function touches(A, B, eps) {
  if (boxGap(A.box, B.box) > eps) return false;
  for (const [X, Y] of [[A, B], [B, A]]) {
    for (const p of X.points) {
      if (!near(p, Y.box, eps)) continue;
      for (const t of Y.tris) if (near(p, t.box, eps) && pointTriangle2(p, t) <= eps * eps) return true;
      if (inside(p, Y)) return true;
    }
  }
  // two parts can pass through each other (a wing through a pod) with no corner inside either
  for (const [X, Y] of [[A, B], [B, A]]) for (const t of X.tris) {
    if (boxGap(t.box, Y.box) > 0) continue;
    for (const [p, q] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      for (const u of Y.tris) if (boxGap(t.box, u.box) === 0 && crosses(p, q, u)) return true;
    }
  }
  return false;
}

/**
 * The parts of `plan` (each drawn side on its own) that do not join the first part's cluster, where parts
 * join when they touch within `eps`. Returns their kinds and shapes, e.g. ['fin(plate)'].
 */
export function looseParts(plan, eps = 0.01 * plan.radius) {
  const items = [];
  for (const p of plan.parts) for (const g of partGeometries(p)) items.push({ name: `${p.kind}(${p.shape})`, mesh: meshOf(g) });
  const parent = items.map((_, k) => k);
  const find = (k) => (parent[k] === k ? k : (parent[k] = find(parent[k])));
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    if (find(a) !== find(b) && touches(items[a].mesh, items[b].mesh, eps)) parent[find(a)] = find(b);
  }
  return items.filter((_, k) => find(k) !== find(0)).map((it) => it.name);
}

/** Is the closed outline of [x, z] points a simple polygon: no repeated point, no two edges crossing? */
export function isSimplePolygon(points) {
  const n = points.length;
  const orient = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[i], points[(i + 1) % n]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-9) return false;
    for (let j = i + 1; j < n; j++) {
      if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue; // neighbouring edges share a point
      const [c, d] = [points[j], points[(j + 1) % n]];
      const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
      if (o1 === 0 && o2 === 0) { // collinear: they cross only if they overlap along the line
        const k = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1;
        if (Math.max(a[k], b[k]) >= Math.min(c[k], d[k]) && Math.max(c[k], d[k]) >= Math.min(a[k], b[k])) return false;
      } else if (o1 * o2 <= 0 && o3 * o4 <= 0) return false;
    }
  }
  return true;
}
