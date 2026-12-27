// How a plate of the Bastion's iron is drawn on a ship it was not made for: cut to any outline, folded if asked, laid over
// whatever of the ship stands under it (`rest` finds that from the ship's own drawing, so it needs no numbers of a ship's
// hull), held by clamps and studs that stay on the ship when the plate has gone.
import * as THREE from 'three';
import { cross, faces, mean, sub, unit } from '../../../src/gen/shipkit/groundparts.js';

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/** `keys` ([at, value], at rising) at `t`, straight between them and level past their ends. */
const along = (keys, t) => {
  const i = keys.findLastIndex(([a]) => a <= t);
  if (i < 0) return keys[0][1];
  const [a, v] = keys[i], [b, w] = keys[i + 1] ?? keys[i];
  return b > a ? v + ((w - v) * (t - a)) / (b - a) : v;
};
/** What of flat polygon `poly` lies between `lo` and `hi` on axis `i`. */
function between(poly, i, lo, hi) {
  let out = poly;
  for (const [edge, way] of [[lo, 1], [hi, -1]]) {
    const was = out;
    out = [];
    was.forEach((p, j) => {
      const q = was[(j + 1) % was.length], s = way * (p[i] - edge), t = way * (q[i] - edge);
      if (s >= 0) out.push(p);
      if (s >= 0 !== t >= 0) out.push(p.map((v, n) => v + ((q[n] - v) * s) / (s - t)));
    });
    if (out.length < 3) return [];
  }
  return out;
}
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** `line` drawn in by `by` all round, or by so much at each of its edges (edge i from corner i to the next). */
export function drawnIn(line, by) {
  const m = line.length, way = Math.sign(area(line)), of = (i) => (Array.isArray(by) ? by[i] : by);
  const inward = (i) => { const a = line[i], b = line[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(-way * (b[1] - a[1])) / l, (way * (b[0] - a[0])) / l]; };
  return line.map(([x, z], i) => {
    const j = (i + m - 1) % m, a = inward(j), b = inward(i), d = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(d) < 0.12) { const k = (of(i) + of(j)) / 2; return [x + b[0] * k, z + b[1] * k]; }
    return [x + (of(j) * b[1] - of(i) * a[1]) / d, z + (of(i) * a[0] - of(j) * b[0]) / d];
  });
}

/**
 * Where a plate stands: `p(u, v, h)` the place `u` out, `v` aft and `h` off it, from its middle `at`; `right` and `aft` its own axes.
 * `fold` and `bow` ([[at, fall], ...]) are how far it falls away as it goes out and as it goes aft.
 */
export function frame(at, right, aft, { fold = [[0, 0]], bow = [[0, 0]] } = {}) {
  const u = unit(right), n = unit(cross(aft, u)), v = cross(u, n);
  return { at, n, u, v, fold, bow, p: (a, b, h = 0) => add(add(add(at, u, a), v, b), n, h - along(fold, a) - along(bow, b)) };
}

/**
 * A plate of `line` ([u, v] round it) in frame `f`, from `h0` to `h1` off it, its upper edge ground back by `cut`. `paint(u, v)`
 * names its face's colour by the place; `at` the u's and v's where that may change ([[u...], [v...]]). `keen`: the edges ground
 * to a blade, `wide` back from them, bright, with a stripe of the side's colour behind.
 */
export function plate(k, f, line, [h0, h1], { cut = 0.035, paint = () => 'mark', edge = 'mark', under = 'dark', at = [[], []], keen = [], wide = 0.1, stripe = 0.05 } = {}) {
  const top = drawnIn(line, line.map((_, i) => (keen.includes(i) ? wide : cut))), by = {}, put = (q, out, name) => { const n = cross(sub(q[1], q[0]), sub(q[2], q[0])); if (Math.hypot(...n) > 1e-7) (by[name] ??= []).push(dot(n, out) >= 0 ? q : [...q].reverse()); };
  const marks = [f.fold, f.bow].map((keys, i) => [-99, ...new Set([...keys.map(([t]) => t), ...at[i]]), 99].sort((a, b) => a - b));
  const tile = (poly, h, name, way) => {
    for (const t of THREE.ShapeUtils.triangulateShape(poly.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
      for (let i = 0; i < marks[0].length - 1; i++) for (let j = 0; j < marks[1].length - 1; j++) {
        const q = between(between(t.map((c) => poly[c]), 0, marks[0][i], marks[0][i + 1]), 1, marks[1][j], marks[1][j + 1]);
        for (let c = 1; c < q.length - 1; c++) put([q[0], q[c], q[c + 1]].map(([a, b]) => f.p(a, b, h)), f.n.map((v) => v * way), name(...[0, 1].map((n) => (q[0][n] + q[c][n] + q[c + 1][n]) / 3)));
      }
    }
  };
  tile(top, h1, paint, 1);
  tile(line, h0, () => under, -1);
  const rings = [0.035, 0.035 + stripe].map((r) => drawnIn(line, line.map((_, i) => (keen.includes(i) ? wide + r : cut + 0.02))));
  // Its rim: every edge cut where the plate folds, so that it folds with it.
  line.forEach((a, i) => {
    const j = (i + 1) % line.length, b = line[j], ta = top[i], tb = top[j], mix = (p, q, t) => p.map((v, n) => v + (q[n] - v) * t), stops = new Set([0, 1]);
    for (const n of [0, 1]) for (const m of marks[n].slice(1, -1)) { const t = (m - a[n]) / (b[n] - a[n]); if (t > 1e-3 && t < 1 - 1e-3) stops.add(t); }
    const list = [...stops].sort((x, y) => x - y);
    for (let c = 0; c < list.length - 1; c++) {
      const [s, t] = [list[c], list[c + 1]], [p, q, tp, tq] = [mix(a, b, s), mix(a, b, t), mix(ta, tb, s), mix(ta, tb, t)];
      const e = [b[0] - a[0], b[1] - a[1]], w = Math.sign(area(line)), out = add(f.u.map((v) => v * w * e[1]), f.v, -w * e[0]);
      const low = keen.includes(i) ? h0 + 0.014 : h1 - cut;
      put([f.p(...p, h0), f.p(...q, h0), f.p(...q, low), f.p(...p, low)], out, edge);
      put([f.p(...p, low), f.p(...q, low), f.p(...tq, h1), f.p(...tp, h1)], add(unit(out), f.n), keen.includes(i) ? 'bar' : edge);
      if (keen.includes(i) && stripe) {
        const [sa, sb, sc, sd] = rings.flatMap((r) => [s, t].map((x) => mix(r[i], r[j], x)));
        put([f.p(...sa, h1 + 0.004), f.p(...sb, h1 + 0.004), f.p(...sd, h1 + 0.004), f.p(...sc, h1 + 0.004)], f.n, 'accent');
      }
    }
  });
  for (const [name, list] of Object.entries(by)) faces(k, list, name);
}

/** A block in frame `f`, its middle at (`u`, `v`), `w` out by `l` aft, from `h0` to `h1`. */
export function block(k, f, [u, v], [w, l], [h0, h1], paint = 'dark', cut = 0.015, turn = 0) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)], line = [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]].map(([a, b]) => [u + a * c - b * s, v + a * s + b * c]);
  const flat = { ...f, fold: [[0, 0]], bow: [[0, 0]], p: (a, b, h) => add(f.p(u, v, h), add(f.u.map((x) => x * (a - u)), f.v, b - v)) };
  plate(k, flat, line, [h0, h1], { cut, paint: () => paint, edge: paint });
}
/** A bolt's head on frame `f` at (`u`, `v`): a hexagon `r` wide standing from `h` up. */
export function bolt(k, f, [u, v], h, r = 0.05, paint = 'metal') {
  const ring = (wide, y) => Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3; return add(add(f.p(u, v, y), f.u, wide * Math.sin(a)), f.v, wide * Math.cos(a)); });
  const foot = ring(r, h - 0.01), head = ring(r * 0.8, h + r * 0.75), mid = f.p(u, v, h), list = foot.map((a, i) => [a, foot[(i + 1) % 6], head[(i + 1) % 6], head[i]]).concat([[head[0], head[1], head[2], head[3]], [head[0], head[3], head[4], head[5]]]);
  faces(k, list.map((q, i) => { const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), out = i < 6 ? sub(mean(q), mid) : f.n; return dot(n, out) >= 0 ? q : [...q].reverse(); }), paint);
}

/** The ship as drawn so far in kit `k`, from above: `at(x, z)` the height of what stands highest there, or null. */
export function above(k) {
  const p = k.sketch().attributes.position.array, CELL = 0.25, cells = new Map(), key = (i, j) => i * 1000 + j;
  for (let t = 0; t < p.length; t += 9) {
    const xs = [p[t], p[t + 3], p[t + 6]], zs = [p[t + 2], p[t + 5], p[t + 8]];
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const c = key(i, j); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(t); }
  }
  return (x, z) => {
    let best = null;
    for (const t of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(t, t + 9), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, c = 1 - a - b;
      if (a < 0 || b < 0 || c < 0) continue;
      const y = a * ay + b * by + c * cy;
      if (best === null || y > best) best = y;
    }
    return best;
  };
}

/**
 * The frame of a plate of `line` over (x, z) of a ship seen from `top` (`above`), turned `yaw` on it: tipped as what is under it
 * is, or as `lean` ([outward, aft], rise for each unit) says, and `gap` clear of the highest of it.
 */
export function rest(top, line, [x, z], { yaw = 0, gap = 0.1, lean = null, fold, bow } = {}) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)], place = (u, v) => [x + u * c + v * s, z - u * s + v * c], under = [];
  const us = line.map((p) => p[0]), vs = line.map((p) => p[1]), within = ([u, v]) => line.reduce((n, a, i) => { const b = line[(i + 1) % line.length]; return a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0] ? !n : n; }, false);
  for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) {
    const uv = [Math.min(...us) + ((Math.max(...us) - Math.min(...us)) * i) / 14, Math.min(...vs) + ((Math.max(...vs) - Math.min(...vs)) * j) / 14];
    if (!within(uv)) continue;
    const [px, pz] = place(...uv), y = top(px, pz);
    if (y !== null) under.push([px - x, y + along(fold ?? [[0, 0]], uv[0]) + along(bow ?? [[0, 0]], uv[1]), pz - z]);
  }
  let [a, b] = lean ?? [0, 0];
  if (!lean && under.length > 5) { // the plane nearest to all of it
    const m = mean(under), q = under.map((p) => sub(p, m)), sum = (i, j) => q.reduce((n, p) => n + p[i] * p[j], 0), d = sum(0, 0) * sum(2, 2) - sum(0, 2) ** 2;
    if (Math.abs(d) > 1e-6) [a, b] = [(sum(0, 1) * sum(2, 2) - sum(2, 1) * sum(0, 2)) / d, (sum(2, 1) * sum(0, 0) - sum(0, 1) * sum(0, 2)) / d];
  }
  const y = Math.max(...under.map((p) => p[1] - a * p[0] - b * p[2]), -9) + gap;
  const slope = ([dx, dz]) => [dx, a * dx + b * dz, dz];
  return frame([x, y, z], slope([c, -s]), slope([s, c]), { fold, bow });
}

const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
/** What a plate does `t` seconds after it was shot off: `hang` on its last bolt a moment, then away by `way` a second, turning by `spin`; gone in the end. */
export function adrift(t, way, spin) {
  if (!(t > 0)) return {};
  if (t > 6) return { size: [0, 0, 0] };
  const HANG = 0.22, turn = spin.map((v) => v * (Math.min(t, HANG) * 0.9 + Math.max(0, t - HANG))), far = Math.max(0, t - HANG), angle = Math.hypot(...turn);
  _q.setFromAxisAngle(_v.set(...turn).divideScalar(angle || 1), angle).invert();
  return { turn, slide: _v.set(...way).multiplyScalar(far).addScaledVector(new THREE.Vector3(0, 0, 1), 2.2 * far * far).applyQuaternion(_q).toArray() };
}
