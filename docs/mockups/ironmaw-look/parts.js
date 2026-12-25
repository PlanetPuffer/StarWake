// What the three redesigns of the Ironmaw share: a solid lofted through cross sections (so a bow can be cut into pieces
// that open), its plating, and the fight's working parts, each drawn the same on every version so they are easy to find:
// saws, the turning railgun, power cells, shock-machine sockets, gears, belly vents, engines and a small bridge.
// A unit here is 10 of the world's. Forward is -z, up +y.
import * as THREE from 'three';
import { quads, hash, lamp } from '../warship-bosses/parts.js';

export { hash, lamp, quads };
export const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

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

/** Frame a surface at `p`: its outward `n`, and the two ways along it. */
export function frame(p, n, fwd = [0, 0, 1]) {
  const N = norm(n), A = norm(cross(Math.abs(N[2]) > 0.9 ? [0, 1, 0] : fwd, N)), B = cross(N, A);
  return { N, A, B, to: (a, b, h = 0) => add(add(add(p, A, a), B, b), N, h) };
}
/** A many-sided slab on a surface: radius `r` (`r1` at its top), from `h0` to `h1` out. */
const puck = (k, f, r, h0, h1, paint, { seg = 8, r1 = r } = {}) => k.rod(f.to(0, 0, h0), f.to(0, 0, h1), r, { r1, seg, paint });
/** A ring of armour round an opening on a surface: `seg` blocks' worth of wall, its middle left open. */
function collar(k, f, r0, r1, h0, h1, paint, seg = 8) {
  const at = (r, i, h) => { const a = ((i + 0.5) / seg) * TAU; return f.to(Math.cos(a) * r, Math.sin(a) * r, h); };
  const top = [], out = [], inn = [];
  for (let i = 0; i < seg; i++) {
    top.push([at(r0, i, h1), at(r1 * 0.94, i, h1), at(r1 * 0.94, i + 1, h1), at(r0, i + 1, h1)]);
    out.push([at(r1, i, h0), at(r1, i + 1, h0), at(r1 * 0.94, i + 1, h1), at(r1 * 0.94, i, h1)]);
    inn.push([at(r0, i + 1, h0), at(r0, i, h0), at(r0, i, h1), at(r0, i + 1, h1)]);
  }
  quads(k, [...top, ...out], paint);
  quads(k, inn, 'dark');
}

/** A shock machine in its socket, `r` across the half: the hatch's eight-sided frame, the machine's dish sunk in it. */
export function socket(k, p, n, r = 0.85) {
  const f = frame(p, n);
  puck(k, f, r * 1.02, -0.3, 0.06, 'soot', { seg: 8 });
  collar(k, f, r, r * 1.42, -0.2, 0.34, 'metal');
  puck(k, f, r * 0.72, 0.04, 0.22, 'dark', { seg: 12, r1: r * 0.8 });
  collar(k, f, r * 0.44, r * 0.64, 0.2, 0.28, 'lamp', 12);
  puck(k, f, r * 0.3, 0.2, 0.42, 'metal', { seg: 10, r1: r * 0.14 });
  k.detail(() => { for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; k.rod(f.to(Math.cos(a) * r, Math.sin(a) * r, 0.14), f.to(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0.22), 0.09, { seg: 5, paint: 'metal' }); } });
}

/** A gear that drives a saw or the bow, in an open housing on the flank: fine square teeth, spokes, a lit hub. */
export function gear(k, p, n, r = 0.72) {
  const f = frame(p, n);
  puck(k, f, r * 1.34, -0.3, 0.1, 'soot', { seg: 16 });
  collar(k, f, r * 1.3, r * 1.62, -0.2, 0.26, 'body', 6);
  collar(k, f, r * 0.62, r * 0.92, 0.1, 0.36, 'metal', 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, q = (rr, da, h) => f.to(Math.cos(a + da) * rr, Math.sin(a + da) * rr, h);
    const top = [q(r * 0.9, -0.1, 0.34), q(r * 1.12, -0.06, 0.34), q(r * 1.12, 0.06, 0.34), q(r * 0.9, 0.1, 0.34)];
    quads(k, [top, [q(r * 1.12, -0.06, 0.1), q(r * 1.12, 0.06, 0.1), q(r * 1.12, 0.06, 0.34), q(r * 1.12, -0.06, 0.34)]], 'metal');
  }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.5; k.rod(f.to(0, 0, 0.22), f.to(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, 0.22), r * 0.1, { seg: 4, paint: 'metal' }); }
  puck(k, f, r * 0.3, 0.1, 0.46, 'dark', { seg: 10 });
  puck(k, f, r * 0.16, 0.46, 0.5, 'lamp', { seg: 8 });
}

/** One power cell, let into a well on the back: a coaming round it, a capped canister lying in it, its charge strip lit. */
export function cell(k, [x, y, z], { lit = true, w = 1.15, l = 1.55 } = {}) {
  k.box([w + 0.12, 0.1, l + 0.12], [x, y + 0.02, z], { paint: 'soot', both: false, cut: 0 });
  for (const s of [1, -1]) {
    k.box([0.16, 0.34, l + 0.42], [x + s * (w / 2 + 0.13), y + 0.1, z], { paint: 'body', both: false, cut: 0.05 });
    k.box([w + 0.1, 0.34, 0.16], [x, y + 0.1, z + s * (l / 2 + 0.13)], { paint: 'body', both: false, cut: 0.05 });
  }
  k.box([w * 0.82, 0.42, l * 0.84], [x, y + 0.16, z], { paint: 'dark', both: false, cut: 0.14 });
  k.box([w * 0.3, 0.06, l * 0.66], [x, y + 0.39, z], { paint: lit ? 'lamp' : 'metal', both: false, cut: 0 });
  for (const d of [-0.3, 0, 0.3]) k.box([w * 0.9, 0.1, 0.1], [x, y + 0.38, z + d * l], { paint: 'metal', both: false, cut: 0.02 });
}

/** A belly vent: a framed grate, the furnace behind its slats (lit only while the bow is open). */
export function vent(k, [x, y, z], { w = 1.6, l = 2 } = {}) {
  k.box([w, 0.3, l], [x, y, z], { paint: 'soot', both: false, cut: 0 });
  k.box([w * 0.82, 0.06, l * 0.86], [x, y - 0.17, z], { paint: 'vein', both: false, cut: 0 });
  for (let i = 0; i < 6; i++) k.box([w * 0.9, 0.16, 0.12], [x, y - 0.24, z - l * 0.36 + (i * l * 0.72) / 5], { paint: 'dark', both: false, cut: 0.02 });
  for (const s of [1, -1]) { k.box([0.24, 0.42, l + 0.3], [x + s * (w / 2 + 0.06), y - 0.08, z], { paint: 'metal', both: false, cut: 0.07 }); k.box([w + 0.36, 0.42, 0.24], [x, y - 0.08, z + s * (l / 2 + 0.06)], { paint: 'metal', both: false, cut: 0.07 }); }
}

/**
 * A cutting disc: a thin plate with `teeth` fine teeth, round `c`, its axle along `axis`. Slits against the heat, a
 * clamping flange with its bolts, a lit hub. It turns by `spin`.
 */
export function disc(k, c, axis, R, { teeth = 76, thick = 0.2, faces = [1, -1], plate = 'patch', ring = 'dark' } = {}) {
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, b = TAU / teeth;
    const p = (r, t) => [Math.cos(a + t * b) * r, Math.sin(a + t * b) * r];
    if (!i) shape.moveTo(...p(R * 0.935, 0)); else shape.lineTo(...p(R * 0.935, 0));
    shape.lineTo(...p(R, 0.12)); shape.lineTo(...p(R * 0.975, 0.5));
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, R * 0.86, 0, TAU, true));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axis).normalize());
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 36 }).translate(0, 0, -thick / 2).applyQuaternion(q).translate(...c);
  k.other(g, 'metal');
  const n = norm(axis), at = (h) => add(c, n, h);
  k.rod(at(-thick * 0.4), at(thick * 0.4), R * 0.862, { seg: 40, paint: plate }); // the plate the toothed rim is set on
  for (const s of faces) {
    const f = frame(at((s * thick) / 2), n.map((v) => v * s));
    collar(k, f, R * 0.79, R * 0.815, 0, 0.02, ring, 36);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const d = (r, da) => f.to(Math.cos(a + da) * r, Math.sin(a + da) * r, 0.03); quads(k, [[d(R * 0.6, -0.02), d(R * 0.93, 0.085), d(R * 0.93, 0.105), d(R * 0.6, 0.012)]], 'soot'); }
    puck(k, f, R * 0.22, 0, 0.16, 'dark', { seg: 8 });
    puck(k, f, R * 0.12, 0.16, 0.3, 'body', { seg: 8, r1: R * 0.1 });
    k.detail(() => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; const b = f.to(Math.cos(a) * R * 0.17, Math.sin(a) * R * 0.17, 0.16); k.rod(b, add(b, f.N, 0.07), 0.07, { seg: 6, paint: 'metal' }); } });
  }
}

/**
 * The railgun on its turning ring at `p` (the ring's foot, on the deck): a low armoured house, two long rails braced
 * along their length with the shot's light between, turned by the sim (`turrets[0]`).
 */
export function railgun(k, [x, y, z], { long = 8.2 } = {}) {
  k.drum([x, 0], [[y - 0.6, 1.62, 1.62, 'dark'], [y + 0.18, 1.62, 1.62, 'body'], [y + 0.3, 1.45, 1.45, 'soot'], [y + 0.3, 0.01, 0.01, 'soot']], { stand: [0, z], seg: 24, both: false });
  k.move([x, y, z], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    const H = loft(k, [[z - 1.3, house(x, y, 0.75, 0.55)], [z - 0.4, house(x, y, 1.25, 1.2)], [z + 1.2, house(x, y, 1.2, 1.15)], [z + 2.0, house(x, y, 0.8, 0.7)]], { paint: (j) => (j === 2 ? 'body' : 'patch') });
    panel(k, H, 2, [z - 0.3, z + 1.1], [0.12, 0.88], { rise: 0.08 });
    for (const s of [1, -1]) k.box([0.3, 0.45, 0.8], [x + s * 1.2, y + 0.75, z + 0.3], { paint: 'dark', both: false, cut: 0.08 });
    lamp(k, [0.5, 0.08, 0.06], [x, y + 0.98, z - 0.78]);
    const Y = y + 0.95, tip = z - long;
    for (const s of [1, -1]) {
      k.box([0.24, 0.5, long - 1], [x + s * 0.36, Y, tip + (long - 1) / 2], { paint: 'patch', both: false, cut: 0.07 });
      k.box([0.14, 0.14, long - 2], [x + s * 0.56, Y - 0.2, tip + long / 2], { paint: 'dark', both: false, cut: 0 });
    }
    k.box([0.14, 0.1, long - 1.6], [x, Y, tip + long / 2 - 0.6], { paint: 'soot', both: false, cut: 0 });
    for (let d = 0.35; d < long - 1.5; d += 1.15) k.box([1.36, 0.88, 0.36], [x, Y - 0.05, tip + d], { paint: 'dark', both: false, cut: 0.1 });
    k.box([1.5, 1.05, long * 0.42], [x, Y - 0.02, z - 0.9 - long * 0.21], { paint: 'body', both: false, cut: 0.28 });
    for (const s of [1, -1]) k.box([0.1, 0.22, long * 0.3], [x + s * 0.77, Y, z - 0.9 - long * 0.21], { paint: 'soot', both: false, cut: 0 });
  }, { far: true });
}
const house = (x, y, w, t) => [[x - w, y + 0.15], [x + w, y + 0.15], [x + w, y + t * 0.6], [x + w * 0.55, y + t], [x - w * 0.55, y + t], [x - w, y + t * 0.6]];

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

/**
 * The furnace throat on the hull's front face at `z`: an armoured frame round a bed of fire, and across it what breaks
 * up whatever is pulled in: an iris of blades in a round throat, two ridged rollers in a flat one.
 */
export function throat(k, [x, y, z], w, h, { ring = 'square' } = {}) {
  k.drum([x, y], [[z - 0.02, w * 1.24, h * 1.24, 'patch'], [z - 0.62, w * 1.14, h * 1.16, 'metal'], [z - 0.62, w, h, 'dark'], [z - 0.05, w * 0.96, h * 0.95, 'dark']], { ring, seg: 12, both: false });
  k.drum([x, y], [[z - 0.1, w * 0.97, h * 0.96, 'fire', 0.3], [z - 0.11, w * 0.6, h * 0.55, 'fire', 0.55], [z - 0.12, w * 0.25, h * 0.2, 'fire', 0.75], [z - 0.13, 0.001, 0.001, 'fire', 0.82]], { ring, seg: 12, both: false });
  if (ring === 'round') {
    const n = 9, at = (r, a, d) => [x + Math.cos(a) * w * r, y + Math.sin(a) * h * r, z - d];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, step = TAU / n;
      quads(k, [[at(1, a, 0.45), at(0.42, a + step * 0.9, 0.28), at(0.42, a + step * 1.2, 0.28), at(1, a + step * 0.55, 0.45)]], i % 2 ? 'dark' : 'patch');
    }
    return;
  }
  for (const s of [1, -1]) {
    const yy = y + s * h * 0.55, r = h * 0.3;
    k.rod([x - w * 0.93, yy, z - 0.34], [x + w * 0.93, yy, z - 0.34], r, { seg: 10, paint: 'dark' });
    for (const a of [-0.75, -0.25, 0.25, 0.75]) k.box([w * 1.8, 0.09, 0.14], [x, yy + r * a, z - 0.36 - r * Math.sqrt(1 - a * a * 0.8)], { paint: 'patch', both: false, cut: 0.02 });
  }
}

/** A drive shaft from a gear to what it turns, in its bearings. */
export function drive(k, a, b, r = 0.2) {
  k.rod(a, b, r, { seg: 8, paint: 'metal' });
  for (const t of [0.12, 0.5, 0.88]) { const at = (u) => [0, 1, 2].map((c) => lerp(a[c], b[c], u)); k.rod(at(t - 0.06), at(t + 0.06), r * 1.8, { seg: 8, paint: 'dark' }); }
}

/** A straight shear blade: a long hard edge standing `tall` off a face, from `a` to `b` along z, in short lengths. */
export function shear(k, a, b, [w, tall], n = 6) {
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map((c) => lerp(a[c], b[c], (i + 0.04) / n)), q = [0, 1, 2].map((c) => lerp(a[c], b[c], (i + 0.96) / n));
    k.rod(p, q, Math.max(w, tall) / 2, { seg: 4, paint: 'patch' });
  }
}

/** A ten-cornered section: flat deck, a shoulder slope, a side, a slope to a flat keel. Edges: 0 deck, 1 shoulder, 2 side, 3 under slope, 4 keel, then the left's, 5 to 9. */
export const ring = (w, t, b, [deck, up, down, keel] = [0.5, 0.4, 0.4, 0.45]) => {
  const r = [[deck * w, t], [w, up * t], [w, -down * b], [keel * w, -b]];
  return [[0, t], ...r, [0, -b], ...[...r].reverse().map(([x, y]) => [-x, y])];
};
export const hullOf = (k, stations, share, o) => loft(k, stations.map(([z, w, t, b]) => [z, ring(w, t, b, share)]), o);
/** Which face of the right is the left's edge `j`, so both flanks are plated alike. */
export const BOTH = [[0, 9], [1, 8], [2, 7], [3, 6], [4, 5]];
export function skin(k, h, spans, { salt = 0, faces = [0, 1, 2, 3, 4], across = [1, 2, 2, 1, 1], ...o } = {}) {
  for (const f of faces) for (const j of BOTH[f]) for (const [z0, z1] of spans) plating(k, h, j, [z0, z1], { across: across[f], salt: salt + f * 11, ...o });
}
/**
 * A jaw's inner face, `p(u, z)` a point on it: two long channels with the furnace's heat in them, running into the
 * throat, under heavy dark ribs.
 */
export function innards(k, p, out, [z0, z1], { n = 3, u0 = 0.06, u1 = 0.94 } = {}) {
  const raise = (v, h) => v.map((c, i) => c + out[i] * h);
  const slab = (a, b, c, d, h, paint) => {
    const low = [p(a, c), p(b, c), p(b, d), p(a, d)], top = low.map((v) => raise(v, h));
    quads(k, [top, ...[0, 1, 2, 3].map((i) => [low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i]])], paint);
  };
  const long = (z1 - z0) / (n * 2), at = (u) => u0 + (u1 - u0) * u;
  for (let i = 0; i < n * 2; i++) {
    const [c, d] = [z0 + i * long, z0 + (i + 1) * long];
    for (const [a, b] of [[0.27, 0.32], [0.68, 0.73]]) slab(at(a), at(b), c, d, 0.04, 'vein'); // the channels
    for (const [a, b, paint] of [[0, 0.25, 'dark'], [0.34, 0.66, 'patch'], [0.75, 1, 'dark']]) slab(at(a), at(b), c, d, 0.16, paint);
  }
  for (let i = 0; i < n; i++) { const z = z0 + ((i + 0.55) * (z1 - z0)) / n; slab(at(0), at(1), z, z + 0.34, 0.3, 'dark'); }
}
