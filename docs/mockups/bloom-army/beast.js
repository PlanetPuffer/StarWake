// What both armies are put together from: shell and horn (shellwork.js) grown over a machine's legs, joints, pistons and
// engines. y is up from the ground, -z ahead, one unit the world's.
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, TAU, along, cross, mix, model, round, stuff, turnAbout, unit, work } from './shellwork.js';

export const AMBER = 0xff7428, ACID = 0x86e010, HEART = 0xc8ff78, VIOLET = 0xb04cff;
// The second army's hide: near black, its edges plum; its horns are bone.
export const HIDE = stuff(0x4a3658, 1), EDGE = stuff(0x86649a, 1), DEEP = stuff(0x1c1424, 0);
/** The two styles' paints for the same pieces. */
export const PALE = { shell: BONE, rim: IVORY, under: PLUM, blade: BONE, edge: IVORY }, BLACK = { shell: HIDE, rim: EDGE, under: DEEP, blade: BONE, edge: IVORY };

export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), less = (a, b) => add(a, b, -1), len = (a) => Math.hypot(...a);
/** `draw(side)` for the right (1) and the left (-1). */
export const both = (draw) => { draw(1); draw(-1); };

/** A turned piece of machine from `a` to `b`, `r0` thick there and `r1` here; `caps`: its two ends shut. */
export function cyl(s, a, b, r0, r1 = r0, { n = 10, paint = STEEL, caps = [true, true], cap = paint, flow = 0.5 } = {}) {
  const way = unit(less(b, a)), side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(way, side), L = len(less(b, a));
  const ring = (p, r) => Array.from({ length: n }, (_, j) => { const g = (j / n) * TAU; return p.map((v, i) => v + (side[i] * Math.cos(g) + up[i] * Math.sin(g)) * r); }), A = ring(a, r0), B = ring(b, r1);
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    s.quad(A[j], A[k], B[k], B[j], paint, flow, [[j / n, 0, -1, L], [(j + 1) / n, 0, -1, L], [(j + 1) / n, 1, -1, L], [j / n, 1, -1, L]]);
    if (caps[1]) s.tri(b, B[j], B[k], cap, flow, [[0.5, 0.5, -1, 0], [0, 0.5, -1, 0], [0, 0.5, -1, 0]]);
    if (caps[0]) s.tri(a, A[k], A[j], cap, flow, [[0.5, 0.5, -1, 0], [0, 0.5, -1, 0], [0, 0.5, -1, 0]]);
  }
}
/** A piston: a fat sleeve and a bright rod out of it. */
export const piston = (s, a, b, r) => { const m = mix(a, b, 0.56); cyl(s, a, m, r, r, { n: 8, paint: IRON }); cyl(s, mix(a, b, 0.5), m, r * 1.25, r * 1.25, { n: 8 }); cyl(s, m, b, r * 0.55, r * 0.55, { n: 6 }); cyl(s, add(b, [r * 1.1, 0, 0], -1), add(b, [r * 1.1, 0, 0]), r * 0.9, r * 0.9, { n: 6, paint: IRON }); };
/** A joint: a drum across, its pin standing proud. `across` the way of its pin. */
export const joint = (s, at, r, half, across = [1, 0, 0]) => { cyl(s, add(at, across, -half), add(at, across, half), r, r, { n: 12, paint: IRON }); cyl(s, add(at, across, -half * 1.12), add(at, across, half * 1.12), r * 0.62, r * 0.62, { n: 8 }); };
/** An engine: its bell, the fire in it, and `petals` of shell about it. */
export function bell(s, at, way, r, long, { skin = PALE, petals = 4 } = {}) {
  way = unit(way);
  const end = add(at, way, long);
  cyl(s, add(at, way, -long * 0.25), at, r * 0.8, r * 0.62, { paint: IRON });
  cyl(s, at, end, r * 0.62, r, { n: 12, paint: STEEL, caps: [true, false] });
  cyl(s, mix(at, end, 0.3), mix(at, end, 0.5), r * 0.66, r * 0.7, { n: 12, paint: FIRE });
  const side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(way, side);
  for (let i = 0; i < petals; i++) {
    const g = ((i + 0.5) / petals) * TAU, half = (TAU / petals) * 0.36, out = side.map((v, k) => v * Math.cos(g) + up[k] * Math.sin(g));
    s.plate((u, v) => { const a = g + (2 * u - 1) * half * (1 - 0.55 * v * v), q = r * (1.12 + 0.12 * v), d = mix(-0.55, 0.92, v) * long; return at.map((x, k) => x + way[k] * d + (side[k] * Math.cos(a) + up[k] * Math.sin(a)) * q); }, { t: r * 0.12, nu: 2, nv: 3, out, paint: skin.shell, rim: skin.rim });
  }
}
/** A gun grown of horn: hollow, its lip thick, the light deep in it. */
export function barrel(s, a, b, r, { skin = PALE, light = LIGHT, n = 8, lip = 1.25, deep = 0.7 } = {}) {
  const way = unit(less(b, a)), L = len(less(b, a)), at = (d) => add(a, way, d * L);
  cyl(s, a, b, r * 1.25, r, { n, paint: skin.blade, caps: [true, false] });
  cyl(s, at(0.9), at(1.02), r * lip, r * lip * 0.96, { n, paint: skin.edge, caps: [false, false] });
  cyl(s, at(0.3), at(0.42), r * 1.32, r * 1.3, { n, paint: STEEL });
  cyl(s, at(deep - 0.04), at(deep), r * 0.9, r * 0.9, { n, paint: light, flow: 1 });
}
/**
 * A leg from `hip` over `knee` to `ankle`, `w` half the thickness of its thigh: a steel bone with a sleeve of shell over each half,
 * bare at the joints, a piston behind the knee, a shield on it, and thick claws. `out` the way its pins lie; `toes` where its claws go ([x, z] off the ankle each).
 */
export function leg(s, { hip, knee, ankle, w, skin = PALE, out = [1, 0, 0], toes = [[0, -1.7], [-1.15, -1.0], [1.15, -1.0], [0, 1.2]], cap = 1, thin = 0.74, claw = 1, ground = 0, light = true, plate = true, ball = null }) {
  const a = unit(less(knee, hip)), b = unit(less(ankle, knee)), fore = unit(less(knee, mix(hip, ankle, 0.5))), t = (q) => mix(hip, knee, q), c = (q) => mix(knee, ankle, q), v = w * thin;
  cyl(s, hip, knee, w * 0.42, w * 0.42, { n: 8, paint: IRON }); cyl(s, knee, ankle, v * 0.42, v * 0.42, { n: 8, paint: IRON });
  joint(s, hip, w * 0.85, w * 0.75, out);
  s.horn([t(-0.12), t(0.35), t(0.8)], [[w * 0.95, w * 1.2], [w * 1.12, w * 1.38], [w * 0.7, w * 0.8]], { side: out, n: 8, rows: 5, paint: skin.shell, tip: null });
  if (light) cyl(s, t(0.78), t(0.86), w * 0.56, w * 0.56, { n: 8, paint: LIGHT, flow: 0.4 });
  joint(s, knee, w * 0.66, w * 0.72, out);
  s.horn([c(0.13), c(0.4), c(0.94)], [[v * 0.8, v * 0.95], [v * 1.08, v * 1.25], [v * 0.62, v * 0.66]], { side: out, n: 8, rows: 5, paint: skin.under === PLUM ? skin.shell : skin.blade, tip: null });
  piston(s, add(t(0.42), fore, -w * 1.25), add(c(0.36), fore, -v * 1.15), w * 0.24);
  if (cap) { // the shield on its knee: a keeled wedge that runs up into a spur
    const up = unit(add(a, b, -1)), at = (f, y) => knee.map((k, i) => k + (fore[i] * f + up[i] * y) * w);
    s.horn([at(0.35, -1.25), at(0.8, -0.2), at(1.0, 0.8), at(1.25, 1.2 + 0.9 * cap)], [[w * 0.3, w * 0.2], [w * 0.95, w * 0.5], [w * 0.72, w * 0.42], [0.02, 0.02]], { side: out, n: 6, rows: 7, paint: skin.blade, tip: skin.edge });
  }
  if (plate) { // and one down the outside of its thigh
    const o = out.map((v) => v * (hip[0] * out[0] < 0 ? -1 : 1)), f = unit(cross(a, o));
    s.plate((u, v) => { const g = (2 * u - 1) * (0.95 - 0.55 * v ** 3), q = w * (1.55 - 0.35 * v), p = t(mix(-0.42, 1.0, v)); return p.map((x, i) => x + (o[i] * Math.cos(g) + f[i] * Math.sin(g) * 1.25) * q); }, { t: w * 0.22, nu: 4, nv: 4, out: o, paint: (u, v) => (v < 0.24 ? skin.under : skin.shell), rim: skin.rim });
  }
  joint(s, ankle, v * 0.6, v * 0.62, out);
  if (ball) { cyl(s, ankle, ball, v * 0.36, v * 0.36, { n: 8, paint: IRON }); s.horn([mix(ankle, ball, 0.14), mix(ankle, ball, 0.5), mix(ankle, ball, 0.95)], [[v * 0.6, v * 0.75], [v * 0.74, v * 0.9], [v * 0.5, v * 0.5]], { side: out, n: 7, rows: 4, paint: skin.shell, tip: null }); joint(s, ball, v * 0.5, v * 0.55, out); ankle = ball; }
  const foot = [ankle[0], ground, ankle[2]], h = ankle[1] - ground;
  for (const [x, z] of toes) {
    const q = v * 1.0 * claw, far = Math.hypot(x, z), d = [x / far, 0, z / far], reach = far * v * 1.5 * claw;
    s.horn([add(ankle, d, v * 0.1), add([foot[0], ground + h * 0.62 + q * 0.3, foot[2]], d, reach * 0.5), add([foot[0], ground - q * 0.25, foot[2]], d, reach + q * 0.6)], [[q * 0.6, q * 0.62], [q * 0.66, q * 0.6], [0.02, 0.02]], { side: unit(cross([0, 1, 0], d)), n: 6, rows: 4, paint: skin.blade, tip: skin.edge });
  }
}
export const STEPS = 12;
/** How `step` (0 to STEPS, whole; null: standing) puts a leg: `(beat, leg)` gives that leg with its foot along its stride and its knee bent to it. */
export const gait = (step, { stride, lift }) => (beat, l) => {
  if (step === null) return l;
  const p = (step / STEPS + beat) % 1, down = p < 0.5, q = down ? p * 2 : p * 2 - 1, z = down ? mix(-0.5, 0.5, q) : mix(0.5, -0.5, q);
  const { hip, knee, ankle } = l, l1 = len(less(knee, hip)), l2 = len(less(ankle, knee)), rest = [ankle[0], ankle[1], mix(ankle[2], hip[2], 0.4)], foot = add(rest, [0, down ? 0 : lift * Math.sin(Math.PI * q), z * stride]);
  const far = Math.min(len(less(foot, hip)), (l1 + l2) * 0.995), way = unit(less(foot, hip)), a = (l1 * l1 - l2 * l2 + far * far) / (2 * far), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), off = less(knee, mix(hip, ankle, 0.5)), d = off[0] * way[0] + off[1] * way[1] + off[2] * way[2];
  return { ...l, knee: add(add(hip, way, a), unit(add(off, way, -d)), h), ankle: add(hip, way, far), ground: foot[1] - ankle[1] };
};
/** Armour across a bent back: lames over the line `spine` at `stops`, a seam between each and the next (`lap` below 0) or lapped; `r(t)` half its width, `h(t)` its height, `span` how far round it goes off straight `back`. */
export function lames(s, spine, stops, { r, h, span = 1.6, lap = -0.1, keel = 0.12, flare = 0.12, back = [0, 1, 0], side = [1, 0, 0], ...o }) {
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1] + (stops[i + 1] - stops[i]) * lap;
    s.plate((u, v) => {
      const t = mix(a, b, v), p = along(spine, t), way = unit(less(along(spine, Math.min(1, t + 0.02)), along(spine, Math.max(0, t - 0.02)))), n = unit(cross(side, way)), sign = n[0] * back[0] + n[1] * back[1] + n[2] * back[2] < 0 ? -1 : 1;
      const x = (2 * u - 1) * span, q = 1 + flare * (1 - v), ridge = keel * Math.max(0, 1 - Math.abs(x) * 1.6);
      return p.map((c, k) => c + side[k] * Math.sin(x) * r(t) * q + sign * n[k] * (Math.cos(x) + ridge) * h(t) * q);
    }, { out: back, ...o });
  }
}
/** A body: the light in it, its back in lames with the light between, its belly in darker ones. `r`, `h` by the way along `spine` (0 its tail). */
export function body(s, spine, { r, h, n = 5, skin = PALE, span = 1.75, belly = true, t = 0.3, keel = 0.16, from = 0.03, to = 0.97, inner = 0.86, nu = 6, nv = 3, lap = -0.1, flare = 0.14 }) {
  const R = (q) => along(r, q), H = (q) => along(h, q), stops = Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n));
  s.horn(spine, Array.from({ length: 6 }, (_, i) => [R(i / 5) * inner, H(i / 5) * inner]), { n: 10, rows: 8, paint: LIGHT, tip: null, flow: [0, 1] });
  lames(s, spine, stops, { r: R, h: H, span, t, nu, nv, keel, lap, flare, paint: (u) => (u < 0.16 || u > 0.84 ? skin.under : skin.shell), rim: skin.rim });
  if (belly) lames(s, spine, stops, { r: (q) => R(q) * 0.96, h: (q) => H(q) * 0.96, span: 1.25, back: [0, -1, 0], t: t * 0.8, nu: 4, nv: 2, keel: 0, lap: -0.06, flare: 0.04, paint: skin.under, rim: skin === PALE ? HORN : EDGE });
}
/** A head at `at` that looks ahead, tipped down by `tip`: two halves of shell, `open` apart (radians), the light in its throat, blunt fangs on its lips. `w` half its width, `long` its length, `hook` how far its beak bends down;
 * `only`: its 'skull' (all but the lower half) or its 'jaw' (that half), for one whose jaw is a part that moves. */
export function maw(s, at, { w, long, tip = 0.2, yaw = 0, open = 0.4, skin = PALE, hook = 0.25, fangs = 3, high = 0.7, light = LIGHT, brow = true, only = null }) {
  s.within(turnAbout(at, [0, 1, 0], yaw), () => s.within(turnAbout(at, [1, 0, 0], -tip), () => {
    const [x0, y0, z0] = at, L = long;
    if (only !== 'jaw') joint(s, at, w * 0.6, w * 0.85);
    if (only !== 'jaw') s.core([x0, y0 - w * 0.05, z0 - L * 0.22], [w * 0.7, w * 0.5, L * 0.3], { nu: 10, nv: 5, paint: light, flow: 1 });
    const half = (up, lean, l, wide, tall) => s.within(turnAbout(at, [1, 0, 0], lean), () => {
      const line = (v) => [y0 + up * w * tall * (0.35 + 0.9 * Math.sin(Math.min(1, v * 1.25 + 0.18) * 2.1) * (1 - 0.35 * v)) - hook * L * v ** 3 * (up > 0 ? 1 : 0.2), z0 + L * 0.14 - l * v];
      const half = (v) => w * wide * (0.82 + 0.5 * v - 1.22 * v ** 2.6);
      s.plate((u, v) => { const k = 2 * u - 1, [y, z] = line(v), e = half(v); return [x0 + Math.sin(k * 1.5) * e, y - up * (1 - Math.cos(k * 1.5)) * w * tall * (0.85 - 0.4 * v), z]; }, { t: w * 0.15, nu: 6, nv: 5, out: [0, up, 0], paint: up > 0 ? skin.shell : skin.under, rim: skin.edge });
      for (let i = 0; i < fangs; i++) both((k) => { const v = 0.42 + (0.44 * i) / fangs, e = half(v) * 0.93, [y, z] = line(v), base = y - up * w * tall * (0.72 - 0.3 * v); s.horn([[x0 + k * e, base, z], [x0 + k * e * 0.86, base - up * w * 0.36 * (1 - 0.2 * i), z - w * 0.1]], [[w * 0.13, w * 0.15], [0.02, 0.02]], { n: 4, rows: 1, paint: IVORY, tip: null }); });
    });
    if (only !== 'jaw') both((k) => s.horn([[x0 + k * w * 0.95, y0 + w * 0.5, z0 + L * 0.2], [x0 + k * w * 1.05, y0 - w * 0.1, z0 - L * 0.1], [x0 + k * w * 0.9, y0 - w * 0.75, z0 - L * 0.36]], [[w * 0.2, w * 0.5], [w * 0.24, w * 0.6], [w * 0.1, w * 0.16]], { n: 6, rows: 4, paint: skin.shell, tip: skin.under })); // its cheeks
    if (only !== 'jaw') half(1, open * 0.35, L, 1, high);
    if (only !== 'skull') half(-1, -open * 0.55, L * 0.88, 0.86, high * 0.8);
    if (brow && only !== 'jaw') both((k) => s.horn([[x0 + k * w * 0.62, y0 + w * high * 0.95, z0 - L * 0.3], [x0 + k * w * 1.25, y0 + w * high * 1.5, z0 + L * 0.12], [x0 + k * w * 1.35, y0 + w * high * 1.95, z0 + L * 0.5]], [[w * 0.3, w * 0.24], [w * 0.26, w * 0.22], [0.02, 0.02]], { n: 5, rows: 4, paint: skin.blade, tip: skin.edge }));
  }));
}
/** A leaf of shell on something round: at angle `a` round the upright, `half` wide each way (by v), its outside `[r, y]` along `line`, laid open by `lean` about its foot. */
export function leaf(s, a, line, half, { twist = 0, keel = 0, lean = 0, ...o } = {}) {
  const P = (u, v) => { const [r, y] = along(line, v), k = 2 * u - 1; return round(a + twist * v + k * along(half, v), Math.max(0.02, r + keel * (1 - Math.abs(k)) * (1 - 0.6 * v)), y); };
  s.within(turnAbout(round(a, ...line[0]), [-Math.cos(a), 0, -Math.sin(a)], lean), () => s.plate(P, { out: round(a, 1, 0), ...o }));
}
/** `draw()`, drawn as if it stood straight up, laid forward to look `tip` (radians) off straight ahead, its foot at `at`. */
export const ahead = (s, at, tip, draw) => s.within(turnAbout([0, 0, 0], [1, 0, 0], -Math.PI / 2 + tip, at), draw);
/** Broken ground heaped round `r` out, `h` high: slabs tipped away from the middle, clods between. `earth` its colour. */
export function heave(s, r, h, { n = 9, earth = 0xd9a070, long = 1, salt = 0, at = [0, 0, 0], gap = 0 } = {}) {
  const E = stuff(earth, 2);
  for (let i = 0; i < n; i++) for (const row of [0, 1]) {
    const q = Math.abs(Math.sin(i * 12.9 + row * 5.1 + salt * 3.7)), g = ((i + row * 0.5 + 0.3 * q) / n) * TAU, R = r * (row ? 1.42 : 1) * (0.9 + 0.25 * q), H = h * (row ? 0.45 : 1) * (0.65 + 0.6 * q);
    if (gap && Math.abs(Math.sin(g / 2)) < gap) continue;
    const p = round(g, R, 0), tip = round(g + 0.2 * (q - 0.5), R * (1.18 + 0.12 * q), H);
    s.shard([at[0] + p[0], at[1] - h * 0.3, at[2] + p[2] * long], [at[0] + tip[0], at[1] + tip[1], at[2] + tip[2] * long], r * (row ? 0.2 : 0.27) * (0.8 + 0.5 * q), { n: 5, at: 0.6, base: 1.2, paint: E, blunt: 0.5, salt: i * 7 + row + salt });
  }
}
/** A beast for the round: `draw(s, state)` into a mesh in its army's light. */
export const beast = (name, size, draw, look, o) => model(name, size, (state) => { const s = work(); draw(s, state); return s.finish({ ...look, charge: state.open ?? 0, beat: 1 + 0.35 * (state.open ?? 0) }); }, o);
