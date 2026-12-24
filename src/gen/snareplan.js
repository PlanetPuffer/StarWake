// The Snare's plan (see docs/superpowers/specs/2026-12-23-jump-trap-design.md): a spine with a reactor and radiators
// behind, a yoke, and three hooked claws a third of a turn apart round the tear they hold open. Its solids (what ships
// crash into and shots stop on) and its picture (render/snare.js) both come from these points. In its own frame the
// claws open along -z, the tear between their tips.
import { Matrix4, Quaternion, Vector3 } from 'three';

/** A claw's points in its own plane, `[out from the axis, along z]`. */
export const CLAW = Object.freeze({
  hinge: [34, 6], shoulder: [78, -14], upper: [112, -48], elbow: [138, -84],
  /** The talon from the elbow to the tip, with its breadth and depth at each. */
  talon: Object.freeze([[137, -94], [137, -120], [132, -150], [119, -180], [100, -206], [78, -226], [58, -236]]),
  wide: Object.freeze([25, 27, 25, 21, 16, 11, 5]),
  deep: Object.freeze([24, 27, 25, 21, 16, 10, 4]),
});
export const CLAW_ANGLES = Object.freeze([90, 212, 328].map((d) => (d * Math.PI) / 180));
/** Where on z the tear hangs, between the tips. */
export const TEAR_Z = -232;
/** A radiator's angle round the spine; each stands from the reactor along it. */
export const RADIATORS = Object.freeze([0.42, Math.PI - 0.42, Math.PI + 0.42, -0.42]);
/** The joint that breaks a claw: on its elbow, facing out and forward, so it shows from in front. */
const JOINT = [164, -92], JOINT_OUT = 0.8, JOINT_FORWARD = -0.6;

/** The point `[r, z]` of the claw at `angle`, `side` units off its plane. */
export const clawPoint = (angle, [r, z], side = 0) => new Vector3(Math.cos(angle) * r - Math.sin(angle) * side, Math.sin(angle) * r + Math.cos(angle) * side, z);
/** The way out from the axis along the claw at `angle`. */
export const clawOut = (angle) => new Vector3(Math.cos(angle), Math.sin(angle), 0);

/** A box along a → b, `w` across and `h` toward `up` (a hint). */
function beam(a, b, w, h, up) {
  const z = b.clone().sub(a), length = z.length();
  z.normalize();
  const x = new Vector3().crossVectors(up, z).normalize(), y = new Vector3().crossVectors(z, x);
  return { type: 'box', center: a.clone().add(b).multiplyScalar(0.5).toArray(), half: [w / 2, h / 2, length / 2], turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)) };
}
const box = (center, half) => ({ type: 'box', center, half, turn: null });

/** The spine, reactor, radiators, cab, mast and yoke: what no broken claw takes. */
function bodySolids() {
  const radiators = RADIATORS.map((a) => {
    const d = clawOut(a);
    return beam(d.clone().multiplyScalar(36).setZ(254), d.clone().multiplyScalar(114).setZ(262), 3, 40, new Vector3(0, 0, 1));
  });
  return [box([0, 0, 120], [15, 17, 108]), box([0, 0, 262], [33, 28, 40]), box([6, 29, 78], [11, 12, 23]), box([6, 56, 87], [2, 18, 2]), box([0, 0, 4], [33, 33, 21]), ...radiators];
}

/** The claw at `angle` as far as its elbow (it stays when the joint breaks). */
function armSolids(angle) {
  const at = (p) => clawPoint(angle, p), up = clawOut(angle);
  const e = CLAW.elbow;
  return [
    beam(at([24, 14]), at([60, -5]), 34, 28, up), beam(at([46, 0]), at(CLAW.shoulder), 28, 24, up),
    beam(at(CLAW.shoulder), at(CLAW.upper), 28, 26, up), beam(at(CLAW.upper), at(e), 28, 24, up),
    beam(at([e[0] + 4, e[1] + 12]), at([e[0] + 4, e[1] - 12]), 34, 30, up),
  ];
}

/** The claw at `angle`'s talon, gone once its joint is broken. */
function talonSolids(angle) {
  const up = clawOut(angle);
  return CLAW.talon.slice(1).map((p, i) => beam(clawPoint(angle, CLAW.talon[i]), clawPoint(angle, p), Math.max(CLAW.wide[i], CLAW.wide[i + 1]) * 0.9, Math.max(CLAW.deep[i], CLAW.deep[i + 1]), up));
}

/** The solids with each claw of `broken` (one flag a claw) cut off at its elbow. */
export const snareSolids = (broken = [false, false, false]) => [
  ...bodySolids(), ...CLAW_ANGLES.flatMap((a, i) => [...armSolids(a), ...(broken[i] ? [] : talonSolids(a))]),
];

/** What breaks: the joint of each claw, in the claws' order (see bossparts.js bossParts). */
export const SNARE_MOUNTS = Object.freeze(CLAW_ANGLES.map((a) => Object.freeze({
  kind: 'firenode', pos: clawPoint(a, JOINT).toArray(), normal: [Math.cos(a) * JOINT_OUT, Math.sin(a) * JOINT_OUT, JOINT_FORWARD],
})));
