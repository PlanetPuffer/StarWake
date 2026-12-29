// The Bloom's middle-sized flyers. Each is grown, not built: a few great parts that hang a little apart, held by the light between them, their thick plates lapping
// to pointed lips and hooked down their edges, that light burning out from under every one; dark cords within, a little steel, an eye that follows you. None has a head, a limb, a wing or a tail, and none needs a ground under it: they fight in space as over a planet.
// Drawn about its own middle, -z ahead, in parts (rig.js); what moves on each is named at its pose.
import { BONE, DARK, HORN, LIGHT, PLUM, STEEL, coat, hash, mix } from './shellwork.js';
import * as THREE from 'three';
import { AMBER, add, cyl } from './beast.js';
import { frame, rig } from './rig.js';

const { sin, cos, PI, max, min } = Math, DEG = PI / 180;

// ---------- what they are made of ----------
/** A sliver along `pts`, `w` wide at its middle and nothing at its ends: light in what is dark, or dark in what is lit. */
const sliver = (s, pts, w, side, paint, flow = 0.5) => s.horn(pts, [[0.02, 0.02], [w, 0.28], [w * 0.8, 0.28], [0.02, 0.02]], { side, n: 4, rows: 4, paint, tip: null, flow });
/**
 * One great piece of shell, grown: `S(u, v, lift)` where it lies. Under it burns a light, dark sinews over it; over that lap thick plates, each lifting to a pointed lip that
 * stands over the next, a plum leaf under some of them, and here and there a hook at an edge. `runs` ([[from v, to v, how many]]): which way they lap, `hook` how long a hook
 * is, `lift` how far a lip stands off, `plum` which plates have a leaf, `salt` what makes it unlike the next; `t` thick. `tips` (false): no hooks on the last plate of a run. `ribs` of horn cross its dark inside, if that is seen (0: not).
 * `flow`: its place in the run of light.
 */
function shell(s, S, { t = 1.6, nu = 6, nv = 8, runs = [[0, 1, 3]], hook = 3, lift = 1.5, plum = [0, 2], salt = 1, flow = [0, 1], ribs = 3, tips = true } = {}) {
  const way = (P, u = 0.5, v = 0.5) => add(P(u, v, 1), P(u, v, 0), -1), out = way(S), at = (v) => mix(...flow, v), h = (i, j = 0) => hash(i * 7.3 + salt, j + salt * 3.1), norm = (a) => a.map((x) => x / (Math.hypot(...a) || 1)), over = norm(add(S(0.6, 0.5, 0), S(0.4, 0.5, 0), -1));
  s.plate((u, v) => S(mix(0.05, 0.95, u), mix(0.03, 0.97, v), -0.35), { t: 0.2, nu: nu - 1, nv: Math.round(nv * 0.55), out, flow, paint: LIGHT, rim: DARK });
  if (ribs) s.plate((u, v) => S(mix(0.02, 0.98, u), mix(0.02, 0.98, v), -t), { t: 0.25, nu, nv, out: out.map((x) => -x), flow, paint: DARK, rim: HORN });
  for (let i = 0; i < ribs; i++) { const v = (i + 0.35 + 0.3 * h(i)) / ribs, w = 0.05 * (h(i, 2) - 0.5); s.horn(list(5, (k) => S(mix(0.03, 0.97, k / 4), v + w * (k - 2), -t - 0.5)), list(5, (k) => [k % 4 ? 0.8 : 0.3, 0.7]), { side: norm(add(S(0.5, 1, 0), S(0.5, 0, 0), -1)), n: 4, rows: nu, paint: HORN, tip: null }); const u = 0.15 + 0.7 * h(i, 3); sliver(s, list(4, (k) => S(u + 0.12 * sin(k * 2 + i), (i + 0.05 + k * 0.3) / ribs, -t - 0.3)), 1.1, over, LIGHT, at((i + 0.5) / ribs)); }
  let n = 0;
  for (const [v0, v1, count] of runs) for (let i = 0; i < count; i++, n++) {
    const a = mix(v0, v1, i / count), step = (v1 - v0) / count, last = i === count - 1, lean = 0.5 * (h(n, 5) - 0.5), thin = [0.05 * h(n, 6), 1 - 0.05 * h(n, 7)], tall = lift * (0.75 + 0.5 * h(n, 8));
    const P = (u, w, up = 0) => { const x = 2 * u - 1, tip = 1 - Math.min(1, Math.abs(x - lean) / (1 + Math.abs(lean))) ** 1.4; const from = i ? 0.24 : 0; return S(mix(...thin, u), a + step * (from + w * ((last ? 0.92 : 0.84) - from + (last ? 0.18 : 0.5) * tip)), tall * w ** 1.6 + 0.8 * max(0, 1 - Math.abs(x)) ** 1.5 * (0.4 + 0.6 * w) + up); }, face = way(P);
    s.plate((u, w) => P(u, w), { t: t * 0.62, nu, nv: 3, bevel: 0.08, out: face, flow: [at(a), at(a + step)] });
    if (plum.includes(n)) s.plate((u, w) => P(mix(0.09, 0.93, u), mix(0.62, 1.22 + 0.1 * h(n, 9), w), -t * 0.75 - 0.5 * w), { t: 0.3, nu: 4, nv: 1, bevel: 0.08, out: face, flow: at(a + step), paint: PLUM, rim: PLUM });
    if (!last || count === 1) sliver(s, list(4, (k) => S(mix(0.12, 0.88, h(n, 21)) + 0.05 * (k - 1.5) * (h(n, 22) - 0.5), a + step * mix(0.75, 1.75, k / 3), 0.1)), 1.3, over, DARK);
    if (hook && (tips || !last)) for (const k of [0, 1]) if (h(n, k + 11) < 0.62) {
      const w = 0.55 + 0.4 * h(n, k + 14), q = hook * (0.8 + 0.85 * h(n, k + 17)), p = P(k, w, -0.5), far = norm(add(P(k, w, 1), P(k, w, 0), -1)), on = norm(add(P(k, 1), P(k, 0.7), -1)), side = norm(add(P(k, w), P(k ? 0.8 : 0.2, w), -1)), go = (x, y, z) => p.map((o, m) => o + q * (side[m] * x + far[m] * y + on[m] * z));
      s.horn([go(-0.7, -0.05, -0.7), go(0.08, 0.3, 0.05), go(0.4, 0.4, 0.8), go(0.26, 0.16, 1.7)], [[0.42 * q, 0.2 * q], [0.5 * q, 0.32 * q], [0.28 * q, 0.2 * q], [0.01, 0.01]], { side: far, n: 4, rows: 4, flow: at(a) });
    }
  }
}
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** What is within: a thick dark cord from `a` to `b`, `r0` thick there and `r1` here, uneven; `lit` slivers of light break out of it, winding along it. */
function trunk(s, a, b, r0, r1 = r0, { lit = 4, n = 10, rows = 5, salt = r0 } = {}) {
  const w = add(b, a, -1), L = Math.hypot(...w), k = w.map((x) => x / L), side = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [k[2], 0, -k[0]].map((x) => x / Math.hypot(k[0], k[2])), up = [k[1] * side[2] - k[2] * side[1], k[2] * side[0] - k[0] * side[2], k[0] * side[1] - k[1] * side[0]];
  s.horn([a, mix(a, b, 0.5), b], [[r0, r0], [(r0 + r1) / 2, (r0 + r1) / 2], [r1, r1]], { side, n, rows, tip: null, section: (u, v) => 1 + 0.06 * sin(u * 6 * PI) + 0.05 * sin(v * 14 + salt), paint: DARK });
  for (let i = 0; i < lit; i++) { const g = ((i + 0.6 * hash(i, salt)) / lit) * 2 * PI, v0 = 0.45 * hash(i + 2, salt), v1 = min(0.98, v0 + 0.4 + 0.3 * hash(i + 5, salt)), P = (q) => { const v = mix(v0, v1, q), c = g + 1.1 * q, r = mix(r0, r1, v) * 1.04; return a.map((x, m) => x + k[m] * L * v + (side[m] * cos(c) + up[m] * sin(c)) * r); }; sliver(s, [P(0), P(0.33), P(0.66), P(1)], min(r0, r1) * 0.42, side.map((x, m) => -x * sin(g + 0.5) + up[m] * cos(g + 0.5)), LIGHT, 0.4 + 0.1 * i); }
}
/** Growth where two parts meet: short stout spurs of horn about `at`, `r` wide, leaning out along `way`. */
function growth(s, at, way, r, n = 6, salt = r) { const side = Math.abs(way[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], o = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]]; for (let i = 0; i < n; i++) { const g = ((i + 0.6 * hash(i, salt)) / n) * 2 * PI, k = 0.75 + 0.6 * hash(i + 3, salt), p = (q, d) => at.map((x, m) => x + (side[m] * cos(g) + o[m] * sin(g)) * q * r + way[m] * d * r * k); s.horn([p(1.0, -0.35), p(1.22, 0.25), p(0.98, 1.0)], [[0.42 * r, 0.3 * r], [0.32 * r, 0.24 * r], [0.02, 0.02]], { side: way, n: 4, rows: 3, paint: i % 3 === 1 ? PLUM : HORN }); } }
/** An eye about its own middle, `r` wide, looking -z: a ball of light in two heavy lids, an uneven slit between them, a dark thread down it. */
function eye(s, r) {
  orb(s, [0, 0, 0], [r, r, r], 0.6, 16, 10);
  s.horn([[0.1 * r, -0.62 * r, -0.82 * r], [0, 0, -1.03 * r], [-0.08 * r, 0.6 * r, -0.84 * r]], [[0.02, 0.02], [0.17 * r, 0.05 * r], [0.02, 0.02]], { n: 6, rows: 6, paint: DARK, tip: null });
  for (const [k, q, wide] of [[1, 1.16, 1.0], [-1, 1.12, 0.9]]) for (const [e0, e1, up] of [[0.2, 0.95, 0], [0.62, 1.5, 0.12]]) s.plate((u, v) => { const a = (2 * u - 1) * 1.75 * wide, e = k * (mix(e0, e1, v) + 0.16 * (1 - v) * Math.abs(2 * u - 1) ** 2 * (up ? 0 : -1)), g = r * (q + up * (1 - v)); return [sin(a) * cos(e) * g, sin(e) * g, -cos(a) * cos(e) * g]; }, { t: r * 0.09, nu: 7, nv: 3, out: [0, k, -1] });
}
/** Part of a tube about [`x`, `y`]: `r(v)` its radius, from angle `a0` to `a1` (degrees, 0 its right, 90 its top), from `z0` to `z1`, its two ends cut aslant by `skew`; `tall`: how much higher than wide. */
const tube = ([x, y], r, [a0, a1], [z0, z1], { skew = 0, tall = 1, twist = 0 } = {}) => (u, v, up) => { const a = (mix(a0, a1, u) + twist * v) * DEG, q = r(min(1, max(0, v))) + up; return [x + cos(a) * q, y + sin(a) * q * tall, mix(z0, z1, v) + skew * (u - 0.5)]; };
/** Bare light, smooth: a rod from `a` to `b`, `r` thick; a ball about `at`, [rx, ry, rz]. */
const EVEN = [[0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1]];
function rod(s, a, b, r, flow = 0.5) { const w = add(b, a, -1), L = Math.hypot(...w), k = w.map((x) => x / L), side = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [k[2], 0, -k[0]].map((x) => x / Math.hypot(k[0], k[2])), up = [k[1] * side[2] - k[2] * side[1], k[2] * side[0] - k[0] * side[2], k[0] * side[1] - k[1] * side[0]], P = (c, i) => { const g = (i / 12) * 2 * PI; return c.map((v, n) => v + (side[n] * cos(g) + up[n] * sin(g)) * r); }; for (let i = 0; i < 12; i++) s.quad(P(a, i), P(a, i + 1), P(b, i + 1), P(b, i), LIGHT, flow, EVEN); }
function orb(s, at, R, flow = 0.6, nu = 24, nv = 14) { const P = (i, j) => { const e = (i / nv) * PI, a = (j / nu) * 2 * PI; return [at[0] + sin(a) * sin(e) * R[0], at[1] - cos(e) * R[1], at[2] - cos(a) * sin(e) * R[2]]; }; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) s.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), LIGHT, flow, EVEN); }
/** What drives it: a lit throat `r` wide shut by `n` curved blades of shell, the fire out between them, at `at` and facing astern (+z). */
function iris(s, at, r, n) {
  orb(s, add(at, [0, 0, -2.2]), [r * 0.9, r * 0.9, 1.4], 0.1, 12, 4);
  for (let i = 0; i < n; i++) s.plate((u, v) => { const a = ((i + mix(0, 0.86, u)) / n) * 2 * PI + 1.15 * v, q = r * mix(1.0, 0.16, v); return [at[0] + cos(a) * q, at[1] + sin(a) * q, at[2] + 0.2 + 1.5 * u + r * 0.16 * v]; }, { t: 0.4, nu: 2, nv: 3, out: [0, 0, 1], paint: i % 3 === 1 ? PLUM : BONE });
  growth(s, add(at, [0, 0, -1]), [0, 0, 1], r * 0.98, n + 3);
}

// ---------- the shutter: three unlike blades nested about a lit eye, each hung at its two ends, laid over each other on the side it faces ----------
/** Blade `i`: how far out it hangs, how it is rolled about the way it faces, how far its two ends run astern, half its width there (degrees), how far it swings open. */
const BLADES = [{ r: 25, roll: -26, tails: [14, 5], wide: 24, opens: 86 }, { r: 19.6, roll: 98, tails: [5, 8.5], wide: 28, opens: 78 }, { r: 14.8, roll: 222, tails: [6, 3], wide: 36, opens: 74 }];
/** A blade in its own frame: a band from astern on its left (v 0), round ahead of the core, to astern on its right; its plates lap from its middle toward either end. */
const blade = ({ r, tails: [ta, tb], wide }, more) => (s) => {
  const arc = PI * r, L = ta + arc + tb, mid = (ta + arc * 0.52) / L;
  shell(s, (u, v, up) => {
    const d = v * L - ta, on = max(0, -d, d - arc), side = d < arc / 2 ? -1 : 1, a = (min(arc, max(0, d)) / arc - 0.5) * PI, end = on / (side < 0 ? ta : tb), q = r + up;
    const w = wide * DEG * (0.52 + 0.48 * max(0, cos(a)) ** 1.5) * max(0.12, 1 - 0.82 * end ** 1.4), f = w * (2 * u - 1) + 0.22 * sin(a * 1.6) + (side < 0 ? 0.24 : -0.1) * end;
    return on ? [side * cos(f) * (q + on * 0.1), sin(f) * q, on] : [sin(a) * cos(f) * q, sin(f) * q, -cos(a) * cos(f) * q];
  }, { nu: 7, nv: 18, runs: [[mid - 0.02, 0, 3], [mid + 0.02, 1, 4]], ribs: 6, plum: [1, 3, 5], ...more });
};
const shutterParts = {
  /** Its back, grown round the fire it flies by, and the strands of light its blades hang by. */
  body(s) {
    for (const [a0, a1, z0, z1, q, salt] of [[24, 150, 3, 25, 11.4, 5], [168, 262, 2, 20, 10.6, 6], [278, 376, 4, 29, 11.0, 7]]) shell(s, tube([0, 0], (v) => q * (0.86 + 0.3 * sin(PI * (0.2 + 0.6 * v))), [a0, a1], [z0, z1], { skew: 5, twist: 26 }), { t: 1.2, nu: 6, nv: 7, runs: [[0, 1, 2]], plum: [salt === 6 ? 0 : 9], ribs: 2, hook: 2.2, salt, flow: [0.6, 0] });
    trunk(s, [0, 0, 5.5], [0, 0, 17], 4.6, 8.0, { lit: 6 }); iris(s, [0, 0, 19], 8.4, 5);
    for (const { r, roll } of BLADES) for (const k of [-1, 1]) { const c = cos(roll * DEG) * k, n = sin(roll * DEG) * k; rod(s, [c * 6, n * 6, 6], [c * (r - 1), n * (r - 1), 0], 0.6, 0.5); growth(s, [c * (r - 3.4), n * (r - 3.4), 0.5], [c, n, 0], 1.9, 5); }
  },
  eye: (s) => eye(s, 7.2),
  'blade 1': blade(BLADES[0], { hook: 2.5, lift: 2.0, salt: 2, tips: false }),
  'blade 2': blade(BLADES[1], { hook: 2.2, lift: 1.4, salt: 3, runs: [[0.51, 0, 2], [0.53, 1, 3]], plum: [0, 3] }),
  'blade 3': blade(BLADES[2], { hook: 2.0, lift: 1.2, salt: 4, nv: 16, ribs: 5, runs: [[0.49, 0, 2], [0.51, 1, 2]], plum: [1] }),
};
/** How far round an eye at `at` looks to see `aim` (a place in the flyer's own frame), a lid's width either way at the most. */
const looks = (at, aim, most = 0.6) => { if (!aim) return [0, 0, 0]; const [x, y, z] = add(aim, at, -1), hold = (a) => max(-most, min(most, a)); return [hold(Math.atan2(y, Math.hypot(x, z))), hold(Math.atan2(-x, -z)), 0]; };
/** Its three blades move, each about the line through its own two ends, and as each is nested in the next none can touch another. `open` (0 to 1): from laid over each other ahead to swung up, aside and under, the eye bare; `breathe` (-1 to 1): they rise and settle; `aim`: what its eye follows. */
export const shutterPose = ({ open = 0, breathe = 0, aim = null }) => [['body', frame()], ['eye', frame([0, 0, 0], looks([0, 0, 0], aim))], ...BLADES.map(({ roll, opens }, i) => [`blade ${i + 1}`, frame([0, 0, 0], [0, 0, roll * DEG]).multiply(frame([0, 0, 0], [(opens * open + 2.2 * breathe * (i - 1.4)) * DEG, 0, 0])).scale(new THREE.Vector3(1, 1, 1).multiplyScalar(1 + 0.012 * breathe * (2 - i)))])];

// ---------- the striker: three unlike collars of shell in line round one bore, and a long blade that binds them ----------
export const STRIKER = { muzzle: [0, 0, -36], eye: [-6.6, 9.4, -15] };
const collar = (r, z, spans, more = {}) => (s) => spans.forEach(([a0, a1, dz = 0], i) => shell(s, tube([0, 0], r, [a0, a1], [z[0] + dz, z[1] + dz], { skew: more.skew ?? 5 }), { nv: 8, nu: max(4, Math.round((a1 - a0) / 24)), t: 2.0, ribs: 3, ...more, salt: (more.salt ?? 1) + i * 5, plum: i ? [0] : more.plum ?? [0, 1] }));
const strikerParts = {
  stern(s) {
    collar((v) => 11.4 + 1.6 * sin(PI * v) - 2.4 * v, [27, 8], [[-20, 176], [190, 326, -2.4]], { runs: [[1, 0, 2]], flow: [0, 0.3], salt: 11 })(s);
    iris(s, [0, 0, 24.6], 8.6, 5); trunk(s, [0, 0, 8], [0, 0, 20], 5.4, 7.2, { lit: 6 }); // it burns through the slits of a shutter of its own shell
    // A second, lesser one beside it, sunk in the collar under a lid of shell.
    shell(s, tube([8.2, 8.2], (v) => 4.6 - 1.2 * (1 - v) ** 2, [-62, 168], [27, 10], { skew: 4 }), { t: 1.0, nu: 6, nv: 6, runs: [[1, 0, 2]], plum: [0], ribs: 0, hook: 1.7, lift: 0.9, salt: 13, flow: [0, 0.3] }); iris(s, [8.2, 8.2, 24.6], 3.3, 3);
  },
  mid(s) { collar((v) => 8.6 + 1.2 * sin(PI * v), [6, -8], [[36, 250], [264, 384, 1.8]], { skew: -6, runs: [[1, 0, 2]], salt: 17, plum: [0], flow: [0.35, 0.6] })(s); growth(s, [cos(4.45) * 10, sin(4.45) * 10, -1], [cos(4.45), sin(4.45), 0], 2.4, 5); },
  muzzle(s) {
    collar((v) => 8.4 + 3.4 * v ** 1.7, [-11.5, -33], [[-52, 128, -2.5], [142, 294]], { skew: 6, runs: [[0, 1, 3]], hook: 3.4, flow: [0.65, 1], salt: 19, ribs: 4 })(s);
    growth(s, add(STRIKER.eye, [0, -1.4, 0.6]), [-0.4, 0.9, 0], 3.7, 7);
  },
  eye: (s) => eye(s, 3.3),
  /** The bore they hang about: a dark cord, light breaking out of it in every gap, three long horns closing on its mouth. */
  bore(s) {
    trunk(s, [0, 0, 14], [0, 0, -27], 4.3, 3.2, { lit: 6 }); for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.1) * 2 * PI, p = (z, q) => [cos(a + z * 0.02) * q, sin(a + z * 0.02) * q, z]; s.horn([p(12, 5), p(0, 6.4), p(-16, 5.4)], [[0.3, 0.3], [0.7, 0.6], [0.2, 0.2]], { side: [0, 1, 0], n: 5, rows: 8, paint: i % 2 ? HORN : LIGHT, tip: null }); }
    for (let i = 0; i < 3; i++) { const a = (i / 3 + 0.16) * 2 * PI, p = (q, z) => [cos(a) * q, sin(a) * q, z]; s.horn([p(3.2, -18), p(5.4, -24), p(4.9, -29), p(3.0, -33.5)], [[1.2, 0.9], [1.5, 1.0], [0.9, 0.7], [0.02, 0.02]], { side: [-sin(a), cos(a), 0], n: 6, rows: 8, flow: 1 }); }
    cyl(s, [0, 0, -26.8], [0, 0, -29.0], 3.7, 4.1, { n: 18, paint: STEEL, caps: [false, false] }); cyl(s, [0, 0, -27.2], [0, 0, -27.6], 3.2, 3.2, { n: 18, paint: LIGHT, flow: 1 });
  },
  /** The blade: one long curve from astern of the drive to beyond the muzzle, under and to one side. */
  blade(s) { shell(s, (u, v, up) => { const a = (232 + mix(-25, 25, u) * (1 - 0.45 * v) - 14 * v) * DEG, r = 15.6 + up + 1.8 * sin(PI * v) - 1.2 * v; return [cos(a) * r, sin(a) * r, mix(33, -40, v) + 9 * (u - 0.5)]; }, { t: 2.0, nu: 6, nv: 16, runs: [[1, 0, 6]], plum: [1, 4], hook: 3.0, salt: 23, ribs: 6 }); },
};
/** Its three collars and its bore move, all along the one line. `draw` (0 to 1): the collars drawn apart as it fills; below 0 they clap shut as it fires; `kick` (0 to 1): the bore run back; `breathe`; `aim`: what its eye follows. */
export const strikerPose = ({ draw = 0, kick = 0, breathe = 0, aim = null }) => [['stern', frame([0, 0, 3.4 * draw + 0.3 * breathe])], ['mid', frame([0, 0, 0.4 * draw])], ['muzzle', frame([0, 0, -4.2 * draw - 0.35 * breathe])], ['eye', frame(add(STRIKER.eye, [0, 0, -4.2 * draw - 0.35 * breathe]), looks(STRIKER.eye, aim, 0.7))], ['bore', frame([0, 0, 5 * kick])], ['blade', frame()]];

// ---------- the gunner: two unlike hulls side by side, a broad back of shell over both, three great guns that swing ----------
/**
 * Its guns: where each turns, the way it looks at rest, how far off that it can swing (degrees), how large. One stands on its back, one fills the bow of the longer hull, one
 * looks out of the flank of the other; so nothing covers its left side, low and from astern.
 */
export const BATTERY = [{ at: [2.5, 17.4, 2], home: [0.1, 0.35, -1], swing: 105, size: 1.2 }, { at: [-12.5, -0.5, -31], home: [0, -0.05, -1], swing: 72, size: 1.0 }, { at: [25.4, -2, 3.5], home: [0.8, 0, -0.6], swing: 80, size: 1.0 }];
const toward = (home, way, most) => { const h = new THREE.Vector3(...home).normalize(), w = new THREE.Vector3(...way).normalize(), a = h.angleTo(w); return (a <= most ? w : h.applyAxisAngle(h.clone().cross(w).normalize(), most)).toArray(); };
/** Which way gun `i` looks at `aim` (a place in its own frame), as far round as it can. */
export const gunWay = (i, aim) => toward(BATTERY[i].home, aim ? add(aim, BATTERY[i].at, -1) : BATTERY[i].home, BATTERY[i].swing * DEG);
/** Its muzzles there, `k` -1 or 1 its left or right barrel. */
export const gunMouth = (i, aim, k) => { const { at, size } = BATTERY[i], [x, y, z] = gunWay(i, aim), l = Math.hypot(x, z) || 1; return [at[0] + size * (x * 17.6 - (z / l) * 2.3 * k), at[1] + size * y * 17.6, at[2] + size * (z * 17.6 + (x / l) * 2.3 * k)]; };
/** A gun about its own turning point, looking -z: an eye between heavy lids, a barrel either side of its slit, each a dark cord held in claws of horn. */
function gun(s) {
  orb(s, [0, 0, 0], [4.2, 4.2, 4.2], 0.5, 12, 7);
  for (const [a0, a1, q, salt] of [[10, 170, 5.4, 31], [198, 342, 5.0, 32]]) shell(s, (u, v, up) => { const a = mix(a0, a1, u) * DEG, e = mix(-0.8, 0.95, v) * PI * 0.5, r = q + up * 0.7; return [cos(a) * cos(e) * r * 1.14, sin(a) * cos(e) * r, sin(e) * r * 1.1]; }, { t: 0.7, nu: 5, nv: 4, runs: [[0, 1, 1]], plum: [salt - 32], ribs: 0, hook: 1.7, lift: 0.9, salt, flow: [0.5, 0.5] });
  for (const k of [-1, 1]) {
    const p = (z, x = 0, y = 0) => [k * 2.4 + x, y, z];
    trunk(s, p(-2.5), p(-15.6), 1.9, 1.35, { n: 8, rows: 4, lit: 3, salt: k + 4 }); cyl(s, p(-14.6), p(-17.6), 1.7, 2.1, { n: 9, paint: STEEL, caps: [true, false] }); cyl(s, p(-16.0), p(-16.3), 1.6, 1.6, { n: 10, paint: LIGHT, flow: 1, caps: [false, true] });
    for (const [a, far, w] of [[1.5, -15.2, 1.1], [3.7, -12.6, 0.95], [5.6, -13.8, 0.95]]) { const g = k > 0 ? a : PI - a, x = cos(g), y = sin(g); s.horn([p(-2.2, x * 1.9, y * 1.9), p(-6, x * 2.7, y * 2.7), p(mix(-6, far, 0.6), x * 2.35, y * 2.35), p(far, x * 1.9, y * 1.9)], [[w, 0.7], [w * 1.1, 0.75], [w * 0.7, 0.5], [0.02, 0.02]], { side: [-y, x, 0], n: 4, rows: 4 }); }
  }
}
const LEFT = [-12.5, -0.5], RIGHT = [12.5, -2.5], hull = (s, mid, r, spans, z, more) => spans.forEach(([a0, a1, dz], i) => shell(s, tube(mid, r, [a0, a1], [z[0] + dz, z[1] + dz], { tall: 0.86, skew: more.skew ?? 5 }), { t: 1.7, nu: max(4, Math.round((a1 - a0) / 30)), nv: 5, ribs: 0, ...more, salt: more.salt + 3 * i, plum: [0] }));
const gunnerParts = {
  /** What is within, and what its guns turn in: dark cords, the light between the two hulls, the fires it flies by. */
  body(s) {
    trunk(s, [...LEFT, 22], [...LEFT, -28], 7.8, 6.2, { lit: 5, n: 10, rows: 5 }); iris(s, [...LEFT, 25], 7.0, 4); growth(s, [...LEFT, -25.5], [0, 0, -1], 5.8, 8, 3);
    trunk(s, [...RIGHT, 28], [...RIGHT, -21], 8.8, 5.4, { lit: 5, n: 10, rows: 5 }); iris(s, [...RIGHT, 31], 8.8, 5);
    for (const [z, r] of [[-9, 1.2], [-1, 0.8], [12, 1.3], [20, 0.9]]) rod(s, [-5, -1, z], [5, -2.4, z + 1.6], r, 0.5);
    trunk(s, [2.5, 9.5, 2], [2.5, 14.6, 2], 7.0, 4.9, { rows: 3, lit: 5 }); growth(s, [2.5, 12.8, 2], [0, 1, 0], 6.0, 9, 5); trunk(s, [17, -2.3, 2.6], [23.4, -2.1, 3.2], 6.0, 4.0, { rows: 3, lit: 5 }); growth(s, [21.6, -2.2, 3], [1, 0, 0], 4.6, 7, 7);
  },
  /** The longer hull's shell: three collars, the first a socket for its gun. */
  left(s) {
    hull(s, LEFT, (v) => 11.8 + 0.9 * sin(PI * v) - 2.6 * v * v, [[-30, 166, 0], [178, 322, -2]], [-14, -33], { runs: [[0, 1, 2]], hook: 3.2, salt: 41, flow: [0.6, 1] });
    hull(s, LEFT, (v) => 11.9 + 0.8 * sin(PI * v), [[52, 236, 0], [248, 330, 2]], [8, -13], { runs: [[1, 0, 2]], skew: -6, salt: 47, flow: [0.3, 0.6] });
    hull(s, LEFT, (v) => 8.6 + 3.2 * v ** 0.7, [[40, 210, 0], [222, 400, 2]], [28, 9], { runs: [[1, 0, 2]], salt: 53, flow: [0, 0.3] });
  },
  /** The other's: shorter, thicker, set further astern, closing ahead in hooks; its gun looks out between its two collars. */
  right(s) {
    hull(s, RIGHT, (v) => 13.2 * (1 - 0.46 * v ** 2.4), [[-128, 24, 0], [38, 168, 3]], [-2, -23], { runs: [[0, 1, 2]], hook: 3.2, salt: 59, flow: [0.6, 1] });
    hull(s, RIGHT, (v) => 10.2 + 3.2 * sin(PI * (0.1 + 0.6 * v)), [[14, 172, 0], [186, 352, -3]], [34, 7], { runs: [[1, 0, 3]], salt: 61, flow: [0, 0.5] });
  },
  /** One broad back over both, lower on its left. */
  back(s) { shell(s, (u, v, up) => { const x = mix(-25, 27, u), z = mix(-13, 19, v) + 5 * (2 * u - 1) + 5 * (2 * u - 1) ** 2; return [x + up * x * 0.02, 13.8 - 0.0145 * (x - 1.5) ** 2 - 0.0095 * (z - 3) ** 2 + up, z]; }, { t: 1.9, nu: 8, nv: 6, runs: [[0, 1, 3]], hook: 4.0, salt: 67, ribs: 0, flow: [1, 0] }); },
  gun,
};
/** Its three guns turn, each on its own ball, to `aim`; `kick` (three of 0 to 1): each run back as it fires; `lost` (three of 0 or 1): shot off, its socket left; `breathe`: its shells rise and settle. */
export const gunnerPose = ({ aim = null, kick = [0, 0, 0], lost = [0, 0, 0], breathe = 0 }) => [['body', frame()], ['left', frame([-0.3 * breathe, 0, 0.3 * breathe])], ['right', frame([0.35 * breathe, 0, 0])], ['back', frame([0, 0.4 * breathe, 0], [0.012 * breathe, 0, 0])], ...BATTERY.flatMap(({ at, size }, i) => { if (lost[i]) return []; const [x, y, z] = gunWay(i, aim), f = frame(add(at, [x, y, z], -1.8 * kick[i]), [Math.asin(y), Math.atan2(-x, -z), 0]); return [['gun', f.scale(new THREE.Vector3(size, size, size))]]; })];

/** A model of parts whose light may be told by `state`: `charge` (0 to 1) how far it has run up it, `glow` how much it has soaked up, `crack`, `dead`. */
const flyer = (name, size, parts, pose, of) => {
  const look = { size: of, inner: AMBER, second: 0xffc070, fill: 0.22 }, r = rig(name, size, parts, pose, look), skins = new Map(); delete r.ground;
  const skin = ({ charge = 0, glow = 0, crack = 0, dead = 0 }) => { const [c, g, d] = [charge, glow, dead].map((x) => Math.round(x * 16) / 16), key = [c, g, d, crack].join(); if (!skins.has(key)) skins.set(key, coat({ ...look, charge: c, beat: (1 + 0.5 * c + 1.5 * g) * (1 - 0.85 * d), fill: 0.22 + 0.25 * g, dead: d * 0.6, crack })); return skins.get(key); };
  return { ...r, origin: true, pose(state, pieces) { r.pose(state, pieces); const m = skin(state); for (const mesh of pieces.body.children[0].children) mesh.material = m; } };
};
export const SKY = [flyer('shutter', [56, 54, 62], shutterParts, shutterPose, 4.0), flyer('striker', [32, 34, 76], strikerParts, strikerPose, 3.4), flyer('gunner', [58, 38, 72], gunnerParts, gunnerPose, 3.8)];
