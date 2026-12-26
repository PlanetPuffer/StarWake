// The stalkers' legs: where each is hung, how long its bones are, and the angles that put its foot on a place.
// A state carries `feet`, a place for each foot ([x, y, z] as the walker is drawn); without them it stands (`act` 1) or is folded (0).
import { AXES, ease, turns } from '../round-2/fittings.js';
import * as THREE from 'three';

const { Y, Z } = AXES, wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const both = (hip, foot, fold = foot) => [1, -1].map((s) => ({ hip: [s * hip[0], hip[1], hip[2]], foot: [s * foot[0], foot[1], foot[2]], fold: [s * fold[0], fold[1], fold[2]] }));
/**
 * Each walker's legs, in the units it is drawn in; `size` of them make one of the world's. `bones`: hip to knee, knee to foot (or to
 * ankle, then ankle to toe). `foot`: where it stands; `fold`: where it is held under a dropship. `swing`: the share of a turn a foot
 * is in the air; `beat`: when in the turn each leg's falls; `step`: how far it goes in a turn. `crouch`, `push`: how far its body
 * sinks before a leap and rises on its legs as it goes; `tuck`: what its feet do in the air ([in by, up, back]).
 */
export const RIGS = {
  G: { size: 0.68, bones: [8, 14], swing: 0.3, step: 14, beat: [0, 1 / 3, 2 / 3], crouch: 5, push: 3.2, tuck: [0.72, 6.5, 3.5], legs: [...both([3.2, 13.6, -1.6], [10.0, 0, -7.2], [4.3, 13.0, 4.8]), { hip: [0, 13.6, 3.6], foot: [0, 0, 11.6], fold: [0, 9, 14] }] },
  H: { size: 0.72, bones: [9.5, 14], swing: 0.22, step: 13, beat: [0, 0.5, 0.75, 0.25], crouch: 2.4, push: 6, tuck: [0.8, 4.5, 2], legs: [...both([2.5, 6.4, -3.4], [12, 0, -9.0], [4.4, 6.2, 1.6]), ...both([2.5, 6.4, 3.8], [11.8, 0, 10.0], [4.4, 6.9, -1.2])] },
  J: { size: 0.7, bones: [7.6, 8.8, 6.8], swing: 0.4, step: 17, beat: [0, 0.5], crouch: 5.2, push: 4.6, tuck: [1, 6.5, 2.5], legs: both([3.3, 14.2, 0.6], [3.3, 0, -0.6], [3.3, 8.8, -3.6]) },
  F: { size: 1, bones: [Math.hypot(3.5, 1.75), Math.hypot(Math.hypot(4.55, 3.3) - 3.5, 5.7)], swing: 0.24, step: 6.4, beat: [0, 0.5, 0.75, 0.25], crouch: 1.7, push: 1.3, tuck: [0.86, 2.4, 0.6], legs: [...both([1.75, 4.5, -2.1], [6.3, 0, -5.4]), ...both([1.75, 4.5, 2.1], [6.3, 0, 5.4])] }, // the Hegemony's, as round-2/stalkers.js draws it
};
/** The angles of leg `l` of `rig` with its foot at `p`: its yaw (or, on two legs, how far it leans out), then each bone's own, in its plane; `far`: how much of its length that takes (over 1 it cannot reach). */
export function reach(rig, l, p) {
  const d = p.map((v, i) => v - l.hip[i]), three = rig.bones.length === 3, [l1, l2, l3 = 0] = rig.bones, all = l1 + l2 + l3;
  let r = three ? -d[2] : Math.hypot(d[0], d[2]), h = three ? -Math.hypot(d[0], d[1]) : d[1], m = 0;
  const turn = three ? Math.atan2(d[0], -d[1]) : Math.atan2(-d[2], d[0]), far = Math.hypot(r, h) / all;
  if (three) { m = Math.atan2(-h, -r) + 1.25 * Math.sqrt(Math.max(0, 1 - far)); r += Math.cos(m) * l3; h += Math.sin(m) * l3; } // its ankle, behind and over its toes
  const q = clamp(Math.hypot(r, h), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.001), a = Math.atan2(h, r) + Math.acos(clamp((l1 * l1 + q * q - l2 * l2) / (2 * l1 * q), -1, 1));
  return { turn, a, g: Math.atan2(h - l1 * Math.sin(a), r - l1 * Math.cos(a)), m: m - Math.PI, far: Math.max(far, Math.hypot(r, h) / (l1 + l2)) };
}
/** Where foot `n` is in state `s`. */
const footAt = (rig, n, s) => s.feet?.[n] ?? rig.legs[n].fold.map((v, i) => v + (rig.legs[n].foot[i] - v) * ease(s.act ?? 1));

/** Leg `n` drawn on `b`: `bone(i, from, to, angle)` draws each in the leg's own plane ([out, up]), `foot(at)` what lies flat on the ground. */
export function drawLeg(b, rig, n, { bone, foot }) {
  const l = rig.legs[n], three = rig.bones.length === 3, at0 = reach(rig, l, l.foot), y0 = three ? Math.PI / 2 : at0.turn, [cos, sin] = [Math.cos(y0), Math.sin(y0)], side = new THREE.Vector3(sin, 0, cos), [hx, hy, hz] = l.hip;
  const dirs = [at0.a, at0.g, at0.m].slice(0, rig.bones.length), joints = [[0, 0]];
  dirs.forEach((a, i) => { const [x, y] = joints[i]; joints.push([x + Math.cos(a) * rig.bones[i], y + Math.sin(a) * rig.bones[i]]); });
  const now = (s) => { const t = reach(rig, l, footAt(rig, n, s)); return { turn: wrap(t.turn - (three ? 0 : y0)), by: [t.a - at0.a, t.g - at0.g, t.m - at0.m] }; };
  const next = (i) => {
    if (i === dirs.length) { if (foot) b.move([...joints[i], 0], (s) => ({ turn: turns([side, wrap(-now(s).by[i - 1])]) }), () => foot(joints[i])); return; }
    b.move([...joints[i], 0], (s) => { const { turn, by } = now(s); return { turn: i ? turns([side, wrap(by[i] - by[i - 1])]) : turns([side, wrap(by[0])], [three ? Z : Y, turn]) }; }, () => { bone(i, joints[i], joints[i + 1], dirs[i]); next(i + 1); });
  };
  b.turned(([px, py, pz]) => [hx + px * cos + pz * sin, hy + py, hz - px * sin + pz * cos], () => next(0));
}
