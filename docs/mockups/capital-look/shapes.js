// What the capital ships of this mockup are built from besides the ship kit (src/gen/shipkit/kit.js): blades swept along a
// curve, arches of them, and rooms let into a hull. One of the kit's units is UNIT of the world's; forward -z, up +y.
import * as THREE from 'three';

export const UNIT = 10;
export const TAU = Math.PI * 2;
/** A fixed scatter in [0, 1). */
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const SIDES = [1, -1];

const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Triangles by paint, put into kit `k` a paint at a time. */
export function soup() {
  const by = {};
  const quad = (a, b, c, d, paint, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    const t = (by[paint] ??= { p: [], uv: [] });
    t.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    t.uv.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]);
  };
  return {
    quad,
    /** The quad a b c d, turned so that it faces `way`. */
    facing: (way, a, b, c, d, paint) => {
      const n = cross(sub(b, a), sub(c, a)), l = (p, q) => Math.hypot(...sub(p, q)), w = l(a, b), h = l(b, c);
      if (dot(n, way) >= 0) quad(a, b, c, d, paint, [[0, 0], [w, 0], [w, h], [0, h]]); else quad(a, d, c, b, paint, [[0, 0], [0, h], [w, h], [w, 0]]);
    },
    into: (k) => { for (const [paint, { p, uv }] of Object.entries(by)) k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)), paint); },
  };
}

/** A skin through closed `rows` of points, each faced out from its own row's middle, its ends shut. `paint(i, j)` (null: a hole). */
export function loft(k, rows, { paint = () => 'body', ends = [true, true] } = {}) {
  const s = soup(), mid = rows.map((r) => [0, 1, 2].map((c) => r.reduce((t, p) => t + p[c], 0) / r.length));
  const m = rows[0].length;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) {
    const name = paint(i, j), q = [rows[i][j], rows[i][(j + 1) % m], rows[i + 1][(j + 1) % m], rows[i + 1][j]];
    if (!name) continue;
    const c = [0, 1, 2].map((d) => (q[0][d] + q[1][d] + q[2][d] + q[3][d]) / 4 - (mid[i][d] + mid[i + 1][d]) / 2);
    s.facing(c, ...q, name);
  }
  for (const [on, i, o] of [[ends[0], 0, 1], [ends[1], rows.length - 1, rows.length - 2]]) if (on) for (let j = 0; j < m; j++) s.facing(sub(mid[i], mid[o]), mid[i], rows[i][j], rows[i][(j + 1) % m], mid[i], paint(Math.min(i, rows.length - 2), j) ?? 'body');
  s.into(k);
}

/** A blade's section: [share of its chord from the leading edge, share of its half thickness], the outer face then the inner. */
const BLADE = [[0, 0], [0.1, 0.62], [0.32, 1], [0.7, 0.92], [1, 0.42], [1, -0.42], [0.7, -0.92], [0.32, -1], [0.1, -0.62]];

/**
 * A blade swept along a curve: `at(t)` gives `{ p, out, lead, trail, thick }` for t from 0 to 1: a point, the unit way its outer
 * face looks, and how far its chord runs ahead of the point (-z) and behind it. `t0` to `t1` of it in `n` lengths; `grow`
 * stands it that much proud; `chord` ([from, to] shares) only that much of it. `spot(t, c, off)`: a point on its outer
 * (`off` > 0) or inner face, `c` of the way back.
 */
export function blade(at, { grow = 0 } = {}) {
  const point = (t, c, h) => { const q = at(t), z = q.p[2] - q.lead + (q.lead + q.trail) * c; return [q.p[0] + q.out[0] * h, q.p[1] + q.out[1] * h, z]; };
  const half = (t) => at(t).thick / 2;
  const across = (c) => { let i = 0; const s = BLADE.slice(0, 5); while (i < 3 && s[i + 1][0] < c) i++; return s[i][1] + ((s[i + 1][1] - s[i][1]) * (c - s[i][0])) / (s[i + 1][0] - s[i][0]); };
  return {
    at,
    spot: (t, c, off = 0) => point(t, c, Math.sign(off || 1) * (half(t) * across(c)) + off),
    draw(k, { t0 = 0, t1 = 1, n = 16, paint = () => 'body', proud = grow, chord = [0, 1], ends } = {}) {
      const sect = chord[0] === 0 && chord[1] === 1 ? BLADE : [[chord[0], across(chord[0])], [mix(...chord, 0.5), across(mix(...chord, 0.5))], [chord[1], across(chord[1])], [chord[1], -across(chord[1])], [mix(...chord, 0.5), -across(mix(...chord, 0.5))], [chord[0], -across(chord[0])]];
      loft(k, Array.from({ length: n + 1 }, (_, i) => { const t = mix(t0, t1, i / n); return sect.map(([c, h]) => point(t, c + Math.sign(c - 0.5) * (proud ? 0.012 : 0), h * half(t) + Math.sign(h) * proud)); }), { paint, ends });
    },
  };
}

/**
 * An arch over (`up` 1) or under (-1) the ship: a horseshoe of blade `wide` across its half and `tall` from its spring at height `y`,
 * its feet drawn in at `foot` radians past its flanks. Its flank stands at `z`; its crown is `sweep` ahead, on a curve. `chord` [at
 * the flank, at the crown, at the foot] and `thick` likewise.
 */
export function arch({ z, y = 0, wide, tall, up = 1, sweep, chord, thick, foot = 0.6, foots = foot, back = 0.3, pow = 2, span = [0, 1] }) {
  const most = Math.PI / 2;
  return blade((q) => {
    const t = mix(span[0], span[1], q), a = mix(-most - foots, most + foot, t), c = Math.cos(a), s = Math.sin(a), high = Math.max(0, c), low = Math.max(0, -c);
    const p = [wide * s, y + up * tall * c * (c < 0 ? 0.9 : 1), z - sweep * high ** pow + low * sweep * back];
    const n = [s / wide, (up * c) / tall], l = Math.hypot(...n), of = ([f, cr, ft]) => (c >= 0 ? mix(f, cr, high ** 1.3) : mix(f, ft, low / Math.sin(foot || 1)));
    const w = of(chord), th = of(thick);
    return { p, out: [n[0] / l, n[1] / l], lead: w * 0.45, trail: w * 0.55, thick: th, a };
  });
}

const V = (p) => new THREE.Vector3(...p);
/**
 * A blade swept along any curve: `at(t)` gives `{ p, face, wide, thick }`: a point, the way its outer face looks, its width across
 * (along the curve's own side) and its thickness. `spot(t, c, off)`: a point on its outer (`off` >= 0) or inner face, `c` (-1 to 1) across it.
 */
export function strap(at, { section = [[-1, 0], [-0.82, 0.55], [-0.4, 0.95], [0.4, 0.95], [0.82, 0.55], [1, 0], [0.82, -0.55], [0.4, -0.95], [-0.4, -0.95], [-0.82, -0.55]] } = {}) {
  const frame = (t) => {
    const q = at(t), a = V(at(Math.max(0, t - 0.004)).p), way = V(at(Math.min(1, t + 0.004)).p).sub(a).normalize(), face = V(q.face), n = face.addScaledVector(way, -face.dot(way)).normalize(), side = new THREE.Vector3().crossVectors(way, n);
    return { ...q, n, side, way };
  };
  const high = (c) => { const x = Math.abs(c); return x < 0.4 ? 0.95 : x < 0.82 ? mix(0.95, 0.55, (x - 0.4) / 0.42) : mix(0.55, 0, (x - 0.82) / 0.18); };
  const put = ({ p, n, side }, a, b) => V(p).addScaledVector(side, a).addScaledVector(n, b).toArray();
  return {
    at, frame,
    spot: (t, c, off = 0) => { const f = frame(t); return put(f, (c * f.wide) / 2, Math.sign(off || 1) * (high(c) * f.thick) / 2 + off); },
    draw(k, { t0 = 0, t1 = 1, n = 16, paint = () => 'body', proud = 0, across = null, ends } = {}) {
      const sect = across ? [[across[0], high(across[0])], [across[1], high(across[1])], [across[1], -high(across[1])], [across[0], -high(across[0])]] : section;
      loft(k, Array.from({ length: n + 1 }, (_, i) => { const f = frame(mix(t0, t1, i / n)); return sect.map(([a, b]) => put(f, (a * f.wide) / 2 + Math.sign(a) * proud * 0.6, (b * f.thick) / 2 + Math.sign(b) * proud)); }), { paint, ends });
    },
  };
}
/** A smooth curve through `points`. */
export const curve = (points) => { const c = new THREE.CatmullRomCurve3(points.map(V), false, 'centripetal'); return (t) => c.getPointAt(clamp(t)).toArray(); };
/** `keys` ([t, value], t rising) at t, eased between them. */
export const keyed = (keys) => (t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], q = clamp((t - a[0]) / (b[0] - a[0])); return mix(a[1], b[1], q * q * (3 - 2 * q)); };
