// Where the two guns (twoguns.js) fly beside a ship: told from the ship itself, as it is drawn and armed, however its wings
// stand, so no ship has numbers of its own here. Three places, each kept clear of all of the ship, of its engines' fire and
// of the wingman drone's station: `out`, past the wing in flight; `stream`, folded in close behind it in a boost; `joined`, the
// halves one gun over its tail, to land, to jump and in the hangar; and `arch`, how much higher they go on the way there. Forward is -z, in the world's units about the ship's middle.
import { Vector3 } from 'three';
import { DRONE_RADIUS } from '../droneplan.js';
import { ROLE_RADIUS } from '../shipplan.js';
import { arm } from './arsenal.js';
import { createKit } from './kit.js';
import { createMoves, restState } from './motion.js';
import { DRAW } from './ships.js';
import { MIDDLE } from './twoguns.js';

/** Where the wingman drone keeps its place about you (sim/world.js stepDrone): right, up and back. */
export const DRONE_STATION = Object.freeze([7, 3, 6]);

/**
 * The room a gun takes up about its middle, as boxes [x0, x1, y, z0, z1] (from its ship outward, as far up as down): its
 * barrel, its breech, and its body with the bow round it, `open` and `folded`. tests/twoguns.test.js holds them to the drawing.
 */
export const ROOM = Object.freeze({
  open: [[-0.62, -0.2, 0.2, -2.25, -1.32], [-0.62, 0.25, 0.42, -1.32, -0.6], [-0.64, 0.7, 1.25, -0.6, 1.46]],
  folded: [[-0.62, -0.2, 0.2, -2.25, -1.32], [-0.62, 0.25, 0.3, -1.32, -0.6], [-0.64, 0.56, 1.25, -0.6, 1.78]],
});
const AIR = 0.75;        // clear air between a gun and the ship: what a turn may tuck it in by, and more (sim/twoguns.js TUCK)
const CLOSE = 0.42;      // …streaming behind a boost…
const OVER = 0.3;        // …and of the joined guns over its tail
const DRONE_ROOM = DRONE_RADIUS + 0.75; // the drone eases onto its station, so it strays from it as you turn
const FIRE = 5;          // an engine's fire is kept clear of this far back
const STATES = [{}, { act: 1 }, { boost: 1, speed: 1 }, { brake: 1 }, { roll: 1, pitch: 1, yaw: 1 }, { roll: -1, pitch: -1, yaw: -1 }, { hurt: 1, breath: 1, tornR: 6, tornL: 6 }]; // every way its wings, blades, flaps and healing plates stand
const APART = 0.22;      // the ship is felt for at points this far apart

/** All of `plan`'s ship as places a hand's breadth `apart`, x taken as positive (a ship is alike on both sides), as its parts stand in each of `states`: `points` [x, y, z, …], and where its engines burn, `fires` [[x, y, z, how wide]]. */
export function shapeOf(plan, { apart = APART, states = STATES } = {}) {
  const { fitted } = plan, scale = plan.radius / ((ROLE_RADIUS[plan.design][0] + ROLE_RADIUS[plan.design][1]) / 2), k = createKit({ fine: false });
  const made = DRAW[plan.design](k, { turrets: fitted.turrets, mounts: plan.pivots ? plan.pivots.map((p) => p.at.map((v) => v / scale)) : null });
  arm(k, made, { ...fitted, secondaries: fitted.secondaries.map((s) => s && { id: s.id, charges: 1 }) });
  const geometry = k.finish(), { position, part } = geometry.attributes, moves = createMoves(k.parts), seen = new Set(), out = [];
  const v = [new Vector3(), new Vector3(), new Vector3()], p = new Vector3();
  const add = () => {
    const x = Math.abs(p.x), key = `${Math.round(x / apart)},${Math.round(p.y / apart)},${Math.round(p.z / apart)}`;
    if (!seen.has(key)) { seen.add(key); out.push(x, p.y, p.z); }
  };
  const moved = k.parts.length > 0;
  states.forEach((state, n) => {
    if (n > 0 && !moved) return;
    moves.set({ ...restState(), ...state });
    for (let i = 0; i < position.count; i += 3) {
      if (n > 0 && part.getX(i) < 0) continue; // what does not move is there already
      v.forEach((c, j) => { c.fromBufferAttribute(position, i + j); if (part.getX(i) >= 0) moves.carry(c, part.getX(i)); c.multiplyScalar(scale); });
      const [a, b, c] = v, cuts = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / apart));
      for (let r = 0; r <= cuts; r++) for (let q = 0; q <= cuts - r; q++) { p.set(0, 0, 0).addScaledVector(a, 1 - (r + q) / (cuts || 1)).addScaledVector(b, r / (cuts || 1)).addScaledVector(c, q / (cuts || 1)); add(); }
    }
  });
  const fires = k.engines.map(([x, y, z, w, h]) => [Math.abs(x) * scale, y * scale, z * scale, Math.max(w, h) * scale]);
  geometry.dispose();
  return { points: Float32Array.from(out), fires };
}

/** How far out a gun's middle must be at height `y` and `z` back for `room` to keep `air` clear of the ship's `points`. */
function clearOut(points, room, y, z, air) {
  let least = 0;
  for (let i = 0; i < points.length; i += 3) for (const [x0, , high, z0, z1] of room) {
    if (points[i] + air - x0 > least && Math.abs(points[i + 1] - y) < high + air && points[i + 2] > z + z0 - air && points[i + 2] < z + z1 + air) least = points[i] + air - x0;
  }
  return least;
}

/** The same with the drone's station kept clear too: past it, unless the gun has room this side of it. */
function pastDrone(x, room, y, z, reach = DRONE_ROOM) {
  const [dx, dy, dz] = DRONE_STATION;
  let out = x;
  for (const [x0, x1, high, z0, z1] of room) {
    const up = Math.max(0, Math.abs(dy - y) - high), along = Math.max(0, z + z0 - dz, dz - z - z1), wide = Math.sqrt(Math.max(0, reach * reach - up * up - along * along));
    if (wide > 0 && x + x1 > dx - wide) out = Math.max(out, dx + wide - x0);
  }
  return out;
}

/** The cheapest of `tries` ([y, z]) by `cost(x, y, z)`, its `x` as `outAt(y, z)`. */
function best(tries, outAt, cost) {
  let at = null, least = Infinity;
  for (const [y, z] of tries) {
    const x = outAt(y, z), c = cost(x, y, z);
    if (c < least) { least = c; at = [x, y, z]; }
  }
  return Object.freeze(at);
}
const grid = (ys, zs) => ys.flatMap((y) => zs.map((z) => [y, z])), steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** The three places for the guns about the ship whose shape is `shape`: each the middle of the right one, the left its mirror image. */
export function berthIn({ points, fires }) {
  let tail = 0, wide = 0, tip = 0;
  for (let i = 0; i < points.length; i += 3) {
    tail = Math.max(tail, points[i + 2]);
    if (points[i] > wide) { wide = points[i]; tip = points[i + 1]; }
  }
  const burning = [];
  for (const [x, y, z, r] of fires) for (let q = 0; q <= FIRE; q += 0.5) for (const side of [-1, 0, 1]) burning.push(Math.abs(x + side * r), y, z + q);
  const all = Float32Array.from([...points, ...burning]);
  // As near as they may be, level with the wing's tip or under it, a little back of the middle, where they are seen past it.
  const out = best(grid(steps(-0.6, 0.6, 6), steps(0.05 * tail, 0.55 * tail, 6)), (y, z) => pastDrone(clearOut(points, ROOM.open, y, z, AIR), ROOM.open, y, z), (x, y, z) => x + 0.6 * Math.abs(y - Math.min(0, 0.4 * tip)) + 0.3 * Math.abs(z - 0.33 * tail));
  // Close in and well back, but no nearer than `out` was far.
  const stream = best(grid(steps(-0.6, 0.6, 6), steps(out[2] + 1.8, out[2] + 3, 4)), (y, z) => Math.min(out[0], pastDrone(clearOut(all, ROOM.folded, y, z, CLOSE), ROOM.folded, y, z)), (x, y, z) => x + 0.35 * Math.abs(y - out[1]) - 0.4 * (z - out[2]));
  // Over the tail, as low as it clears it: the two as one, a ring as wide as both.
  const lies = (y, z) => {
    let up = -Infinity;
    for (let i = 0; i < points.length; i += 3) if (points[i + 2] > z - 2.25 - OVER && points[i + 2] < z + 1.46 + OVER && points[i] < MIDDLE[0] + 0.7 + OVER) up = Math.max(up, points[i + 1] + OVER + (points[i + 2] < z - 0.6 - OVER ? 0.42 : 1.25));
    return up;
  };
  const over = steps(0.35 * tail, 1.1 * tail + 1, 12).map((z) => [lies(0, z), z]).reduce((a, b) => (b[0] < a[0] - 0.01 ? b : a));
  // What stands up between the two, a wing's fins: they pass over it.
  let fins = -Infinity;
  for (let i = 0; i < points.length; i += 3) if (points[i] > 1.3 && points[i] < out[0]) fins = Math.max(fins, points[i + 1]);
  return Object.freeze({ out, stream, joined: Object.freeze([MIDDLE[0], ...over]), arch: Math.max(0, fins + 1.25 + OVER - over[0]) });
}

const known = new Map();
/** The places for `plan`'s ship, worked out once for each ship as it is armed (some 40 ms): the three, and `folded`, `out` while a Switchblade's blades are in (any other's is its `out`). */
export function berthOf(plan) {
  const key = JSON.stringify([plan.design, plan.radius, plan.fitted.primary, plan.fitted.secondaries.map((s) => s?.id), plan.fitted.turrets, plan.pivots?.map((p) => p.at)]);
  if (!known.has(key)) {
    const berth = berthIn(shapeOf(plan)), shut = plan.swept ? berthIn(shapeOf(plan, { states: STATES.filter((s) => !s.act) })) : berth;
    known.set(key, Object.freeze({ ...berth, folded: shut.out }));
  }
  return known.get(key);
}
