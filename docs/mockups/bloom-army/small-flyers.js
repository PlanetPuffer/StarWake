// The Bloom's three flyers at their last size: 11.3 long, 1.2 times a navy's gunboat (9.4 as the game draws it). Drawn anew for it, at true size: a few great pieces each, no hooks, no small
// plates. What tells them apart is the outline: the gunner its three guns, the striker its long throat, the shutter the three crescents that close over its heart. -z ahead, 0 its middle.
// (sky.js draws the same three three times as large, for the films.)
import { BONE, DARK, FIRE, HORN, IVORY, LIGHT, PLUM, each, mix, turnAbout } from './shellwork.js';
import { bore, leaf, turned } from './bells.js';
import { frame, rig } from './rig.js';

const { PI, sin, cos, abs } = Math, DEG = PI / 180, AHEAD = turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), ahead = (f) => (s) => s.within(AHEAD, () => f(s)); // drawn about the upright, `y` ahead; angle 0 is under it, PI its back
/** A great plate about the way it flies: `line` ([out, ahead]) from its stern lip. */
const plate = (s, a, line, half, o = {}) => leaf(s, a, line, half, { t: 0.42, nu: 4, nv: 5, keel: 0.3, foot: 0.25, ...o });
/** What drives it, opening astern at `y`, `r` wide. */
const fire = (s, r, y) => { turned(s, [[r * 0.8, y + 0.5], [r, y - 0.1], [r * 1.18, y], [r * 1.1, y + 0.9]], { n: 9, paint: [DARK, IVORY, HORN] }); s.core([0, y + 0.35, 0], [r * 0.82, r * 0.5, r * 0.82], { nu: 9, nv: 5, paint: FIRE, flow: 1 }); };
/** One hot slit under a lid, at `at`, looking out along `yaw`, `pitch`. */
const slit = (s, at, [pitch, yaw], w) => s.within(frame(at, [pitch, yaw, 0]), () => { s.core([0, 0, 0.1], [w * 1.25, w * 0.8, w * 0.6], { nu: 8, nv: 4, paint: DARK }); s.core([0, -0.05 * w, -w * 0.35], [w * 0.85, w * 0.28, w * 0.3], { nu: 8, nv: 4, paint: FIRE, flow: 1 }); s.horn([[-w * 1.25, 0.25 * w, 0], [0, 0.6 * w, -0.5 * w], [w * 1.25, 0.25 * w, 0]], [[0.05, 0.05], [w * 0.45, w * 0.22], [0.05, 0.05]], { side: [0, 0, 1], n: 4, rows: 4, tip: null }); });

// ---------- the gunner: one thick hull, three guns that each turn on a ball ----------
const GUNS = [{ at: [0.2, 2.5, 0.4], long: 4.4, wide: 0.62 }, { at: [-2.35, -0.5, -1.2], long: 5.4, wide: 0.7 }, { at: [2.5, -0.7, 1.4], long: 4.0, wide: 0.6 }];
const gunner = {
  body(s) {
    ahead(() => {
      turned(s, [[1.3, -3.6], [2.0, -1.8], [2.0, 0.6], [1.1, 2.9], [0.03, 3.2]], { n: 12, paint: LIGHT }); fire(s, 1.35, -4.5);
      plate(s, PI, [[1.55, -4.0], [2.55, -2.0], [2.35, 0.9], [0.9, 3.4]], [0.95, 0.98, 0.95, 0.75], { t: 0.6, nu: 5, keel: 0.45, twist: 0.2 });
      for (const k of [1, -1]) plate(s, k * 1.12, [[1.5, -3.7], [2.3, -1.9], [2.2, 0.7], [1.0, 3.1]], [0.78, 0.8, 0.76, 0.6], { t: 0.55, twist: 0.2, paint: (u, v) => (k > 0 && v < 0.25 ? PLUM : BONE) });
    })(s);
    for (const { at: [x, y, z], wide: w } of GUNS) s.core([x * 0.93, y * 0.93, z], [w * 1.7, w * 1.7, w * 1.9], { nu: 9, nv: 5, paint: PLUM });
  },
  ...Object.fromEntries(GUNS.map(({ long, wide }, i) => [`gun ${i}`, (s) => { bore(long, wide)(s); ahead(() => plate(s, i === 1 ? -PI / 2 : i === 2 ? PI / 2 : PI, [[wide * 1.5, -1.5], [wide * 1.95, -0.2], [wide * 1.75, 1.7]], [1.25, 1.2, 0.8], { t: 0.36, foot: -0.2, paint: (u, v) => (i === 1 && v < 0.3 ? PLUM : BONE) }))(s); }])),
};
/** Where gun `i`'s shot leaves it. */
export const muzzle = (i) => { const { at: [x, y, z], long } = GUNS[i]; return [x, y, z - long]; };
const gunnerPose = ({ turn = [0, 0], kick = [0, 0, 0] }) => [['body', frame()], ...GUNS.map(({ at }, i) => [`gun ${i}`, frame(at, [turn[1], -turn[0], 0]).multiply(frame([0, 0, 0.45 * kick[i]]))])];

// ---------- the striker: one long throat, open ahead, a great blade laid along it ----------
const striker = {
  stern: ahead((s) => { fire(s, 1.25, -4.9); turned(s, [[1.2, -4.0], [1.35, -1.2]], { n: 10, paint: LIGHT }); each(3, (a) => plate(s, a, [[1.5, -4.6], [2.2, -3.2], [1.95, -1.0]], [0.92, 0.95, 0.9], { t: 0.5, twist: 0.3 }), 0.5); }),
  throat: ahead((s) => {
    turned(s, [[1.15, -2.0], [1.1, 0.4], [1.2, 2.6], [1.6, 4.6]], { n: 10, paint: LIGHT, flow: 1 });
    turned(s, [[1.6, 4.4], [1.15, 4.0], [1.05, 1.6]], { n: 10, paint: [DARK, DARK] }); s.core([0, 2.2, 0], [1.1, 0.5, 1.1], { nu: 10, nv: 4, paint: FIRE, flow: 1 });
    [[0.35, 6.4, 0.86], [2.55, 5.5, 0.82], [4.5, 5.9, 0.78]].forEach(([a, y, w], i) => { const L = [[1.85, 3.3], [2.3, 4.4], [2.55, mix(4.4, y, 0.6)], [2.35, y]]; leaf(s, a, L, [w * 0.9, w, w * 0.9, w * 0.42], { t: 0.62, nu: 4, nv: 5, keel: 0.4, foot: 0.3, twist: 0.25 }); leaf(s, a, L.slice(1).map(([r, z]) => [r - 0.72, z - 0.1]), [w * 0.85, w * 0.72, w * 0.36], { t: 0.12, nu: 3, nv: 3, twist: 0.25, out: [-sin(a), 0, cos(a)], paint: i === 1 ? PLUM : LIGHT, rim: DARK }); }); // its three jaws, no two as long
    each(3, (a, i) => plate(s, a, [[1.4, -0.7], [1.6, 1.4], [1.75, 3.2], [2.1, 4.9]], [0.78, 0.8, 0.84, 0.8], { t: 0.45, twist: 0.35, foot: 0.4, paint: (u, v) => (i === 1 && v < 0.3 ? PLUM : BONE) }));
  }),
  blade(s) { // from behind its fire to ahead of its mouth, over its right shoulder
    s.plate((u, v) => { const w = 0.62 * sin(PI * mix(0.12, 0.9, v)) + 0.12, a = PI * 0.76 + (2 * u - 1) * w, r = 2.55 + 0.5 * sin(PI * v) + 0.35 * (1 - abs(2 * u - 1)); return [sin(a) * r, -cos(a) * r, mix(5.3, -6.3, v)]; }, { t: 0.55, nu: 4, nv: 8, out: [0.7, 0.7, 0] });
    slit(s, [2.55, 0.0, -0.9], [0, -1.35], 0.8);
  },
};
const strikerPose = ({ draw = 0, kick = 0 }) => [['stern', frame([0, 0, 0.7 * draw])], ['throat', frame([0, 0, -0.5 * draw + 0.7 * kick])], ['blade', frame()]];

// ---------- the shutter: a heart, and three crescents nested over it that swing shut or open ----------
const CRESCENTS = [{ r: 4.0, roll: -24, wide: 30, opens: 84 }, { r: 3.35, roll: 98, wide: 33, opens: 78 }, { r: 2.75, roll: 214, wide: 38, opens: 72 }];
const crescent = ({ r, wide }, i) => (s) => {
  const P = (u, v, q = 1) => { const a = (2 * v - 1) * (112 - 5 * i) * DEG, w = wide * DEG * (0.34 + 0.66 * Math.max(0, cos(a * 0.8)) ** 1.2), f = w * (2 * u - 1), g = r * q * (1 + 0.13 * (1 - abs(2 * u - 1))); return [sin(a) * cos(f) * g, sin(f) * g, -cos(a) * cos(f) * g * 1.38]; };
  s.plate((u, v) => P(u, v), { t: 0.62, nu: 2, nv: 7, out: [0, 0, -1], paint: (u, v) => (i === 1 && abs(v - 0.5) > 0.36 ? PLUM : BONE) });
  s.plate((u, v) => P(mix(0.08, 0.92, u), mix(0.06, 0.94, v), 0.83), { t: 0.12, nu: 3, nv: 8, out: [0, 0, 1], paint: LIGHT, rim: DARK });
};
const shutter = {
  body(s) { ahead(() => { fire(s, 1.7, -5.1); turned(s, [[1.6, -4.2], [1.8, -2.6], [1.2, -1.0]], { n: 11, paint: [LIGHT, DARK] }); each(3, (a) => plate(s, a, [[1.95, -4.8], [2.6, -3.5], [2.3, -2.0], [1.5, -0.9]], [0.86, 0.9, 0.84, 0.6], { t: 0.5, twist: 0.3 }), 0.25); })(s); },
  eye(s) { s.core([0, 0, 0], [1.75, 1.75, 1.75], { nu: 12, nv: 7, flow: 1 }); slit(s, [0, 0, -1.35], [0, 0], 1.0); },
  ...Object.fromEntries(CRESCENTS.map((c, i) => [`crescent ${i}`, crescent(c, i)])),
};
const shutterPose = ({ open = 0 }) => [['body', frame()], ['eye', frame()], ...CRESCENTS.map(({ roll, opens }, i) => [`crescent ${i}`, frame([0, 0, 0], [0, 0, roll * DEG]).multiply(frame([0, 0, 0], [opens * open * DEG, 0, 0]))])];

const LOOK = { inner: 0xff7428, second: 0xffd890, beat: 1.3, fill: 0.24, size: 4, crease: 0.28 };
const make = (name, size, parts, pose, travel) => { const r = rig(name, size, parts, pose, LOOK); delete r.ground; return { ...r, origin: true, travel }; };
export const SMALL = [make('small gunner', [6.8, 6, 11.3], gunner, gunnerPose, {}), make('small striker', [5.8, 5.6, 11.6], striker, strikerPose, { draw: [0, 1], kick: [0, 1] }), make('small shutter', [8, 8, 11.3], shutter, shutterPose, { open: [0, 1] })];
