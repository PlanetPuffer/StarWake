// The solid pieces both drawings are built of (the Ironmaw redesign's, docs/mockups/ironmaw-look): a solid lofted through
// cross sections, its plating, an engine and a small bridge. A unit here is 10 of the world's. Forward is -z, up +y.
import * as THREE from 'three';
import { quads, hash, lamp } from '../warship-bosses/parts.js';

export { hash, lamp, quads };
export const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * A solid through `secs` ([z, [[x, y], ...]], z rising, every outline with the same corners). `paint(j, z)` names the
 * face on edge `j` (corner j to the next) by its middle; `ends` the two flat ends' paint (null: open).
 * `at(j, u, z, off)` is a point `u` of the way along edge j at z, `off` out from the face.
 */
export function loft(k, secs, { paint = () => 'body', ends = ['dark', 'dark'] } = {}) {
  const n = secs[0][1].length;
  let area = 0;
  secs[0][1].forEach(([x, y], i) => { const [a, b] = secs[0][1][(i + 1) % n]; area += x * b - a * y; });
  const turn = area > 0 ? 1 : -1; // counter-clockwise seen from +z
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
  const lists = {};
  for (let i = 0; i < secs.length - 1; i++) {
    const [z0, z1] = [secs[i][0], secs[i + 1][0]];
    for (let j = 0; j < n; j++) {
      const q = [at(j, 0, z0), at(j, 1, z0), at(j, 1, z1), at(j, 0, z1)];
      (lists[paint(j, (z0 + z1) / 2)] ??= []).push(turn > 0 ? q : [q[3], q[2], q[1], q[0]]);
    }
  }
  for (const [name, list] of Object.entries(lists)) quads(k, list, name);
  [0, secs.length - 1].forEach((i, e) => {
    if (!ends[e]) return;
    const [z, o] = secs[i], flat = o.map(([x, y]) => new THREE.Vector2(x, y)), list = [];
    for (const f of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const p = f.map((v) => [o[v][0], o[v][1], z]);
      const up = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
      if ((up > 0) !== (e === 1)) [p[1], p[2]] = [p[2], p[1]];
      list.push([p[0], p[1], p[2], p[2]]);
    }
    quads(k, list, ends[e]);
  });
  return { at, outline, z0: secs[0][0], z1: secs.at(-1)[0], turn };
}

/** A raised panel on face `j` of loft `h`, `u0..u1` across it and `z0..z1` along, `rise` proud, its sides closed. */
export function panel(k, h, j, [z0, z1], [u0, u1], { rise = 0.07, paint = 'body' } = {}) {
  const top = [h.at(j, u0, z0, rise), h.at(j, u1, z0, rise), h.at(j, u1, z1, rise), h.at(j, u0, z1, rise)];
  const low = [h.at(j, u0, z0, -0.02), h.at(j, u1, z0, -0.02), h.at(j, u1, z1, -0.02), h.at(j, u0, z1, -0.02)];
  const list = [top, ...[0, 1, 2, 3].map((i) => [low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i]])];
  quads(k, h.turn > 0 ? list : list.map((q) => [q[3], q[2], q[1], q[0]]), paint);
}

/** Armour plates over face `j` of `h` from z0 to z1 in `across` strakes, their butts staggered, a dark seam between each. */
export function plating(k, h, j, [z0, z1], { across = 2, long = 2.2, gap = 0.07, salt = 0, rise = 0.07, edge = 0.04, odd = 0.16 } = {}) {
  for (let s = 0; s < across; s++) {
    const [u0, u1] = [edge + ((1 - 2 * edge) * s) / across, edge + ((1 - 2 * edge) * (s + 1)) / across];
    let z = z0, i = 0;
    while (z < z1 - 0.3) {
      let to = z + long * (0.6 + 0.8 * hash(i, salt + s * 7 + j));
      if (to > z1 - 0.8) to = z1;
      panel(k, h, j, [z + gap, to - gap], [u0 + 0.015, u1 - 0.015], { rise: rise + (hash(i, salt + s + 3) > 0.8 ? 0.05 : 0), paint: hash(i * 3 + s, salt + j * 5) < odd ? 'patch' : 'body' });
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
export function windows(k, h, j, u, [z0, z1], { gap = 0.42, wide = 0.2, tall = 0.09, off = 0.11, on = 0.8, salt = 1 } = {}) {
  const list = [];
  for (let z = z0, i = 0; z <= z1; z += gap, i++) {
    if (hash(i, salt + j) > on) continue;
    const e = Math.hypot(...[0, 1, 2].map((c) => h.at(j, 1, z)[c] - h.at(j, 0, z)[c])), du = tall / e / 2;
    const q = [h.at(j, u - du, z, off), h.at(j, u + du, z, off), h.at(j, u + du, z + wide, off), h.at(j, u - du, z + wide, off)];
    list.push(h.turn > 0 ? q : [q[3], q[2], q[1], q[0]]);
  }
  quads(k, list, 'lamp');
}

/** An engine: an armoured eight-sided housing round a big bell. */
export function engine(k, [x, y, z], r) {
  k.drum([x, y], [[z - r * 2.3, r * 1.12, r * 1.12, 'body'], [z - r * 0.7, r * 1.24, r * 1.24, 'patch'], [z - r * 0.5, r * 1.1, r * 1.1, 'dark']], { ring: 'square', both: false });
  k.bell([x, y, z + r * 0.35], r, r, { seg: 20, both: false, still: true, long: 1 });
}

/**
 * The bridge, the ship's one measure of size: a small raked house on a narrow neck, a single row of windows on each
 * face, a mast. `[x, y, z]` its foot.
 */
export function bridge(k, [x, y, z], { s = 1 } = {}) {
  const ring = (w, b, t) => [[x - w, y + b], [x + w, y + b], [x + w * 1.08, y + t * 0.62 + b * 0.38], [x + w * 0.7, y + t], [x - w * 0.7, y + t], [x - w * 1.08, y + t * 0.62 + b * 0.38]];
  loft(k, [[z - 1.0 * s, ring(0.62 * s, -0.3, 0.55 * s)], [z + 1.6 * s, ring(0.7 * s, -0.3, 0.75 * s)]], { paint: () => 'patch' });
  const B = loft(k, [[z - 0.75 * s, ring(0.8 * s, 0.75 * s, 0.95 * s)], [z - 0.25 * s, ring(1.15 * s, 0.6 * s, 1.55 * s)], [z + 1.1 * s, ring(1.05 * s, 0.6 * s, 1.55 * s)], [z + 1.7 * s, ring(0.7 * s, 0.75 * s, 1.25 * s)]], { paint: () => 'body' });
  for (const j of [1, 5]) windows(k, B, j, 0.5, [z - 0.2 * s, z + 0.95 * s], { gap: 0.3, wide: 0.15, tall: 0.11, off: 0.02, on: 1 });
  for (const a of [-0.45, -0.15, 0.15, 0.45]) lamp(k, [0.19, 0.11, 0.05], [x + a * s, y + 1.12 * s, z - 0.57 * s]);
  for (const [dx, h] of [[-0.45, 2.7], [0.35, 2.3]]) k.rod([x + dx * s, y + 1.4 * s, z + 0.8 * s], [x + dx * 1.3 * s, y + h * s, z + 1.7 * s], 0.06, { r1: 0.02, seg: 5, paint: 'metal' });
}
