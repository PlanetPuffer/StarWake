// A stalker (the attack on your base; vehicleparts.js has its state's dials): it walks. A body slung low between four great
// legs that bend over it, claws that grip, two great guns and its missiles carried high, and a jet pack at either flank for
// the leap over a wall. The Hegemony's; numbers are game units. Beside what the others' state holds, its has `stride` (0
// standing to 1 walking), `low` (units it crouches) and `tuck` (0 to 1, its legs drawn in for the dropship or a leap); `act` lifts its missiles, `jet` (0 to 1) swings its packs down to burn.
import * as THREE from 'three';
import { TAU } from './groundparts.js';
import { bench, ease, lifts, posed, tracker, trackerAt, yaws } from './vehicleparts.js';

const HIP = [1.75, 4.5, 2.1], FOOT = [6.3, 0, 5.4], KNEE = [3.5, 1.75], TOE = 0.55; // a front right leg's, z turned about; its knee as [out, up] from the hip
const STRIDE = 1.9, STANCE = 0.62; // half a step, and the share of it a foot is down
const TURN = (2 * STRIDE) / STANCE; // units it walks in one round of its legs
const PHASE = [0, 0.5, 0.5, 0];

const _a = new THREE.Quaternion(), _b = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** A turn of `a` about `one`, then of `b` about the upright, as the turn vector the kit takes, into `out`. */
function twoTurns(out, one, a, b) {
  _a.setFromAxisAngle(UP, b).multiply(_b.setFromAxisAngle(one, a));
  const w = Math.min(1, Math.max(-1, _a.w)), full = 2 * Math.acos(w), s = Math.sqrt(1 - w * w), f = s < 1e-6 ? 0 : (full > Math.PI ? full - TAU : full) / s;
  out[0] = _a.x * f; out[1] = _a.y * f; out[2] = _a.z * f;
}
const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));

/** One leg of four, `sx` right or left, `sz` ahead (-1) or behind. */
function leg(b, sx, sz, n) {
  const { bl, box, move, rod, hull, turned, leaning, along, claw } = b, [hx, hy, hz] = [sx * HIP[0], HIP[1], sz * HIP[2]], out = [sx * (FOOT[0] - HIP[0]), sz * (FOOT[2] - HIP[2])], R = Math.hypot(...out), y0 = Math.atan2(-out[1], out[0]);
  const l1 = Math.hypot(...KNEE), a0 = Math.atan2(KNEE[1], KNEE[0]), drop = TOE - hy, l2 = Math.hypot(R - KNEE[0], drop - KNEE[1]), b0 = Math.atan2(drop - KNEE[1], R - KNEE[0]);
  const cos = Math.cos(y0), sin = Math.sin(y0), side = new THREE.Vector3(sin, 0, cos), at = { yaw: 0, hip: 0, knee: 0 };
  /** The angles that put its foot where it stands in state `s`. */
  const bend = ({ walk, stride, low, tuck }) => {
    const p = (((walk / TURN + PHASE[n]) % 1) + 1) % 1, A = STRIDE * stride, down = p < STANCE, q = (p - STANCE) / (1 - STANCE);
    const dz = down ? A * ((2 * p) / STANCE - 1) : A * (1 - 2 * ease(q)), lift = down ? 0 : Math.sin(Math.PI * q) * 1.5 * stride, wide = 1 + 0.1 * low - 0.2 * tuck;
    const x = out[0] * wide, z = out[1] * wide + dz, r = Math.min(Math.hypot(x, z), (l1 + l2) * 0.98), h = drop + low + 1.0 * tuck + lift, d = Math.min(Math.hypot(r, h), (l1 + l2) * 0.995);
    const a = Math.atan2(h, r) + Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    at.yaw = wrap(Math.atan2(-z, x) - y0); at.hip = a - a0; at.knee = Math.atan2(h - l1 * Math.sin(a), r - l1 * Math.cos(a)) - b0 - at.hip;
    return at;
  };
  const one = { both: false }, down = (u) => [KNEE[0] + (R - KNEE[0]) * u, KNEE[1] + (drop - KNEE[1]) * u];
  turned(([px, py, pz]) => [hx + px * cos + pz * sin, hy + py, hz - px * sin + pz * cos], () => {
    move([0, 0, 0], posed((turn, _, s) => { const t = bend(s); twoTurns(turn, side, t.hip, t.yaw); }), () => {
      rod([0, 0, -0.95], [0, 0, 0.95], 0.72, { ...one, seg: 8, paint: 'dark' }); rod([0, 0, -1.05], [0, 0, 1.05], 0.36, { ...one, seg: 8, paint: 'accent' });
      const mid = [KNEE[0] / 2, KNEE[1] / 2, 0];
      box([l1 * 0.92, 1.05, 1.05], mid, { ...one, rot: [0, 0, a0], cut: 0.2, paint: 'patch' });
      leaning(mid, a0, () => {
        box([l1 * 0.62, 0.42, 1.3], [0.1, 0.62, 0], { ...one, cut: 0.14 }); bl([l1 * 0.2, 0.2, 1.36], [-0.75, 0.74, 0], { ...one, paint: 'accent' });
        rod([-l1 * 0.38, -0.72, 0], [l1 * 0.1, -0.72, 0], 0.24, { ...one, seg: 6, paint: 'dark' }); rod([l1 * 0.08, -0.72, 0], [l1 * 0.44, -0.55, 0], 0.14, { ...one, seg: 6, paint: 'metal' });
      });
      move([KNEE[0], KNEE[1], 0], posed((turn, _, s) => { const g = wrap(bend(s).knee); turn[0] = side.x * g; turn[2] = side.z * g; }), () => {
        rod([KNEE[0], KNEE[1], -0.8], [KNEE[0], KNEE[1], 0.8], 0.78, { ...one, seg: 10, paint: 'metal' }); rod([KNEE[0], KNEE[1], -0.88], [KNEE[0], KNEE[1], 0.88], 0.42, { ...one, seg: 8, paint: 'lamp' });
        // The shin, a blade that narrows to the claw.
        const [p, q] = [down(0.04), down(0.97)], a = Math.atan2(q[1] - p[1], q[0] - p[0]), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        leaning([...down(0.5), 0], a, () => {
          along(() => hull([[-L / 2 - 0.3, 0.55, 0.9, 0.6, 0, 0], [-L * 0.12, 0.62, 0.95, 0.65, 0, 0], [L * 0.02, 0.5, 0.6, 0.5, 0, 0], [L / 2, 0.36, 0.36, 0.36, 0, 0]], { section: 'block', steps: 1, paint: (z) => (z > L * 0.14 ? 'dark' : 'body'), cuts: [L * 0.14], ends: ['dark', 'dark'] }));
          bl([L * 0.34, 0.24, 0.62], [-L * 0.2, 0.98, 0], { ...one, paint: 'accent', cut: 0.06 }); bl([L * 0.2, 0.3, 0.16], [-L * 0.16, 0.12, 0.64], { ...one, paint: 'lamp' });
          rod([-L * 0.3, -0.75, 0], [L * 0.36, -0.42, 0], 0.13, { ...one, seg: 5, paint: 'metal' });
        });
        const [fx, fy] = down(1);
        move([fx, fy, 0], posed((turn, _, s) => { const t = bend(s), g = -(t.hip + t.knee); turn[0] = side.x * g; turn[2] = side.z * g; }), () => {
          rod([fx, fy, -0.45], [fx, fy, 0.45], 0.46, { ...one, seg: 8, paint: 'metal' });
          for (let i = 0; i < 4; i++) { const w = (i / 4) * TAU + 0.78, d = [Math.cos(w), Math.sin(w)]; claw([fx + d[0] * 0.2, fy + 0.12, d[1] * 0.2], [fx + d[0] * 1.35, fy - 0.12, d[1] * 1.35], [fx + d[0] * 1.75, -hy + 0.02, d[1] * 1.75], 'patch'); }
        });
      });
    });
  });
}

/** Its body, slung between its legs: a face with a lit slit, a furnace under it. */
function body(b) {
  const { bl, box, vent, hull, plate, drum, hose } = b;
  const h = hull([[-5.4, 0.9, 0.4, 0.6, 0, 4.1], [-3.8, 1.7, 0.9, 1.0, 0, 4.4], [2.8, 1.95, 1.15, 1.1, 0, 4.5], [4.8, 1.3, 0.8, 0.6, 0, 4.8]], { section: 'block', steps: 2, ends: ['dark', 'dark'] });
  plate(h, [-3.6, -1.9], [0, 2.4], { rise: 0.1, lift: 0.2, both: true }); plate(h, [-5.1, -3.8], [0, 1.9], { rise: 0.08, both: true, paint: 'patch' });
  bl([1.5, 0.2, 0.2], [0, 3.95, -5.42], { both: false, paint: 'lamp' });
  box([0.42, 0.55, 2.0], [0.8, 3.6, -5.5], { cut: 0.1, nose: [0.4, 0.4], paint: 'accent', rot: [-0.25, 0.2, 0] }); // jaws
  drum([0, 0], [[3.1, 1.4, 1.4, 'dark'], [2.35, 0.85, 0.85, 'fire', 0.5], [2.35, 0.001, 0.001, 'fire', 0.7]], { seg: 12, both: false, stand: [0, 0.2] });
  drum([0, 0], [[2.25, 0.95, 0.95, 'metal'], [2.35, 1.2, 1.2, 'metal'], [3.6, 1.45, 1.45, 'dark'], [3.6, 0.5, 0.5, 'dark']], { seg: 12, both: false, stand: [0, 0.2] });
  for (const z of [-HIP[2], HIP[2]]) box([1.7, 1.2, 1.5], [1.5, 4.5, z], { cut: 0.24, paint: 'dark' }); // what each leg is hung on
  hose([[1.1, 3.8, -3.4], [1.5, 3.1, -2.4], [1.2, 3.1, -1.2], [0.9, 3.4, -0.6]], 0.13, { paint: 'metal' });
  vent([1.1, 0.5], [0, 5.0, 4.86], { rot: [0, Math.PI, 0], slats: 2 });
}

/** A jet pack at its stern, one each side of the furnace's vent: two square throats in a raked housing, swung down to burn by `jet`. */
function packs(b) {
  const { box, bl, rod, move, drum, vent } = b, [x, y, z] = [1.75, 5.2, 5.3];
  rod([0.9, y, z - 0.5], [x, y, z - 0.5], 0.42, { both: true, seg: 8, paint: 'metal' });
  move([x, y, z - 0.5], posed((turn, _, s) => { turn[0] = 0.95 * s.jet; }), () => {
    box([1.5, 1.7, 2.0], [x, y, z + 0.2], { nose: [0.8, 0.75], cut: 0.24 }); box([1.6, 0.34, 1.0], [x, y + 0.72, z + 0.2], { paint: 'accent', cut: 0.1 });
    vent([0.8, 0.6], [x + 0.77, y, z + 0.1], { rot: [0, -Math.PI / 2, 0], slats: 3 });
    for (const q of [-0.42, 0.42]) drum([x, y + q], [[z + 1.1, 0.34, 0.34, 'dark'], [z + 1.9, 0.44, 0.38, 'metal'], [z + 1.9, 0.34, 0.3, 'soot'], [z + 1.3, 0.28, 0.24, 'fire', 0.5], [z + 1.3, 0.001, 0.001, 'fire', 0.9]], { ring: 'square', seg: 8, both: true });
    bl([0.2, 0.9, 0.3], [x + 0.72, y, z + 1.0], { paint: 'patch' });
  });
}

const TURRET = { foot: [0, 6, 0.5], gun: [0, 8.0, 0.3], out: 2.75, tip: -8.6, light: [0, 9.3, -0.5], lightSize: 1.05 };
function stalker(k) {
  const b = bench(k), { bl, box, move, plate, drum, barrel, rod, vent, hull } = b, y = 7.9, X = TURRET.out;
  body(b); packs(b);
  [[1, -1], [-1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], n) => leg(b, sx, sz, n));
  drum([0, 0], [[5.3, 1.9, 1.9, 'dark'], [5.9, 1.7, 1.7, 'metal'], [6.4, 1.6, 1.6, 'lamp'], [6.6, 1.6, 1.6, 'metal'], [7.4, 1.5, 1.5, 'soot'], [7.4, 0.001, 0.001, 'soot']], { seg: 16, both: false, stand: [0, 0.5] });
  move(TURRET.foot, yaws(0), () => {
    const h = hull([[-3.4, 1.1, 0.3, 0.6, 0, y - 0.1], [-1.8, 1.8, 1.0, 0.9, 0, y], [2.6, 1.9, 1.3, 0.95, 0, y], [4.4, 1.4, 0.9, 0.5, 0, y + 0.15]], { section: 'block', steps: 2, ends: ['dark', 'dark'] });
    plate(h, [-1.6, 0.4], [0, 1.6], { rise: 0.1, both: true, paint: 'patch' }); plate(h, [2.0, 3.0], [-2, 2], { rise: 0.1, paint: 'accent' });
    bl([1.6, 0.18, 0.2], [0, y + 0.18, -3.15], { both: false, paint: 'lamp' });
    // A gun on each shoulder, one kicking after the other (`jab`).
    move(TURRET.gun, lifts(0), () => {
      rod([1.4, y + 0.1, 0.3], [2.4, y + 0.1, 0.3], 0.7, { both: true, seg: 10, paint: 'metal' });
      box([1.7, 1.9, 4.0], [X, y + 0.1, 0.7], { cut: 0.3, nose: [0.85, 0.8], tail: [0.8, 0.7] }); box([1.2, 0.34, 2.2], [X, y + 0.96, 0.8], { cut: 0.1, paint: 'accent' }); vent([1.7, 0.7], [X + 0.87, y + 0.1, 0.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
      [1, -1].forEach((s1, i) => move([s1 * X, y + 0.1, -1], posed((_, slide, s) => { slide[2] = 1.3 * (s.jab[i] ?? 0); }), () => {
        barrel([s1 * X, y + 0.1], TURRET.tip, -0.8, [[0, 0.62, 'accent'], [0.05, 0.72, 'accent'], [0.13, 0.72, 'dark'], [0.14, 0.46, 'heat'], [0.2, 0.46, 'heat'], [0.21, 0.44, 'metal'], [0.5, 0.48, 'metal'], [0.52, 0.68, 'body'], [0.66, 0.74, 'body'], [0.67, 0.55, 'vein'], [0.75, 0.55, 'vein'], [0.76, 0.76, 'dark'], [0.83, 0.76, 'dark'], [0.84, 0.55, 'vein'], [0.92, 0.55, 'vein'], [0.93, 0.76, 'dark'], [1, 0.76, 'dark']], 0.36, { ring: 'square', seg: 12, deep: 0.9, glow: 'vein', both: false });
      }));
    });
    // A rack of missiles on its back that lifts, and the gun that follows ships.
    move([0, y + 1.0, 4.2], posed((turn, _, s) => { turn[0] = 0.6 * s.act; }), () => {
      box([3.0, 1.0, 2.6], [0, y + 1.45, 3.1], { both: false, cut: 0.16, paint: 'patch' }); bl([3.06, 0.24, 0.7], [0, y + 1.88, 3.4], { both: false, paint: 'accent' });
      for (const x of [0.36, 1.08]) for (const q of [0.24, 0.68]) { bl([0.56, 0.36, 0.12], [x, y + 1.0 + q, 1.78], { paint: 'soot' }); bl([0.24, 0.2, 0.2], [x, y + 1.0 + q, 1.74], { paint: 'lamp' }); }
    });
    bl([1.4, 0.8, 0.7], [0, y + 0.75, 4.2], { both: false });
    tracker(b, TURRET.light, TURRET.lightSize);
    rod([1.3, y + 0.8, 3.7], [1.8, y + 3.6, 4.4], 0.05, { both: true, seg: 4, paint: 'metal' });
  });
}

/** The Hegemony's, and where its guns hinge and fire from (vehicles.js). */
export const STALKER = Object.freeze({ draw: stalker, turns: TURRET.foot[2], gun: TURRET.gun, muzzles: [1, -1].map((s) => [s * TURRET.out, TURRET.gun[1], TURRET.tip]), light: trackerAt(TURRET.light, TURRET.lightSize) });
