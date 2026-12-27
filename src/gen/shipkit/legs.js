// The legs of what walks to attack your base (stalkers.js): two bones each, bent so that its foot is where its walker's state
// puts it. `walk` (units walked) says how far round its step each leg is, and a foot that is down stays on its spot of ground
// whatever the speed; `stride` (0 to 1) how high the others are lifted: 0 as it stops, and those in the air come down where they
// are. `low`: units its body has sunk on its legs (less than 0: risen); `tuck` (0 to 1): its legs folded in under it. `feet`: where each
// foot is over the ground, [x, z] by [x, z], told by whoever walks it any way but straight on (render/stalkerlook.js); null: by its `walk`.
import * as THREE from 'three';
import { TAU } from './groundparts.js';
import { ease, posed } from './vehicleparts.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));
/** Four legs, in front and behind, right and left, from the right ones: where each is hung, its foot stands, and is folded to. */
export const four = (front, back) => [front, back].flatMap((l) => [1, -1].map((s) => Object.fromEntries(Object.entries(l).map(([k, [x, y, z]]) => [k, [s * x, y, z]]))));

/** Where foot `n` of `rig` is in state `s`, in the units it is drawn in (`rig.size` of the world's each), into `out`. */
export function footAt(rig, n, { walk, stride, low, tuck, feet }, out) {
  const { foot, fold } = rig.legs[n], { step, down, size } = rig, p = (((walk / size / step + rig.beat[n]) % 1) + 1) % 1, half = (step * down) / 2, q = (p - down) / (1 - down);
  // Down, it goes back as fast as the walker goes on; up, it leaves its spot and comes to the next one at rest.
  const z = p < down ? step * p - half : half + step * ((1 - down) * q - ease(q)), lift = p < down ? 0 : Math.sin(Math.PI * q) * rig.lift * stride;
  const x = feet ? feet[2 * n] : foot[0], at = feet ? feet[2 * n + 1] : foot[2] + z;
  out[0] = x + (fold[0] - x) * tuck;
  out[1] = (foot[1] + low / size + lift) * (1 - tuck) + fold[1] * tuck;
  out[2] = at * (1 - tuck) + fold[2] * tuck;
  return out;
}
/** Units its body stands lower than it is drawn, for its feet to be on the ground. */
export const sunk = (rig, { low, tuck }) => low * (1 - tuck) + (rig.legs[0].fold[1] - rig.legs[0].foot[1]) * rig.size * tuck;
/** Units its body dips between one step and the next, walking: what to add to `low`. */
export const dips = (rig, { walk, stride }) => rig.dip * stride * (0.5 - 0.5 * Math.cos((walk / rig.size / rig.step) * 2 * TAU));

/** `at` to be filled by `reach`: fractions from the start, so that the engine keeps them as such and makes nothing to change one. */
export const bend = () => ({ turn: NaN, thigh: NaN, shin: NaN, far: NaN });
/** The angles of leg `l` of `rig` with its foot at `p`, into `at`: its `turn` about the upright, and its bones' own in its plane; `far` the share of its length that takes. */
export function reach(rig, l, p, at) {
  const l1 = rig.bones[0], l2 = rig.bones[1], x = p[0] - l.hip[0], h = p[1] - l.hip[1], z = p[2] - l.hip[2], r = Math.sqrt(x * x + z * z), d = Math.sqrt(r * r + h * h); // (`hypot` makes something at every call)
  const q = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01), a = Math.atan2(h, r) + Math.acos(clamp((l1 * l1 + q * q - l2 * l2) / (2 * l1 * q), -1, 1));
  at.turn = Math.atan2(-z, x);
  at.thigh = a;
  at.shin = Math.atan2(h - l1 * Math.sin(a), r - l1 * Math.cos(a));
  at.far = d / (l1 + l2);
  return at;
}

const _a = new THREE.Quaternion(), _b = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** A turn of `a` about `one`, then of `b` about the upright, as the turn vector the kit takes, into `out`. */
function twoTurns(out, one, a, b) {
  _a.setFromAxisAngle(UP, b).multiply(_b.setFromAxisAngle(one, a));
  const w = clamp(_a.w, -1, 1), full = 2 * Math.acos(w), s = Math.sqrt(1 - w * w), f = s < 1e-6 ? 0 : (full > Math.PI ? full - TAU : full) / s;
  out[0] = _a.x * f; out[1] = _a.y * f; out[2] = _a.z * f;
}

/**
 * Leg `n` of `rig` drawn on `b` as it stands: `thigh(from, to, angle)` and `shin(...)` each in the leg's own plane ([out, up]
 * from its hip, x and y; z across it), and `foot(at)`, if it has one, what lies flat on the ground whatever the leg does.
 */
export function drawLeg(b, rig, n, { thigh, shin, foot = null }) {
  const l = rig.legs[n], [l1] = rig.bones, rest = reach(rig, l, l.foot, bend()), now = bend(), at = [0, 0, 0], cos = Math.cos(rest.turn), sin = Math.sin(rest.turn), side = new THREE.Vector3(sin, 0, cos), [hx, hy, hz] = l.hip;
  const knee = [l1 * Math.cos(rest.thigh), l1 * Math.sin(rest.thigh)], toe = [Math.hypot(l.foot[0] - hx, l.foot[2] - hz), l.foot[1] - hy];
  const bent = (s) => reach(rig, l, footAt(rig, n, s, at), now), about = (turn, a) => { const w = wrap(a); turn[0] = side.x * w; turn[2] = side.z * w; }, o = { far: true };
  b.turned(([x, y, z]) => [hx + x * cos + z * sin, hy + y, hz - x * sin + z * cos], () => b.move([0, 0, 0], posed((turn, _, s) => { bent(s); twoTurns(turn, side, wrap(now.thigh - rest.thigh), wrap(now.turn - rest.turn)); }), () => {
    thigh([0, 0], knee, rest.thigh);
    b.move([...knee, 0], posed((turn, _, s) => { bent(s); about(turn, now.shin - rest.shin - now.thigh + rest.thigh); }), () => {
      shin(knee, toe, rest.shin);
      if (foot) b.move([...toe, 0], posed((turn, _, s) => { bent(s); about(turn, rest.shin - now.shin); }), () => foot(toe), o);
    }, o);
  }, { ...o, name: `leg-${n + 1}` }));
}
