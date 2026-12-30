// What the Bloom's cruiser is made of (crescent.js): the Ovarch's paints and light, lapped armour over any run of outlines,
// the winch that throws its lines, the spitter, the ribbed engine horn, the command house.
// Lengths are the kit's; forward is -z, up +y.
import * as THREE from 'three';
import { hash, torn, face } from './fittings.js';
import { TAU, lerp, stood } from './ringwork.js';

export { TAU, hash, lerp };
export const AHEAD = [0, 0, -1];

/** The Ovarch's own, red where it holds wrecks and acid green on what throws a line. */
export const LOOK = {
  paints: { body: 0x847d74, patch: 0x50394a, dark: 0x291b28, metal: 0x8b816f, accent: 0x6d3b5c, flesh: 0xa4584a, soot: 0x0b0c0f, glass: 0x0a1118, vein: 0xe2503c, lamp: 0xb6f258, fire: 0x86e04a },
  fill: 0.6, window: 0.95, lamp: 0.95, lines: 0.6, edges: 0.32,
  flame: { color: 0x8fe060, long: 46, radius: 200, burn: 0.4 },
};

const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mid = (ps) => [0, 1, 2].map((i) => ps.reduce((s, p) => s + p[i], 0) / ps.length);
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/** Quads in one paint, each laid on the panel map by its own size. */
export function faces(k, list, paint) {
  if (!list.length) return;
  const pos = [], uv = [];
  for (const [i, [a, b, c, d]] of list.entries()) {
    const w = Math.hypot(...sub(b, a)), h = Math.hypot(...sub(d, a)), u = hash(i, a[2]) * 3, v = hash(a[0], i) * 3;
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(u, v, u + w, v, u + w, v + h, u, v, u + w, v + h, u, v + h);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.other(g, paint);
}

/** A tile of armour on the quad a, b, c, d: `rise` proud of it, drawn in by `gap`, its edges sloped. */
export function tile(k, [a, b, c, d], { rise = 0.08, gap = 0.05, paint = 'body', slope = 0.05 } = {}) {
  let n = cross(sub(c, a), sub(d, b));
  const l = Math.hypot(...n);
  if (l < 1e-6) return;
  n = n.map((v) => v / l);
  const q = [a, b, c, d], inset = (g) => q.map((p, i) => {
    const [e, f] = [q[(i + 1) % 4], q[(i + 3) % 4]], u = sub(e, p), v = sub(f, p), lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    return p.map((x, j) => x + (u[j] / lu) * Math.min(g, lu * 0.3) + (v[j] / lv) * Math.min(g, lv * 0.3));
  });
  const lift = (ps, h) => ps.map((p) => p.map((x, i) => x + n[i] * h)), lo = lift(inset(gap), -0.03), hi = lift(inset(gap + slope), rise);
  faces(k, [hi, ...lo.map((p, i) => [p, lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]])], paint);
}

/**
 * A closed solid through `rings` of points, each ring as many, its flat ends stripped across from point j to its opposite
 * (so an arch, its outside then its inside back, closes too). `paint(i, j)` a face's paint, `ends` its two ends' (null:
 * open), `armour(i, j)` the tile on it ({ paint, rise, gap, cut: how many along it, skew: how far the seams between are off even, layer: a second plate over some }) or nothing. Any winding: turned to face out.
 */
export function solid(k, rings, { paint = () => 'patch', ends = ['dark', 'dark'], armour = () => null } = {}) {
  const n = rings[0].length, sides = [], caps = [[], []];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) sides.push({ i, j, q: [rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n], rings[i + 1][j]] });
  for (let j = 0; j < Math.floor((n - 1) / 2); j++) {
    const across = (r) => [r[j], r[j + 1], r[n - 2 - j], r[n - 1 - j]];
    caps[0].push(across(rings[0]).reverse());
    caps[1].push(across(rings.at(-1)));
  }
  const volume = [...sides.map((s) => s.q), ...caps[0], ...caps[1]].reduce((s, [a, b, c, d]) => s + dot(a, cross(b, c)) + dot(a, cross(c, d)), 0);
  const out = (q) => (volume < 0 ? q.toReversed() : q), lists = {};
  for (const { i, j, q } of sides) {
    const name = paint(i, j), on = armour(i, j);
    if (name) (lists[name] ??= []).push(out(q));
    if (!on) continue;
    const { cut = 1, skew = 0, layer = false, ...look } = on, [a, b, c, d] = q, seam = (m) => m / cut + (m > 0 && m < cut ? skew : 0);
    for (let m = 0; m < cut; m++) { const [s, t] = [seam(m), seam(m + 1)]; 
      const on = out([mix(a, d, s), mix(b, c, s), mix(b, c, t), mix(a, d, t)]);
      tile(k, on, look);
      if (layer && hash(i * 7 + j, m + a[2]) > 0.66) tile(k, on, { ...look, rise: look.rise + 0.09, gap: 0.2 + 0.12 * hash(m, j) }); // a second plate over some
    }
  }
  caps.forEach((c, e) => { if (ends[e]) (lists[ends[e]] ??= []).push(...c.map(out)); });
  for (const [name, list] of Object.entries(lists)) faces(k, list, name);
}

/** `ring` swelled `g` about its own middle, or about `about`. */
const swell = (ring, g, about = mid(ring)) => ring.map((p) => p.map((v, i) => about[i] + (v - about[i]) * g));
/**
 * Lapped armour along `at(t)` (the ring of points at t): a lame between each two of `stops`, its after edge standing over
 * the next one's front with a thick ivory lip. `out(j)`: whether face j shows (else it is dark and bare); `about(t)`: what
 * it swells about; `cut`: the tiles along each face; `under(j)`: whether face j is one of the plum ones, off the light.
 */
export function lames(k, at, stops, { out = () => true, under = () => false, about = null, cut = 2, lap = 0.3, salt = 0, swells = [0.95, 1.05, 1.03], ends = ['patch', 'patch'], rise = 0.12 } = {}) {
  const way = Math.sign(stops[1] - stops[0]);
  for (let i = 0; i < stops.length - 1; i++) {
    const t0 = stops[i], t1 = stops[i + 1] + way * lap, edge = t1 - way * Math.min(0.28 * (lap / 0.3), Math.abs(t1 - t0) * 0.2);
    const rings = [t0, edge, t1].map((t, m) => swell(at(t), swells[m], about?.(t)));
    solid(k, rings, {
      ends, paint: (m, j) => (!out(j) ? 'dark' : m ? (under(j) ? 'patch' : 'metal') : under(j) ? 'accent' : 'patch'),
      armour: (m, j) => (out(j) && !m ? { layer: true, cut: Math.max(1, cut - (hash(i + j * 3, salt) > 0.6)), skew: 0.36 * (hash(i * 3 + j, salt + 5) - 0.5), gap: 0.035, rise: rise + 0.06 * Math.round(hash(i * 5 + j, salt + 2)), paint: under(j) ? 'patch' : 'body' } : null),
    });
  }
}

/** A block between two quads (each four corners in turn). */
export const block = (k, a, b, paint = 'patch') => solid(k, [a, b], { paint: () => paint, ends: [paint, paint] });
/** A plain box by its spans. */
export const brick = (k, [x0, x1], [y0, y1], [z0, z1], paint) => block(k, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], paint);

const ringed = (k, rows, seg = 14) => k.drum([0, 0], rows.map(([h, r, paint]) => [h, r, r, paint]), { stand: [0, 0], seg, both: false });
/**
 * Winch `name` at `at`, facing out along `n`, `r` its size: a spool under a heavy armoured hood, the line's lit throat at
 * its top. Its throat glows with its dial. Shot off, a burst ring and a stump of line are left.
 */
export function winch(k, rig, name, at, n, r) {
  stood(k, at, n, Math.abs(n[2]) > 0.9 ? [0, 1, 0] : AHEAD, r, () => ringed(k, [[-0.6, 1.3, 'patch'], [0.1, 1.24, 'accent'], [0.16, 1.05, 'dark'], [0.02, 0.98, 'soot'], [0.02, 0.01, 'soot']]));
  rig.act(name, {}, () => stood(k, at, n, Math.abs(n[2]) > 0.9 ? [0, 1, 0] : AHEAD, r, () => {
    ringed(k, [[-0.1, 0.62, 'dark'], [0.12, 0.62, 'dark'], [0.12, 0.98, 'metal'], [0.26, 0.98, 'metal'], [0.26, 0.66, 'accent'], [0.7, 0.66, 'accent'], [0.7, 1.0, 'metal'], [0.92, 0.94, 'body'], [1.3, 0.58, 'metal'], [1.42, 0.56, 'metal'], [1.42, 0.42, 'lamp'], [1.1, 0.32, 'lamp'], [1.1, 0.01, 'lamp']], 14);
    for (const y of [0.36, 0.48, 0.6]) ringed(k, [[y - 0.03, 0.66, 'lamp'], [y, 0.72, 'lamp'], [y + 0.03, 0.66, 'lamp']], 14);
    for (let i = 0; i < 4; i++) { // the hood's four cheeks
      const a = (i / 4) * TAU + 0.4, p = (rr, y, d) => [Math.cos(a + d) * rr, y, Math.sin(a + d) * rr];
      block(k, [p(1.22, 0.05, -0.34), p(1.22, 0.05, 0.34), p(0.98, 0.05, 0.36), p(0.98, 0.05, -0.36)], [p(1.0, 1.05, -0.24), p(1.0, 1.05, 0.24), p(0.8, 1.05, 0.26), p(0.8, 1.05, -0.26)], 'body');
    }
  }));
  rig.act(name, { when: 'gone' }, () => stood(k, at, n, Math.abs(n[2]) > 0.9 ? [0, 1, 0] : AHEAD, r, () => {
    torn(k, face([0, -0.1, 0], [1, 0, 0], [0, 0, -1]), { L: 1.8, H: 1.8, D: 0.35, salt: at[1] + at[2] });
    ringed(k, [[-0.1, 0.5, 'soot'], [0.3, 0.42, 'soot'], [0.34, 0.01, 'soot']], 7);
  }));
}

/**
 * Spitter `name`, a grown gun low in its collar at `at`, facing out along `n` (square to the ship's length), `r` its size: a short ribbed barrel
 * laid forward, aimed by its fitting's `yaw` (about `n`) and `pitch` (up off the hull), run back by `kick`.
 */
export function spitter(k, rig, name, at, n, r) {
  const right = cross(n, [0, 0, 1]), about = (axis, by) => axis.map((v) => v * by); // a moving part turns about the ship's own axes, not its stand's
  stood(k, at, n, AHEAD, r, () => {
    ringed(k, [[-0.75, 1.3, 'patch'], [0.02, 1.12, 'accent'], [0.02, 1.0, 'dark'], [-0.06, 0.96, 'dark'], [-0.06, 0.01, 'soot']], 12);
    rig.act(name, {}, () => k.move([0, 0, 0], ({ fittings }) => ({ turn: about(n, fittings[name].yaw) }), () => {
      ringed(k, [[-0.06, 0.8, 'body'], [0.35, 0.78, 'body'], [0.78, 0.6, 'body'], [0.96, 0.34, 'body'], [1.0, 0.01, 'body']], 10);
      const { hinge: y, mouth } = SPITTER;
      k.move([0, y, 0], ({ fittings }) => ({ turn: about(right, fittings[name].pitch), slide: [0, 0, 0.3 * r * fittings[name].kick] }), () => {
        k.drum([0, y], [[-mouth, 0.17, 0.17, 'lamp'], [-mouth, 0.27, 0.27, 'metal'], [-1.75, 0.3, 0.3, 'dark'], [-1.7, 0.21, 0.21, 'dark'], [-1.25, 0.23, 0.23, 'metal'], [-1.2, 0.3, 0.3, 'metal'], [-1.0, 0.3, 0.3, 'accent'], [-0.95, 0.27, 0.27, 'accent'], [-0.3, 0.36, 0.36, 'dark']], { seg: 10, both: false });
      });
    }));
  });
  rig.act(name, { when: 'gone' }, () => stood(k, at, n, AHEAD, r, () => torn(k, face([0, -0.1, 0], [1, 0, 0], [0, 0, -1]), { L: 1.5, H: 1.5, D: 0.3, salt: at[2] })));
}
/** A spitter's own lengths: its barrel's hinge over its foot, and its mouth ahead of that. */
export const SPITTER = Object.freeze({ hinge: 0.66, mouth: 2.0 });

/** A thorn `long` from `foot` along `way`: bone, a vein of light up two of its sides to a lit point. */
export function thorn(k, foot, way, long) {
  const to = (f) => foot.map((v, i) => v + way[i] * long * f);
  k.rod(to(0), to(0.45), 0.13, { r1: 0.11, seg: 6, paint: 'metal' });
  k.rod(to(0.45), to(0.62), 0.14, { r1: 0.11, seg: 6, paint: 'lamp' });
  k.rod(to(0.62), to(1), 0.09, { r1: 0.012, seg: 6, paint: 'metal' });
}

/**
 * Peak `name` at `at`, the end of a horn, its beam's throat along `n`, `r` its size: four claws of bone round a lit eye that comes to a point. It
 * lights with its dial. Shot off, a burst collar is left.
 */
export function peak(k, rig, name, at, n, r) {
  const over = [0, n[2], -n[1]];
  stood(k, at, n, over, r, () => ringed(k, [[-1.9, 0.55, 'patch'], [-0.7, 0.95, 'accent'], [-0.15, 1.02, 'metal'], [-0.1, 0.8, 'dark'], [-0.3, 0.62, 'soot'], [-0.3, 0.01, 'soot']], 12));
  rig.act(name, {}, () => stood(k, at, n, over, r, () => {
    ringed(k, [[-0.35, 0.6, 'lamp'], [0.1, 0.66, 'lamp'], [0.5, 0.42, 'lamp'], [1.0, 0.02, 'lamp']], 10);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4, p = (rr, y, d) => [Math.cos(a + d) * rr, y, Math.sin(a + d) * rr];
      block(k, [p(1.06, -0.4, -0.36), p(1.06, -0.4, 0.36), p(0.78, -0.4, 0.4), p(0.78, -0.4, -0.4)], [p(1.2, 0.6, -0.2), p(1.2, 0.6, 0.2), p(0.98, 0.6, 0.22), p(0.98, 0.6, -0.22)], 'body');
      k.rod(p(1.08, 0.55, 0), p(0.62, 1.55, 0), 0.17, { r1: 0.03, seg: 5, paint: 'metal' });
    }
  }));
  rig.act(name, { when: 'gone' }, () => stood(k, at, n, over, r, () => torn(k, face([0, -0.25, 0], [1, 0, 0], [0, 0, -1]), { L: 1.7, H: 1.7, D: 0.5, salt: at[1] })));
}

/**
 * Seat `name`, the cup a shell pod sits in, grown out of the horn at `at`, its pod out along `n`, `r` its size: five short plates its horns hold on by, a dark
 * well, and a ring of light about that, seen once it is empty. Shot open, one side of it is burst and its light is out.
 */
export function seat(k, rig, name, at, n, r) {
  const over = Math.abs(n[2]) > 0.9 ? [0, 1, 0] : AHEAD, stand = (draw) => stood(k, at, n, over, r, draw);
  const plate = (i, long = 1) => {
    const a = (i / 5) * TAU + 0.3, p = (rr, y, d) => [Math.cos(a + d) * rr, y, Math.sin(a + d) * rr];
    block(k, [p(1.24, -0.7, -0.44), p(1.24, -0.7, 0.44), p(0.98, -0.7, 0.44), p(0.98, -0.7, -0.44)], [p(1.32, 0.05, -0.42), p(1.32, 0.05, 0.42), p(1.04, 0.05, 0.42), p(1.04, 0.05, -0.42)], 'body');
    if (long > 0.5) block(k, [p(1.32, 0.05, -0.36), p(1.32, 0.05, 0.36), p(1.04, 0.05, 0.36), p(1.04, 0.05, -0.36)], [p(1.2, 0.62, -0.12), p(1.2, 0.62, 0.12), p(1.02, 0.62, 0.12), p(1.02, 0.62, -0.12)], 'patch');
  };
  stand(() => {
    ringed(k, [[-2.1, 1.32, 'accent'], [-0.6, 1.16, 'accent'], [0.02, 1.02, 'metal'], [0.02, 0.92, 'dark'], [-0.3, 0.74, 'dark'], [-0.3, 0.01, 'soot']], 15);
    for (const i of [0, 2, 3]) plate(i);
  });
  rig.act(name, {}, () => stand(() => {
    ringed(k, [[0.02, 0.92, 'lamp'], [-0.09, 0.85, 'lamp']], 15);
    ringed(k, [[-0.3, 0.42, 'metal'], [-0.16, 0.36, 'metal'], [-0.16, 0.01, 'lamp']], 9);
    for (const i of [1, 4]) plate(i);
  }));
  rig.act(name, { when: 'gone' }, () => stand(() => { for (const i of [1, 4]) plate(i, 0); torn(k, face([0, -0.3, 0], [1, 0, 0], [0, 0, -1]), { L: 1.4, H: 1.4, D: 0.3, salt: at[1] + at[0] }); }));
}

/** A living engine at [x, y], its mouth at `z`, `r` its size: a ribbed horn, blades grown round its lip. */
export function horn(k, [x, y, z], r, long = 2.2) {
  const t = (f) => z - long * f * r;
  k.drum([x, y], [[t(1.5), r * 0.7, r * 0.7, 'patch'], [t(1.0), r * 1.2, r * 1.2, 'accent'], [t(0.92), r * 1.02, r * 1.02, 'patch'], [t(0.5), r * 1.16, r * 1.16, 'accent'], [t(0.36), r * 0.96, r * 0.96, 'dark']], { seg: 12, both: false });
  k.bell([x, y, z], r * 0.9, r * 0.9, { seg: 14, both: false, still: true, long: 0.9, petals: 'patch', collar: 'dark' });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3, p = (rr, zz) => [x + Math.cos(a) * rr, y + Math.sin(a) * rr, zz];
    k.rod(p(r * 1.12, t(1.0)), p(r * 1.22, z + r * 0.1), r * 0.17, { r1: r * 0.08, seg: 5, paint: 'metal' });
  }
}

/** A command house: stepped armour at `at`, `s` its size, lit slits round its bridge, two feelers raked aft. */
export function house(k, [x, y, z], s) {
  k.place([x, y, z], s, () => {
    k.hull([[-1.9, 0.5, 0.25, 0.5], [-1.2, 0.95, 0.55, 0.5], [1.3, 1.0, 0.6, 0.5], [1.9, 0.7, 0.3, 0.5]], { section: 'belt', paint: 'body' });
    k.hull([[-1.0, 0.45, 0.85, 0.1], [-0.6, 0.72, 1.1, 0.1], [0.8, 0.72, 1.15, 0.1], [1.2, 0.4, 0.8, 0.1]], { section: 'belt', paint: 'patch' });
    k.hull([[-0.85, 0.4, 0.2, 0.2, 0, 1.3], [-0.45, 0.62, 0.3, 0.3, 0, 1.3], [0.5, 0.6, 0.3, 0.3, 0, 1.3], [0.8, 0.34, 0.2, 0.2, 0, 1.3]], { section: 'belt', paint: 'body' });
    for (let i = -3; i <= 3; i++) k.box([0.1, 0.08, 0.08], [i * 0.15, 1.28, -0.72 + Math.abs(i) * 0.02], { paint: 'vein', both: false, cut: 0 });
    for (const e of [1, -1]) for (let i = 0; i < 5; i++) k.box([0.06, 0.08, 0.14], [e * 0.7, 0.72, -0.5 + i * 0.28], { paint: 'vein', both: false, cut: 0 });
    for (const e of [0.35, -0.35]) k.rod([e, 1.4, 0.3], [e * 1.2, 1.95, 1.5], 0.08, { r1: 0.03, seg: 5, paint: 'metal' });
  });
}

/** What burns where a fitting was, in the world's units. */
export const burns = (unit, at, out, r, long, smoke = 0) => ({ at: at.map((v) => v * unit), out, r, long, smoke });
