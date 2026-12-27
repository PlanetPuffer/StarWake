// How the third round's three fly and fight in the pictures and the film: a body on a path, banked by the turn it is in, never
// stopped; the camera at your shoulder; lines of light, crescents and fans.
import * as THREE from 'three';
import { AMBER, HOT, add } from './fx.js';
import { clamp, ease, lerp } from './shapes.js';
import { heading, len, sub, unit, view as lit } from './shots.js';

export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), EUL = new THREE.Euler();
/** `{ at, yaw, pitch, roll }` of what looks along `f` with its back to `u`, turned `turn` about its own upright and `roll` about its length. */
export function facing(at, f, u, { turn = 0, roll = 0, tip = 0 } = {}) {
  const z = unit(f).map((v) => -v), x = unit(cross(u, z)), y = cross(z, x);
  M.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)).multiply(T.makeRotationFromEuler(EUL.set(tip, turn, roll, 'YXZ')));
  EUL.setFromRotationMatrix(M, 'YXZ');
  return { at, yaw: EUL.y, pitch: EUL.x, roll: EUL.z };
}
/** A thing on `path` at `t`: along its way, its back to the inside of its turn (`bank`: how readily), as anything that flies fast leans. */
export function flown(path, t, { bank = 0.012, ...own } = {}) {
  const at = path(t), a = add(add(path(t + 0.35), path(t - 0.35)), at, -2).map((v) => v / 0.1225);
  return facing(at, sub(path(t + 0.06), path(t - 0.06)), unit(add([0, 1, 0], a, bank)), own);
}
/** `path` as `me` sees it: a way told by where you are. */
export const about = (me, path) => (t) => add(me(t), path(t));
export const FILL = 1.5;
export const shot = (things, eye, look, fov, fx, words) => lit(things, eye, look, fov, fx, { fill: FILL, words });
/** Over your shoulder, turned to `mark(t)` as a pilot turns; `keep` how steep it will look; a little of the turn still to come. */
export function shoulder(me, mark, t, { back = 62, up = 17, keep = 0.55, lag = 0.25, raise = 0 } = {}) {
  const at = me(t);
  let d = [0, 0, 0];
  for (let i = -3; i <= 3; i++) d = add(d, unit(sub(mark(t - lag + i * 0.09), at)));
  d = unit(d); d = unit([d[0], clamp(d[1], -keep, keep) * 0.8, d[2]]);
  return { eye: add(add(at, d, -back), [0, up, 0]), look: add(add(at, d, 300), [0, 6 + raise, 0]) };
}
/** A line of light through `pts`, fading toward its first point if `fade`. */
export function line(fx, pts, r, hex = AMBER, k = 1, fade = false) { for (let i = 0; i < pts.length - 1; i++) (fx.beam ??= []).push([pts[i], pts[i + 1], r, hex, k * (fade ? (i + 1) / pts.length : 1)]); }
/** What `point(t)` has drawn behind it since `long` seconds ago (never before `from`). */
export function trail(fx, point, t, { long = 1.6, from = 0, r = 1.2, hex = AMBER, k = 0.9, n = 22 } = {}) {
  const a = Math.max(from, t - long);
  if (t > a) line(fx, Array.from({ length: n + 1 }, (_, i) => point(lerp(a, t, i / n))), r, hex, k * Math.min(1, (t - a) * 4), true);
}
/** An edge of light thrown off `pts`, `age` seconds ago, flying `way` a second and spreading: its front hot, a skin of light behind. */
export function crescent(fx, pts, way, age, { spread = 0.22, r = 2.4, hex = AMBER, long = 0.12, k = 1, eye = null } = {}) {
  if (age < 0) return;
  const mid = pts[Math.floor(pts.length / 2)], at = pts.map((p) => add(add(mid, sub(p, mid), 1 + spread * age), way, age)), tail = Math.min(age, long);
  if (eye) { const near = clamp(Math.min(...at.map((p) => len(sub(p, eye)))) / 260, 0.12, 1); k *= near; r *= 0.35 + 0.65 * near; } // (or one that passes close by fills the screen with its glow)
  line(fx, at, r, hex, 1.5 * k);
  (fx.sheet ??= []).push({ rows: at.map((p) => [add(p, way, -tail), add(p, way, tail * 0.12)]), hex, k: 0.8 * k });
  for (let i = 0; i < at.length; i += 3) (fx.glow ??= []).push([at[i], 20, HOT, 0.35 * k]);
}
/** `pts` lit, `heat` from 0 to 1. */
export function glowing(fx, pts, heat, hex = AMBER) { if (heat <= 0) return; line(fx, pts, 0.8 + 1.6 * heat, hex, heat * 1.3); for (let i = 0; i < pts.length; i += 2) (fx.glow ??= []).push([pts[i], 16 + 16 * heat, hex, 0.5 * heat]); }
/** Bolts: `list` of { t, from, dir }, `speed`, `life`; dimmer as one comes by `eye`. */
export function bolts(fx, list, t, eye, { speed = 380, life = 2, long = 24, r = 1.5, hex = AMBER } = {}) {
  for (const s of list) {
    const a = t - s.t;
    if (a < 0 || a > life) continue;
    const q = add(s.from, s.dir, speed * a), off = len(sub(q, eye));
    if (off < 45) continue;
    (fx.beam ??= []).push([q, add(q, s.dir, long), r * clamp(off / 240, 0.35, 1), hex, clamp(off / 260, 0.3, 1)]);
    if (a < 0.08) (fx.glow ??= []).push([s.from, 20, HOT, 1.2 * (1 - a / 0.08)]);
  }
}
/** Your guns on `mark(t)` from `t0` to `t1`. */
export function yours(fx, me, mark, t0, t1, t, step = 0.12) {
  for (let f = t0; f < t1; f += step) {
    const from = me(f), way = sub(mark(f), from), d = unit(way), time = len(way) / 700, a = t - f;
    if (a > 0.01 && a < time) (fx.beam ??= []).push([add(from, d, 700 * a), add(from, d, 700 * a + 16), 0.6, 0x7fd0ff, 1.6]);
    if (a > time && a < time + 0.16) (fx.glow ??= []).push([mark(f), 13, 0xbfe6ff, 1.1 * (1 - (a - time) / 0.16)]);
  }
}
export { ease, heading, lerp };
