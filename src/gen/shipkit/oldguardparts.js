// What the old guard's ship is made of (oldguard.js; docs/superpowers/specs/2026-12-27-old-guard-design.md): what he carries, locked
// in (his rail driver, his swarm launchers, his flares, his lamp), the ways of laying plates on it, and the living hull that has
// half of him in its hold as you duel him. Drawn into the ship kit (kit.js), its axes and its paints: `body` old ivory, `patch` the
// road's midnight, `accent` brass, `lamp` amber.
import { Matrix4, Quaternion, Vector3 } from 'three';

export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t, a = 0, b = 1) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export const hash = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A half section with a chine down each flank, round over its back. */
export const FOLD = [[0, 1], [0.32, 0.95], [0.66, 0.68], [0.95, 0.14], [1, 0], [0.9, -0.22], [0.56, -0.86], [0.26, -1], [0, -1]];

/** The turn that takes a plate from lying along `span` with its face to `up`, to lying along `span1` with its face to `up1`: a turn vector, as `move` takes one. */
export function turnTo([span, up], [span1, up1]) {
  const frame = (s, u) => { const x = new Vector3(...s).normalize(), z = x.clone().cross(new Vector3(...u)).normalize(); return new Matrix4().makeBasis(x, z.clone().cross(x), z); };
  const q = new Quaternion().setFromRotationMatrix(frame(span1, up1).multiply(frame(span, up).transpose())), w = Math.min(1, Math.abs(q.w)), a = 2 * Math.acos(w), s = Math.sqrt(1 - w * w) || 1, f = (q.w < 0 ? -a : a) / s;
  return [q.x * f, q.y * f, q.z * f];
}

/** A bead of light along `points`, `wide` across at its start and `end` at its end, over what faces `way`. */
export function seam(k, points, wide, { end = wide, both = false, paint = 'lamp', way = [0, 1, 0] } = {}) {
  const n = points.length - 1;
  k.drape(points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)], s = unit(cross(b.map((v, c) => v - a[c]), way)), w = mix(wide, end, i / n) / 2;
    return [-1, 0, 1].map((e) => p.map((v, c) => v + s[c] * e * w + way[c] * (e ? -0.2 : 0.6) * w));
  }), { paint, both, way });
}

/** A closed plate on a surface (`at(u, v, off)`, `u` across it and `v` back along it), its back edge `lift` proud: one of a lapped row. */
export function tile(k, at, { nu = 1, nv = 1, rise = 0.03, lift = 0.055, paint = 'body', both = false, sunk = 0.004, lit = false } = {}) {
  const cols = Array.from({ length: nu + 1 }, (_, i) => i / nu), vs = Array.from({ length: nv + 1 }, (_, i) => i / nv);
  const row = (u, over) => [at(u, 0, sunk), ...vs.map((v) => at(u, v, over ? mix(rise, lift, v) : sunk)), at(u, 1, sunk), at(u, 0, sunk)];
  k.drape([row(0, false), ...cols.map((u) => row(u, true)), row(1, false)], { paint, both });
  if (lit) k.detail(() => seam(k, cols.map((u) => at(mix(0.06, 0.94, u), 1.02, lift * 0.6)), 0.045, { both }));
}

/** A bowed plate between two faces, `front(d, q)` and `back(d, q)`, through stations `D` and across `Q`: closed to an edge at both ends. `paint(i, j)`: by station, and by column round it (its edges are columns Q.length - 1 and the last). */
export function bowed(k, front, back, D, Q, paint, both = true) {
  const mid = (d, q) => front(d, q).map((c, i) => (c + back(d, q)[i]) / 2), ring = (a, b, d) => [...Q.map((q) => a(d, q)), ...[...Q].reverse().map((q) => b(d, q)), a(d, Q[0])];
  k.drape([ring(mid, mid, D[0]), ...D.map((d) => ring(front, back, d)), ring(mid, mid, D.at(-1))], { paint: (i, j) => paint(Math.min(D.length - 2, Math.max(0, i - 1)), j), both });
}

/** Louvres let into hull `h`: a well, and `n` slats across it; `paint` what shows between them. */
export function vents(k, h, [z0, z1], [s0, s1], n, { well = 'soot', slat = 'dark', both = false } = {}) {
  k.plate(h, [z0, z1], [s0, s1], { rise: 0.008, paint: well, both });
  k.detail(() => { for (let i = 0; i < n; i++) { const z = z0 + ((z1 - z0) * (i + 0.1)) / n; k.plate(h, [z, z + ((z1 - z0) * 0.62) / n], [s0, s1], { rise: 0.014, lift: 0.045, paint: slat, both }); } });
}

/** A framed canopy, its bows in brass and its spine dark. */
export function canopy(k, keys, bows, { w = 0.035, frame = 'accent', x = 0 } = {}) {
  const glass = k.hull(keys, { section: 'round', smooth: true, paint: 'glass', steps: 4, both: x > 0 }), n = glass.n / 2;
  for (const z of bows) k.plate(glass, [z, z + w * 1.4], [-n, n], { rise: 0.012, paint: frame });
  k.plate(glass, [keys[0][0] + 0.12, keys.at(-1)[0] - 0.05], [-0.2, 0.2], { rise: 0.012, paint: 'dark' });
  return glass;
}

/**
 * His one gun, the rail driver: two long rails, a lit gap between, its mouth at `z0` and its breech at `z1`, about
 * [0, y]. It runs back as it fires. `yokes`: where bands hold the rails together.
 */
export function railDriver(k, { y = 0, z0, z1, w = 0.17, h = 0.15, gap = 0.11, yokes = [], mouth = 'accent' }) {
  const long = z1 - z0, mid = (z0 + z1) / 2;
  k.move([0, y, z1], (s) => ({ slide: [0, 0, 0.2 * s.kick] }), () => {
    for (const up of [1, -1]) {
      k.box([w, h, long], [0, y + up * (gap + h / 2), mid], { paint: 'metal', both: false, cut: 0.03, nose: [0.72, 0.86] });
      k.box([w * 1.3, h * 0.72, 0.16], [0, y + up * (gap + h * 0.6), z0 + 0.42], { paint: mouth, both: false, cut: 0.025 });
    }
    k.box([0.05, gap * 1.5, long - 0.14], [0, y, mid + 0.07], { paint: 'lamp', both: false, cut: 0 });
    for (const z of yokes) k.box([w * 1.7, (gap + h) * 2.12, 0.13], [0, y, z], { paint: 'dark', both: false, cut: 0.035 });
  }, { far: true });
}

/** His lamp, the beacon road's own: down in its well until he holds the post, when it stands up on its mast, `up` high; a high one's mast is in two lengths, one drawn out of the other. */
export function lamp(k, [x, y, z], r = 0.17, up = 0.55) {
  k.drum([x, 0], [[y - 0.1, r * 1.5, r * 1.5, 'accent'], [y + 0.04, r * 1.38, r * 1.38, 'accent'], [y + 0.04, r * 1.08, r * 1.08, 'soot'], [y + 0.02, 0.001, 0.001, 'soot']], { seg: 14, both: false, stand: [0, z] });
  const two = up > 0.8, rise = two ? up / 2 : up, pose = (s) => ({ slide: [0, rise * ease(s.act), 0] });
  const head = () => {
    k.drum([x, 0], [[y - rise - 0.08, r * 0.34, r * 0.34, 'metal'], [y - 0.13, r * 0.34, r * 0.34, 'metal'], [y - 0.1, r * 0.95, r * 0.95, 'accent'], [y - 0.05, r * 0.95, r * 0.95, 'lamp'],
      [y + 0.02, r * 1.02, r * 1.02, 'lamp'], [y + 0.1, r * 1.02, r * 1.02, 'lamp'], [y + 0.15, r * 0.96, r * 0.96, 'accent'], [y + 0.18, r * 1.02, r * 1.02, 'accent'], [y + 0.23, r * 0.88, r * 0.88, 'accent'], [y + 0.27, r * 0.5, r * 0.5, 'accent'], [y + 0.285, 0.001, 0.001, 'accent']], { seg: 14, both: false, stand: [0, z] });
    k.detail(() => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI + 0.3, p = (h) => [x + Math.sin(a) * r * 1.06, y + h, z + Math.cos(a) * r * 1.06]; k.rod(p(-0.07), p(0.16), 0.013, { paint: 'accent', seg: 5 }); } });
  };
  k.move([x, y, z], pose, () => {
    if (!two) { head(); return; }
    k.rod([x, y - rise - 0.08, z], [x, y - 0.04, z], r * 0.55, { paint: 'accent', seg: 10 });
    k.move([x, y, z], pose, head, { far: true });
  }, { far: true });
}

/** The nozzle's outer petals round the bell at [x, y, z]: they open as he boosts and draw in as he brakes. */
export function petals(k, [x, y, z], w, h = w, { count = 12, long = 0.42, paint = ['dark', 'patch'] } = {}) {
  const N = k.fine ? count : 6;
  k.move([x, y, z], (s) => ({ turn: [-0.12 * s.pitch, 0.12 * s.yaw, 0], flare: (0.62 * s.boost - 0.22 * s.brake) }), () => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 2 * Math.PI, half = (Math.PI / N) * 0.92, up = i % 2 ? 0 : 0.02, row = (zz, r, g) => [[-g, 0.02], [g, 0.02], [g, -0.04], [-g, -0.04], [-g, 0.02]].map(([d, o]) => [x + Math.sin(a + d) * w * (r + o + up), y + Math.cos(a + d) * h * (r + o + up), zz]);
      k.drape([row(z, 1.02, half), row(z + long, 0.92, half * 0.9)], { paint: paint[i % 2], both: x > 0, ends: [null, 'dark'] });
    }
  });
}

/**
 * One of his swarm launchers, `r` round from `z0` to its mouth at `z1` about [x, y]: a drum with five tubes in its face, a missile's nose
 * in each, shut in by a pair of lids that lie back along its sides as it fires (`state.spin`, how far open, 0 to 1).
 */
export function launcher(k, [x, y], [z0, z1], r, paint = 'body') {
  const tubes = [[0, 0], ...[45, 135, 225, 315].map((d) => [Math.sin((d * Math.PI) / 180) * 0.6, Math.cos((d * Math.PI) / 180) * 0.6])];
  const drum = k.hull([[z1, r, r, r, x, y], [z1 + 0.5, r, r, r, x, y], [z0 - 0.3, r * 0.86, r * 0.86, r * 0.86, x * 0.99, y * 0.97], [z0, r * 0.4, r * 0.4, r * 0.4, x * 0.92, y * 0.88]], { section: 'round', smooth: true, steps: 3, ends: ['dark', 'body'], paint });
  k.plate(drum, [z1 - 0.005, z1 + 0.09], [-8, 8], { rise: 0.02, paint: 'accent' });
  k.plate(drum, [z1 + 0.42, z1 + 0.5], [-8, 8], { rise: 0.014, paint: 'patch' });
  for (const [a, b] of tubes) {
    const at = (z) => [x + a * r, y + b * r, z];
    k.rod(at(z1 + 0.02), at(z1 - 0.035), r * 0.27, { paint: 'metal', seg: 8, both: false });
    k.rod(at(z1 - 0.03), at(z1 - 0.042), r * 0.2, { paint: 'soot', seg: 8, both: false });
    k.detail(() => k.rod(at(z1 - 0.035), at(z1 - 0.13), r * 0.15, { r1: r * 0.02, paint: 'lamp', seg: 6, both: false }));
  }
  const out = Math.hypot(x, y) || 1, n = [x / out, y / out], t = [-n[1], n[0]]; // its lids part along the line across the way out from the ship
  for (const side of [-1, 1]) {
    const hinge = [x + t[0] * r * side * 1.02, y + t[1] * r * side * 1.02, z1 - 0.01];
    const A = [0, 0.25, 0.5, 0.75, 1].map((v) => Math.PI * v);
    const rim = (g, z) => A.map((a) => { const d = Math.sin(a) * r * g * side, c = Math.cos(a) * r * g; return [x + t[0] * d + n[0] * c, y + t[1] * d + n[1] * c, z]; });
    const middle = (g, z) => A.map((a) => { const c = Math.cos(a) * r * g, d = 0.008 * side; return [x + n[0] * c + t[0] * d, y + n[1] * c + t[1] * d, z]; });
    k.move(hinge, (s) => { const w = side * 2.2 * ease(s.spin); return { turn: [n[0] * w, n[1] * w, 0] }; }, () => {
      k.drape([middle(0.93, z1 - 0.15), rim(0.93, z1 - 0.15), rim(0.93, z1 - 0.01), rim(1.05, z1 - 0.01), rim(1.05, z1 - 0.16), rim(0.6, z1 - 0.28), middle(0.6, z1 - 0.28), middle(0.93, z1 - 0.15)],
        { paint: (i) => (i < 2 ? 'dark' : i < 4 ? 'accent' : paint), both: false });
    });
  }
}

/** A flare rack let into a surface (`at(u, v, off)`, `u` across it and `v` back): two rows of small round mouths in a dark plate, a ready light by them. */
export function flareRack(k, at, way) {
  tile(k, at, { nu: 1, nv: 1, rise: 0.02, lift: 0.03, paint: 'dark', both: true });
  k.detail(() => {
    for (const u of [0.28, 0.72]) for (const v of [0.14, 0.38, 0.62, 0.86]) {
      const p = at(u, v, 0.02), q = at(u, v, 0.055);
      k.rod(p, q, 0.052, { paint: 'metal', both: true, seg: 8 });
      k.rod(q, at(u, v, 0.06), 0.034, { paint: 'soot', both: true, seg: 8 });
    }
    seam(k, [at(0.5, 0.1, 0.034), at(0.5, 0.9, 0.034)], 0.03, { both: true, way });
  });
}

/** A shield's boss: a brass dish with a light in it, on a surface at `p` that faces `n`. */
export function boss(k, p, n, r, { both = true } = {}) {
  const at = (h) => p.map((c, i) => c + n[i] * h);
  k.rod(at(-0.03), at(r * 0.3), r, { r1: r * 0.72, seg: 14, paint: 'accent', both });
  k.rod(at(r * 0.28), at(r * 0.42), r * 0.5, { r1: r * 0.3, seg: 10, paint: 'lamp', both });
}

// ---------- the living hull ----------

/** A cord of it through `points`, from `r0` thick to `r1`. */
export function cord(k, points, r0, r1 = r0 * 0.35, paint = 'flesh') {
  const n = points.length - 1, r = (i) => mix(r0, r1, i / n);
  for (let i = 0; i < n; i++) k.rod(points[i], points[i + 1], r(i), { r1: r(i + 1), paint, seg: 6, ends: false });
}

/**
 * Living hull over a surface (`at(u, v, off)`, `u` back along it, `v` across; it faces `way`): plum flesh, and over it
 * `rows` of broad lapped plates like a carapace, each ridged down its middle, its lip standing over the next and light
 * in the seam under it. `edge(v)`, `from(v)`: how far back it reaches, and from where.
 */
export function scales(k, at, { rows = 5, cols = 2, way, lift = 0.05, seed = 0, edge = () => 1, from = () => 0, bare = 0.05, lit = 0.85 } = {}) {
  const nv = cols * 3, V = Array.from({ length: nv + 1 }, (_, j) => j / nv), U = Array.from({ length: rows + 1 }, (_, i) => i / rows);
  const go = (u, v, off) => at(mix(from(v), edge(v), u), v, off), n = V.length;
  k.drape(U.map((u, i) => V.map((v, j) => go(u, v, (i % rows ? 0.03 : 0.004) * (j % (n - 1) ? 1 : 0.1)))), { paint: k.fine ? 'flesh' : 'skin', way });
  if (!k.fine) return;
  for (let i = rows - 1; i >= 0; i--) for (let j = -1; j < cols; j++) {
    const v0 = (j + (i % 2 ? 0.5 : 0)) / cols, a = Math.max(0, v0), b = Math.min(1, v0 + 1 / cols), q = i * 17 + j * 5 + seed * 31;
    if (b - a < 0.3 / cols || (hash(q, 3) < bare && i > 0)) continue;
    const u0 = (i + 0.02) / rows, long = (1.1 + 0.14 * hash(q, 1)) / rows, up = lift * (0.8 + 0.45 * hash(q, 2)), mid = (a + b) / 2, half = (b - a) / 2 - 0.035 / cols;
    const W = [-1, -0.8, 0, 0.8, 1], tall = [0.4, 0.86, 1.08, 0.86, 0.4];
    const p = (t, w, off) => go(Math.min(1.05, u0 + long * t * (1 - 0.16 * w * w * t)), mid + half * w * (0.96 - 0.1 * t), off);
    k.drape([[0, 0.02], [0.06, 0.05], [0.9, 0.05 + up], [1, 0.035 + up * 0.8], [0.97, 0.015]].map(([t, o]) => W.map((w, c) => p(t, w, o * tall[c]))), { paint: (r) => (r === 3 ? 'flesh' : 'skin'), way });
    if (hash(q, 7) < lit && i < rows - 1) seam(k, [-0.7, -0.25, 0.25, 0.7].map((w) => p(1.02, w, 0.05)), 0.055, { paint: 'fibre', way });
  }
}

/** A rib of it laid over a surface through `points`, standing out along `way`: a bowed beam, broad at its root. */
export function rib(k, points, w, h, way, paint = 'skin') {
  const n = points.length - 1;
  k.drape(points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)], s = unit(cross(b.map((c, j) => c - a[j]), way)), f = 1 - 0.75 * (i / n) ** 1.5;
    return [[-1, -0.3], [-0.7, 0.7], [0, 1], [0.7, 0.7], [1, -0.3], [-1, -0.3]].map(([e, u]) => p.map((c, j) => c + (s[j] * e * w * f) / 2 + way[j] * u * h * f));
  }), { paint, ends: [paint, paint] });
}

/** Where it has let go of him: a crooked weld over a surface through `spots` ([u, v] each), his lamp's own warm light in it. */
export function weld(k, at, spots, way, w = 0.1) {
  const line = []; // each step of it broken a little to one side
  spots.forEach(([u, v], i) => { line.push([u, v]); const next = spots[i + 1]; if (next) { const d = [next[0] - u, next[1] - v], j = i % 2 ? 0.055 : -0.055; line.push([u + d[0] * 0.45 - d[1] * j, v + d[1] * 0.45 + d[0] * j]); } });
  rib(k, line.map(([u, v]) => at(u, v, 0.01)), w, 0.045, way);
  k.detail(() => seam(k, line.slice(0, -1).map(([u, v]) => at(u, v, 0.056)), w * 0.32, { end: w * 0.12, way }));
}

/** A panel mended with what there was: a plate of another ship's paint on a surface, its bolts showing. */
export function mended(k, at) {
  tile(k, at, { nu: 1, nv: 1, rise: 0.028, lift: 0.028, paint: 'mark' });
  k.detail(() => { for (const u of [0.12, 0.88]) for (const v of [0.12, 0.88]) k.rod(at(u, v, 0.02), at(u, v, 0.05), 0.022, { paint: 'metal', seg: 6 }); });
}

/** A hooked thorn of it standing at `p`, leaning to `tip`. */
export const thorn = (k, p, tip, r, paint = 'skin') => { const m = p.map((c, i) => mix(c, tip[i], 0.55) + (i === 1 ? 0.25 * r : 0)); k.rod(p, m, r, { r1: r * 0.62, paint, seg: 6, ends: false }); k.rod(m, tip, r * 0.62, { r1: 0.006, paint, seg: 6, ends: false }); };

/** A blister of it, lit from inside, in a cup of flesh. */
export function pod(k, [x, y, z], r) {
  const ball = (s, dy, paint) => k.hull([-1, -0.7, 0, 0.7, 1].map((t) => { const w = Math.max(0.06, Math.sqrt(1 - t * t)) * r * s; return [z + t * r * s * 1.2, w, w * 0.9, w * 0.9, x, y + dy]; }), { section: 'round', smooth: k.fine, steps: 2, paint, both: false });
  ball(1, 0, 'flesh');
  ball(0.68, r * 0.42, 'vein');
}
