// How big an attacker's vehicle (src/gen/shipkit/vehicles.js) is on the ground, as it is drawn driving, for the tests that drive them.
import { Vector3 } from 'three';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRIVEN, createMoves, restState } from '../src/gen/shipkit/motion.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { SMALLER } from '../src/sim/smallforce.js';

const outlines = new Map(), LOW = 3.2; // units up: a wall, a house or another's hull meets it under this; its turret turns over them
const turn = ([ax, az], [bx, bz], [cx, cz]) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
/** The outline on the ground, [x, z] round it, of what is drawn of vehicle `id` below its deck, folded to drive; its shoulders `tuck` of the way in. */
export function outlineOf(id, tuck = 0) {
  const key = `${id} ${tuck}`;
  if (!outlines.has(key)) {
    const k = createKit(), at = [], p = new Vector3();
    ATTACKERS[id].draw(k);
    const moves = createMoves(k.parts), { position, part } = k.finish({ shade: false }).attributes;
    moves.set({ ...restState(), ...DRIVEN(), tuck });
    for (let i = 0; i < position.count; i++) if (moves.carry(p.fromBufferAttribute(position, i), part.getX(i)).y < LOW) at.push([p.x, p.z]);
    at.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const side = (list) => list.reduce((out, q) => { while (out.length > 1 && turn(out.at(-2), out.at(-1), q) <= 0) out.pop(); out.push(q); return out; }, []).slice(0, -1);
    outlines.set(key, [...side(at), ...side(at.toReversed())]);
  }
  return outlines.get(key);
}
/** That of vehicle `v` (sim/vehicles.js) where it stands, drawn `size` times Cairn's; */
export function plotSized(v, size) {
  const { x, z } = v.ship.flight.position, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return outlineOf(v.ship.plan.design, v.walker ? 0 : v.ship.ai.tuck).map(([u, w]) => [x + size * (u * c + w * s), z + size * (w * c - u * s)]);
}
/** …and at Cairn's size. */
export const plotOf = (v) => plotSized(v, SMALLER);
/** How deep two convex plots on the ground reach into each other, 0 if they do not touch. */
export function overlap(a, b) {
  let least = Infinity;
  for (const plot of [a, b]) for (let i = 0; i < plot.length && least > 0; i++) {
    const [p, q] = [plot[i], plot[(i + 1) % plot.length]], long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[1] - p[1]) / long, z = (p[0] - q[0]) / long, along = (list) => list.map(([u, w]) => u * x + w * z), [m, n] = [along(a), along(b)];
    least = Math.min(least, Math.max(...m) - Math.min(...n), Math.max(...n) - Math.min(...m));
  }
  return Math.max(0, least);
}
