// What a navy's capital ship is fitted with, from the places its shape gives in the ship kit's units (bastionhull.js,
// talonhull.js), as its plan holds it in the world's: its guns' mounts and their solids, and its bays.
import { Vector3 } from 'three';
import { BAY, PD_SIZE, basis, box } from '../capitalkit.js';
import { UNIT } from './loft.js';
import { batteryFit } from './works.js';

export const world = (p) => p.map((v) => Math.round(v * UNIT * 1e6) / 1e6);
export const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };

/** The way a gun with its top along `up` rests, `round` from the bow. */
const restOf = (up, round) => {
  const y = new Vector3(...up);
  return new Vector3(0, 0, -1).addScaledVector(y, y.z).normalize().applyAxisAngle(y, round).toArray().map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
};
export const mount = (name, kind, { at, up, rest = 0 }, size, more = {}) => { const u = unit(up); return { name, kind, pos: world(at), up: u, aim: restOf(u, rest), size, ...more }; };
/** Main battery `g` (bastionhull.js GUNS), and small gun `p`, the `i`th. */
export const mainMount = (g) => mount(g.name, 'main', g, UNIT * batteryFit(g.unit).house, { unit: UNIT * g.unit, foot: g.foot, spare: g.spare });
export const pointMount = (p, i) => mount(`pd-${i + 1}`, 'pd', p, PD_SIZE);
/** The hangar bays at `zs` along both flanks, their mouths `mouth` out and `y` up. */
export const baysOf = ({ zs, y, mouth }) => zs.flatMap((z) => [1, -1].map((s) => ({ center: [s * (UNIT * mouth - BAY.deep / 2), UNIT * y, UNIT * z], half: [BAY.deep / 2, BAY.tall / 2, BAY.long / 2], open: [s, 0, 0] })));

export const cyl = (part, center, radius, half, turn, more) => ({ type: 'cylinder', part, center, radius, half, turn, ...more });
/** A main battery's solids: its barbette, its house over it (`spare` wider than it is drawn round, for its corners) and its barrels along the way it rests. */
export function gunSolids(m) {
  const { rise, long, ring, house, top, aside } = batteryFit(m.unit), along = basis(m.up, m.aim), at = (h, out = 0) => m.pos.map((p, i) => p + m.up[i] * h + m.aim[i] * out), own = { mount: m.name };
  return [
    cyl('barbette', at((-m.foot * m.unit) / 2), ring, (m.foot * m.unit) / 2, basis(m.aim, m.up), {}),
    cyl('turret', at(top / 2), house + (m.spare ?? 0), top / 2, basis(m.aim, m.up), own),
    { ...box('barrels', at(rise, long / 2), [aside + 0.3 * m.unit, 0.3 * m.unit, long / 2], along), ...own, aside },
  ];
}
