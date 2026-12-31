// A navy's (or a rogue's) ship once the Bloom has it (the creature expansion, §1; sim/fusion.js): its builder's own drawing whole, in the Bloom's bone, plum and
// acid, a few hard shell plates laid along it with light in their seams, and one part of it, its right wing, its nose or its back, gone and grown again as the
// Bloom's own flyers are. All of it is fitted to the hull as it is drawn (`survey`), so every role of every builder has it. One material a hull, as any raider.
import { BLOOM_PAINT } from '../palettes.js';
import { createKit } from './kit.js';
import { drawRaider } from './raiders.js';
import { BONE, DARK, IVORY, LIGHT, PLUM, hash, mix, shellwork } from './shellparts.js';

const { sin, cos, min, max, abs } = Math, DEG = Math.PI / 180, ACID = BLOOM_PAINT.fire;
const add = (a, b, q = 1) => a.map((v, i) => v + b[i] * q), list = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// ---------- paint ----------
// The hull's bone is a little duller than the shell that grew on it: both are paints of the one material.
const OLD = { body: 'primer', patch: 'iron', accent: 'mark', dark: 'dark', glass: 'glass' };
/** Its paints, by slot. */
export const CAPTURED_PAINTS = { ...BLOOM_PAINT, body: 0xd0c6ab, patch: 0xe0d8c2, accent: 0x6b2c50, vein: ACID, fire: 0xb4f04a, lamp: ACID, glass: 0x1b1220, soot: 0x0c080e, primer: 0xb5ab92, iron: 0x978c75, mark: 0x6b2c50 };

// ---------- the hull it lies on ----------
const hulls = new Map();
/** `spec`'s hull as it is laid on: `reach`, its box `lo` to `hi`, `section(axis, at, within)`, how wide its body is (`body`, half) and what stands on it (`held`). */
function survey(spec) {
  const id = `${spec.role} ${spec.side} ${spec.alt ?? false}`;
  if (hulls.has(id)) return hulls.get(id);
  const k = createKit(), made = drawRaider(k, spec), g = k.finish(), p = g.attributes.position.array, part = g.attributes.part.array, faces = [], held = [...(made.mounts ?? [])];
  for (let i = 0; i < part.length; i += 3) {
    const f = [0, 3, 6].map((o) => [...p.slice(i * 3 + o, i * 3 + o + 3)]);
    if (k.parts[part[i]]?.name) held.push(f[0]); else faces.push(f);
  }
  g.dispose();
  const all = faces.flat(), lo = [0, 1, 2].map((i) => all.reduce((s, q) => min(s, q[i]), 0)), hi = [0, 1, 2].map((i) => all.reduce((s, q) => max(s, q[i]), 0));
  /** How far out along `way` from `from` the hull still is; 0 where there is none. */
  const reach = (from, way) => {
    let far = 0;
    for (const [a, b, c] of faces) {
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const h = [way[1] * f[2] - way[2] * f[1], way[2] * f[0] - way[0] * f[2], way[0] * f[1] - way[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
      if (abs(det) < 1e-9) continue;
      const s = [from[0] - a[0], from[1] - a[1], from[2] - a[2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (way[0] * q[0] + way[1] * q[1] + way[2] * q[2]) / det;
      if (v < 0 || u + v > 1) continue;
      far = max(far, (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det);
    }
    return far;
  };
  /** The box of the hull's section where `axis` is `at`, of its points no further out than `within`: `[lo, hi]`, or null. */
  const section = (axis, at, within = Infinity) => {
    const l = [Infinity, Infinity, Infinity], h = [-Infinity, -Infinity, -Infinity];
    for (const f of faces) for (let e = 0; e < 3; e++) {
      const a = f[e], b = f[(e + 1) % 3];
      if ((a[axis] - at) * (b[axis] - at) > 0 || a[axis] === b[axis]) continue;
      const q = mix(a, b, (at - a[axis]) / (b[axis] - a[axis]));
      if (abs(q[0]) <= within) for (let i = 0; i < 3; i++) { l[i] = min(l[i], q[i]); h[i] = max(h[i], q[i]); }
    }
    return l[0] === Infinity ? null : [l, h];
  };
  const high = (x) => { const s = section(0, x); return s ? s[1][1] - s[0][1] : 0; }, whole = high(0.02 * hi[0]);
  let body = 0.15 * hi[0];
  while (body < hi[0] && high(body) > 0.45 * whole) body += 0.04 * hi[0]; // out to where it is a wing, thin beside the body
  const hull = { reach, section, lo, hi, body: min(body, hi[0]), held, guns: made.guns, engines: k.engines.map((e) => [...e]) };
  hulls.set(id, hull);
  return hull;
}
/** A sheet over the hull: `ray(u, v)` its `[from, way]`, felt out once on a grid and eased over the hull's steps, never below them. `least`: how far out it lies where there is no hull. */
function draped(hull, ray, least = 0) {
  const n = 8, far = list(n + 1, (j) => list(n + 1, (i) => max(least, hull.reach(...ray(i / n, j / n)))));
  const near = (f, i, j) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => f[min(n, max(0, j + a))][min(n, max(0, i + b))]));
  const top = far.map((r, j) => r.map((_, i) => max(...near(far, i, j)))), soft = top.map((r, j) => r.map((x, i) => (x + near(top, i, j).reduce((s, y) => s + y, 0) / 9) / 2));
  const at = (u, v) => { const x = min(1, max(0, u)) * n, y = min(1, max(0, v)) * n, i = min(n - 1, Math.floor(x)), j = min(n - 1, Math.floor(y)); return mix(mix(soft[j][i], soft[j][i + 1], x - i), mix(soft[j + 1][i], soft[j + 1][i + 1], x - i), y - j); };
  return (u, v, up) => { const [from, way] = ray(u, v); return add(from, way, at(u, v) + up); };
}
/** Round a hull whose middle is [`x`, `y`], from angle `a0` to `a1` (degrees: 0 its right, 90 its top) and `z0` to `z1`; and over a wing, `x0` out to `x1`, over the share `q0` to `q1` of its chord. */
const round = (hull, [x, y], [a0, a1], [z0, z1], least) => draped(hull, (u, v) => { const a = mix(a0, a1, u) * DEG; return [[x, y, mix(z0, z1, v)], [cos(a), sin(a), 0]]; }, least);
const over = (hull, [x0, x1], [near, far]) => draped(hull, (u, v) => [[mix(x0, x1, v), -0.6, mix(mix(near[0], far[0], v), mix(near[1], far[1], v), u)], [0, 1, 0]], 0.6);

// ---------- shell ----------
/**
 * Plates grown over `S(u, v, up)`: `n` of them lapped along v, each to a broad pointed lip that stands over the next, acid light under them that shows in the seams only, a plum leaf under those in `plum`.
 * `t` thick, `lift` how far a lip stands off, `base` how far off the sheet they start, `lit` how far the light runs out past their sides.
 */
function laps(s, S, { n = 3, t, lift = 1.7 * t, base = 1.15 * t, lit = 0.025, plum = [1], salt = 1, nu = 3, nv = 1 } = {}) {
  const facing = (P) => add(P(0.5, 0.5, 1), P(0.5, 0.5, 0), -1);
  s.plate((u, v) => S(mix(-lit, 1 + lit, u), mix(0.02, 0.9, v), base * 0.5), { thin: true, nu, nv: 2, out: facing(S), paint: LIGHT });
  for (let i = 0; i < n; i++) {
    const lean = 0.7 * (hash(i, salt) - 0.5), a = i / n, step = 1 / n, last = i === n - 1, side = (k) => 0.05 * hash(i, salt + k);
    const P = (u, w, up = 0) => { const x = 2 * u - 1, tip = 1 - min(1, abs(x - lean) / (1 + abs(lean))) ** 1.5; return S(mix(side(2), 1 - side(3), u), a + step * ((i ? 0.12 : 0) + w * ((last ? 0.72 : 0.78) + (last ? 0.28 : 0.4) * tip)), base + lift * w ** 1.5 + up); };
    s.plate((u, w) => P(u, w), { t, nu, nv, bevel: 0.07, out: facing(P), paint: (i + salt) % 2 ? BONE : IVORY });
    if (plum.includes(i)) s.plate((u, w) => P(mix(0.06, 0.94, u), mix(0.6, last ? 1.2 : 1.3, w), -t * 0.7), { thin: true, nu: 3, nv: 1, out: facing(P), paint: PLUM });
  }
}


// ---------- grown again ----------
/** `draw()` less all of it whose middle `gone(x, y, z)` says is lost, its engines there too. */
function cut(k, gone, draw) {
  const had = k.engines.length;
  k.without((a, b, c) => gone(...[0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3)), draw);
  for (let i = k.engines.length - 1; i >= had; i--) if (gone(...k.engines[i])) k.engines.splice(i, 1);
}
/** Part of a tube, `r(v)` wide and high, about `mid(v)`, from angle `a0` to `a1` (degrees) and `z0` to `z1`. */
const tube = (mid, r, [a0, a1], [z0, z1]) => (u, v, up) => { const a = mix(a0, a1, u) * DEG, w = min(1, max(0, v)), [x, y] = mid(w), [rx, ry] = r(w); return [x + cos(a) * (rx + up), y + sin(a) * (ry + up), mix(z0, z1, v)]; };
/** A drive of the Bloom's at `at`, `r` wide: a lit throat half shut by `n` curved blades of shell. */
function iris(k, s, at, r, n = 5) {
  s.core(add(at, [0, 0, -0.45 * r]), [r * 0.88, r * 0.88, 0.3 * r], { nu: 8, nv: 4 });
  for (let i = 0; i < n; i++) s.plate((u, v) => { const a = (i + mix(0, 0.88, u)) / n * 2 * Math.PI + 1.1 * v, q = r * mix(1.04, 0.3, v); return [at[0] + cos(a) * q, at[1] + sin(a) * q, at[2] + r * (0.12 * u - 0.1 + 0.16 * v)]; }, { thin: true, nu: 2, nv: 2, out: [0, 0, 1], paint: i % 3 === 1 ? PLUM : BONE });
  k.engines.push([at[0], at[1], at[2] + 0.05 * r, r * 0.72, r * 0.72, -1]);
}
/** A dark cord for what is within, `a` to `b`. */
const cord = (s, a, b, [w0, h0], [w1, h1], side = [1, 0, 0]) => s.horn([a, b], [[w0, h0], [w1, h1]], { side, n: 6, rows: 1, tip: null, paint: DARK });

/** A wing: a thick blade of lapped plates over and under a dark core, light along its two edges, from `root` out to `tip` ([x, y, z] of its middle), `chord` ([root, middle, tip]) long and `high` thick, blunt at its end. */
function wing(s, t, { root, tip, chord, high, bow = 0, n = 3 }) {
  const mid = (v) => { const p = mix(root, tip, v); return [p[0], p[1] + bow * sin(v * Math.PI), p[2]]; }, long = (v) => mix(mix(chord[0], chord[1], min(1, v * 2)), chord[2], max(0, v * 2 - 1));
  const S = (sign) => (u, v, up) => { const w = min(1, max(0, v)), m = mid(v), x = 2 * u - 1; return [m[0], m[1] + sign * (high * (1 - 0.55 * w) * max(0, 1 - x * x) ** 0.6 + up + 0.1 * high), m[2] + x * long(w) / 2]; };
  cord(s, mid(-0.05), mid(0.93), [chord[0] * 0.4, high * 0.7], [chord[2] * 0.35, high * 0.3], [0, 0, 1]);
  laps(s, S(1), { n, t, lift: t, base: 0.5 * t, plum: [1], salt: 5 });
  laps(s, S(-1), { n: 2, t, lift: 0.4 * t, base: 0, plum: [], salt: 6 });
}
/** A nose or a back: shell over and under a dark core, light along the seams at its sides, lapped from `z0` back to `z1`; `bore`, how deep the lit throat is that a nose ends in, as the gunner's guns do. */
function pod(s, t, { mid, r, z0, z1, over = 3, under = 2, plum = [1], turn = 0, bore = 0 }) {
  cord(s, [...mid(0.04), mix(z0, z1, 0.04)], [...mid(0.96), mix(z0, z1, 0.96)], r(0.1).map((x) => x * 0.86), r(0.9).map((x) => x * 0.86));
  laps(s, tube(mid, r, [8 + turn, 168 + turn], [z0, z1]), { n: over, t, plum, salt: 7, nu: 4 });
  laps(s, tube(mid, r, [190 + turn, 350 + turn], [z0, z1]), { n: under, t, lift: 0.5 * t, base: 0.2 * t, plum: [], salt: 8, nu: 4 });
  if (bore) s.core([...mid(0), z0 + 0.5 * bore], [r(0)[0] * 0.93, r(0)[1] * 0.93, bore], { nu: 8, nv: 4 });
}

// ---------- the whole ship ----------
const NOSE = 0.3, BACK = 0.28; // how much of its length a lost nose and a lost back are
/** What of `h` is lost with each part, `gone(x, y, z)`. */
const LOST = {
  wing: (h) => (x) => x > 1.05 * h.body,
  nose: (h) => { const z0 = mix(h.lo[2], h.hi[2], NOSE); return (x, y, z) => z < z0 && abs(x) < 1.05 * h.body; },
  back: (h) => { const z1 = mix(h.hi[2], h.lo[2], BACK); return (x, y, z) => z > z1 && abs(x) < 1.05 * h.body; },
};
const winged = (h) => h.hi[0] > 1.5 * h.body;
/** The parts `spec`'s ship can have lost, one of which its seed picks: a wing if it has any, its nose, its back, but none that a turret stands on or that comes off by itself (sim/pieces.js). */
export function lossesOf(spec) {
  const h = survey(spec), free = Object.keys(LOST).filter((part) => (part !== 'wing' || winged(h)) && !h.held.some((at) => LOST[part](h)(...at)));
  return free.length ? free : ['nose'];
}

/** What grows where each part was, `t` thick. */
const GROW = {
  wing(k, s, t, h) {
    const at = (x) => h.section(0, x) ?? h.section(0, 0.9 * x), root = at(1.1 * h.body), out = at(0.93 * h.hi[0]), mid = at((h.body + h.hi[0]) / 2), long = (q) => q[1][2] - q[0][2];
    const m = (q, x) => [x, (q[0][1] + q[1][1]) / 2, (q[0][2] + q[1][2]) / 2], span = h.hi[0] - h.body;
    wing(s, t, { root: m(root, 0.7 * h.body), tip: m(out, 0.95 * h.hi[0]), chord: [long(root), max(long(mid), 0.35 * span), max(long(out), 0.3 * span)], high: max(0.06 * span, 0.09 * long(root)), bow: 0.05 * span });
  },
  nose(k, s, t, h) {
    const zc = mix(h.lo[2], h.hi[2], NOSE), [l, u] = h.section(2, zc, h.body), w = (u[0] - l[0]) / 2, high = (u[1] - l[1]) / 2, y = (u[1] + l[1]) / 2, L = h.hi[2] - h.lo[2];
    pod(s, t, { mid: () => [0, y], r: (v) => [w * (0.35 + 0.68 * v ** 0.6), high * (0.38 + 0.66 * v ** 0.6)], z0: h.lo[2] + 0.03 * L, z1: zc + 0.05 * L, over: 2, under: 1, plum: [0], bore: 0.05 * L });
  },
  back(k, s, t, h) {
    const zc = mix(h.hi[2], h.lo[2], BACK), [l, u] = h.section(2, zc, h.body), w = (u[0] - l[0]) / 2, high = (u[1] - l[1]) / 2, y = (u[1] + l[1]) / 2, L = h.hi[2] - h.lo[2], z1 = h.hi[2] - 0.02 * L;
    pod(s, t, { mid: () => [0, y], r: (v) => [w * (1.04 - 0.12 * v), high * (1.04 + 0.04 * v)], z0: zc - 0.05 * L, z1, over: 2, under: 1, plum: [0] });
    iris(k, s, [0, y, z1 - 0.03 * L], 0.8 * min(w, high));
  },
};

/** `spec` ({ role, side, alt }, as drawRaider's) captured, with its part `lost` (one of lossesOf) grown again, drawn into `k`; `middle` its middle radius. Returns what drawRaider does: its guns' mouths are where they were. */
export function drawCaptured(k, spec, lost, middle) {
  const h = survey(spec), gone = LOST[lost](h), t = 0.026 * middle, s = shellwork(k, { size: 0.1 * middle }), L = h.hi[2] - h.lo[2];
  let made;
  cut(k, gone, () => k.repainted(OLD, () => { made = drawRaider(k, spec); }));
  const from = h.lo[2] + (lost === 'nose' ? NOSE + 0.04 : 0.16) * L, to = h.hi[2] - (lost === 'back' ? BACK + 0.04 : 0.12) * L;
  laps(s, round(h, [0, 0], [28, 152], [from, to], 0.02 * middle), { n: 3, t, plum: [1] });
  if (winged(h)) for (const sign of lost === 'wing' ? [-1] : [1, -1]) {
    const x0 = 1.15 * h.body, x1 = mix(x0, h.hi[0], 0.8), a = h.section(0, x0), b = h.section(0, x1);
    if (a && b) laps(s, over(h, [sign * x0, sign * x1], [a, b].map(([l, u]) => [mix(l[2], u[2], 0.15), mix(l[2], u[2], 0.85)])), { n: 2, t, plum: sign > 0 ? [0] : [1], salt: 2 + (sign > 0) });
  }
  GROW[lost](k, s, t, h);
  for (const [gx, gy, gz] of made.guns) if (gone(gx, gy, gz + 0.05 * L)) { // a gun that stood on what is lost has a barrel of the Bloom's, its lit mouth where its shots leave
    cord(s, [gx, gy, gz + 0.14 * L], [gx, gy, gz + 0.01 * L], [2.6 * t, 2.6 * t], [2 * t, 2 * t]);
    s.core([gx, gy, gz + 0.012 * L], [1.3 * t, 1.3 * t, 0.012 * L], { nu: 6, nv: 3 });
  }
  return made;
}
