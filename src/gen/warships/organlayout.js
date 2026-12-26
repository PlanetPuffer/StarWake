// Where everything on the Organ stands (docs/superpowers/specs/2026-12-25-organ-design.md): its horns, berths, turrets, side
// jets and the bay in its keel, and the frame of each. In the units it is drawn in, UNIT of the world's; forward is -z, up
// +y, and seen from the front +x is to the left. What draws it (organ.js) and what flies and fires it both read it here.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

export const UNIT = 5.6;
/** A satellite is drawn so much bigger here than it is drawn. */
export const SAT = 1.45;

const M = (at, q = new Quaternion(), s = 1) => new Matrix4().compose(new Vector3(...at), q, new Vector3(s, s, s));
const turned = (yaw = 0, roll = 0) => new Quaternion().setFromEuler(new Euler(0, yaw, roll, 'YXZ'));

const oval = (n, phase = 0) => Array.from({ length: n }, (_, i) => { const a = phase + (i * Math.PI * 2) / n; return [Math.cos(a) / Math.cos(Math.PI / n), Math.sin(a) / Math.cos(Math.PI / n)]; });
/** Mouth outlines, within -1 to 1 both ways. */
export const SHAPES = {
  six: oval(6).map(([x, y]) => [x * 0.9, y]),
  tall: [[0.45, -1], [1, -0.45], [0.75, 0.6], [0.25, 1], [-0.55, 0.85], [-1, 0.2], [-0.7, -0.75]],
  wide: [[1, -0.35], [0.7, 0.75], [0, 1], [-0.75, 0.7], [-1, -0.4], [-0.55, -1], [0.6, -1]],
  eight: oval(8, Math.PI / 8),
  blade: [[0.9, -0.8], [1, 0.3], [0.2, 1], [-0.9, 0.7], [-0.75, -1]],
};
/** The bank of horns: the great mouth, the crown of pipes rising off it, the rest packed round, each at its own depth. */
export const HORNS = [
  { shape: 'six', at: [2.5, 0.5, -17], w: 19, h: 17.5, deep: 12 },
  { shape: 'tall', at: [6.5, 18.5, -11], w: 8.6, h: 15, deep: 7, roll: -0.1 },
  { shape: 'tall', at: [-2.4, 14.6, -9], w: 7, h: 11, deep: 6, roll: 0.14 },
  { shape: 'blade', at: [14.4, 12.6, -10], w: 8, h: 10, deep: 6, roll: -0.3 },
  { shape: 'eight', at: [-10.8, 8.6, -12], w: 10, h: 10, deep: 7.5 },
  { shape: 'wide', at: [-13.6, -2.2, -14], w: 11, h: 9.4, deep: 7.5, roll: 0.1 },
  { shape: 'tall', at: [15.8, -0.6, -13], w: 8.4, h: 13, deep: 7, roll: -0.22 },
  { shape: 'wide', at: [-6, -10.6, -11], w: 10, h: 6.4, deep: 5.5, roll: -0.1 },
  { shape: 'blade', at: [11.6, -10, -10], w: 7.6, h: 6.6, deep: 5, roll: 0.5 },
];
export const hornAt = (h) => M(h.at, turned(h.yaw ?? 0, h.roll ?? 0));

/** The six berths: three climbing the long blade on its right, three clustered on the short cheek on its left. Mouth at `at`, turned `yaw`. */
export const BERTHS = [
  { at: [25.6, -3.4, -8], yaw: -0.2 }, { at: [35.2, 3.2, -4.6], yaw: -0.3 }, { at: [44.2, 10.2, -0.6], yaw: -0.38 },
  { at: [-24.4, 4.6, -8], yaw: 0.2 }, { at: [-25.4, -7.6, -7], yaw: 0.2 }, { at: [-35.6, -2.4, -2.6], yaw: 0.42 },
];
export const berthAt = (b) => M(b.at, turned(b.yaw));
/** In a berth's frame: the satellite's seat and the hinge of each door leaf. */
export const SEAT = [0, -0.45, -0.7];
export const LEAF = { x: 4.7, z: 0.25 };
/** Where each satellite stands once it has flown out, in the berths' order. */
export const STATIONS = [[38, -20, -34], [56, 6, -26], [50, 30, -16], [-36, 24, -30], [-40, -24, -28], [-54, 2, -20]];
/** A satellite's own cannon, in the satellite's drawing: its foot, held out on an arm beside its sounding board and before it, so that it is out of the berth's mouth while the satellite lies there; and its size beside a turret's of the fort. */
export const SATGUN = { at: [2.5, 1.5, -1], s: 0.42 };

/** A turret's trunnions over its foot, in its own units, and how far ahead of them its muzzles are and how far over and under. */
export const PIVOT = 1.9, MUZZLE = { ahead: 4.55, apart: 0.5 };
/**
 * The turrets: the trunnions' place `p`, the way out `n`, the face they stand on `from`, size. Each stands high
 * enough to turn all the way round with its barrels level and touch nothing; low down some of them have the fort in their way
 * on one side, and there another bears.
 */
export const MOUNTS = [
  { p: [2, 35.5, 18], n: [0, 1, 0], from: [2, 30, 18] },
  { p: [-25.8, 15.1, -3], n: [-0.692, 0.722, 0], from: [-22, 11, -3] },
  { p: [60.6, 19, 12.2], n: [0.92, 0.39, 0], from: [55.5, 16.8, 11.6] },
  { p: [-47, -1.5, 6], n: [-0.995, 0.1, 0], from: [-42, -2, 6] },
  { p: [11.1, -21.7, 9], n: [0.555, -0.832, 0], from: [8, -17, 9] },
  { p: [-12.1, -23.5, 9], n: [-0.423, -0.906, 0], from: [-10, -19, 9] },
  { p: [0, -18.9, -22.7], n: [0, -0.989, -0.15], from: [0, -14, -22] },
  { p: [-9.5, 0.8, 45.7], n: [-0.504, -0.432, 0.748], from: [-7, 3, 42] },
  { p: [3, 14.8, 34], n: [0.2, 0.98, 0], from: [2.2, 9.5, 34] },
  { p: [30.4, -8.9, -11.6], n: [0.67, -0.183, -0.719], from: [27, -8, -8] },
  { p: [-29.1, -15.1, -11.3], n: [-0.62, -0.416, -0.665], from: [-26, -13, -8] },
  { p: [33.3, 8, -10], n: [0.452, 0.406, -0.794], from: [31, 6, -6] },
  { p: [-23.6, 14.1, -9], n: [-0.307, 0.563, -0.767], from: [-22, 11, -5] },
].map((m) => ({ s: 1.45, ...m, n: new Vector3(...m.n).normalize().toArray() }));
export const mountAt = (m) => M(m.p.map((v, i) => v - m.n[i] * PIVOT * m.s), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...m.n)), m.s);

/** A thruster bank's mouths stand this far out from the face it is set in, and each is this wide (half). */
export const NOZZLE = { out: 3.1, half: 0.95, apart: 2.3 };
/**
 * The banks of thrusters that hold the fort still: the face `p` each is set in, the way its jets leave `n`, how many
 * nozzles stand in a row along it. All lean aft, against a blast's shove; most lean out as well, so that their streams
 * stand past its outline to one who faces its horns.
 */
export const JETS = [
  { at: 'blade', p: [33, 3.6, 13.2], n: [0.5, 0, 0.87], count: 3 },
  { at: 'blade', p: [45, 10, 13.2], n: [0.15, 0.9, 0.42], count: 3 },
  { at: 'cheek', p: [-33, -2.3, 11.8], n: [-0.3, 0.72, 0.62], count: 4 },
  { at: 'shoulder', p: [14.5, 10.6, 14], n: [0.3, 0.88, 0.36], count: 2 },
  { at: 'shoulder', p: [-12, 11, 14], n: [-0.2, 0.9, 0.38], count: 2 },
  { at: 'quarter', p: [9.6, -3.4, 21], n: [0.68, -0.38, 0.63], count: 2 },
  { at: 'quarter', p: [-8.4, -3, 21], n: [-0.68, -0.38, 0.63], count: 2 },
  { at: 'keel', p: [10, -16, 6], n: [0.9, -0.1, 0.36], count: 3 },
  { at: 'keel', p: [-10, -16, 6], n: [-0.93, -0.23, 0.29], count: 3 },
].map((j) => ({ ...j, n: new Vector3(...j.n).normalize().toArray() }));
/** A bank's frame: +z the way its jets leave, x along its row (level). */
export const bankAt = (j) => {
  const z = new Vector3(...j.n), x = new Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  return new Matrix4().makeBasis(x, y, z).setPosition(...j.p);
};
/** Where each nozzle of bank `j` lets its jet go, in the fort's units. */
export const mouths = (j) => Array.from({ length: j.count }, (_, i) => new Vector3((i - (j.count - 1) / 2) * NOZZLE.apart, 0, NOZZLE.out).applyMatrix4(bankAt(j)).toArray());

/** The bay in the keel: its half width, sill and roof, and its ends fore and aft. */
export const BAY = { half: 6.8, sill: -22, roof: -14.5, fore: -1, aft: 14.6 };
/** Where guard `c` of row `r` hangs, rows from the front. */
export const rack = (c, r) => [(c - 2) * 2.5, -18, 0.9 + r * 2.85];
