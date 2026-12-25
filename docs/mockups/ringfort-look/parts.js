// What the three Ringfort drawings are built of: a solid lofted through cross sections, its plating, and the bend that
// takes anything drawn along a straight bar round a ring. A unit is 10 of the world's. Forward is -z, up +y.
import * as THREE from 'three';
import { hash } from '../warship-bosses/parts.js';

export { hash };
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t;

/** Flat quads (four points, wound to face out), each with its own corners on the panel map (`uvs`), in one paint. */
export function quads(k, list, paint, uvs = null) {
  if (!list.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]), 3));
  if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]), 2));
  k.other(g, paint);
}

/** `draw` bent round a ring of radius `R` about +y: drawn along z (its length round the ring, 0 dead ahead), y out from the ring, x up. */
export const bent = (k, R, draw) => k.turned(([x, y, z]) => { const a = z / R, r = R + y; return [-Math.sin(a) * r, x, -Math.cos(a) * r]; }, draw);
/** The same about the ship's own long axis: 0 at the top, x aft. */
export const wheel = (k, R, draw) => k.turned(([x, y, z]) => { const a = z / R, r = R + y; return [-Math.sin(a) * r, Math.cos(a) * r, x]; }, draw);
/** `draw` turned `a` about +y. */
export const about = (k, a, draw) => { const c = Math.cos(a), s = Math.sin(a); k.turned(([x, y, z]) => [x * c + z * s, y, z * c - x * s], draw); };
/** `draw` stood on end: its z up the ship (`dir` -1: down it). */
export const upright = (k, draw, dir = 1) => k.turned(dir > 0 ? ([x, y, z]) => [x, z, -y] : ([x, y, z]) => [x, -z, y], draw);
/** `draw` with +y along `n` at `p`, its -z toward `ahead`, `s` as big. */
export function stood(k, p, n, ahead, s, draw) {
  const [R, U, F] = frame(n, ahead);
  k.turned(([x, y, z]) => [0, 1, 2].map((i) => p[i] + s * (R[i] * x + U[i] * y + F[i] * z)), draw);
}
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A stand's right, up and aft: up along `n`, forward as near `ahead` as it can. */
export function frame(n, ahead) {
  const U = unit(n), d = U.reduce((s, v, i) => s + v * ahead[i], 0), F = unit(ahead.map((v, i) => d * U[i] - v));
  return [cross(U, F), U, F];
}

/**
 * A solid through `secs` ([z, [[x, y], ...]], z rising, every outline with the same corners), cut every `step` along z so
 * it bends. `paint(j, z)` names the face on edge `j`; `ends` its two flat ends' paint (null: open). `at(j, u, z, off)` is a
 * point `u` of the way along edge j at z, `off` out from the face.
 */
export function loft(k, secs, { paint = () => 'patch', ends = ['dark', 'dark'], step = 99 } = {}) {
  const n = secs[0][1].length;
  let area = 0;
  secs[0][1].forEach(([x, y], i) => { const [a, b] = secs[0][1][(i + 1) % n]; area += x * b - a * y; });
  const turn = area > 0 ? 1 : -1;
  const outline = (z) => {
    let i = 0;
    while (i < secs.length - 2 && z > secs[i + 1][0]) i++;
    const [[z0, a], [z1, b]] = [secs[i], secs[i + 1]], t = (z - z0) / (z1 - z0);
    return a.map((p, j) => [lerp(p[0], b[j][0], t), lerp(p[1], b[j][1], t)]);
  };
  const at = (j, u, z, off = 0) => {
    const o = outline(z), a = o[j], b = o[(j + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [lerp(a[0], b[0], u) + (turn * off * dy) / l, lerp(a[1], b[1], u) - (turn * off * dx) / l, z];
  };
  const zs = [secs[0][0]];
  for (let i = 0; i < secs.length - 1; i++) { const m = Math.max(1, Math.ceil((secs[i + 1][0] - secs[i][0]) / step)); for (let s = 1; s <= m; s++) zs.push(lerp(secs[i][0], secs[i + 1][0], s / m)); }
  const lists = {}, uvs = {};
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < n; j++) {
    const [z0, z1] = [zs[i], zs[i + 1]], q = [at(j, 0, z0), at(j, 1, z0), at(j, 1, z1), at(j, 0, z1)], w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
    const uv = [[j * 1.7, z0], [j * 1.7 + w, z0], [j * 1.7 + w, z1], [j * 1.7, z1]], name = paint(j, (z0 + z1) / 2);
    if (!name) continue;
    (lists[name] ??= []).push(turn > 0 ? q : q.toReversed());
    (uvs[name] ??= []).push(turn > 0 ? uv : uv.toReversed());
  }
  for (const name of Object.keys(lists)) quads(k, lists[name], name, uvs[name]);
  [0, secs.length - 1].forEach((i, e) => {
    if (!ends[e]) return;
    const [z, o] = secs[i], list = [];
    for (const f of THREE.ShapeUtils.triangulateShape(o.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
      const p = f.map((v) => [o[v][0], o[v][1], z]);
      const up = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
      if ((up > 0) !== (e === 1)) [p[1], p[2]] = [p[2], p[1]];
      list.push([p[0], p[1], p[2], p[2]]);
    }
    quads(k, list, ends[e], list.map((q) => q.map(([x, y]) => [x, y])));
  });
  return { at, outline, z0: secs[0][0], z1: secs.at(-1)[0], turn, step };
}

/** A raised panel on face `j` of loft `h`, `u0..u1` across it and `z0..z1` along, `rise` proud, its edges cut and its sides closed. */
export function panel(k, h, j, [z0, z1], [u0, u1], { rise = 0.07, paint = 'body', cut = Math.min(0.05, rise * 0.7) } = {}) {
  const m = Math.max(1, Math.ceil((z1 - z0) / h.step)), list = [], uvs = [], off = [hash(z0, j) * 3, hash(u0, z1) * 3], q0 = h.at(j, u0, z0), q1 = h.at(j, u1, z0), wide = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]), du = Math.min(0.2, cut / (wide / (u1 - u0) || 1));
  const rows = [[u0, -0.03], [u0, rise - cut], [u0 + du, rise], [u1 - du, rise], [u1, rise - cut], [u1, -0.03]];
  for (let i = 0; i < m; i++) {
    const [a, b] = [lerp(z0, z1, i / m), lerp(z0, z1, (i + 1) / m)];
    for (let r = 0; r < 5; r++) {
      const [[ua, ra], [ub, rb]] = [rows[r], rows[r + 1]];
      list.push([h.at(j, ua, a, ra), h.at(j, ub, a, rb), h.at(j, ub, b, rb), h.at(j, ua, b, ra)]);
      uvs.push([[off[0] + ua * wide, off[1] + a], [off[0] + ub * wide, off[1] + a], [off[0] + ub * wide, off[1] + b], [off[0] + ua * wide, off[1] + b]]);
    }
  }
  for (const [z, e] of [[z0, 0], [z1, 1]]) { const q = [h.at(j, u0, z, -0.03), h.at(j, u1, z, -0.03), h.at(j, u1, z, rise - cut), h.at(j, u0, z, rise - cut)]; list.push(e ? q : q.toReversed()); uvs.push([[0, 0], [0, 0], [0, 0], [0, 0]]); }
  quads(k, h.turn > 0 ? list : list.map((q) => q.toReversed()), paint, h.turn > 0 ? uvs : uvs.map((q) => q.toReversed()));
}

/** Armour plates over face `j` of `h` from z0 to z1 in `across` strakes, their butts staggered, a dark seam between each. */
export function plating(k, h, j, [z0, z1], { across = 2, long = 2.2, gap = 0.05, salt = 0, rise = 0.07, edge = 0.04, odd = 0.14, paint = 'body', other = 'patch' } = {}) {
  for (let s = 0; s < across; s++) {
    const [u0, u1] = [edge + ((1 - 2 * edge) * s) / across, edge + ((1 - 2 * edge) * (s + 1)) / across];
    let z = z0, i = 0;
    while (z < z1 - 0.2) {
      let to = z + long * (0.6 + 0.8 * hash(i, salt + s * 7 + j));
      if (to > z1 - long * 0.35) to = z1;
      panel(k, h, j, [z + gap, to - gap], [u0 + 0.015, u1 - 0.015], { rise: rise + (hash(i, salt + s + 3) > 0.8 ? 0.05 : 0), paint: hash(i * 3 + s, salt + j * 5) < odd ? other : paint });
      z = to; i++;
    }
  }
}

/** A louvred vent let into face `j`: a dark frame with `n` slats across it. */
export function louvres(k, h, j, [z0, z1], [u0, u1], n = 6, rise = 0.14) {
  panel(k, h, j, [z0, z1], [u0, u1], { rise: rise * 0.6, paint: 'soot' });
  for (let i = 0; i < n; i++) { const z = lerp(z0, z1, (i + 0.25) / n); panel(k, h, j, [z, z + (z1 - z0) / n / 2.4], [u0 + 0.03, u1 - 0.03], { rise, paint: 'dark' }); }
}

/** Small lit windows along face `j` at `u`, from z0 to z1. */
export function windows(k, h, j, u, [z0, z1], { gap = 0.34, wide = 0.17, tall = 0.09, off = 0.02, on = 0.7, salt = 1, paint = 'lamp' } = {}) {
  const list = [];
  for (let z = z0, i = 0; z <= z1; z += gap, i++) {
    if (hash(i, salt + j) > on) continue;
    const a = h.at(j, 0, z), b = h.at(j, 1, z), du = tall / Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
    const q = [h.at(j, u - du, z, off), h.at(j, u + du, z, off), h.at(j, u + du, z + wide, off), h.at(j, u - du, z + wide, off)];
    list.push(h.turn > 0 ? q : q.toReversed());
  }
  quads(k, list, paint);
}

/** Small fittings scattered on face `j`: hatches, lockers, vents, a few pipes along it. */
export function clutter(k, h, j, [z0, z1], [u0, u1], n, salt = 0, big = 1) {
  for (let i = 0; i < n; i++) {
    const z = lerp(z0, z1, (i + hash(i, salt)) / n), u = lerp(u0, u1, hash(i, salt + 1)), a = h.at(j, 0, z), b = h.at(j, 1, z), w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const du = ((0.12 + 0.2 * hash(i, salt + 2)) * big) / w / 2, dz = (0.1 + 0.3 * hash(i, salt + 3)) * big;
    panel(k, h, j, [Math.max(z0, z - dz), Math.min(z1, z + dz)], [Math.max(0.02, u - du), Math.min(0.98, u + du)], { rise: 0.08 + 0.16 * hash(i, salt + 4) * big, paint: ['patch', 'dark', 'metal', 'dark'][i % 4] });
  }
}

/** An engine: an armoured eight-sided housing round a bell you see into, its mouth toward +z. */
export function engine(k, [x, y, z], r) {
  k.drum([x, y], [[z - r * 2.3, r * 1.12, r * 1.12, 'patch'], [z - r * 0.7, r * 1.24, r * 1.24, 'dark'], [z - r * 0.5, r * 1.1, r * 1.1, 'dark']], { ring: 'square', both: false });
  k.bell([x, y, z + r * 0.35], r, r, { seg: 20, both: false, still: true, long: 1, petals: 'dark' });
}

/** An outline out of its right half ([x, y] from the top down): the left's its mirror. */
export const mirrored = (half) => [...half, ...half.toReversed().filter(([x]) => x > 1e-6).map(([x, y]) => [-x, y])];
