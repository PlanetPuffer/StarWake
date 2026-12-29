// The Bloom's middle-sized flyers, in army A's make: living shell over a machine, a few great plates each, held up by engines. None has a
// wing. Each is drawn about its own middle, -z ahead, in jointed parts (rig.js); what moves on each is named at its pose.
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, mix } from './shellwork.js';
import { AMBER, add, bell, body, both, cyl, joint, lames, maw, piston } from './beast.js';
import { frame, rig } from './rig.js';

const look = (size, more) => ({ size, inner: AMBER, second: 0xffc070, ...more }), FOUR = [[1, 1], [-1, 1], [1, -1], [-1, -1]], { sin, cos, PI, abs } = Math;
const spur = (s, pts, w, o = {}) => s.horn(pts, [[w, w * 1.15], [w * 0.85, w * 0.95], [0.05, 0.05]], { n: 7, rows: 6, tip: IVORY, ...o });

// ---------- the yoke: two hulls side by side under one saddle, its load clasped between them ----------
export const YOKE = { claw: [13.6, -2.6, 9.5], engine: [28.5, 0.6, 19] };
const yokeParts = {
  body(s) {
    both((k) => {
      const X = k * 19, spine = [[X, -0.6, 35], [X, 0.6, 20], [X, 1.0, 2], [X, 0.4, -18], [X, -1.6, -34]], R = (q) => mix(3.6, 5.3, sin(PI * mix(0.12, 0.8, q))), H = (q) => R(q) * 1.16;
      s.horn(spine, [0, 0.25, 0.5, 0.75, 1].map((q) => [R(q) * 0.86, H(q) * 0.86]), { n: 10, rows: 10, paint: LIGHT, tip: null, flow: [0, 1] });
      lames(s, spine, [0.02, 0.3, 0.7, 0.985], { r: R, h: H, span: 1.72, t: 0.75, nu: 7, nv: 6, keel: 0.1, lap: -0.035, flare: 0.07, paint: (u, v) => (u < 0.13 || u > 0.87 ? PLUM : BONE) });
      lames(s, spine, [0.02, 0.42, 0.985], { r: R, h: H, span: 1.12, back: [0, -1, 0], t: 0.6, nu: 5, nv: 5, keel: 0.1, lap: -0.03, flare: 0.04, paint: PLUM, rim: HORN });
      lames(s, spine, [0.36, 0.64], { r: (q) => R(q) * 1.13, h: (q) => H(q) * 1.13, span: 0.78, t: 0.7, nu: 5, nv: 4, keel: 0.12, bevel: 0.12 }); // a second skin over its back
      lames(s, spine, [0.74, 0.93], { r: (q) => R(q) * 1.12, h: (q) => H(q) * 1.12, span: 0.7, t: 0.7, nu: 5, nv: 4, keel: 0.12, bevel: 0.12 });
      s.horn([[X, -0.9, -32], [X, -1.4, -37], [X, -2.6, -41.5], [X, -4.0, -44.5]], [[4.2, 4.8], [4.3, 4.5], [3.4, 3.2], [1.0, 0.9]], { n: 9, rows: 9, tip: IVORY, paint: (u, v) => (v < 0.16 ? PLUM : BONE) }); // a blunt prow
      cyl(s, [X, -0.6, 33], [X, -0.6, 36], 3.3, 3.6, { n: 14, paint: IRON }); bell(s, [X, -0.6, 36], [0, 0.03, 1], 3.3, 6.2, { petals: 5 });
      for (const e of [1, -1]) { const root = [k * 22, 0.4, e * 19]; cyl(s, root, [k * 26.6, 0.6, e * 19], 1.9, 1.7, { paint: IRON }); s.horn([add(root, [-k * 0.6, 0, 0]), add(root, [k * 1.8, 0.2, 0]), add(root, [k * 3.6, 0.2, 0])], [[2.7, 2.9], [2.9, 3.0], [2.1, 2.2]], { side: [0, 0, 1], n: 8, rows: 3, tip: null, paint: PLUM }); }
      for (const e of [1, -1]) { const [x, y, z] = YOKE.claw; joint(s, [k * x, y, e * z], 2.3, 2.3, [0, 0, 1]); piston(s, [k * 15.5, 4.0, e * z], [k * 12.6, -0.6, e * z], 0.7); }
      spur(s, [[k * 15.6, 7.0, 12], [k * 16.4, 10.4, 16], [k * 15.4, 12.6, 23]], 2.0);
    });
    // The saddle: one broad arch of shell from hull to hull, a second plate on it, the machine under.
    const roof = (x) => 5.0 + 5.6 * cos((x / 17) * 1.35);
    s.plate((u, v) => { const x = mix(-17, 17, u); return [x, roof(x), mix(17 - 0.018 * x * x, -15 + 0.02 * x * x, v)]; }, { t: 1.2, nu: 8, nv: 5, out: [0, 1, 0], paint: (u) => (u < 0.14 || u > 0.86 ? PLUM : BONE) });
    s.plate((u, v) => { const x = mix(-9.4, 9.4, u), z = mix(12.5, -11.5, v); return [x, roof(x) + 1.5 - 0.10 * abs(x), z]; }, { t: 0.9, nu: 6, nv: 5, out: [0, 1, 0], bevel: 0.1 });
    s.plate((u, v) => { const x = mix(-15, 15, u); return [x, roof(x) - 1.7, mix(14, -12, v)]; }, { t: 0.3, nu: 6, nv: 4, out: [0, 1, 0], paint: LIGHT, rim: LIGHT, flow: [0, 1] });
    s.plate((u, v) => { const x = mix(-13.5, 13.5, u); return [x, 2.6 + 2.6 * cos((x / 14) * 1.3), mix(15, -13, v)]; }, { t: 0.7, nu: 6, nv: 5, out: [0, -1, 0], paint: DARK, rim: IRON });
    for (const x of [-5.6, 5.6]) { cyl(s, [x, 1.5, 15], [x, 1.5, -13], 1.0, 1.0, { paint: IRON }); for (const z of [-10, 1, 12]) { cyl(s, [x, 2.4, z], [x, 0, z], 1.5, 1.2, { paint: STEEL }); cyl(s, [x, 0.3, z], [x, -0.5, z], 0.9, 0.9, { paint: LIGHT }); } } // the rack
    maw(s, [0, 5.4, -15], { w: 4.2, long: 10.5, tip: 0.42, open: 0.16, high: 0.66, fangs: 3, hook: 0.24 });
  },
  /** A jaw of the right side, its hinge at nothing: a broad scoop of shell that goes in under the load. */
  claw(s) {
    cyl(s, [0, 0, -4.2], [0, 0, 4.2], 1.9, 1.9, { n: 12, paint: STEEL }); cyl(s, [0, 0, -4.6], [0, 0, 4.6], 0.9, 0.9, { paint: LIGHT });
    const line = (v, out) => { const a = mix(-0.1, 1.75, v), q = 12.5 + out; return [mix(1.2, 0.4, v) - 11.6 + Math.cos(a) * q, 0.4 - sin(a) * q * 1.62, 0]; }, wide = (v) => mix(4.6, 6.4, sin(PI * Math.min(1, v * 1.2))) * (1 - 0.35 * v ** 4);
    s.plate((u, v) => { const [x, y] = line(v, 0.8 * (1 - (2 * u - 1) ** 2)); return [x, y, mix(-1, 1, u) * wide(v)]; }, { t: 1.2, nu: 5, nv: 8, bevel: 0.07, out: [1, 0, 0], paint: (u, v) => (v < 0.16 || (v > 0.72 && v < 0.82) ? PLUM : BONE) });
    s.plate((u, v) => { const w = mix(0.2, 0.68, v), [x, y] = line(w, 1.9 - 0.9 * (2 * u - 1) ** 2); return [x, y, mix(-0.62, 0.62, u) * wide(w)]; }, { t: 0.8, nu: 4, nv: 5, bevel: 0.12, out: [1, 0, 0] });
    for (const z of [-2.4, 2.4]) s.horn([0.04, 0.35, 0.65, 0.92].map((v) => add(line(v, -1.0), [0, 0, z])), [[0.6, 0.7], [0.7, 0.9], [0.6, 0.7], [0.4, 0.4]], { side: [0, 0, 1], n: 6, rows: 7, paint: STEEL, tip: null });
    for (const z of [-0.55, 0, 0.55]) { const p = line(0.95, 0), q = line(1.08, -0.2); s.horn([add(p, [0, 0, z * wide(0.95)]), add(q, [0, 0, z * wide(1)])], [[1.2, 0.9], [0.4, 0.3]], { side: [0, 0, 1], n: 6, rows: 2, tip: IVORY }); }
  },
  /** A lifting engine, its bell straight down, its pin at nothing. */
  engine(s) {
    joint(s, [0, 0, 0], 3.0, 1.9);
    cyl(s, [0, 3.0, 0], [0, -1.6, 0], 2.9, 3.4, { n: 14, paint: IRON });
    lames(s, [[0, -2.2, 0], [0, 1.6, 0], [0, 5.2, 0.5]], [0, 1], { r: (q) => mix(4.3, 2.6, q), h: (q) => mix(4.3, 2.6, q), span: 1.15, back: [0, 0, -1], t: 0.6, nu: 6, nv: 4, keel: 0.16, paint: BONE });
    lames(s, [[0, -2.2, 0], [0, 1.6, 0], [0, 5.2, 0.5]], [0, 1], { r: (q) => mix(4.3, 2.6, q), h: (q) => mix(4.3, 2.6, q), span: 1.15, back: [0, 0, 1], t: 0.6, nu: 6, nv: 4, keel: 0.16, paint: PLUM });
    s.horn([[0, 4.4, 0], [0, 6.6, 0.8], [0, 7.6, 3.4]], [[2.2, 2.4], [1.7, 1.8], [0.2, 0.2]], { n: 8, rows: 5 });
    bell(s, [0, -1.8, 0], [0, -1, 0], 3.2, 5.6, { petals: 5 });
  },
};
/** Four claws and four engines move. `open` (0 to 1): its claws swung out from under its load; `tilt` (0 to 1): its engines laid back to drive it on. */
export function yokePose({ open = 0, tilt = 0 }) {
  const own = frame(), out = [['body', own]], [x, y, z] = YOKE.claw, [ex, ey, ez] = YOKE.engine;
  for (const [k, e] of FOUR) out.push(['claw', frame([k * x, y, e * z], [0, k > 0 ? 0 : PI, k > 0 ? 0.62 * open : 0.62 * open])], ['engine', frame([k * ex, ey, e * ez], [-1.05 * tilt, 0, 0])]);
  return out;
}

// ---------- the visor: three great plates that turn about one axle, as a helmet's do, over a body with a bare lit heart ----------
export const VISOR = { wide: 27, round: 22 };
/** One plate of it, its middle straight up, `R` out from the axle. */
const lid = (R, first) => (s) => {
  const P = (lift, half = 0.6) => (u, v) => { const f = mix(-1.3, 1.3, u), a = mix(-half, half, v), r = (R + lift) * cos(f) ** 0.72; return [(VISOR.wide + lift) * sin(f), r * cos(a), -r * sin(a)]; }, part = (u0, u1, v0, v1, lift) => (u, v) => P(lift)(mix(u0, u1, u), mix(v0, v1, v));
  s.plate(P(0), { t: 0.9, nu: 12, nv: 5, bevel: 0.05, out: [0, 1, 0], paint: (u, v) => (u < 0.17 || u > 0.83 || v < 0.2 ? PLUM : BONE) });
  s.plate(part(0.03, 0.97, 0.075, 0.125, 0.3), { t: 0.3, nu: 12, nv: 1, out: [0, 1, 0], paint: LIGHT, rim: LIGHT }); // the light in the seam behind it
  for (const u of [0.27, 0.42, 0.58, 0.73]) spur(s, [P(0.4)(u, 0.2), P(2.4)(u, 0.02), P(6.2)(u, -0.24)], abs(u - 0.5) < 0.1 ? 1.9 : 1.6); // horns that lie back over the next one
  s.plate(part(0.35, 0.65, 0.24, 0.9, 1.1), { t: 0.8, nu: 5, nv: 4, bevel: 0.1, out: [0, 1, 0] });
  for (const [a, b] of [[0.2, 0.335], [0.665, 0.8]]) s.plate(part(a, b, 0.27, 0.86, 0.95), { t: 0.7, nu: 3, nv: 4, bevel: 0.12, out: [0, 1, 0] });
  s.plate(P(-1.15, 0.5), { t: 0.12, nu: 12, nv: 4, out: [0, 1, 0], paint: (u) => (abs(((u * 6) % 1) - 0.5) < 0.17 ? LIGHT : DARK), rim: IRON, flow: [0, 1] }); // what lies behind it: dark, lit in bars
  for (const u of [0.18, 0.5, 0.82]) s.horn([0.02, 0.35, 0.65, 0.98].map((v) => P(-1.5)(u, v)), [[0.8, 0.5], [0.8, 0.6], [0.8, 0.6], [0.8, 0.5]], { n: 6, rows: 5, paint: STEEL, tip: null });
  if (first) for (const u of [0.24, 0.42, 0.58, 0.76]) { const a = P(0.2)(u, 0.9), b = P(1.8)(u, 1.06), c = P(1.0)(u, 1.2); spur(s, [a, b, c], 1.5); } // four blunt horns along its brow
};
const visorParts = {
  body(s) {
    cyl(s, [-26, 0, 0], [26, 0, 0], 1.9, 1.9, { n: 12, paint: IRON });
    both((k) => { cyl(s, [k * 22.6, 0, 0], [k * 27.8, 0, 0], 6.4, 6.0, { n: 18, paint: STEEL }); cyl(s, [k * 27.6, 0, 0], [k * 28.4, 0, 0], 4.6, 4.6, { n: 18, paint: LIGHT }); cyl(s, [k * 28.2, 0, 0], [k * 30.5, 0, 0], 3.6, 3.2, { n: 14, paint: IRON });
      s.horn([[k * 6.5, 0, 0], [k * 13, 0.2, 0], [k * 21.6, 0, 0]], [[4.2, 3.6], [3.2, 2.8], [3.6, 3.4]], { side: [0, 0, 1], n: 9, rows: 5, tip: null, paint: (u, v) => (v < 0.3 ? PLUM : BONE) }); });
    // Its heart, bare above and ahead, caged by four ribs.
    s.core([0, 1.8, -1.0], [6.6, 6.8, 7.6], { nu: 16, nv: 9, flow: 1 });
    for (const a of [-0.95, -0.32, 0.32, 0.95]) s.horn([-1.25, -0.5, 0.35, 1.2].map((b) => [sin(a) * 8.0 * cos(b * 0.5), 1.4 + 7.6 * cos(b) * cos(a * 0.5), -1.0 - 9.2 * sin(b)]), [[0.9, 0.7], [1.05, 0.8], [1.05, 0.8], [0.8, 0.6]], { n: 7, rows: 8, paint: BONE, tip: null });
    body(s, [[0, -3.2, 17], [0, -2.8, 11], [0, -3.4, 2], [0, -3.4, -8], [0, -2.0, -13]], { r: [2.6, 5.4, 7.6, 6.2, 3.4], h: [2.0, 3.6, 4.6, 4.0, 2.6], n: 4, t: 0.5, keel: 0.1, span: 1.45 });
    maw(s, [0, -1.4, -12.6], { w: 3.4, long: 8.2, tip: 0.18, open: 0.2, high: 0.75, fangs: 3, hook: 0.2 });
    both((k) => bell(s, [k * 2.4, -2.8, 15.4], [k * 0.06, 0, 1], 1.7, 3.2, { petals: 4 }));
  },
  'lid 1': lid(VISOR.round, true), 'lid 2': lid(VISOR.round - 1.9, false), 'lid 3': lid(VISOR.round - 3.8, false),
  /** An engine at the end of its axle, driving back, its pin at nothing. */
  engine(s) {
    const spine = [[0, 0, 8.5], [0, 0.3, 2], [0, 0.1, -5], [0, -0.6, -9.5]], R = (q) => mix(3.6, 4.2, sin(PI * q)) * (1 - 0.35 * q ** 4);
    cyl(s, [0, 0, 7], [0, 0, -7], 3.1, 3.0, { n: 14, paint: LIGHT });
    lames(s, spine, [0.02, 0.52, 0.98], { r: R, h: R, span: 1.6, t: 0.6, nu: 6, nv: 4, keel: 0.16, lap: -0.05, paint: BONE }); lames(s, spine, [0.02, 0.98], { r: R, h: R, span: 1.25, back: [0, -1, 0], t: 0.5, nu: 5, nv: 5, keel: 0.1, paint: PLUM });
    s.horn([[0, -0.2, -7.5], [0, -0.8, -11], [0, -2.8, -13.6]], [[2.7, 2.9], [2.2, 2.2], [0.35, 0.35]], { n: 8, rows: 5 });
    bell(s, [0, 0, 8.4], [0, 0, 1], 3.0, 5.2, { petals: 5 });
  },
};
/** Three plates and two engines move. `shut` (0 to 1): from stacked behind it to a whole roof; `lean` (radians, + ahead): the roof turned to where the fire comes from; `tilt`: its engines turned down to hold it up. */
export function visorPose({ shut = 1, lean = 0, tilt = 0.75 }) {
  const out = [['body', frame()]];
  ['lid 1', 'lid 2', 'lid 3'].forEach((id, i) => out.push([id, frame([0, 0, 0], [mix([1.18, 1.3, 1.42][i], [-1.12, 0, 1.12][i] - lean, shut), 0, 0])]));
  both((k) => out.push(['engine', frame([k * 33.4, 0, 0], [1.35 * tilt, 0, 0])]));
  return out;
}

// ---------- the hammerhead: one wide block of a head on rails, drawn back, then driven home ----------
export const HAMMER = { face: -27 };
const hammerParts = {
  body(s) {
    const spine = [[0, -0.4, 21], [0, 0.6, 13], [0, 1.6, 3], [0, 1.2, -6], [0, 0.2, -11]], R = [4.6, 6.6, 8.4, 8.2, 5.6], H = [4.4, 6.0, 7.8, 7.4, 5.2];
    body(s, spine, { r: R, h: H, n: 4, t: 0.7, keel: 0.18, flare: 0.12, nu: 8, nv: 4 });
    cyl(s, [0, 0, -9], [0, 0, -13.5], 5.6, 5.2, { n: 18, paint: IRON }); cyl(s, [0, 0, -13.2], [0, 0, -13.8], 4.2, 4.2, { n: 18, paint: LIGHT, flow: 1 });
    for (const [x, y] of [[0, 4.2], [3.9, -2.4], [-3.9, -2.4]]) cyl(s, [x, y, -8], [x, y, -15], 1.7, 1.7, { n: 12, paint: STEEL });
    for (const [z, y, l] of [[-5, 9.4, 5.0], [1.4, 9.6, 4.0]]) s.horn([[0, y - 1.6, z], [0, y + l * 0.45, z + 2], [0, y + l * 0.75, z + 6.6]], [[1.4, 3.4], [1.1, 2.7], [0.1, 0.12]], { n: 7, rows: 6 });
    both((k) => {
      s.plate((u, v) => { const a = mix(0.35, 1.75, u), z = mix(8, -9.5, v), q = 9.9 - 1.4 * (2 * v - 1) ** 2; return [k * sin(a) * q * 1.05, 1.4 + cos(a) * q * 0.94, z]; }, { t: 1.0, nu: 5, nv: 5, bevel: 0.11, out: [k, 0.4, 0], paint: (u, v) => (v > 0.84 ? PLUM : BONE) }); // a shield on each shoulder
      cyl(s, [k * 8.4, -1.4, 4], [k * 8.4, -1.4, 16], 2.9, 3.0, { n: 14, paint: LIGHT });
      const pod = [[k * 8.4, -1.4, 17], [k * 8.6, -1.3, 10], [k * 8.2, -1.6, 2]]; lames(s, pod, [0, 0.5, 1], { r: () => 3.8, h: () => 3.8, span: 1.7, t: 0.6, nu: 6, nv: 4, keel: 0.12, lap: -0.06, back: [k * 0.4, 1, 0] }); lames(s, pod, [0, 1], { r: () => 3.7, h: () => 3.7, span: 1.2, t: 0.5, nu: 5, nv: 4, back: [0, -1, 0], paint: PLUM });
      s.horn([[k * 8.2, -1.6, 3.4], [k * 7.8, -2.0, -1], [k * 7.0, -3.4, -4.4]], [[2.8, 2.9], [2.0, 2.1], [0.3, 0.3]], { n: 8, rows: 4, tip: null });
      bell(s, [k * 8.4, -1.4, 16.6], [k * 0.05, 0, 1], 3.0, 5.4, { petals: 4 });
    });
    cyl(s, [0, -0.4, 19], [0, -0.4, 22], 4.6, 5.0, { n: 18, paint: IRON }); bell(s, [0, -0.4, 22], [0, 0, 1], 4.7, 7.6, { petals: 6 });
  },
  /** Its head: the neck's end at nothing, its face 13 or so ahead. */
  head(s) {
    const back = (x) => 0.021 * x * x, D = (x) => 8.2 - 0.17 * abs(x), H = (x) => 7.0 - 0.17 * abs(x), at = (x, f, q = 1, keel = 0) => [x, sin(f) * H(x) * q, -4.6 + back(x) - cos(f) * (D(x) + keel * Math.max(0, 1 - abs(x) / 7)) * q];
    s.horn([-15.5, -8, 0, 8, 15.5].map((x) => [x, 0, -3.6 + back(x)]), [[4.2, 3.6], [5.6, 4.9], [6.4, 5.6], [5.6, 4.9], [4.2, 3.6]], { side: [0, 0, 1], n: 10, rows: 10, paint: DARK, tip: null });
    s.plate((u, v) => at(mix(-15.4, 15.4, u), mix(-0.36, 0.3, v), 0.9), { t: 0.2, nu: 12, nv: 2, out: [0, 0, -1], paint: LIGHT, rim: LIGHT, flow: 1 }); // the slit it looks through, from end to end
    for (const [a, b, keel] of [[-6.6, 6.6, 1.6], [7.1, 15.8, 0], [-15.8, -7.1, 0]]) {
      s.plate((u, v) => at(mix(a, b, u), mix(0.17, 2.35, v), 1, keel), { t: 1.1, nu: 6, nv: 7, bevel: 0.07, out: [0, 1, -0.6], paint: (u, v) => (keel ? (v > 0.86 ? PLUM : BONE) : v > 0.7 ? PLUM : BONE) });
      s.plate((u, v) => at(mix(a, b, u), mix(-2.1, -0.24, v), 0.97, keel * 0.7), { t: 0.9, nu: 6, nv: 5, bevel: 0.08, out: [0, -1, -0.6], paint: keel ? BONE : PLUM });
    }
    s.plate((u, v) => { const p = at(mix(-4.6, 4.6, u), mix(0.42, 1.75, v), 1.13, 1.7); return p; }, { t: 0.8, nu: 5, nv: 5, bevel: 0.12, out: [0, 1, -0.6] }); // a second brow over the first
    both((k) => {
      s.plate((u, v) => at(k * mix(8.4, 14.6, u), mix(0.42, 1.6, v), 1.14), { t: 0.7, nu: 4, nv: 4, bevel: 0.13, out: [0, 1, -0.6] });
      cyl(s, [k * 15.2, 0, 1.0], [k * 17.0, 0, 1.6], 4.0, 3.8, { n: 14, paint: STEEL });
      s.horn([[k * 16.4, 0, 1.4], [k * 20.4, 0.5, 2.6], [k * 22.6, 1.4, 8.4]], [[4.5, 4.2], [3.6, 3.3], [0.5, 0.5]], { side: [0, 0, 1], n: 9, rows: 8, paint: (u, v) => (v < 0.2 ? PLUM : BONE) }); // its two blunt ends, swept back
    });
    for (const [x, y] of [[0, 4.2], [3.9, -2.4], [-3.9, -2.4]]) cyl(s, [x, y, 13], [x, y, 0], 1.05, 1.05, { n: 10, paint: STEEL });
    cyl(s, [0, 0, 12], [0, 0, -2], 2.3, 2.3, { n: 12, paint: LIGHT, flow: 1 });
  },
  /** A brake, its hinge at nothing, lying back along its body, its outside up. */
  brake(s) {
    joint(s, [0, -0.3, 0], 1.0, 5.0);
    s.plate((u, v) => { const k = 2 * u - 1; return [k * mix(5.4, 6.4, v) * (1 - 0.3 * v ** 4), 1.0 - 2.2 * k * k, mix(-1.0, 12.5, v)]; }, { t: 0.9, nu: 6, nv: 5, out: [0, 1, 0], paint: (u, v) => (v > 0.8 ? PLUM : BONE) });
    s.plate((u, v) => { const k = 2 * u - 1; return [k * 3.8, 1.9 - 1.4 * k * k, mix(1.2, 9.2, v)]; }, { t: 0.7, nu: 5, nv: 4, bevel: 0.13, out: [0, 1, 0] });
    for (const x of [-3.4, 0, 3.4]) cyl(s, [x, x ? -1.0 : -0.4, 0.6], [x, x ? -1.0 : -0.4, 10.6], 0.45, 0.45, { paint: STEEL });
    for (const x of [-1.7, 1.7]) s.plate((u, v) => [x + mix(-1.1, 1.1, u), -0.55, mix(1.4, 10, v)], { t: 0.15, nu: 2, nv: 3, out: [0, -1, 0], paint: LIGHT, rim: LIGHT });
  },
};
/** Its head and three brakes move. `cock` (-0.6 to 1): its head drawn back into its shoulders, or below 0 driven out; `brake` (0 to 1): its three plates stood out into the wind. */
export function hammerPose({ cock = 0, brake = 0 }) {
  const out = [['body', frame()], ['head', frame([0, 0, -17 + 6.5 * cock])]];
  for (const a of [0, 2.2, -2.2]) out.push(['brake', frame([0, 0, 0], [0, 0, -a]).multiply(frame([0, a ? 6.6 : 8.4, 8], [mix(0.17, -1.1, brake), 0, 0]))]);
  return out;
}

const flyer = (...a) => { const r = rig(...a); delete r.ground; return { ...r, origin: true }; };
export const SKY = [flyer('yoke', [66, 38, 86], yokeParts, yokePose, look(3.4)), flyer('visor', [76, 28, 46], visorParts, visorPose, look(3.2)), flyer('hammerhead', [46, 24, 58], hammerParts, hammerPose, look(3.0))];
