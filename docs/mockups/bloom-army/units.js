// The Bloom's three heavier ground units, two takes of each, drawn as the family of the bell (bells.js, the one on its own skirt): thick lapped plates, a lit seam, plum at the hems,
// and a skirt of plates it steps on. No head, no tail, no legs. y up, -z ahead, drawn at the bell's own measure (SCALE).
//
// Their state: `walk` the rounds their plates have gone (none: it stands), `charge` the light run up them. A bulwark: `lids` (0 to 1) how far the plates on its back stand open, `full` (0 to 1) what is in its six cups.
// A digger: `lean` (radians) how far its drill is swung from how it carries it, `spin` (radians) how far it has turned. A sky guard: `up` (radians) how high its gun points, `kick` (0 to 1) its shot.
import { BONE, DARK, FIRE, HORN, IVORY, LIGHT, PLUM, each, mix, round, turnAbout } from './shellwork.js';
import { bore, carried, leaf, rim, turned, walls, HEM } from './bells.js';
import { frame, rig } from './rig.js';
import { step } from './movers.js';

const { PI, sin, cos } = Math, AHEAD = turnAbout([0, 0, 0], [1, 0, 0], -PI / 2);
/** A stout plate about the upright at `a`: `line` from its lower lip up. */
const shell = (s, a, line, half, o = {}) => leaf(s, a, line, half, { t: 0.4, nu: 3, nv: 3, keel: 0.36, foot: 0.45, paint: HEM, ...o });

// ---------- the skirt they all stand on ----------
/** One wall of it, about angle 0: `r0` out at its foot, `r1` at its `top`, `w` half its width (radians). */
const wall = (r0, r1, top, w) => (s) => shell(s, 0, [[r0, 0.45], [mix(r0, r1, 0.6), top * 0.34], [mix(r0, r1, 0.92), top * 0.68], [r1, top]], [w * 0.92, w, w * 1.05, w * 0.96], { nu: 4, nv: 4, keel: 0.4, foot: 0.4 });
/** What the walls hang on, lit in the slit over them. */
const post = (r, top, high) => (s) => { turned(s, [[r * 0.7, top * 0.5], [r * 0.86, top * 0.7], [r * 0.8, top * 0.9], [r * 0.96, top * 0.94], [r * 0.9, high]], { n: 12, paint: [PLUM, LIGHT, DARK, LIGHT] }); turned(s, [[0.05, top * 0.53], [r * 0.7, top * 0.5]], { paint: LIGHT, n: 10 }); };
/** The walls as they stand or step: `plates` ([[part, angle, beat, [x, z] its middle is set off by], ...]); all swing ahead and back on their tops. */
const planted = (walk, plates, { r0, r1, top, stride = 3.2, duty = 0.7, lift = 0.6 }) => plates.map(([name, a, beat, [x, z] = [0, 0]]) => { const [y, dz] = walk === null ? [0, 0] : step(walk + beat, duty, stride, lift, 0.05); return [name, walls([top, z - r1 * cos(a)], z - r0 * cos(a), dz, y).multiply(frame([x, 0, z], [0, -a, 0]))]; });
const FOUR = (part = 'wall', off) => [[part, 0, 0, off], [part, PI, 0, off], [part, PI / 2, 0.5, off], [part, -PI / 2, 0.5, off]];
const on = (st) => carried({ walk: null, ...st }, { beats: 2, surge: 0.25, sink: 0.12 });

// ---------- a bulwark's flares ----------
const cup = (s) => { turned(s, [[0.42, 0.1], [0.5, 0.5], [0.78, 0.62], [0.84, 0.3], [0.66, -0.4]], { n: 8, paint: [DARK, IVORY, HORN, HORN] }); turned(s, [[0.02, 0.05], [0.44, 0.1]], { n: 8, paint: DARK }); };
const flare = (s) => { s.core([0, 0.5, 0], [0.4, 0.62, 0.4], { nu: 7, nv: 5, paint: FIRE, flow: 1 }); };
/** Six cups in a ring at `at`, `r` out, leaning out; and the three plates over them, each hinged on its lower lip (`[lr, ly]`). */
function rack(own, { at, r, tilt = 0.3, lip: [lr, ly] }, { lids = 0, full = 1 }) {
  const mid = own.clone().multiply(frame(at)), out = [];
  each(6, (a) => { const m = mid.clone().multiply(frame([0, 0, 0], [0, -a, 0])).multiply(frame([0, 0, -r], [-tilt, 0, 0])); out.push(['cup', m]); if (full > 0.05) out.push(['flare', m.clone().multiply(frame([0, -0.5 * (1 - full), 0])).scale({ x: full, y: full, z: full })]); }, 0.5);
  each(3, (a) => out.push(['lid', mid.clone().multiply(frame([0, 0, 0], [0, -a, 0])).multiply(frame([0, ly, -lr], [-1.5 * lids, 0, 0])).multiply(frame([0, -ly, lr]))]), 0.5);
  return out;
}

// ---------- bulwark 1: three great plates on a curve, lapped,, carried before a low body ----------
const W1 = { r0: 3.7, r1: 2.8, top: 2.7, stride: 2.4 }, MID1 = [0, 1.4];
const wallOf = {
  body(s) { s.within(turnAbout([0, 0, 0], [0, 1, 0], 0, [0, 0, MID1[1]]), () => { rim(s, 3.5, 3.3, { gap: 0.9 }); turned(s, [[2.5, 3.0], [2.6, 4.5], [2.75, 4.7], [2.5, 5.0], [0.05, 4.8]], { n: 12, paint: [LIGHT, HORN, IVORY, DARK] }); post(2.8, 2.7, 3.4)(s); }); for (const k of [1, -1]) s.horn([[k * 2.5, 3.5, 0.2], [k * 3.5, 3.7, -0.5], [k * 4.6, 3.7, -1.3]], [[0.55, 0.45], [0.5, 0.45], [0.55, 0.5]], { n: 5, rows: 3, side: [0, 1, 0], paint: HORN, tip: null }); }, // and the two arms its shield is carried on
  shield(s) { s.within(turnAbout([0, 0, 0], [0, 1, 0], 0, [0, 0, 2.6]), () => {
    leaf(s, 0, [[5.6, 2.0], [5.4, 3.6], [4.9, 5.4], [4.5, 6.4]], 1.3, { nu: 8, nv: 3, t: 0.5, paint: LIGHT, rim: DARK });
    for (const k of [1, -1]) leaf(s, k * 1.3, [[5.6, 1.8], [5.6, 3.4], [5.35, 5.3], [4.9, 7.4]], [0.34, 0.35, 0.33, 0.16], { t: 0.6, nu: 4, nv: 4, keel: 0.4, foot: 0.4, twist: -0.1 * k });
    for (const k of [1, -1]) leaf(s, k * 0.8, [[6.2, 1.7], [6.1, 3.6], [5.7, 6.0], [5.0, 8.5]], [0.36, 0.38, 0.35, 0.15], { t: 0.7, nu: 5, nv: 5, keel: 0.5, foot: 0.4, twist: -0.1 * k });
    leaf(s, 0, [[6.8, 1.5], [6.6, 3.8], [6.0, 6.4], [5.2, 9.2]], [0.37, 0.4, 0.36, 0.14], { t: 0.8, nu: 5, nv: 5, keel: 0.7, foot: 0.5 });
    for (const k of [1, -1]) shell(s, k * 0.52, [[7.1, 0.9], [7.05, 2.0], [6.85, 3.1], [6.45, 4.3]], [0.36, 0.37, 0.32, 0.1], { t: 0.6, nu: 4, nv: 4, foot: 0.6, twist: -0.1 * k });
  }); },
  wall: wall(W1.r0, W1.r1, W1.top, 0.73), cup, flare, lid: (s) => leaf(s, 0, [[2.85, 0.1], [2.5, 0.8], [1.6, 1.45], [0.25, 1.7]], [0.95, 0.94, 0.92, 0.9], { t: 0.32, nu: 4, nv: 3, keel: 0.26, foot: 0.35, twist: 0.3 }),
};
const wallPose = (st) => { const own = on(st); return [['body', own], ['shield', own], ...rack(own, { at: [0, 4.85, MID1[1]], r: 1.55, lip: [2.85, 0.1] }, st), ...planted(st.walk ?? null, FOUR('wall', MID1), W1)]; };

// ---------- bulwark 2: a bell stood on its crown, its mouth of thick plates open upward, cut down behind ----------
const W2 = { r0: 3.6, r1: 2.7, top: 2.9, stride: 2.6 }, WIDE = 1.28, wide = (s, f) => s.within(frame().makeScale(WIDE, 1, 1), f);
const mouthOf = {
  body(s) { wide(s, () => { rim(s, 3.7, 3.4); post(2.8, 2.9, 4.4)(s); turned(s, [[2.5, 4.0], [2.75, 5.2], [3.0, 5.6], [2.6, 5.8], [0.05, 5.5]], { n: 14, paint: [LIGHT, HORN, IVORY, DARK] });
    leaf(s, 0, [[2.9, 3.9], [3.2, 5.0], [3.7, 6.2], [4.1, 7.0]], 1.35, { nu: 9, nv: 3, t: 0.4, paint: LIGHT, rim: DARK });
    for (const [a, h] of [[-1.2, 7.5], [-0.6, 8.1], [0, 8.3], [0.6, 8.1], [1.2, 7.5]]) leaf(s, a, [[3.25, 3.75], [3.5, 5.0], [4.1, mix(5, h, 0.55)], [4.95, h]], [0.31, 0.32, 0.32, 0.27], { t: 0.85, nu: 3, nv: 4, keel: 0.45, foot: 0.4 });
    for (const a of [-0.9, -0.3, 0.3, 0.9]) shell(s, a, [[3.95, 3.5], [4.05, 4.4], [4.3, 5.3], [4.65, 6.1]], [0.25, 0.27, 0.24, 0.12], { t: 0.45, foot: 0.4 });
    for (const a of [1.82, -1.82]) leaf(s, a, [[3.25, 3.75], [3.45, 4.6], [3.85, 5.4], [4.4, 6.4]], [0.3, 0.31, 0.3, 0.24], { t: 0.7, nu: 3, nv: 3, keel: 0.4, foot: 0.4, paint: HEM });
  }); },
  wall: (s) => wall(W2.r0, W2.r1, W2.top, 0.73)(s), cup, flare, lid: (s) => leaf(s, 0, [[2.75, 0.1], [2.4, 0.65], [1.5, 1.1], [0.25, 1.25]], [0.95, 0.94, 0.92, 0.9], { t: 0.32, nu: 4, nv: 3, keel: 0.24, foot: 0.3, twist: 0.3 }),
};
const mouthPose = (st) => { const own = on(st), walk = st.walk ?? null; return [['body', own], ...rack(own, { at: [0, 5.65, 0.35], r: 1.5, lip: [2.75, 0.1] }, st), ...planted(walk, [['wall', 0.42, 0, [0.7, 0]], ['wall', -0.42, 0.5, [-0.7, 0]], ['wall', PI - 0.42, 0.5, [0.7, 0]], ['wall', PI + 0.42, 0, [-0.7, 0]], ['wall', PI / 2, 0.25, [0.95, 0]], ['wall', -PI / 2, 0.75, [-0.95, 0]]], W2)]; };

// ---------- digger 1: its drill stands up from it like a spire, one shell wound round and round to a point; it tips over to drill ----------
const D1 = { r0: 3.5, r1: 2.6, top: 2.9 }, HIP1 = 4.5, CONE = [[2.35, 0.2], [2.35, 1.8], [2.15, 3.4], [1.6, 5.0], [0.85, 6.4]], coneAt = (y) => { const i = Math.max(1, CONE.findIndex(([, h]) => h >= y)), [a, b] = [CONE[i - 1], CONE[i]]; return mix(a[0], b[0], (Math.min(y, 6.4) - a[1]) / (b[1] - a[1])); };
const spire = {
  body(s) { rim(s, 3.5, 3.5); post(2.6, 2.9, 3.8)(s); for (const k of [1, -1]) shell(s, k * PI / 2, [[2.95, 3.9], [2.95, 4.6], [2.75, 5.5]], [0.7, 0.62, 0.4], { nv: 2, keel: 0.4 }); shell(s, PI, [[2.95, 3.9], [2.9, 4.5], [2.7, 5.1]], [0.7, 0.62, 0.45], { nv: 2 }); },
  drill(s) {
    s.core([0, 0, 0], [2.2, 2.0, 2.2], { nu: 12, nv: 6, paint: PLUM }); turned(s, CONE.map(([r, y]) => [r - 0.45, y]), { n: 12, paint: LIGHT, flow: 0.8 });
    const TURNS = 2.1, y0 = -0.1, y1 = 4.6;
    s.plate((u, v) => { const a = v * TURNS * 2 * PI, y = mix(y0, y1, v) + u * 1.95 * mix(1, 0.85, v), flare = 0.12 + (1 - u) * mix(0.42, 0.34, v); return round(a, coneAt(y) + flare + 0.12 * sin(PI * u), y); }, { t: 0.34, nu: 2, nv: 34, bevel: 0.12, out: round(0.5 * TURNS * 2 * PI, 1, 0.3) });
    turned(s, [[0.9, 5.7], [1.05, 6.1], [0.75, 6.8], [0.02, 7.4]], { n: 6, paint: [HORN, IVORY, IVORY] });
  },
  wall: wall(D1.r0, D1.r1, D1.top, 0.73),
};
const spirePose = (st) => { const own = on(st); return [['body', own], ['drill', own.clone().multiply(frame([0, HIP1, 0], [-(st.lean ?? 0), 0, 0])).multiply(frame([0, 0, 0], [0, -(st.spin ?? 0), 0]))], ...planted(st.walk ?? null, FOUR(), D1)]; };

// ---------- digger 2: short and thick, three great blades wound shut on a lit core, their blunt teeth not quite meeting; it tips over like the first ----------
const D2 = { r0: 3.9, r1: 3.0, top: 2.5 }, HIP2 = 4.2;
const bud = {
  body(s) { rim(s, 4.0, 3.0); post(3.0, 2.5, 3.4)(s); for (const k of [1, -1]) shell(s, k * PI / 2, [[3.45, 3.4], [3.45, 4.2], [3.3, 5.0]], [0.55, 0.48, 0.3], { nv: 2 }); },
  drill(s) {
    s.core([0, 0, 0], [2.5, 1.7, 2.5], { nu: 12, nv: 6, paint: PLUM }); turned(s, [[2.2, 0.1], [2.2, 2.0], [1.6, 3.8], [0.4, 4.9]], { n: 10, paint: LIGHT, flow: 0.8 });
    each(3, (a) => { leaf(s, a, [[2.55, -0.3], [2.85, 1.2], [2.55, 3.0], [1.35, 4.7]], [0.8, 0.78, 0.7, 0.5], { t: 0.6, nu: 3, nv: 7, keel: 0.62, foot: 0.3, twist: 1.7 }); const q = a + 1.0; s.horn([round(q - 0.1, 1.3, 4.2), round(q + 0.15, 1.0, 5.0), round(q + 0.4, 0.28, 5.75)], [[0.74, 0.5], [0.6, 0.44], [0.3, 0.26]], { side: [cos(q), 0, sin(q)], n: 5, rows: 3 }); });
  },
  wall: wall(D2.r0, D2.r1, D2.top, 0.73),
};
const budPose = (st) => { const own = on(st); return [['body', own], ['drill', own.clone().multiply(frame([0, HIP2, 0], [-(st.lean ?? 0), 0, 0])).multiply(frame([0, 0, 0], [0, -(st.spin ?? 0), 0]))], ...planted(st.walk ?? null, FOUR(), D2)]; };

// ---------- sky guard 1: a bell laid over on its side, and it fires out of its own mouth ----------
const S1 = { r0: 4.0, r1: 2.9, top: 2.9 }, HIP3 = 5.9;
const tipped = {
  body(s) { rim(s, 3.6, 3.4); post(2.8, 2.9, 4.2)(s); for (const k of [1, -1]) shell(s, k * PI / 2, [[3.1, 3.7], [2.8, 4.8], [2.45, 6.0]], [0.55, 0.44, 0.28], { nv: 3 }); },
  gun(s) { s.within(AHEAD, () => {
    s.core([0, 0, 0], [1.8, 1.8, 1.8], { nu: 12, nv: 6, paint: PLUM }); turned(s, [[1.4, -0.6], [1.35, 3.2], [1.7, 5.4]], { n: 10, paint: LIGHT });
    each(5, (a) => leaf(s, a, [[2.3, 6.0], [1.85, 4.4], [1.8, 2.0], [1.95, -0.9]], [0.6, 0.6, 0.61, 0.6], { t: 0.46, nu: 3, nv: 5, keel: 0.34, foot: 0, twist: 0.3 }));
    each(5, (a) => shell(s, a, [[2.2, 4.6], [2.1, 3.3], [2.1, 1.7]], [0.44, 0.42, 0.24], { t: 0.36, nu: 2, nv: 2, foot: -0.4 }), 0.5);
    turned(s, [[2.05, 5.7], [2.45, 6.0], [2.8, 6.6], [2.55, 7.0], [1.85, 6.6], [1.25, 5.8], [1.1, 4.2]], { n: 15, paint: [HORN, BONE, IVORY, PLUM, LIGHT, DARK] }); s.core([0, 4.1, 0], [1.12, 0.2, 1.12], { nu: 10, nv: 2, flow: 1 });
    each(3, (a) => shell(s, a, [[2.15, -0.4], [1.95, -1.1], [1.3, -1.6], [0.3, -1.8]], [0.95, 0.94, 0.9, 0.8], { keel: 0.26, foot: 0.2, twist: 0.3, out: round(a, 1, -0.4) }));
  }); },
  wall: wall(S1.r0, S1.r1, S1.top, 0.73),
};
const gunOn = (own, at, { up = 0, kick = 0 }, back) => own.clone().multiply(frame(at, [up, 0, 0])).multiply(frame([0, 0, back * kick]));
const tippedPose = (st) => { const own = on(st); return [['body', own], ['gun', gunOn(own, [0, HIP3, 0], st, 0.5)], ...planted(st.walk ?? null, FOUR(), S1)]; };

// ---------- sky guard 2: a tall bell cloven from front to crown, one side taller, its thick gun in the cleft ----------
const S2 = { r0: 3.9, r1: 2.9, top: 2.7 }, HIP4 = 5.4;
const cloven = {
  body(s) {
    rim(s, 3.8, 3.2, { gap: 0.3 }); post(2.9, 2.7, 3.8)(s); turned(s, [[2.7, 3.7], [0.05, 3.8]], { n: 12, paint: DARK });
    for (const [k, h] of [[1, 9.4], [-1, 7.9]]) { const L = [[3.2, 3.5], [3.25, mix(3.5, h, 0.4)], [3.1, mix(3.5, h, 0.75)], [2.3, h]]; leaf(s, k * PI / 2, L.map(([r, y]) => [r - 0.45, y - 0.2]), [0.82, 0.8, 0.74, 0.55], { t: 0.3, nu: 4, nv: 3, paint: LIGHT, rim: DARK, keel: 0 });
      for (const a of [-0.45, 0.45]) leaf(s, k * PI / 2 + a, L, [0.46, 0.45, 0.42, 0.34], { t: 0.5, nu: 2, nv: 4, keel: 0.4, foot: 0.4, twist: 0.12 * k, paint: HEM }); shell(s, k * PI / 2, [[3.8, 3.6], [3.85, 4.9], [3.6, 6.2]], [0.4, 0.42, 0.24], { nv: 2 }); }
    shell(s, PI, [[3.2, 3.5], [3.1, 4.1], [2.9, 4.7]], [0.5, 0.5, 0.4], { nv: 2 });
  },
  gun: (s) => { bore(6.6, 1.35)(s); s.within(AHEAD, () => { each(3, (a) => shell(s, a, [[1.75, 5.3], [1.95, 4.1], [2.0, 2.6]], [0.5, 0.6, 0.4], { nu: 2, nv: 2, foot: -0.3 })); each(3, (a) => shell(s, a, [[1.75, -0.2], [1.6, -1.2], [0.9, -2.1], [0.15, -2.4]], [0.94, 0.92, 0.88, 0.8], { keel: 0.24, foot: 0, twist: 0.3, out: round(a, 1, -0.4) }), 0.5); }); },
  wall: wall(S2.r0, S2.r1, S2.top, 0.73),
};
const clovenPose = (st) => { const own = on(st); return [['body', own], ['gun', gunOn(own, [0, HIP4, 0.3], st, 0.6)], ...planted(st.walk ?? null, FOUR(), S2)]; };

// ---------- all six ----------
const LOOK = { inner: 0xff7428, second: 0xffd890, beat: 1.25, fill: 0.24, size: 2.4 };
export const SCALE = 0.78, KINDS = ['bulwark', 'digger', 'guard'], IDS = KINDS.flatMap((k) => [`${k} 1`, `${k} 2`]);
/** How far a digger's drill swings from how it is carried to level ahead. */
export const LEVEL = PI / 2, HIP = { 'digger 1': HIP1, 'digger 2': HIP2, 'guard 1': HIP3, 'guard 2': HIP4 }, REACH = { 'digger 1': 7.5, 'digger 2': 5.9, 'guard 1': 6.8, 'guard 2': 6.6 };
const make = (name, size, parts, pose, travel, allow = []) => ({ ...rig(name, size, parts, pose, LOOK), travel: { walk: [0, 1], ...travel }, allow });
export const UNITS = [
  make('bulwark 1', [13, 10, 10], wallOf, wallPose, { lids: [0, 1] }), make('bulwark 2', [13, 9, 10], mouthOf, mouthPose, { lids: [0, 1] }),
  make('digger 1', [8, 12, 8], spire, spirePose, { lean: [0, LEVEL], spin: [0, 2] }), make('digger 2', [9, 10, 9], bud, budPose, { lean: [0, LEVEL], spin: [0, 2] }),
  make('guard 1', [8, 9, 9], tipped, tippedPose, { up: [0, 1.2], kick: [0, 1] }), make('guard 2', [9, 8, 11], cloven, clovenPose, { up: [0, 1.2], kick: [0, 1] }),
];
