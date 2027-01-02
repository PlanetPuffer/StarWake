// The station a defend has you hold (see sim/defend.js), one fixed design a navy: what stops a shot or a ship, where its light turrets
// stand, and the plain blocks it is smoked and wrecked by. In the units and the places it is drawn in (shipkit/stations.js); gen/shipplan.js
// planStation sizes it. In what is placed at `t` of a turn -z is outward, as there.
import { Euler, Quaternion, Vector3 } from 'three';
import { part } from './parts.js';

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0), ACROSS = new Vector3(1, 0, 0), UPRIGHT = new Quaternion().setFromAxisAngle(ACROSS, -Math.PI / 2);
const halves = (t, n) => Array.from({ length: n }, (_, i) => t + i / n);

/** An upright cylinder `r` round from `y0` up to `y1`, its middle `out` at `t` of a turn. */
const post = (y0, y1, r, t = 0, out = 0) => ({ type: 'cylinder', center: [Math.sin(t * TAU) * out, (y0 + y1) / 2, -Math.cos(t * TAU) * out], radius: r, half: (y1 - y0) / 2, turn: UPRIGHT });
/** A box over [x0, x1], [y0, y1] and from `z0` to `z1` out, at `t` of a turn, its outer end lifted by `lift`. */
function box(t, [x0, x1], [y0, y1], [z0, z1], lift = 0) {
  const turn = new Quaternion().setFromAxisAngle(UP, -t * TAU), center = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, -(z0 + z1) / 2).applyQuaternion(turn).toArray();
  if (lift) turn.multiply(new Quaternion().setFromAxisAngle(ACROSS, lift));
  return { type: 'box', center, half: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], turn };
}
/** A block `w` by `d` from `y0` to `y1` with its corners cut by `c`: two boxes across each other. */
const cut = (w, d, c, y0, y1) => [[w, d - 1.4 * c], [w - 1.4 * c, d]].map(([x, z]) => box(0, [-x / 2, x / 2], [y0, y1], [-z / 2, z / 2]));
/** A light turret `out` at `t` of a turn on a pad at height `y`, over (`s` 1) or under it (-1), its cone leaning out by `lean`. */
function gun(t, out, y, s, lean) {
  const way = [Math.sin(t * TAU), -Math.cos(t * TAU)], ends = [y, y + s * 0.62].sort((a, b) => a - b);
  return { solid: post(...ends, 0.52, t, out), mount: { kind: 'turret', pos: [way[0] * out, y + s * 0.4, way[1] * out], up: new Vector3(way[0] * lean, s, way[1] * lean).normalize().toArray() } };
}

const RIM = { gap: 0.2 / TAU, pieces: 8 }; // the wheel's rim runs in two arcs, this much of a turn clear of each hangar's middle
const PIECE = (0.5 - 2 * RIM.gap) / RIM.pieces, WIDE = 8.7 * Math.tan((PIECE * TAU) / 2);
const WHEEL = [
  post(-6.1, -5.5, 1.1), post(-5.5, -4.1, 1.6), post(-4.1, -1.1, 1.85), post(-1.1, 1.1, 2.3), post(1.1, 3.3, 1.65), post(3.3, 4.3, 2.1), post(4.3, 5.6, 1), post(5.6, 7.2, 0.34), // its hub, and the aerial on it
  ...halves(1 / 6, 3).flatMap((t) => [box(t, [-0.17, 0.17], [-4.75, -4.45], [1.05, 2.3]), box(t, [-0.75, 0.75], [-5.6, -3.6], [2.14, 2.36])]), // the panels round its foot
  ...halves(0, 4).map((t) => box(t, [-0.55, 0.55], [-0.4, 0.4], [1.7, 7.9])), // the spokes, and the tanks under two of them
  ...halves(0.25, 2).map((t) => box(t, [-0.9, 0.9], [-1.35, -0.5], [2.7, 6.4])),
  ...halves(0.25, 2).flatMap((at) => Array.from({ length: RIM.pieces }, (_, i) => box(at + RIM.gap + (i + 0.5) * PIECE, [-WIDE, WIDE], [-0.72, 0.72], [7.72, 9.25]))),
  ...halves(0.25, 2).flatMap((t) => [ // the hangars, each open at its mouth with its bridge over it: walls, roof, floor and back
    ...[-1, 1].flatMap((s) => [box(t, [s * 1.91 - 0.21, s * 1.91 + 0.21], [-1.4, 1.4], [6.85, 10]), box(t, [-1.7, 1.7], [s * 1.275 - 0.125, s * 1.275 + 0.125], [6.85, 10])]),
    box(t, [-1.7, 1.7], [-1.15, 1.15], [6.85, 7.15]), box(t, [-0.85, 0.85], [1.4, 1.7], [7.6, 9.5]),
  ]),
  ...[1, 5, 7, 11].map((n) => box(n / 12, [-0.5, 0.5], [-0.5, 0.5], [9.1, 10.2])), // the docking arms
];
const wheelGuns = Array.from({ length: 6 }, (_, i) => gun(i / 6, 8.5, i % 2 ? -0.86 : 0.86, i % 2 ? -1 : 1, 0.55));

const LOW = [-0.55, 0, -0.55, 0]; // how high each bastion stands: a strip's, a pier's, by turns
const GATE = [
  ...[-1, 1].map((s) => box(0, [s * 2.55 - 0.93, s * 2.55 + 0.93], [-1.3, 2.6], [-3.85, 3.85])), // the keep's two walls, the gate between them
  ...cut(7.25, 7.65, 0.9, 2.5, 3.35), ...cut(5.75, 6.05, 0.9, 3.35, 4.1), // its roof
  ...cut(6.45, 6.6, 1, -3, -1.2), post(-3.9, -3, 2.1), post(-4.6, -3.9, 1.5), // what is under it
  box(0, [-2.5, 0.1], [4.1, 5.95], [-2, 0.4]), post(5.9, 7.45, 0.27, 0.654, 1.966), post(5.9, 6.9, 0.25, 0.617, 1.094), // the bridge and its aerials
  box(0, [0.42, 2.48], [4.05, 4.97], [-2, 2]), // the tanks
  ...halves(0, 2).flatMap((t) => [box(t, [-1.5, 1.5], [-0.95, -0.5], [2.2, 8.2]), ...[-1, 1].map((s) => box(t, [s - 0.17, s + 0.17], [-1.9, -1.5], [2.67, 6.73], Math.atan2(1.4, 3.8)))]), // the strips on their girders
  ...halves(0.25, 2).flatMap((t) => [box(t, [-1, 1], [-0.88, 0.88], [2.9, 7.4]), ...[-1, 1].flatMap((s) => [4.4, 5.9].map((z) => box(t, [s * 1.75 - 0.95, s * 1.75 + 0.95], [-0.48, 0.48], [z - 0.48, z + 0.48])))]), // the piers and their docking arms
  ...LOW.flatMap((low, i) => [post(low - 1.5, low - 1.1, 1.3, i / 4, 8.45), post(low - 1.1, low + 0.8, 1.6, i / 4, 8.45), post(low + 0.8, low + 1.1, 1.3, i / 4, 8.45)]), // the bastions
];
const gateGuns = LOW.flatMap((low, i) => [gun(i / 4, 8.45, low + 1.05, 1, 0.6), gun(i / 4, 8.45, low - 1.45, -1, 0.6)]);

const station = (reach, solids, guns) => Object.freeze({ reach, solids: [...solids, ...guns.map((g) => g.solid)], mounts: guns.map((g) => g.mount) });
/** By navy: its `solids` and its turrets' `mounts` in the drawing's units, `reach` of them its plan's radius (most of it clear space: a unit is about 3.4 and 4.15 of the world's). */
export const STATIONS = Object.freeze({ compact: station(13.53, WHEEL, wheelGuns), hegemony: station(11.08, GATE, gateGuns) });

const _lie = new Euler();
/** `side`'s station as gen/shipplan.js sizes it, a block for each of its solids. */
export function stationDesign(side) {
  const { reach, solids, mounts } = STATIONS[side];
  const parts = solids.map(({ type, center, half, radius, turn }, i) => {
    const opts = { rot: _lie.setFromQuaternion(turn).toArray().slice(0, 3), material: i % 4 === 3 ? 'dark' : 'body' };
    return type === 'box' ? part('case', 'chamfer', half.map((v) => 2 * v), center, opts) : part('hull', 'cylinder', [2 * radius, 2 * radius, 2 * half], center, opts);
  });
  return { design: `${side} station`, reach, parts, engines: [], guns: [], solids, mounts };
}
