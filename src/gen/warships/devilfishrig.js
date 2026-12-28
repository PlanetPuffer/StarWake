// How the Devilfish bends (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md): its joints, and where each stands for
// what its body is doing. One table for both who draw it (devilfish.js) and what the sim hits and fires from
// (sim/devilfishfight.js), so what is seen is what is hit. Places are the whole beast's as it is drawn at rest, in its
// drawing's units (UNIT of the world's to one), forward -z, up +y, right +x.
import { Euler, Quaternion, Vector3 } from 'three';

export const UNIT = 10;
export const SIDES = Object.freeze([1, -1]);
export const sideName = (s) => (s > 0 ? 'right' : 'left');

/**
 * What its body is doing. `open`: its horns, 0 shut to 1 wide; `bend`: their outer lengths curled in (1) or out (-1). `beat`: where
 * its wings are in their beat (radians), `flap` how wide that is; `lift`: a wing held up (+) or down; `fold` its wings drawn back,
 * `sweep` drawn forward, `cup` curled round what is under it. `sway`: its tail aside; `cock`: lifted, 1 with its eye looking
 * ahead over its back; `spread`: the fins round the eye. With an R or an L, that side's more.
 */
export const REST = Object.freeze({ open: 0, openR: 0, openL: 0, bend: 0, bendR: 0, bendL: 0, beat: 0, flap: 0.3, lift: 0, liftR: 0, liftL: 0, fold: 0, sweep: 0, cup: 0, sway: 0, cock: 0, spread: 0 });

/** Its tail: how long each length is. */
export const TAIL = Object.freeze([5.6, 5.2, 4.6]);
const ROOT = [0, 0.3, 9.4], along = (d) => [0, ROOT[1], ROOT[2] + d];
/** Where a horn hinges on the hull and in its middle, and a wing at its root, its middle and its tip (the right one's). */
export const HORN_AT = [[2.75, 0.05, -6.0], [3.3, 0.1, -10.4]], WING_AT = [[3.8, 0.1, 0], [10, 0.35, 0], [15.2, 0.36, 0]];
const wave = (s, late) => Math.sin(s.beat - late) * s.flap;

/** Each joint: what it rides `on`, where it is hinged, and `turn(state)`: about x, y and z, yaw first. */
export const JOINTS = {};
const joint = (name, on, at, turn) => { JOINTS[name] = Object.freeze({ on, at: Object.freeze(at), turn }); };
for (const s of SIDES) {
  const n = sideName(s), S = s > 0 ? 'R' : 'L', at = ([x, y, z]) => [s * x, y, z], up = (q) => q.lift + q[`lift${S}`];
  joint(`horn ${n}`, null, at(HORN_AT[0]), (q) => [0, -0.74 * s * (q.open + q[`open${S}`]), 0]);
  joint(`fore ${n}`, `horn ${n}`, at(HORN_AT[1]), (q) => [0, 0.46 * s * (q.bend + q[`bend${S}`]), 0]);
  joint(`in ${n}`, null, at(WING_AT[0]), (q) => [0, s * (0.16 * q.sweep - 0.5 * q.fold), s * (0.05 + 0.3 * wave(q, 0) + 0.4 * up(q) - 0.1 * q.fold - 0.55 * q.cup)]);
  joint(`mid ${n}`, `in ${n}`, at(WING_AT[1]), (q) => [0, s * (0.14 * q.sweep - 0.42 * q.fold), s * (0.02 + 0.38 * wave(q, 0.7) + 0.4 * up(q) - 0.16 * q.fold - 0.75 * q.cup)]);
  joint(`tip ${n}`, `mid ${n}`, at(WING_AT[2]), (q) => [0, s * (0.12 * q.sweep - 0.3 * q.fold), s * (0.04 + 0.5 * wave(q, 1.4) + 0.42 * up(q) - 0.2 * q.fold - 0.6 * q.cup)]);
}
// Lifted, it stands up from its root and bows over near its end: a long arc, not a curl.
const swing = (q, late, by) => by * wave(q, late);
joint('tail1', null, along(0), (q) => [-0.5 * q.cock + swing(q, 1.2, 0.06), 0.3 * q.sway, 0]);
joint('tail2', 'tail1', along(TAIL[0]), (q) => [-0.55 * q.cock + swing(q, 1.8, 0.08), 0.36 * q.sway, 0]);
joint('tail3', 'tail2', along(TAIL[0] + TAIL[1]), (q) => [-0.8 * q.cock + swing(q, 2.4, 0.09), 0.42 * q.sway, 0]);
joint('head', 'tail3', along(TAIL[0] + TAIL[1] + TAIL[2]), (q) => [-1.25 * q.cock + swing(q, 3, 0.08), 0.42 * q.sway, 0]);

/** The middle of its lit eye, on its 'head'; the point of a horn, on its 'fore'; the tip of a wing, on its 'tip' (the right ones'). */
export const EYE = along(TAIL[0] + TAIL[1] + TAIL[2] + 5.1), POINT = [2.22, 0.02, -18.8], WINGTIP = [22.3, 0.04, 13];
/** Its right wing by how far out: [x, y, its front edge, where its armour ends, how thick, how far back its feathers reach]. */
export const SPAN = Object.freeze([[3.4, 0.1, -5.6, 3.6, 2.1, 8.0], [6.4, 0.25, -4.8, 3.5, 1.75, 7.7], [10, 0.35, -2.9, 3.6, 1.25, 7.6], [12.6, 0.38, -1.0, 4.0, 0.95, 7.6], [15.2, 0.36, 1.2, 4.6, 0.66, 7.8], [17.8, 0.3, 3.9, 6.1, 0.42, 8.7], [20.8, 0.16, 8.2, 8.9, 0.12, 10.2]]);
/** The wing at `x` out: a row as SPAN's. */
export function wingAt(x) {
  const i = Math.max(0, Math.min(SPAN.length - 2, SPAN.findIndex((s) => s[0] >= x) - 1)), t = (x - SPAN[i][0]) / (SPAN[i + 1][0] - SPAN[i][0]);
  return SPAN[i].map((v, n) => v + (SPAN[i + 1][n] - v) * t);
}
/** Its wing guns from the root out: the joint each is on, and how far out. */
export const GUNS = Object.freeze([['in', 5.3], ['in', 6.9], ['in', 8.5], ['mid', 10.9], ['mid', 12.4], ['mid', 13.9], ['tip', 16.2]]);
/** …and their mouths (the right wing's). */
export const PORTS = Object.freeze(GUNS.map(([on, x]) => { const [, y, lead] = wingAt(x); return Object.freeze({ on, at: Object.freeze([x, y, lead - 1.5]) }); }));

/** The lamps along the inner side of each horn, root to tip, that join across the gap as they shut: the joint each is on, and where (the right one's). */
export const STUDS = Object.freeze([['horn', [1.86, 0.08, -6.9]], ['horn', [1.94, 0.09, -8.1]], ['horn', [2.13, 0.1, -9.4]], ['fore', [2.3, 0.1, -11.0]], ['fore', [2.27, 0.08, -12.4]], ['fore', [2.31, 0.08, -13.8]], ['fore', [2.33, 0.07, -15.2]], ['fore', [2.36, 0.04, -16.9]]].map(([on, at]) => Object.freeze({ on, at: Object.freeze(at) })));

const _q = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ'), _at = new Vector3();
const turnOf = (j, state) => { const [x, y, z] = j.turn(state); return _q.setFromEuler(_e.set(x, y, z)); };

/** Point `p` ([x, y, z] of the drawing, or a vector of it) that rides `on` a joint, as `state` stands it, in the world's units and its own frame, into `out`. */
export function placeOf(on, p, state, out) {
  if (Array.isArray(p)) out.fromArray(p); else out.copy(p);
  for (let j = JOINTS[on]; j; j = JOINTS[j.on]) out.sub(_at.fromArray(j.at)).applyQuaternion(turnOf(j, state)).add(_at);
  return out.multiplyScalar(UNIT);
}
/** How joint `on` and all it rides on are turned in `state`, into `out`. */
export function turnedOf(on, state, out) {
  out.identity();
  for (let j = JOINTS[on]; j; j = JOINTS[j.on]) out.premultiply(turnOf(j, state));
  return out;
}
