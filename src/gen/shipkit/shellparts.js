// What the Bloom's rooted creatures are made of: hard plates with bevelled edges that lap over one another, horns, lit
// cores behind them, cut glass, broken stone. Drawn into a kit (kit.js `grown`) and painted by a shader of their own
// (render/shellcoat.js), which reads off each face where it lies on its plate and in the run of the light.
//
//   const s = shellwork(k, { size: 2 });             // `size` a middling plate's width, which its marks are measured by
//   s.plate((u, v) => [x, y, z], { t: 0.3 });        // a plate over (0..1, 0..1), its outside where that goes, `t` thick
//   s.horn([[0, 0, 0], [0, 4, 0]], [[1, 0.6], [0, 0]]); s.core([0, 2, 0], [1, 2, 1]); s.shard([0, 0, 0], [0, 3, 0], 0.8);
//   s.within(turnAbout([0, 1, 0], [1, 0, 0], 0.5), () => { ... });            // all drawn in there, turned
//   s.moving([0, 1, 0], [1, 0, 0], (state) => ({ turn: 0.5 }), () => { ... }); // …and turned as it lives, by its state
import { Matrix4, Vector3 } from 'three';

export const TAU = Math.PI * 2;
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** A place `r` out and `y` up round the upright at angle `a` (0: ahead, -z). */
export const round = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
export const each = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(((i + off) / n) * TAU, i); };
export const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
/** The smooth line through `pts` (numbers or places) at `t`, 0 to 1. */
export function along(pts, t) {
  if (!Array.isArray(pts[0])) return along(pts.map((p) => [p]), t)[0];
  const x = Math.min(0.99999, Math.max(0, t)) * (pts.length - 1), i = Math.floor(x), f = x - i, P = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
}
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
/** Turned by `by` about the line through `at` along `axis`, then moved by `slide`. */
export const turnAbout = (at, axis, by, slide = [0, 0, 0]) => new Matrix4().makeTranslation(...at.map((v, i) => v + slide[i])).multiply(new Matrix4().makeRotationAxis(new Vector3(...axis).normalize(), by)).multiply(new Matrix4().makeTranslation(...at.map((v) => -v)));

// What a face is, by the kit's paints: the shader takes its kind from its paint (shellcoat.js KINDS).
export const BONE = 'body', IVORY = 'patch', HORN = 'metal', PLUM = 'accent', DARK = 'dark', STONE = 'skin', LIGHT = 'vein', GLASS = 'glass';

const BACK = [0, 3, 2, 1]; // a face's corners from its other side

/** A drawer of shell into kit `k` (see above), whose own unit is `unit` of the drawing's. A kit that is not `fine` gets plates of fewer faces. */
export function shellwork(k, { size = 1, unit: own = 1 } = {}) {
  const stack = [new Matrix4()], _v = new Vector3(), fine = 1 / size, grain = own / size, less = (n, least) => (k.fine ? n : Math.max(least, Math.ceil(n / 2)));
  const at = (p) => { _v.set(...p).applyMatrix4(stack.at(-1)); return [_v.x, _v.y, _v.z]; };
  let put = null; // the kit's own, while a piece is drawn
  const tri = (corners, paint, flow, laid) => put(corners.map(at), paint, laid.flat(), [0, 1, 2].flatMap((i) => [flow[i], grain]));
  const quad = (q, paint, flow, laid) => { for (const t of [[0, 1, 2], [0, 2, 3]]) tri(t.map((i) => q[i]), paint, t.map((i) => flow[i]), t.map((i) => laid[i])); };
  const piece = (draw) => (...args) => { k.grown((own) => { put = own; draw(...args); put = null; }); return self; };
  const runs = (flow) => (v) => (Array.isArray(flow) ? mix(flow[0], flow[1], v) : flow), FLAT = [0.5, 0.5, 0, 0];

  const self = {
    fine: k.fine,
    /** `draw()` turned and moved by `m`. */
    within(m, draw) { stack.push(stack.at(-1).clone().multiply(m)); draw(); stack.pop(); return self; },
    /** `draw()` as a part that moves: `pose(state)` its `turn` about the line through `hinge` along `axis` (radians), its `slide` and its `size` ([x, y, z] each) about that point, both along the axes of the whole. */
    moving(hinge, axis, pose, draw, more = {}) {
      const way = new Vector3(...axis).normalize().transformDirection(stack.at(-1)), out = { turn: [0, 0, 0], slide: undefined, size: undefined };
      k.move(at(hinge), (s) => { const { turn = 0, slide, size: wide } = pose(s); out.turn[0] = way.x * turn; out.turn[1] = way.y * turn; out.turn[2] = way.z * turn; out.slide = slide; out.size = wide; return out; }, draw, { far: true, ...more });
      return self;
    },
    /** Faces of a drawing's own: `[[a, b, c, d], ...]`, each wound to face out. */
    faces: piece((list, paint, flow = 0) => { for (const q of list) quad(q, paint, [flow, flow, flow, flow], [FLAT, FLAT, FLAT, FLAT]); }),
    /** A plate: its outside at `P(u, v)`, `t` thick, its edges cut back; seen from inside it is dark shell. `flow` its place in the run of light; `paint` may be told by (u, v). `out` the way it faces. `thin`: one sheet, no edges to it, for what is hardly seen. */
    plate: piece((P, { t = 0.3, nu = 4, nv = 5, paint = BONE, rim = IVORY, bevel = 0.09, flow = 0, out = null, thin = false } = {}) => {
      const list = (n, b) => thin ? Array.from({ length: n + 1 }, (_, i) => i / n) : [0, ...Array.from({ length: n + 1 }, (_, i) => b + ((1 - 2 * b) * i) / n), 1], U = list(less(nu, 2), bevel), V = list(less(nv, 2), bevel * 0.8), e = 0.004, last = [V.length - 1, U.length - 1];
      const grid = V.map((v) => U.map((u) => P(u, v))), wide = Math.hypot(...sub(P(1, 0.45), P(0, 0.45))) * fine, long = [0, 1, 2, 3].reduce((s, i) => s + Math.hypot(...sub(P(0.5, (i + 1) / 4), P(0.5, i / 4))), 0) * fine;
      const mid = mix(P(0, 0.5), P(1, 0.5), 0.5), n0 = cross(sub(P(0.5 + e, 0.5), P(0.5 - e, 0.5)), sub(P(0.5, 0.5 + e), P(0.5, 0.5 - e))), sign = Math.sign(dot(n0, out ?? sub(P(0.5, 0.5), mid))) || 1;
      const normal = (u, v) => unit(cross(sub(P(Math.min(1, u + e), v), P(Math.max(0, u - e), v)), sub(P(u, Math.min(1, v + e)), P(u, Math.max(0, v - e)))).map((x) => x * sign)), inside = (x) => Math.min(0.97, Math.max(0.03, x));
      const sunk = (i, j, h) => { const n = normal(inside(U[j]), inside(V[i])); return grid[i][j].map((x, c) => x - n[c] * h); };
      const edge = (i, j) => !thin && (i === 0 || j === 0 || i === last[0] || j === last[1]), top = grid.map((r, i) => r.map((p, j) => (edge(i, j) ? sunk(i, j, t * 0.45) : p))), f = runs(flow);
      const face = (q, name, run, laid) => (sign > 0 ? quad(q, name, run, laid) : quad(BACK.map((i) => q[i]), name, BACK.map((i) => run[i]), BACK.map((i) => laid[i])));
      for (let i = 0; i < last[0]; i++) for (let j = 0; j < last[1]; j++) {
        const cell = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
        face(cell.map(([r, c]) => top[r][c]), edge(i, j) || edge(i + 1, j + 1) ? rim : typeof paint === 'function' ? paint((U[j] + U[j + 1]) / 2, (V[i] + V[i + 1]) / 2) : paint, cell.map(([r]) => f(V[r])), cell.map(([r, c]) => [U[c], V[r], wide, long]));
      }
      if (thin) return;
      const ring = [...U.map((_, j) => [0, j]), ...V.map((_, i) => [i, last[1]]).slice(1), ...U.map((_, j) => [last[0], last[1] - j]).slice(1), ...V.map((_, i) => [last[0] - i, 0]).slice(1)];
      for (let q = 0; q < ring.length - 1; q++) { const [a, b] = [ring[q], ring[q + 1]]; face([sunk(...a, t), sunk(...b, t), top[b[0]][b[1]], top[a[0]][a[1]]], HORN, [f(V[a[0]]), f(V[b[0]]), f(V[b[0]]), f(V[a[0]])], [FLAT, FLAT, FLAT, FLAT]); }
    }),
    /** A horn along `pts`, `sizes` ([half its width, half its thickness]) along it, `side` across it: `n` its faces, `rows` its steps. */
    horn: piece((pts, sizes, { side = [1, 0, 0], n = 6, rows = (pts.length - 1) * 3, paint = BONE, tip = IVORY, flow = 0 } = {}) => {
      const [N, R] = [k.fine ? n : Math.min(n, 5), less(rows, 1)], f = runs(flow), wide = -sizes[0][0] * 1.5 * fine, long = Math.hypot(...sub(pts.at(-1), pts[0])) * fine;
      const ring = Array.from({ length: R + 1 }, (_, i) => {
        const v = i / R, p = along(pts, v), way = unit(sub(along(pts, Math.min(1, v + 0.01)), along(pts, Math.max(0, v - 0.01)))), up = unit(cross(way, side)), over = unit(cross(up, way)), [w, h] = along(sizes, v).map((x) => Math.max(0.004, x));
        return Array.from({ length: N }, (_, j) => { const a = (j / N) * TAU; return p.map((x, c) => x + over[c] * Math.cos(a) * w + up[c] * Math.sin(a) * h); });
      });
      for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) {
        const o = (j + 1) % N, laid = (u, q) => [u, q / R, wide, long];
        quad([ring[i][j], ring[i][o], ring[i + 1][o], ring[i + 1][j]], tip && i >= R - 2 && R > 1 ? tip : typeof paint === 'function' ? paint(j / N, i / R) : paint, [f(i / R), f(i / R), f((i + 1) / R), f((i + 1) / R)], [laid(0, i), laid(1, i), laid(1, i + 1), laid(0, i + 1)]);
      }
    }),
    /** An egg of light (or of what `paint` says) at `at`, from `from` to `to` of the way up it. */
    core: piece((middle, [rx, ry, rz], { nu = 12, nv = 7, paint = LIGHT, flow = 0.5, from = 0, to = 1 } = {}) => {
      const [A, B] = [less(nu, 6), less(nv, 4)], run = [flow, flow, flow, flow], P = (i, j) => { const e = mix(from, to, i / B) * Math.PI, a = (j / A) * TAU; return [middle[0] + Math.sin(a) * Math.sin(e) * rx, middle[1] - Math.cos(e) * ry, middle[2] - Math.cos(a) * Math.sin(e) * rz]; };
      for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], paint, run, [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([b, a]) => [a / A, b / B, -1, 1])); // (at an end, a sliver of no area, which the kit leaves out)
    }),
    /** A shard of glass from `a` to its point `b`, `r` thick, `n` uneven faces. */
    shard: piece((a, b, r, { n = 6, shoulder = 0.72, foot = 0.72, paint = GLASS, flow = [0.2, 1], blunt = 0.12 } = {}) => {
      const way = unit(sub(b, a)), side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way), long = Math.hypot(...sub(b, a)), f = runs(flow), salt = a[0] * 3.1 + a[2] * 1.7 + r;
      const out = Array.from({ length: n }, (_, j) => [((j + 0.55 * (hash(salt, j) - 0.5)) / n) * TAU + hash(salt, 1) * TAU, 0.82 + 0.3 * hash(j, salt)]);
      const ring = (t, q, tilt = 0) => out.map(([g, w]) => { const x = Math.cos(g) * r * w * q, y = Math.sin(g) * r * w * q, d = t * long + tilt * x; return a.map((v, i) => v + way[i] * d + side[i] * x + up[i] * y); });
      const R = [ring(0, foot), ring(shoulder, 1, 0.5), ring(1, blunt, 0.4)], T = [0, shoulder, 1], laid = (u, t) => [u, t, r * fine, long * fine];
      for (let i = 0; i < 2; i++) for (let j = 0; j < n; j++) { const o = (j + 1) % n; quad([R[i][j], R[i][o], R[i + 1][o], R[i + 1][j]], paint, [f(T[i]), f(T[i]), f(T[i + 1]), f(T[i + 1])], [laid(0, T[i]), laid(1, T[i]), laid(1, T[i + 1]), laid(0, T[i + 1])]); }
      for (let j = 0; j < n; j++) tri([R[2][j], R[2][(j + 1) % n], b], paint, [f(1), f(1), f(1)], [laid(0, 0.98), laid(1, 0.98), laid(0.5, 1)]);
    }),
    /** A leaf of shell on something round: at angle `a`, `half` wide each way (radians, by v), its outside `[r, y]` along `line`; `twist` round it, `lap` one side over the next, `keel` down its back. */
    leaf(a, line, half, { twist = 0, lap = 0, keel = 0, ...o } = {}) {
      return self.plate((u, v) => { const [r, y] = along(line, v), w = Array.isArray(half) ? along(half, v) : half, x = 2 * u - 1; return round(a + twist * v + x * w, Math.max(0.02, r * (1 + lap * x) + keel * (1 - Math.abs(x)) * (1 - 0.6 * v)), y); }, { out: round(a + twist * 0.5, 1, 0), ...o });
    },
    /** `leaf`, laid open about its foot by `lean(state)` (radians), and what `draw` puts on it. */
    petal(a, line, half, lean, o, draw = null) {
      return self.moving(round(a, ...line[0]), [-Math.cos(a), 0, -Math.sin(a)], (s) => ({ turn: lean(s) }), () => { self.leaf(a, line, half, o); draw?.(); });
    },
    /** One lame of armour laid over a bent back: across the line `spine` from `a` to `b` of the way along it; `r(t)` half its width, `h(t)` its height, `span` how far round it goes off straight `back`, `lift` how proud its first edge stands. */
    lame(spine, a, b, { r, h, span = 1.6, keel = 0.12, lift = 0, back = [0, 1, 0], ...o }) {
      return self.plate((u, v) => {
        const t = mix(a, b, v), p = along(spine, t), way = unit(sub(along(spine, Math.min(1, t + 0.02)), along(spine, Math.max(0, t - 0.02)))), n = unit(cross([1, 0, 0], way)), sign = dot(n, back) < 0 ? -1 : 1;
        const x = (2 * u - 1) * span, q = 1 + (0.12 + lift * 0.28) * (1 - v), ridge = keel * Math.max(0, 1 - Math.abs(x) * 1.6);
        return p.map((c, i) => c + (i === 0 ? Math.sin(x) * r(t) * q : 0) + sign * n[i] * (Math.cos(x) + ridge) * h(t) * q);
      }, { out: back, ...o });
    },
    /** A claw that grips the ground, from the body at `r0`, `y0` over a knee to its point at `r1`. */
    claw(a, r0, y0, r1, w, o = {}) {
      const m = r1 - r0;
      return self.horn([round(a, r0, y0), round(a, r0 + m * 0.36, y0 + w * 1.7), round(a, r0 + m * 0.74, y0 * 0.45 + w * 0.9), round(a, r1, -w * 0.6)], [[w * 0.7, w * 0.8], [w * 0.95, w], [w * 0.6, w * 0.62], [0.02, 0.02]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 8, n: 4, paint: THIGH, ...o });
    },
  };
  return self;
}
// Where the plum shows on it: a claw's thigh, a lame's two flanks, a plate's hem.
const THIGH = (u, v) => (v < 0.3 ? PLUM : BONE);
export const FLANK = (u) => (u < 0.2 || u > 0.8 ? PLUM : BONE), HEM = (u, v) => (v < 0.3 ? PLUM : BONE);
