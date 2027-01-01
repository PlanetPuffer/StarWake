// A navy's (or a rogue's) ship once the Bloom has it (the creature expansion, §1; sim/fusion.js): its builder's own drawing whole, in the Bloom's bone, plum and
// acid, a few hard shell plates laid along it with light in their seams, and one part of it, its right wing, its nose or its back, gone and grown again as the
// Bloom's own flyers are. All of it is fitted to the hull as it is drawn (`survey`), so every role of every builder has it. One material a hull, as any raider.
import { createKit } from './kit.js';
import { mouthsOf, raiderSteps } from './raiders.js';
import { BONE, DARK, IVORY, LIGHT, PLUM, cross, hash, mix, shellwork } from './shellparts.js';

const { sin, cos, min, max, abs } = Math, DEG = Math.PI / 180;
const add = (a, b, q = 1) => a.map((v, i) => v + b[i] * q), list = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// ---------- paint ----------
// The hull's bone is a little duller than the shell that grew on it: both are paints of the one material.
const OLD = { body: 'primer', patch: 'iron', accent: 'mark', dark: 'dark', glass: 'dark' }; // (no canopy shows the sky: none looks out of it)
/** Whose old bone goes further, or the model check reads them too dark: the band round each mine is bone, and a pulsedrone's whole horn (a rogue's dish of odd plates reads as it is). */
const boned = ({ role, side }) => (role === 'minelayer' ? { accent: 'primer' } : role === 'pulsedrone' && side !== 'rogue' ? { accent: 'primer', dark: 'iron' } : null);
// ---------- the hull it lies on ----------
const hulls = new Map();
/** Drop what has been surveyed, some megabytes of it: render/kitbuild.js does, once no build is waiting for it. How many are held. */
export const forgetHulls = () => hulls.clear(), hullsHeld = () => hulls.size;
/** `spec`'s hull as it is laid on, a slice at a time: `reach`, its box `lo` to `hi`, `section(axis, at, within)`, how wide its body is (`body`, half), what of it a lost back is (`back`, `drives`: STERN), what moves there (`hinge`), what stands on it or moves (`held`) and how many triangles it is (`count`). */
function* survey(spec) {
  const id = `${spec.role} ${spec.side} ${spec.alt ?? false}`;
  if (hulls.has(id)) return hulls.get(id);
  const k = createKit(), made = yield* raiderSteps(k, spec);
  yield;
  const g = yield* k.finishSteps({ shade: false }), p = g.attributes.position.array, part = g.attributes.part.array, held = [...(made.mounts ?? [])], lo = [0, 0, 0], hi = [0, 0, 0];
  let n = 0;
  const f = new Float32Array(p.length); // nine numbers a face, of those that do not move
  for (let i = 0; i < part.length; i += 3) {
    if (k.parts[part[i]]?.name) { held.push([...p.slice(i * 3, i * 3 + 3)]); continue; }
    for (let j = 0; j < 9; j++) { const x = f[n++] = p[i * 3 + j]; lo[j % 3] = min(lo[j % 3], x); hi[j % 3] = max(hi[j % 3], x); }
  }
  const count = part.length / 3, faces = f.slice(0, n), hinges = k.parts.map((q) => q.at);
  /** The hinge of the moving part that most of the hull from `x0` to `x1` across is on; null if it stands still. */
  const hinge = (x0, x1) => {
    const on = new Map();
    for (let i = 0; i < part.length; i += 3) { const x = (p[3 * i] + p[3 * i + 3] + p[3 * i + 6]) / 3; if (x >= min(x0, x1) && x <= max(x0, x1)) on.set(part[i], (on.get(part[i]) ?? 0) + 1); }
    return hinges[[...on].sort((a, b) => b[1] - a[1])[0]?.[0]] ?? null;
  };
  g.dispose();
  yield;
  /** Where in `faces` those are that cross `at` along `axis`. */
  const crossing = (axis, at) => { const some = []; for (let o = 0; o < n; o += 9) { const a = faces[o + axis], b = faces[o + 3 + axis], c = faces[o + 6 + axis]; if (min(a, b, c) <= at && max(a, b, c) >= at) some.push(o); } return some; };
  /** How far out along `way` from `from` the hull still is, of the faces `among`; 0 where there is none. */
  const reach = (from, way, among) => {
    let far = 0;
    for (const o of among) {
      const ax = faces[o], ay = faces[o + 1], az = faces[o + 2], e0 = faces[o + 3] - ax, e1 = faces[o + 4] - ay, e2 = faces[o + 5] - az, f0 = faces[o + 6] - ax, f1 = faces[o + 7] - ay, f2 = faces[o + 8] - az;
      const h0 = way[1] * f2 - way[2] * f1, h1 = way[2] * f0 - way[0] * f2, h2 = way[0] * f1 - way[1] * f0, det = e0 * h0 + e1 * h1 + e2 * h2;
      if (abs(det) < 1e-9) continue;
      const s0 = from[0] - ax, s1 = from[1] - ay, s2 = from[2] - az, u = (s0 * h0 + s1 * h1 + s2 * h2) / det;
      if (u < 0 || u > 1) continue;
      const q0 = s1 * e2 - s2 * e1, q1 = s2 * e0 - s0 * e2, q2 = s0 * e1 - s1 * e0, v = (way[0] * q0 + way[1] * q1 + way[2] * q2) / det;
      if (v >= 0 && u + v <= 1) far = max(far, (f0 * q0 + f1 * q1 + f2 * q2) / det);
    }
    return far;
  };
  /** The box of the hull's section where `axis` is `at`, of its points no further out than `within`: `[lo, hi]`, or null. */
  const section = (axis, at, within = Infinity) => {
    const l = [Infinity, Infinity, Infinity], h = [-Infinity, -Infinity, -Infinity];
    for (const o of crossing(axis, at)) for (let e = 0; e < 3; e++) {
      const a = o + 3 * e, b = o + 3 * ((e + 1) % 3), x = faces[a + axis], y = faces[b + axis];
      if ((x - at) * (y - at) > 0 || x === y) continue;
      const q = [0, 1, 2].map((i) => mix(faces[a + i], faces[b + i], (at - x) / (y - x)));
      if (abs(q[0]) <= within) for (let i = 0; i < 3; i++) { l[i] = min(l[i], q[i]); h[i] = max(h[i], q[i]); }
    }
    return l[0] === Infinity ? null : [l, h];
  };
  const high = (x) => { const s = section(0, x); return s ? s[1][1] - s[0][1] : 0; }, whole = high(0.02 * hi[0]);
  let body = 0.15 * hi[0];
  while (body < hi[0] && high(body) > 0.45 * whole) body += 0.04 * hi[0]; // out to where it is a wing, thin beside the body
  const hull = { back: BACK, ...STERN[spec.role], reach, crossing, section, lo, hi, body: min(body, hi[0]), held, count, hinge };
  hulls.set(id, hull);
  return hull;
}
/** A sheet over the hull: `ray(u, v)` its `[from, way]`, all of one `v` in one plane across `axis`, felt out once on a grid and eased over the hull's steps. What is narrower than two cells of the grid, or stands off it far past the rest (a fin, a hoop round it), is let through: the sheet never climbs it. `least`: how far out it lies where there is no hull. */
function draped(hull, axis, ray, least = 0) {
  const n = 8, far = list(n + 1, (j) => { const row = hull.crossing(axis, ray(0, j / n)[0][axis]); return list(n + 1, (i) => max(least, hull.reach(...ray(i / n, j / n), row))); });
  const near = (f, i, j) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => f[min(n, max(0, j + a))][min(n, max(0, i + b))]));
  const each = (f, of) => f.map((r, j) => r.map((_, i) => of(...near(f, i, j)))), some = far.flat().sort((a, b) => a - b), most = STANDS * some[some.length >> 1];
  const top = each(each(each(far.map((r) => r.map((x) => min(x, max(most, least)))), min), max), max), soft = top.map((r, j) => r.map((x, i) => (x + near(top, i, j).reduce((s, y) => s + y, 0) / 9) / 2));
  const at = (u, v) => { const x = min(1, max(0, u)) * n, y = min(1, max(0, v)) * n, i = min(n - 1, Math.floor(x)), j = min(n - 1, Math.floor(y)); return mix(mix(soft[j][i], soft[j][i + 1], x - i), mix(soft[j + 1][i], soft[j + 1][i + 1], x - i), y - j); };
  return (u, v, up) => { const [from, way] = ray(u, v); return add(from, way, at(u, v) + up); };
}
const STANDS = 1.7; // how many times as far out as its middle height a sheet may lie
/** Round a hull whose middle is [`x`, `y`], from angle `a0` to `a1` (degrees: 0 its right, 90 its top) and `z0` to `z1`; and over a wing, `x0` out to `x1`, over the share `q0` to `q1` of its chord. */
const round = (hull, [x, y], [a0, a1], [z0, z1], least) => draped(hull, 2, (u, v) => { const a = mix(a0, a1, u) * DEG; return [[x, y, mix(z0, z1, v)], [cos(a), sin(a), 0]]; }, least);
const over = (hull, [x0, x1], [near, far]) => draped(hull, 0, (u, v) => [[mix(x0, x1, v), -0.6, mix(mix(near[0], far[0], v), mix(near[1], far[1], v), u)], [0, 1, 0]], 0.6);

// ---------- shell ----------
/**
 * Plates grown over `S(u, v, up)`: `n` of them lapped along v, each to a broad pointed lip that stands over the next, acid light under them that shows in the seams only, a plum leaf under those in `plum`; at their root the first of them and the light run into the hull.
 * `t` thick, `lift` how far a lip stands off, `base` how far off the sheet they start, `lit` how far the light runs out past their sides. `grown`: plum lies under every plate instead of the light, which is only a line along each lip but the last.
 */
function laps(s, S, { n = 3, t, lift = 1.7 * t, base = 1.15 * t, lit = 0.025, plum = [1], salt = 1, nu = 3, nv = 1, grown = false } = {}) {
  const facing = (P) => add(P(0.5, 0.5, 1), P(0.5, 0.5, 0), -1);
  // Far off a plate is one sheet, and what lies under its lip is not seen.
  if (!grown) s.plate((u, v) => S(mix(-lit, 1 + lit, u), mix(0.02, 0.9, v), v ? base * (s.fine ? 0.5 : 0) : -0.9 * t), { thin: true, nu, nv: 2, out: facing(S), paint: LIGHT });
  for (let i = 0; i < n; i++) {
    const lean = 0.7 * (hash(i, salt) - 0.5), a = i / n, step = 1 / n, last = i === n - 1, side = (k) => 0.05 * hash(i, salt + k);
    const P = (u, w, up = 0) => { const x = 2 * u - 1, tip = 1 - min(1, abs(x - lean) / (1 + abs(lean))) ** 1.5; return S(mix(side(2), 1 - side(3), u), a + step * ((i ? 0.12 : 0) + w * ((last ? 0.72 : 0.78) + (last ? 0.28 : 0.4) * tip)), (i || w > 0 ? base + lift * w ** 1.5 : -0.5 * t) + up); };
    // Far off a plate is two across, its middle on the lip's point: it reaches as far as the near one.
    const point = (lean + 1) / 2, across = s.fine ? (u) => u : (u) => (u < 0.5 ? mix(0, point, 2 * u) : mix(point, 1, 2 * u - 1));
    s.plate((u, w) => P(across(u), w), { t, nu: s.fine ? nu : 2, nv, bevel: 0.07, thin: !s.fine, out: facing(P), paint: (i + salt) % 2 ? BONE : IVORY });
    if (plum.includes(i)) s.plate((u, w) => P(mix(0.06, 0.94, across(u)), mix(0.6, last ? 1.2 : 1.3, w), -t * 0.7), { thin: true, nu: s.fine ? 3 : 2, nv: 1, out: facing(P), paint: PLUM }); // (far off too: it stands out past the lip)
    if (!grown) continue;
    // Under a grown one lies plum, cut as the plate is, so that no facet of it comes through (higher far off, where the plate's own middle is lower: it reaches as far); the light is a line along its lip, above the plum, thinner far off where no bevel narrows it.
    s.plate((u, w) => P(mix(-0.04, 1.04, across(u)), mix(0, last ? 0.97 : 1.3, w), -(s.fine ? 1.1 : 0.45) * t), { thin: true, nu: s.fine ? nu : 2, nv: 1, out: facing(P), paint: PLUM });
    if (!last) { const line = (s.fine ? 1 : 0.65) * min(0.06, 0.7 * t / Math.hypot(...add(P(point, 1), P(point, 0), -1))); s.plate((u, w) => P(mix(0.03, 0.97, across(u)), mix(0.97, 1 + line, w), -(s.fine ? 0.6 : 0.2) * t), { thin: true, nu: s.fine ? nu : 2, nv: 1, out: facing(P), paint: LIGHT }); }
  }
}

// ---------- grown again ----------
/** The pieces the triangles `some` of `p` (nine numbers each) make: for each its piece, a number, the same for those that share a corner. */
function pieces(some, p) {
  const of = Int32Array.from(some, (_, i) => i), met = new Map(), root = (i) => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; };
  some.forEach((n, i) => {
    for (let c = 9 * n; c < 9 * n + 9; c += 3) {
      const key = `${Math.round(p[c] * 200)},${Math.round(p[c + 1] * 200)},${Math.round(p[c + 2] * 200)}`, other = met.get(key);
      if (other === undefined) met.set(key, i); else of[root(i)] = root(other);
    }
  });
  return of.map((_, i) => root(i));
}
/** How many of each there are in `list`. */
const tally = (list) => { const n = new Map(); for (const a of list) n.set(a, (n.get(a) ?? 0) + 1); return n; };
/**
 * `draw(k)` less what `gone(x, y, z)` says is lost, its engines there too. A moving part goes or stays whole, as its middle does, and goes with what it rides on; so does a piece of the
 * hull most of which is lost. Any other piece the cut runs through goes triangle by triangle, each by its middle (a sliver, such as a seam's, by any corner: it would stand out past the rest as a needle), and the largest bit left of it stays: nothing of the old hull hangs
 * about what grew in its place. It is drawn twice, first on a kit of its own: what is there is known only when all of it is.
 */
function* cut(k, gone, draw) {
  const first = createKit({ fine: k.fine });
  yield* draw(first);
  yield;
  const g = yield* first.finishSteps({ flat: true }), p = g.attributes.position.array, part = list(p.length / 9, (i) => g.attributes.part.array[3 * i]), all = [...part.keys()];
  const at = (i, c) => (p[9 * i + c] + p[9 * i + 3 + c] + p[9 * i + 6 + c]) / 3, corner = (i, v) => [p[9 * i + 3 * v], p[9 * i + 3 * v + 1], p[9 * i + 3 * v + 2]];
  const sliver = (i) => { const [a, b, c] = [0, 1, 2].map((v) => corner(i, v)), e = add(b, a, -1), f = add(c, a, -1), long = max(Math.hypot(...e), Math.hypot(...f), Math.hypot(...add(c, b, -1))); return Math.hypot(...cross(e, f)) < 0.05 * long * long; };
  const lost = all.map((i) => gone(at(i, 0), at(i, 1), at(i, 2)) || (sliver(i) && [0, 1, 2].some((v) => gone(...corner(i, v)))));
  g.dispose();
  yield;
  const of = [...pieces(all, p)], size = tally(of), went = tally(of.filter((_, i) => lost[i])), bare = new Set([...went].filter(([a, n]) => 2 * n > size.get(a)).map(([a]) => a));
  const whole = tally(part), middle = first.parts.map(() => [0, 0, 0]);
  part.forEach((q, i) => { if (q >= 0) for (let c = 0; c < 3; c++) middle[q][c] += at(i, c) / whole.get(q); });
  const off = (q) => q >= 0 && ((whole.has(q) && gone(...middle[q])) || off(first.parts[q].on));
  const drop = all.map((i) => (part[i] >= 0 ? off(part[i]) : lost[i] || bare.has(of[i])));
  yield;
  const halved = new Set(of.filter((_, i) => lost[i])), left = all.filter((i) => part[i] < 0 && !drop[i] && halved.has(of[i])), bits = pieces(left, p), long = tally(bits), most = new Map();
  left.forEach((i, j) => { if (!(long.get(most.get(of[i])) >= long.get(bits[j]))) most.set(of[i], bits[j]); });
  left.forEach((i, j) => { drop[i] = most.get(of[i]) !== bits[j]; });
  yield;
  let n = 0;
  yield* k.without(() => drop[n++], () => draw(k));
  const engines = k.engines.splice(0);
  k.engines.push(...engines.filter((e) => (e[5] >= 0 ? !off(e[5]) : !gone(...e))));
}
/** Part of a tube, `r(v)` wide and high, about `mid(v)`, from angle `a0` to `a1` (degrees) and `z0` to `z1`. */
const tube = (mid, r, [a0, a1], [z0, z1]) => (u, v, up) => { const a = mix(a0, a1, u) * DEG, w = min(1, max(0, v)), [x, y] = mid(w), [rx, ry] = r(w); return [x + cos(a) * (rx + up), y + sin(a) * (ry + up), mix(z0, z1, v)]; };
/** A drive of the Bloom's at `at`, `r` wide: a lit throat half shut by `n` curved blades of shell that stand on its rim. */
function iris(k, s, at, r, n = 5) {
  s.core(add(at, [0, 0, -0.45 * r]), [r * 0.88, r * 0.88, 0.3 * r], { nu: 8, nv: 4 });
  for (let i = 0; i < n; i++) s.plate((u, v) => { const a = (i + mix(0, 0.88, u)) / n * 2 * Math.PI + 1.1 * v, q = r * mix(0.88, 0.3, v); return [at[0] + cos(a) * q, at[1] + sin(a) * q, at[2] + r * (0.12 * u - 0.5 + 0.56 * v)]; }, { thin: true, nu: 2, nv: 2, out: [0, 0, 1], paint: i % 3 === 1 ? PLUM : BONE });
  k.engines.push([at[0], at[1], at[2] + 0.05 * r, r * 0.72, r * 0.72, -1]);
}
/** The inside of a grown end, from its shell's lips in to `inner` ([x, y] half, at `z`): without it you look through the end at the sky. Its rim stands just within the lips. */
const lining = (s, mid, r, [z0, z1], inner, z) => s.plate((u, v) => {
  const a = 2 * Math.PI * u, rim = 0.92 - 0.02 * sin(a), [x, y] = mid(rim), [rx, ry] = r(rim);
  return [x + cos(a) * mix(inner[0], rx, v), y + sin(a) * mix(inner[1], ry, v), mix(z, mix(z0, z1, rim), v)];
}, { thin: true, nu: 10, nv: 1, out: [0, 0, 1], paint: PLUM });
/** A dark cord for what is within, `a` to `b`: five-sided, the most a horn has far off, so it reaches as far there (a wing's can show in the outline). */
const cord = (s, a, b, [w0, h0], [w1, h1], side = [1, 0, 0]) => s.horn([a, b], [[w0, h0], [w1, h1]], { side, n: 5, rows: 1, tip: null, paint: DARK });

/** A wing: a thick blade of lapped plates over and under a dark core, light in their seams, from `root` out to `tip` ([x, y, z] of its middle), `chord` ([root, middle, tip]) long and `high` thick, blunt at its end. */
function* wing(s, t, { root, tip, chord, high, bow = 0, n = 3 }) {
  const mid = (v) => { const p = mix(root, tip, v); return [p[0], p[1] + bow * sin(v * Math.PI), p[2]]; }, long = (v) => mix(mix(chord[0], chord[1], min(1, v * 2)), chord[2], max(0, v * 2 - 1));
  const S = (sign) => (u, v, up) => { const w = min(1, max(0, v)), m = mid(v), x = 2 * u - 1; return [m[0], m[1] + sign * (high * (1 - 0.55 * w) * max(0, 1 - x * x) ** 0.6 + up + 0.1 * high), m[2] + x * long(w) / 2]; };
  // The core lies as the shell does, its chord fore and aft at each step out (a horn's would stand square to the wing's sweep, and so out past it), in and out with the three chords.
  for (const sign of [1, -1]) s.plate((u, w) => { const v = w < 0.5 ? mix(-0.05, 0.5, 2 * w) : mix(0.5, 0.93, 2 * w - 1), [x, y, z] = mid(v), a = u * Math.PI; return [x, y + sign * sin(a) * high * (0.7 - 0.4 * max(0, v)), z + cos(a) * long(max(0, v)) * 0.4]; }, { thin: true, nu: 2, nv: 2, out: [0, sign, 0], paint: DARK });
  laps(s, S(1), { n, t, lift: t, base: 0.5 * t, plum: [], salt: 5, grown: true });
  yield;
  laps(s, S(-1), { n: 2, t, lift: 0.4 * t, base: 0, plum: [], salt: 6, grown: true });
}
/** A nose or a back: shell over and under a dark core, light in the seams between its plates, lapped from `z0` back to `z1`; `bore`, how deep the lit throat is that a nose ends in, as the gunner's guns do; `end`, how far back the dark goes (past 1: into the hull behind), `nv` the steps along a plate (a nose, round along its length, needs two), `last` its width there, a share of the shell's. */
function* pod(s, t, { mid, r, z0, z1, over = 3, under = 2, end = 0.96, last = 0.86, bore = 0, nv = 1 }) {
  cord(s, [...mid(0.04), mix(z0, z1, 0.04)], [...mid(end), mix(z0, z1, end)], r(0.1).map((x) => x * 0.86), r(0.9).map((x) => x * last));
  laps(s, tube(mid, r, [8, 168], [z0, z1]), { n: over, t, plum: [], salt: 7, nu: 4, nv, grown: true });
  yield;
  laps(s, tube(mid, r, [190, 350], [z0, z1]), { n: under, t, lift: 0.5 * t, base: 0.2 * t, plum: [], salt: 8, nu: 4, nv, grown: true });
  if (bore) s.core([...mid(0), z0 + 0.5 * bore], [r(0)[0] * 0.93, r(0)[1] * 0.93, bore], { nu: 8, nv: 4 });
}

// ---------- the whole ship ----------
const NOSE = 0.3, BACK = 0.28; // how much of its length a lost nose and a lost back are
/** A hull whose back is two drives side by side behind broad shoulders loses only those (`back`, of its length), and grows a throat where each was (`drives`, how far out). */
const STERN = { tether: { back: 0.17, drives: 0.55 } };
/** What of `h` is lost with each part, `gone(x, y, z)`. */
const LOST = {
  wing: (h) => (x) => x > 1.05 * h.body,
  nose: (h) => { const z0 = mix(h.lo[2], h.hi[2], NOSE); return (x, y, z) => z < z0 && abs(x) < 1.05 * h.body; },
  back: (h) => { const z1 = mix(h.hi[2], h.lo[2], h.back); return (x, y, z) => z > z1 && abs(x) < 1.05 * h.body; },
};
const winged = (h) => h.hi[0] > 1.5 * h.body;
/** What of `spec`'s ship is lost with `part` and grown again: `(x, y, z)`, whether it is there. */
export const lostOf = (spec, part) => LOST[part](atOnce(survey(spec)));
/** The parts `spec`'s ship could have lost: a wing if it has any, its nose, its back, but none that a turret stands on or that comes off by itself (sim/pieces.js). Which of them it does is said in gen/fusion.js. */
export function lossesOf(spec) {
  const h = atOnce(survey(spec));
  return Object.keys(LOST).filter((part) => (part !== 'wing' || winged(h)) && !h.held.some((at) => LOST[part](h)(...at)));
}

/** What grows where each part was, `t` thick. */
const GROW = {
  *wing(k, s, t, h) {
    const at = (x) => h.section(0, x) ?? h.section(0, 0.9 * x), root = at(1.1 * h.body), out = at(0.93 * h.hi[0]), mid = at((h.body + h.hi[0]) / 2), long = (q) => q[1][2] - q[0][2];
    const m = (q, x) => [x, (q[0][1] + q[1][1]) / 2, (q[0][2] + q[1][2]) / 2], span = h.hi[0] - h.body;
    yield* wing(s, t, { root: m(root, 0.7 * h.body), tip: m(out, 0.95 * h.hi[0]), chord: [long(root), max(long(mid), 0.35 * span), max(long(out), 0.3 * span)], high: max(0.06 * span, 0.09 * long(root)), bow: 0.05 * span });
  },
  *nose(k, s, t, h) {
    const zc = mix(h.lo[2], h.hi[2], NOSE), [l, u] = h.section(2, zc, h.body), w = (u[0] - l[0]) / 2, high = (u[1] - l[1]) / 2, y = (u[1] + l[1]) / 2, L = h.hi[2] - h.lo[2], tip = 0.28 * min(w, high);
    const mid = () => [0, y], r = (v) => [mix(tip, 1.03 * w, v ** 0.6), mix(tip, 1.04 * high, v ** 0.6)], z0 = h.lo[2] + 0.03 * L, z1 = zc + 0.05 * L;
    yield* pod(s, t, { mid, r, z0, z1, over: 2, under: 1, bore: 0.04 * L, end: 1.35, nv: 2 });
    lining(s, mid, r, [z0, z1], [0.3 * w, 0.3 * high], mix(z0, z1, 0.6));
  },
  *back(k, s, t, h) {
    const zc = mix(h.hi[2], h.lo[2], h.back), [l, u] = h.section(2, zc, h.body), w = (u[0] - l[0]) / 2, high = (u[1] - l[1]) / 2, y = (u[1] + l[1]) / 2, L = h.hi[2] - h.lo[2], z1 = h.hi[2] - 0.02 * L, z0 = zc - 0.05 * L, thin = h.drives ? 2.2 * t : 0, throat = 0.8 * (min(w, high) - 0.5 * thin); // (two drives lie close under their shell: it thins by its own lips' height, and is no wider than they were)
    const mid = () => [0, y], r = (v) => [w * (1.04 - 0.12 * v) - thin * v, high * (1.04 + 0.04 * v) - thin * v], deep = z1 - 0.03 * L - 0.45 * throat;
    yield* pod(s, t, { mid, r, z0, z1, over: 2, under: 1, end: (deep - z0) / (z1 - z0), last: 0.6 });
    lining(s, mid, r, [z0, z1], [(h.drives ?? 0) + 0.88 * throat, 0.88 * throat], deep);
    for (const x of h.drives ? [h.drives, -h.drives] : [0]) iris(k, s, [x, y, z1 - 0.03 * L], throat);
  },
};

/**
 * `spec` ({ role, side, alt }, as drawRaider's) captured, with its part `lost` (one of lossesOf, or 'none') grown again, drawn into `k` a slice at a time; `middle` its middle radius.
 * Returns what drawRaider does: its guns' mouths are where they were.
 */
export function* capturedSteps(k, spec, lost, middle) {
  const h = yield* survey(spec), gone = LOST[lost]?.(h) ?? (() => false), t = 0.026 * middle, s = shellwork(k, { size: 0.1 * middle }), L = h.hi[2] - h.lo[2], small = h.count < SMALL;
  let made;
  const old = function* (on) { yield* on.repainted({ ...OLD, ...boned(spec) }, function* () { made = yield* raiderSteps(on, spec); }); };
  if (LOST[lost]) yield* cut(k, gone, old); else yield* old(k);
  yield;
  const from = h.lo[2] + (lost === 'nose' ? NOSE + 0.04 : 0.16) * L, to = h.hi[2] - (lost === 'back' ? h.back + 0.04 : 0.12) * L;
  laps(s, round(h, [0, 0], [28, 152], [from, to], 0.02 * middle), { n: small ? 2 : 3, t, plum: [1] });
  yield;
  if (winged(h)) for (const sign of lost === 'wing' ? [-1] : [1, -1]) {
    const x0 = 1.15 * h.body, x1 = mix(x0, h.hi[0], 0.8), a = h.section(0, x0), b = h.section(0, x1);
    const at = h.hinge(sign * x0, sign * x1), on = at ? k.parts.findIndex((q) => q.at.every((c, i) => c === at[i])) : -1; // the shell on a part that moves moves with it
    if (a && b) k.ride(on, false, () => laps(s, over(h, [sign * x0, sign * x1], [a, b].map(([l, u]) => [mix(l[2], u[2], 0.15), mix(l[2], u[2], 0.85)])), { n: small ? 1 : 2, t, plum: sign > 0 ? [0] : [1], salt: 2 + (sign > 0) }));
    yield;
  }
  if (GROW[lost]) yield* GROW[lost](k, s, t, h);
  for (const [gx, gy, gz] of mouthsOf(made.guns)) if (gone(gx, gy, gz + 0.05 * L)) { // a gun that stood on what is lost has a barrel of the Bloom's, its lit mouth where its shots leave
    cord(s, [gx, gy, gz + 0.14 * L], [gx, gy, gz + 0.01 * L], [2.6 * t, 2.6 * t], [1.4 * t, 1.4 * t]);
    s.core([gx, gy, gz + 0.012 * L], [1.3 * t, 1.3 * t, 0.012 * L], { nu: 6, nv: 3 });
  }
  return made;
}
const SMALL = 2200; // a hull of fewer triangles has fewer plates laid on it
/** All of `steps` at once. */
function atOnce(steps) { for (;;) { const { done, value } = steps.next(); if (done) return value; } }
/** capturedSteps, all at once. */
export const drawCaptured = (k, spec, lost, middle) => atOnce(capturedSteps(k, spec, lost, middle));
