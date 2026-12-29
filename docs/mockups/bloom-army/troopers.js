// The Bloom's common soldier, in four takes: what hatches from the shelled creatures that stay put. Bone-pale plates that lap, thick hooks, plum
// between, light burning inside; a bore grown into an arm; an eye that follows. y up, -z ahead, each some 6 to 8 high and under 2,500 triangles.
//
// A trooper's state: `walk` the rounds its legs have gone (none: it stands), `breath` (radians), `look` (-1 to 1, its eye, right is +), `aim` (0 to 1)
// how far its gun is up, `pitch` where to, `kick` (0 to 1) its shot, `strike` (0 to 1) the blow's way through, `charge` the light run up it.
import { BONE, DARK, FIRE, HORN, IVORY, LIGHT, PLUM, along, cross, each, mix, round, turnAbout, unit } from './shellwork.js';
import { frame, hinged, limb, point, rig } from './rig.js';
import { step } from './movers.js';

const { sin, cos, PI, max } = Math, clamp = (v) => Math.min(1, max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, less = (a, b) => a.map((v, i) => v - b[i]), plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const FLANK = (u) => (u < 0.2 || u > 0.8 ? PLUM : BONE), HEM = (u, v) => (v < 0.24 ? PLUM : BONE), THIGH = (u, v) => (v < 0.3 ? PLUM : BONE);
// ---------- the rooted creatures' own ways of drawing (shellparts.js on the branch still-creatures), copied ----------
/** A leaf of shell about the upright: at angle `a`, `half` wide each way (radians, by v), its outside `[r, y]` along `line`. */
function leaf(s, a, line, half, { twist = 0, keel = 0, lean = null, ...o } = {}) {
  return s.plate((u, v) => { const [r, y] = along(line, v), w = Array.isArray(half) ? along(half, v) : half, x = 2 * u - 1, p = round(a + twist * v + x * w, max(0.02, r + keel * (1 - Math.abs(x)) * (1 - 0.6 * v)), y); return lean ? lean(p) : p; }, { out: round(a + twist * 0.5, 1, 0), ...o });
}
/** One lame laid over a bent back: across the line `spine` from `a` to `b` of the way along it. */
function lame(s, spine, a, b, { r, h, span = 1.6, keel = 0.12, lift = 0, back = [0, 1, 0], notch = 0, ...o }) {
  return s.plate((u, v) => {
    const x = (2 * u - 1) * span, t = mix(a, b, v) - notch * (1 - v) * (1 - cos(x * 2)) * 0.5, p = along(spine, clamp(t)), way = unit(less(along(spine, Math.min(1, t + 0.02)), along(spine, max(0, t - 0.02)))), n = unit(cross([1, 0, 0], way)), sign = n[0] * back[0] + n[1] * back[1] + n[2] * back[2] < 0 ? -1 : 1;
    const q = 1 + (0.12 + lift * 0.28) * (1 - v), ridge = keel * max(0, 1 - Math.abs(x) * 1.6);
    return p.map((c, i) => c + (i === 0 ? sin(x) * r(t) * q : 0) + sign * n[i] * (cos(x) + ridge) * h(t) * q);
  }, { out: back, ...o });
}
/** A run of bare light laid round a bent back at `t`, `wide` of its way, `q` of its size: what shows under a lip. */
function under(s, spine, t, wide, { r, h, span = 1.5, q = 0.99, back = [0, 1, 0.5] }) {
  const P = (x, at) => { const p = along(spine, at), way = unit(less(along(spine, Math.min(1, at + 0.02)), along(spine, max(0, at - 0.02)))), n = unit(cross([1, 0, 0], way)), k = n[1] * back[1] + n[2] * back[2] < 0 ? -1 : 1; return p.map((c, i) => c + (i === 0 ? sin(x) * r(at) * q : 0) + k * n[i] * cos(x) * h(at) * q * 1.02); };
  for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((j) => (j / 4 - 1) * span); s.quad(P(a, t), P(b, t), P(b, t + wide), P(a, t + wide), LIGHT, 0.6, [[0, 0, -1, 1], [1, 0, -1, 1], [1, 1, -1, 1], [0, 1, -1, 1]]); }
}
const hook = (s, pts, w, o = {}) => s.horn(pts, pts.map((_, i) => (i === pts.length - 1 ? [0.02, 0.02] : [w * (1 - 0.3 * i), w * (1.15 - 0.3 * i)])), { n: 4, rows: 3, ...o });
/** An eye at `p`, looking ahead: its lit slit `[w, h]` in a dark socket (the body draws that), the hot middle of it apart. */
const eyeParts = (w, h, d = 0.22) => ({
  slit: (s) => s.core([0, 0, 0], [w, h, d], { nu: 10, nv: 4, flow: 1 }),
  pupil: (s) => s.core([0, 0, 0], w > h ? [h * 0.95, h * 1.2, d * 1.1] : [w * 1.15, w * 1.5, d * 1.2], { nu: 8, nv: 4, paint: FIRE, flow: 1 }),
});
// ---------- legs: thick, few, each foot a small copy of the rooted creatures' own, three hooks round it ----------
/** Drawn from the hip (0) down -y to the knee, `l` long; `w` how thick. */
const thigh = (l, w) => (s) => {
  s.horn([[0, 0.2, 0], [0, -l * 0.5, 0], [0, -l, 0]], [[w * 0.95, w], [w * 0.85, w * 0.9], [w * 0.6, w * 0.62]], { n: 6, rows: 2, paint: PLUM, tip: null });
  leaf(s, 0, [[w * 1.02, -l * 1.02], [w * 1.3, -l * 0.5], [w * 1.1, 0.3]], [0.9, 1.2, 0.9], { t: 0.16, nu: 2, nv: 2, keel: 0.12 });
};
/** From the knee (0) down to the ankle: a greave that stands up over the knee, light at the joint. */
const shin = (l, w) => (s) => {
  s.core([0, 0, 0], [w * 0.8, w * 0.72, w * 0.8], { nu: 6, nv: 4 });
  s.horn([[0, -0.1, 0], [0, -l, 0]], [[w * 0.62, w * 0.66], [w * 0.72, w * 0.76]], { n: 6, rows: 1, paint: DARK, tip: null });
  leaf(s, 0, [[w * 1.5, -l * 0.98], [w * 1.08, -l * 0.42], [w * 1.12, 0.05], [w * 1.25, l * 0.3]], [1.5, 1.35, 1.0, 0.12], { t: 0.18, nu: 3, nv: 3, keel: 0.16, paint: HEM });
  hook(s, [[0, -l * 0.35, w * 0.6], [0, -l * 0.3, w * 1.5], [0, l * 0.12, w * 2.0]], w * 0.42, { rows: 2 });
};
/** On the ground, its ankle `up` over it: a cuff of shell, three thick hooks about it, one ahead. */
const foot = (up, w) => (s) => {
  s.horn([[0, up + 0.2, 0], [0, up * 0.5, 0], [0, 0.02, 0]], [[w * 0.62, w * 0.62], [w * 0.95, w * 0.95], [w * 1.08, w * 1.08]], { n: 6, rows: 2, paint: PLUM, tip: null });
  each(3, (a) => s.horn([round(a, w * 0.35, up * 0.95), round(a, w * 1.1, up * 0.98), round(a, w * 1.95, 0.02)], [[w * 0.5, w * 0.36], [w * 0.52, w * 0.42], [0.04, 0.03]], { side: [cos(a), 0, sin(a)], rows: 3, n: 4 }));
};
/** Its two legs on their feet: `hips` ([x, y, z] of the right one), the body at `own`. */
function twoLegs(own, walk, { hips, l1, l2, up, wide, stride, lift = 0.9, duty = 0.62, out = 0.35, set = 0.3 }) {
  return [1, -1].flatMap((k, i) => {
    const [y, z] = walk === null ? [0, k * set * 0.5] : step(walk + i / 2, duty, stride, lift, 0.06), at = [k * wide, y, hips[2] + z - 0.1], toe = walk === null ? 0 : -0.35 * clamp(y / lift);
    const { upper, lower, foot: end } = limb(point(own, [k * hips[0], hips[1], hips[2]]), plus(at, [0, up, 0]), l1, l2, [k * out, 0, -1]);
    return [['thigh', upper], ['shin', lower], ['foot', frame(less(end, [0, up, 0]), [toe, k * -0.12, 0])]];
  });
}
/** How a heavy walker's body goes, `walk` rounds in: over the foot it stands on, down as each comes to ground. */
const gait = (walk, { sway = 0.2, sink = 0.13, roll = 0.05 }) => (walk === null ? [[0, 0, 0], [0, 0, 0]] : [[sway * cos((walk - 0.31) * 2 * PI), -sink * (0.5 + 0.5 * cos((walk - 0.06) * 4 * PI)), 0], [0.025 * cos((walk - 0.1) * 4 * PI), 0.06 * sin((walk - 0.31) * 2 * PI), roll * -cos((walk - 0.31) * 2 * PI)]]);
/** The way of a blow: back and up (-1) by a third of it, down through (1), and slowly home (0). */
const blow = (q) => (q <= 0 || q >= 1 ? 0 : q < 0.36 ? -ease(q / 0.36) : q < 0.5 ? mix(-1, 1, ease((q - 0.36) / 0.14)) : q < 0.62 ? 1 : 1 - ease((q - 0.62) / 0.38));
/** A limb through a blow, from how it hangs (`rest`) up to `high`, straight over to `down`, and home: never by way of how it hangs. */
const swung = (q, rest, high, down) => { if (q <= 0 || q >= 1) return rest; const s = ease((q - 0.36) / 0.14), up = ease(q / 0.36) * (1 - s), low = s * (1 - ease((q - 0.62) / 0.38)); return rest * (1 - up - low) + high * up + down * low; };
/** A bore grown of shell, drawn from the elbow (0) along -z, its mouth `l` ahead: leaves lapped round a lit throat, open at the end. */
const gun = (l, w, { n = 3, off = 0 } = {}) => (s) => s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), () => {
  s.core([0, 0, 0], [w * 0.95, w * 1.1, w * 0.95], { nu: 7, nv: 4, paint: PLUM });
  s.horn([[0, 0.2, 0], [0, l * 0.55, 0], [0, l * 0.86, 0]], [[w * 0.8, w * 0.8], [w * 0.7, w * 0.7], [w * 0.6, w * 0.6]], { n: 7, rows: 3, paint: LIGHT, tip: null, flow: [0, 1] });
  s.horn([[0, l * 0.7, 0], [0, l * 0.86, 0], [0, l, 0]], [[w * 0.72, w * 0.72], [w * 0.62, w * 0.62], [w * 1.12, w * 1.12]], { n: 7, rows: 2, paint: (j, v) => (v < 0.4 ? DARK : HORN), tip: null });
  s.core([0, l * 0.93, 0], [w * 0.72, w * 0.12, w * 0.72], { nu: 7, nv: 2, paint: FIRE, flow: 1 });
  each(n, (a) => leaf(s, a, [[w * 0.95, -w * 0.75], [w * 1.3, l * 0.16], [w * 0.98, l * 0.5], [w * 0.8, l * 0.86]], [0.7, 0.95, 0.9, 0.75].map((x) => (x * 3) / n), { t: 0.17, nu: 2, nv: 4, keel: 0.14, paint: (u, v) => (v > 0.38 && v < 0.55 ? PLUM : BONE) }), off);
});
const LOOK = { inner: 0xff7428, second: 0xffd890, beat: 1.25, fill: 0.24 };

// ---------- 1. the hooded ----------
const H = { hips: [0.95, 2.75, 0.35], l1: 1.6, l2: 1.65, up: 0.55, wide: 1.25, stride: 4.6 };
const HA = [[0, 2.0, 0.75], [0, 3.4, 1.0], [0, 4.6, 0.6], [0, 5.05, -0.55], [0, 4.8, -1.75]], Hr = (t) => along([1.15, 1.7, 2.15, 2.05, 1.5], clamp(t)), Hh = (t) => along([0.8, 1.05, 1.35, 1.35, 1.0], clamp(t));
const HR = [2.0, 4.55, -0.25], HL = [-2.05, 4.55, -0.25];
const hooded = {
  body(s) {
    s.horn([[0, 2.0, 0.35], [0, 3.1, 0.35], [0, 4.3, 0.0], [0, 5.1, -0.6]], [[0.9, 0.75], [1.25, 1.0], [1.65, 1.15], [1.1, 0.7]], { n: 8, rows: 5, paint: LIGHT, tip: null, flow: [0, 1] });
    s.core([0, 2.45, 0.35], [1.25, 0.85, 1.05], { nu: 8, nv: 4, paint: PLUM });
    for (const k of [1, -1]) s.plate((u, v) => { const y = mix(2.3, 4.35, v), w = along([0.75, 1.35, 1.75], v), a = mix(0.13, 1.25, u); return [k * sin(a) * w, y - 0.25 * (1 - u) * (1 - v), 0.25 - 0.25 * v - cos(a) * along([1.0, 1.25, 1.3], v)]; }, { t: 0.18, nu: 2, nv: 3, out: [k, 0, -1], paint: (u, v) => (v < 0.3 || (v > 0.62 && v < 0.75) ? PLUM : BONE) });
    s.core([0, 4.72, -0.75], [1.42, 0.82, 0.8], { nu: 8, nv: 4, paint: DARK }); // its face: nothing but dark, and the eye in it
  },
  back(s) { // what is left of the bud it hatched from: three blades up its back, each higher than the last toward its hook arm, light between them
    s.core([0, 4.3, 0.75], [1.75, 2.05, 1.45], { nu: 8, nv: 4, flow: 0.7 });
    for (const [a, top, out, wide] of [[PI - 1.0, 5.9, 2.9, 0.36], [PI + 0.02, 7.1, 2.9, 0.38], [PI + 1.04, 8.6, 2.9, 0.38]]) { const y = (v) => mix(2.1, top, v); leaf(s, a, [[1.6, y(0)], [2.35, y(0.24)], [2.55, y(0.5)], [2.55, y(0.76)], [out, y(1)]], [0.2, 1, 1.05, 0.85, 0.08].map((v) => v * wide), { twist: 0.2, keel: 0.35, t: 0.24, nu: 2, nv: 4, paint: HEM }); hook(s, [round(a, 2.6, y(0.4)), round(a, 3.4, y(0.42)), round(a, 3.6, y(0.6))], 0.34); }
  },
  hood(s) {
    lame(s, HA, 1.0, 0.62, { r: Hr, h: Hh, span: 1.72, lift: 0.35, notch: 0.13, t: 0.24, nu: 6, nv: 3, keel: 0.3 });
    lame(s, HA, 0.74, 0.56, { r: Hr, h: Hh, span: 1.7, lift: 0.5, back: [0, 1, 0.4], t: 0.24, nu: 4, nv: 1, keel: 0.3, paint: FLANK });
  },
  ...eyeParts(0.95, 0.21),
  arm(s) { s.horn([[0, 0.2, 0], [0, -0.8, 0], [0, -1.6, 0]], [[0.6, 0.65], [0.55, 0.6], [0.42, 0.45]], { n: 6, rows: 2, paint: PLUM, tip: null }); s.core([0, -1.6, 0], [0.52, 0.5, 0.52], { nu: 6, nv: 4 }); },
  pauldron(s) { leaf(s, PI / 2, [[1.15, -1.15], [1.05, -0.2], [0.55, 0.75]], [0.95, 1.15, 0.9], { t: 0.2, nu: 2, nv: 2, keel: 0.25, paint: HEM }); hook(s, [[0.95, -0.1, 0.1], [1.5, 0.15, 0.3], [1.65, 0.85, 0.5]], 0.32); },
  gun: gun(3.9, 0.66),
  claw(s) { // the forearm and its one great hook, from the elbow down
    s.horn([[0, 0.2, 0], [0, -1.0, 0.25], [0, -2.2, 0.2], [0, -3.4, -0.6], [0, -3.9, -2.2]], [[0.42, 0.45], [0.4, 0.46], [0.42, 0.85], [0.26, 0.66], [0.02, 0.03]], { n: 6, rows: 7, paint: (j, v) => (v < 0.28 ? PLUM : BONE) });
    leaf(s, -PI / 2, [[0.6, -1.5], [0.82, -0.7], [0.66, 0.4]], [0.2, 0.95, 0.4], { t: 0.18, nu: 2, nv: 2, keel: 0.2 }); 
  },
};
function hoodedPose({ walk = null, breath = 0, look = 0, aim = 0, pitch = 0, kick = 0, strike = 0 }) {
  const [slide, turn] = gait(walk, {}), b = blow(strike), rise = 0.05 * sin(breath), own = hinged(frame(plus(slide, [0, 0.4 * rise, 0.25 * kick - 0.5 * max(0, b) + 0.3 * max(0, -b)])), [0, 2.6, 0.35], [turn[0] + 0.1 * kick - 0.24 * b, turn[1] - 0.1 * aim - 0.32 * b, turn[2]]);
  const swing = walk === null ? 0 : 0.16 * sin((walk + 0.1) * 2 * PI), right = own.clone().multiply(frame(HR, [mix(-0.1 + swing, 0.5, aim) - 0.12 * kick, 0, mix(0.4, 0.62, aim)])), elbow = [0, -1.6, 0], left = own.clone().multiply(frame(HL, [swung(strike, -0.1 - swing, 2.8, 1.75), 0, swung(strike, -0.5, -0.1, 0.12)]));
  const E = point(right, elbow), G = own.clone().multiply(frame([0, 0, 0], [mix(-0.42, pitch, aim) + 0.14 * kick, mix(0.05, 0, aim), 0])).setPosition(...plus(E, [0, 0, 0.45 * kick]));
  const hood = hinged(own, [0, 4.7, 0.9], [0.055 * (1 + sin(breath)) - 0.05 * max(0, b) + 0.05 * kick, 0.1 * look, 0]), eye = [0.42 * look, 4.72, -1.5 + 0.1 * look * look];
  return [['body', own], ['back', hinged(own, [0, 2.2, 0.8], [-0.03 * (1 + sin(breath - 0.7)), 0, 0])], ['hood', hood], ['slit', own.clone().multiply(frame([0, 4.72, -1.42]))], ['pupil', own.clone().multiply(frame(eye))],
    ['arm', right], ['arm', left], ['gun', G], ['claw', left.clone().multiply(frame(elbow, [swung(strike, 0.45, 0.2, 0.12), swung(strike, -0.95, -PI, -PI), swung(strike, 0.35, 0, 0)]))],
    ['pauldron', own.clone().multiply(frame(HR, [0, 0, 0.25 + 0.2 * aim + 0.03 * sin(breath)]))], ['pauldron', own.clone().multiply(frame(HL, [0, PI, -0.25 - 0.03 * sin(breath) - 0.4 * max(0, -b)]))], ...twoLegs(own, walk, H)];
}

// ---------- 2. the bell ----------
const BELL = [[2.95, 2.4], [2.8, 3.2], [2.4, 4.5], [1.7, 5.7], [1.05, 6.6], [1.35, 7.6]];
const B = { hip: 1.5, y: 3.1, l1: 1.55, l2: 1.95, up: 0.6, wide: 2.45, stride: 3.8 };
const bell = {
  body(s) {
    s.core([0, 4.2, 0], [2.1, 2.6, 2.1], { nu: 10, nv: 6, flow: 0.8 });
    s.horn([[0, 2.1, 0], [0, 3.0, 0]], [[1.5, 1.5], [2.15, 2.15]], { n: 9, rows: 1, paint: PLUM, tip: null }); s.core([0, 2.1, 0], [1.5, 0.5, 1.5], { nu: 9, nv: 3, paint: DARK });
    s.core([0, 3.75, -1.15], [1.2, 0.95, 1.1], { nu: 8, nv: 4, paint: DARK });
    for (const k of [1, -1]) hook(s, [[k * 1.2, 2.9, -1.8], [k * 1.6, 2.6, -2.6], [k * 1.3, 1.9, -3.1]], 0.42, { side: [0, 1, 0] });
  },
  ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`leaf${i}`, (s) => {
    const front = i === 0, line = front ? [[3.05, 4.1], [2.85, 4.5], [2.4, 5.1], [1.7, 6.0], [1.05, 6.8], [1.4, 8.0]] : BELL;
    leaf(s, 0, line, front ? [0.62, 0.62, 0.55, 0.5, 0.42, 0.08] : [0.5, 0.52, 0.52, 0.5, 0.42, 0.06], { t: 0.26, nu: 3, nv: front ? 4 : 6, keel: 0.34, twist: front ? 0 : 0.18, paint: HEM });
    if (!front) hook(s, [round(0.05, 2.7, 3.2), round(0.05, 3.4, 3.1), round(0.08, 3.7, 2.3)], 0.36, { side: [1, 0, 0] });
  }])),
  ...eyeParts(0.5, 0.42, 0.25),
  gun: gun(3.0, 0.62),
  thigh: thigh(B.l1, 0.64), shin: shin(B.l2, 0.58), foot: foot(B.up, 0.76),
};
function bellPose({ walk = null, breath = 0, look = 0, aim = 0, pitch = 0, kick = 0, strike = 0, open = 0 }) {
  const b = blow(strike), w = walk ?? 0, bob = walk === null ? 0 : -0.09 * (0.5 + 0.5 * cos(w * 6 * PI)), own = hinged(frame([walk === null ? 0 : 0.14 * cos(w * 2 * PI), bob + 0.03 * sin(breath), 0.3 * kick + (b < 0 ? -0.5 * b : -0.6 * b)]), [0, 2.2, b < 0 ? 1.2 : 0], [0.09 * kick + (b < 0 ? -0.36 * b : -0.2 * b), 0, walk === null ? 0 : -0.035 * cos(w * 2 * PI)]);
  const lean = (i) => 0.02 + 0.022 * (1 + sin(breath - 0.5 * i)) + 0.09 * open + 0.05 * kick;
  const leaves = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 2 * PI; return [`leaf${i}`, own.clone().multiply(frame([0, 0, 0], [0, -a, 0])).multiply(frame([0, i ? 2.5 : 6.2, i ? -2.75 : -1.8])).multiply(frame([0, 0, 0], [i ? -lean(i) : 0.9 * lean(0) + 0.02, 0, 0])).multiply(frame([0, i ? -2.5 : -6.2, i ? 2.75 : 1.8]))]; });
  const legs = [PI / 3.1, PI, -PI / 3.1].flatMap((a, i) => {
    const hip = round(a, B.hip, B.y), stand = round(a, B.wide, 0), [y, z] = walk === null ? [0, 0] : step(w + i / 3, 0.7, B.stride, 0.8, 0.06), up = i === 0 && b ? (b < 0 ? [0.2, -2.1 * b, 1.6 * b] : [0, 0.05, -1.7 * b]) : [0, 0, 0], at = plus(stand, plus([0, y, z], up)), way = round(a, 1, 0.35);
    const { upper, lower, foot: end } = limb(point(own, hip), plus(at, [0, B.up, 0]), B.l1, B.l2, way, [cos(a), 0, sin(a)]);
    return [['thigh', upper], ['shin', lower], ['foot', frame(less(end, [0, B.up, 0]), [i === 0 && b < 0 ? 0.6 * b : 0, 0, 0])]];
  });
  return [['body', own], ...leaves, ['slit', own.clone().multiply(frame([0.12 * look, 3.8, -2.12]))], ['pupil', own.clone().multiply(frame([0.34 * look, 3.8, -2.22 + 0.06 * look * look]))], ['gun', own.clone().multiply(frame([0, 2.05, -0.9 + 0.55 * kick], [mix(-0.2, pitch, aim), 0, 0]))], ...legs];
}

// ---------- 3. the cloaked ----------
const C = { hips: [0.7, 2.3, 0.1], l1: 1.25, l2: 1.4, up: 0.5, wide: 0.95, stride: 3.6 }, HINGE = 2.35;
const BLADE = [[1.15, 0.75], [1.95, 1.9], [2.1, 3.3], [1.95, 4.7], [1.45, 6.0], [0.95, 7.1], [1.05, 8.1]];
/** One blade of the bud it still wears, its point down by its shin, its tip over its eye, at `a` round it; `k` which way it winds. */
const blade = (s, a, k, line, half, o) => leaf(s, a, line, half, { twist: 0.42 * k, keel: 0.32, t: 0.25, nu: 3, nv: 7, ...o });
const cloaked = {
  body(s) {
    s.horn([[0, 1.7, 0.1], [0, 3.0, 0.1], [0, 4.6, 0], [0, 5.7, -0.1]], [[0.85, 0.85], [1.1, 1.1], [1.25, 1.2], [0.85, 0.8]], { n: 8, rows: 5, paint: LIGHT, tip: null, flow: [0, 1] });
    s.core([0, 2.1, 0.1], [1.05, 0.7, 1.05], { nu: 8, nv: 4, paint: PLUM });
    for (const y of [2.6, 4.7]) for (const k of [1, -1]) s.horn([[k * 0.12, y - 0.1, -1.3], [k * 0.95, y + 0.05, -0.95], [k * 1.35, y + 0.25, 0.1]], [[0.17, 0.2], [0.24, 0.24], [0.2, 0.2]], { side: [0, 1, 0], n: 4, rows: 3, tip: null });
    s.core([0, 5.5, -0.4], [1.0, 1.1, 0.85], { nu: 8, nv: 4, paint: DARK });
  },
  back(s) {
    for (const k of [1, -1]) { blade(s, PI - k * 0.72, -k, BLADE.map(([r, y]) => [r, y + 0.25 * k]), [0.1, 0.6, 0.72, 0.72, 0.66, 0.5, 0.05]); hook(s, [round(PI - k * 0.85, 2.2, 4.4), round(PI - k * 0.88, 2.95, 4.8), round(PI - k * 0.92, 3.1, 5.9)], 0.4); }
    leaf(s, PI, [[1.75, 1.3], [1.8, 2.6], [1.6, 4.0]], [0.1, 0.5, 0.4], { t: 0.16, nu: 2, nv: 3, paint: PLUM, rim: HORN });
  },
  ...Object.fromEntries([1, -1].map((k) => [k > 0 ? 'wrapR' : 'wrapL', (s) => {
    const d = k > 0 ? 0.16 : 0;
    blade(s, k * 1.02, -k, BLADE.map(([r, y], i) => [r + d, y - 0.15 + (i === 6 ? 0.35 * k : 0)]), [0.12, 0.72, 0.88, 0.9, 0.74, 0.5, 0.05], { nu: 4, paint: BONE });
    leaf(s, k * 1.05, [[2.0 + d, 3.3], [2.45 + d, 4.1], [2.4 + d, 5.1], [1.9 + d, 6.1]], [0.08, 0.6, 0.72, 0.62].map((x) => x * 0.95), { t: 0.22, nu: 3, nv: 4, keel: 0.3, twist: -0.2 * k, paint: (u, v) => (v < 0.3 ? PLUM : BONE) }); // a shorter one lapped over its shoulder
    hook(s, [round(k * 1.2, 2.4 + d, 4.9), round(k * 1.3, 3.2 + d, 5.2), round(k * 1.45, 3.4 + d, 6.3)], 0.42);
    hook(s, [round(k * 0.62, 2.0 + d, 2.4), round(k * 0.5, 2.7 + d, 2.0), round(k * 0.25, 3.1 + d, 1.2)], 0.42, { side: [k * 0.4, 0.9, 0] });
  }])),
  ...eyeParts(0.24, 0.66, 0.22),
  gun: gun(1.7, 0.62),
  thigh: thigh(C.l1, 0.56), shin: shin(C.l2, 0.52), foot: foot(C.up, 0.66),
};
function cloakedPose({ walk = null, breath = 0, look = 0, aim = 0, pitch = 0, kick = 0, strike = 0 }) {
  const [slide, turn] = gait(walk, { sway: 0.16, sink: 0.1, roll: 0.045 }), b = blow(strike), own = hinged(frame(plus(slide, [0, 0.02 * sin(breath), 0.2 * kick - 0.5 * max(0, b)])), [0, 2.2, 0], [turn[0] - 0.07 + 0.07 * kick - 0.12 * max(0, b), turn[1] + 0.55 * b, turn[2]]);
  const wrap = (k) => { const swung = k > 0 && b ? (b < 0 ? 1.3 * -b : 0.5 * b) : 0, by = 0.1 + 0.035 * (1 + sin(breath)) + 0.85 * aim + 0.12 * kick + swung, at = round(k * HINGE, 1.75, 0); return hinged(own, at, [0, -k * by, 0]); };
  return [['body', own], ['back', hinged(own, [0, 2.0, 1.4], [-0.02 * (1 + sin(breath)) - 0.03 * kick, 0, 0])], ['wrapR', wrap(1)], ['wrapL', wrap(-1)], ['slit', own.clone().multiply(frame([0.1 * look, 5.5, -1.18]))], ['pupil', own.clone().multiply(frame([0.3 * look, 5.5, -1.26 + 0.05 * look * look]))],
    ['gun', own.clone().multiply(frame([0, 3.75, mix(-0.75, -1.0, aim) + 0.45 * kick], [pitch * aim, 0, 0]))], ...twoLegs(own, walk, { ...C, lift: 0.7 })];
}

// ---------- 4. the half shell ----------
const S = { hips: [0.9, 2.65, 0.3], l1: 1.5, l2: 1.6, up: 0.55, wide: 1.15, stride: 4.4 }, SR = [1.7, 4.7, 0.1];
const SA = [[0.1, 3.6, 0.85], [0.15, 4.6, 0.95], [0.25, 5.15, 0.2], [0.35, 5.1, -0.95], [0.35, 4.8, -1.75]], Sr = (t) => along([1.45, 1.7, 1.8, 1.6, 0.9], clamp(t)), Sh = (t) => along([0.8, 0.85, 0.95, 0.85, 0.55], clamp(t));
const halfShell = {
  body(s) {
    s.horn([[0.1, 2.0, 0.3], [0.1, 3.2, 0.3], [0.1, 4.2, 0], [0, 5.0, -0.2]], [[0.85, 0.75], [1.15, 1.0], [1.45, 1.15], [0.9, 0.8]], { n: 8, rows: 5, paint: LIGHT, tip: null, flow: [0, 1] });
    s.core([0.1, 2.4, 0.3], [1.2, 0.8, 1.0], { nu: 8, nv: 4, paint: PLUM });
    const P = [[1.15, 2.1], [1.5, 3.0], [1.7, 3.9], [1.45, 4.6]];
    leaf(s, 0.95, P, [0.5, 0.7, 0.75, 0.5], { t: 0.2, nu: 2, nv: 3, keel: 0.15, paint: (u, v) => (v < 0.25 ? PLUM : BONE) }); leaf(s, 2.6, P.map(([r, y]) => [r + 0.15, y]), [0.6, 0.8, 0.85, 0.6], { t: 0.2, nu: 3, nv: 4, keel: 0.25, paint: HEM });
    hook(s, [round(2.6, 1.6, 4.3), round(2.6, 2.4, 4.7), round(2.6, 2.6, 5.6)], 0.36);
    s.core([0.3, 4.75, -0.75], [1.2, 0.8, 0.85], { nu: 8, nv: 4, paint: DARK });
  },
  brow(s) { // a cap of shell drawn back into one long horn
    under(s, SA, 0.27, 0.18, { r: Sr, h: Sh, back: [0, 0.8, 1] }); lame(s, SA, 1.0, 0.42, { r: Sr, h: Sh, span: 1.75, lift: 0.3, notch: 0.12, t: 0.22, nu: 5, nv: 3, keel: 0.35 }); lame(s, SA, 0.3, 0.0, { r: Sr, h: Sh, span: 1.6, back: [0, 0.8, 1], lift: 0.6, t: 0.22, nu: 4, nv: 2, keel: 0.35, paint: FLANK });
    for (const [x, y, z] of [[1.1, 5.9, 0.2], [0.2, 5.0, 1.6]]) hook(s, [[x, y, z], [x * 1.3, y + 0.5, z + 0.6], [x * 1.4, y + 1.3, z + 0.9]], 0.36);
  },
  shell(s) { // half of the bud it hatched from, grown to its arm: great plates lapped like the hive's, light under every lip, hooks down the edge it strikes with
    const row = [[[[3.55, 0.75], [3.35, 1.9], [2.95, 3.1]], [0.42, 0.78, 0.84], -1.3], [[[3.6, 2.55], [3.3, 3.8], [2.8, 4.9]], [0.88, 0.94, 0.9], -1.22], [[[3.45, 4.35], [3.15, 5.7], [2.75, 7.0], [3.1, 8.5]], [0.94, 0.86, 0.5, 0.04], -1.15]];
    row.forEach(([line, half, a], i) => {
      leaf(s, a, line, half, { t: 0.3, nu: 4, nv: i === 2 ? 4 : 3, keel: 0.3, paint: (u) => (u > 0.86 ? PLUM : BONE) });
      if (i) leaf(s, a, [[line[0][0] - 0.42, line[0][1] - 0.15], [line[0][0] - 0.5, line[0][1] + 0.5]], [half[0] * 0.96, half[0] * 0.96], { t: 0.1, nu: 4, nv: 1, paint: LIGHT, rim: LIGHT, bevel: 0.02 });
      const [r, y] = line[1], e = a + along(half, 0.35) * 0.95; hook(s, [round(e - 0.14, r - 0.1, y), round(e + 0.12, r + 0.35, y - 0.25), round(e + 0.42, r + 0.2, y - 1.05)], 0.46, { side: [0, 0, 1] });
      hook(s, [round(a - 0.1, r + 0.2, y - 0.4), round(a - 0.12, r + 0.95, y - 0.25), round(a - 0.16, r + 1.15, y + 0.6)], 0.36);
    });
    s.horn([[-0.9, 4.0, 0.1], [-2.7, 3.6, 0]], [[0.5, 0.5], [0.6, 0.6]], { side: [0, 0, 1], n: 6, rows: 1, paint: PLUM, tip: null });
  },
  ...eyeParts(0.5, 0.34, 0.24),
  arm(s) { hooded.arm(s); },
  gun: gun(4.0, 0.7),
  thigh: thigh(S.l1, 0.64), shin: shin(S.l2, 0.58), foot: foot(S.up, 0.76),
};
function halfPose({ walk = null, breath = 0, look = 0, aim = 0, pitch = 0, kick = 0, strike = 0 }) {
  const [slide, turn] = gait(walk, {}), b = blow(strike), own = hinged(frame(plus(slide, [0, 0.02 * sin(breath), 0.25 * kick - 0.7 * max(0, b)])), [0, 2.5, 0.3], [turn[0] + 0.08 * kick - 0.2 * max(0, b) + 0.1 * max(0, -b), turn[1] - 0.45 * b + 0.12 * aim, turn[2] - 0.04]);
  const swing = walk === null ? 0 : 0.12 * sin((walk + 0.1) * 2 * PI), right = own.clone().multiply(frame(SR, [mix(-0.05 + swing, 0.5, aim), 0, 0.3])), G = own.clone().multiply(frame([0, 0, 0], [mix(-0.4, pitch, aim) + 0.14 * kick, 0, 0])).setPosition(...plus(point(right, [0, -1.6, 0]), [0, 0, 0.45 * kick]));
  const shell = hinged(own, [-0.9, 4.0, 0.1], [-0.08 + 0.02 * sin(breath) + (b < 0 ? -0.75 * b : -0.5 * b), mix(0, 0.35, aim) + 0.5 * -b - 0.03 * (1 + sin(breath)), 0.09 + (b < 0 ? 0.25 * b : 0)]);
  return [['body', own], ['brow', hinged(own, [0, 4.4, 1.0], [0.05 * (1 + sin(breath)), 0.1 * look, 0])], ['shell', shell], ['slit', own.clone().multiply(frame([0.35 + 0.1 * look, 4.78, -1.5]))], ['pupil', own.clone().multiply(frame([0.35 + 0.32 * look, 4.78, -1.6 + 0.05 * look * look]))], ['arm', right], ['gun', G], ...twoLegs(own, walk, S)];
}
Object.assign(hooded, { thigh: thigh(H.l1, 0.7), shin: shin(H.l2, 0.62), foot: foot(H.up, 0.8) });

export const STRIDE = { hooded: H.stride, bell: B.stride, cloaked: C.stride, half: S.stride };
/** How large each stands beside a navy's tank (9 high): some 6. */
export const SCALE = { hooded: 0.8, bell: 0.8, cloaked: 0.78, half: 0.78 };
/** Where each one's shot leaves it with its gun up, in its own drawing. */
export const MOUTH = { hooded: [2.95, 3.2, -4.9], bell: [0, 2.05, -4.0], cloaked: [0, 3.75, -2.9], half: [2.2, 3.5, -4.8] };
export const TROOPERS = [rig('hooded', [6, 7.4, 6], hooded, hoodedPose, { ...LOOK, size: 1.7 }), rig('bell', [7, 6.8, 7], bell, bellPose, { ...LOOK, size: 1.9 }), rig('cloaked', [5, 7.5, 5], cloaked, cloakedPose, { ...LOOK, size: 1.9 }), rig('half', [6, 7.5, 6], halfShell, halfPose, { ...LOOK, size: 2 })];
