// What throws a shadow on a planet's ground (groundshade.js) and is no part of the land: your ship, the ground targets, a
// convoy's vehicles and a great walker. What stands still is drawn into the land's own picture till it falls; what moves is laid as thick lines.
import { Vector3 } from 'three';
import { forwardOf } from '../sim/flight.js';

const STIRS = 0.5;  // a target that has moved this far since it was drawn into the land's picture is one that drives
const LONG = 0.62, WIDE = 0.42; // a vehicle's half length and half width as a shadow, by its radius
const LIMB = 6, BODY = 0.72;    // a walker's leg's half width, and its body's by its girth

const _f = new Vector3();

/** The shadow lines of the great walker `it` (sim/walkerfight.js): its body between its hips, and each leg's thigh and shin. */
export function walkerLines({ gait, plan }) {
  const { legs } = gait, n = legs.length, between = (a, b) => [0, 1, 2].map((k) => (a.hip[k] + b.hip[k]) / 2);
  return [[...between(legs[0], legs[1]), ...between(legs[n - 2], legs[n - 1]), plan.girth * BODY], ...legs.flatMap((l) => [[...l.hip, ...l.knee, LIMB], [...l.knee, ...l.foot, LIMB]])];
}

/** The casters of `sim` on `shade`, `meshOf(ship)` its mesh as drawn, `standing` the meshes of what is built there, whose
 * shape is another once some of it falls: `sync(quality)` each frame, once the ships are placed. */
export function createShadowCasters(sim, shade, meshOf, standing = []) {
  const cast = new Map(); // by ship, where it stood as it was drawn in and what takes it out; `lift` null: it drives
  const built = standing.map((mesh) => ({ mesh, shape: null, lift: null }));
  return {
    sync(quality) {
      if (quality === 'low') return;
      for (const b of built) if (b.mesh.geometry !== b.shape) { b.lift?.(); b.shape = b.mesh.geometry; b.lift = shade.cast(b.mesh); }
      const lines = sim.walker ? walkerLines(sim.walker) : [];
      for (const [e, { lift }] of cast) if (!e.alive) { lift?.(); cast.delete(e); }
      for (const e of sim.enemies) {
        if (!e.grounded || !e.alive || e.hidden) continue;
        const { position: p, quaternion: q } = e.flight, known = cast.get(e);
        if (!known) { const mesh = meshOf(e); if (mesh) cast.set(e, { x: p.x, z: p.z, lift: shade.cast(mesh) }); continue; }
        if (known.lift && Math.hypot(p.x - known.x, p.z - known.z) > STIRS) { known.lift(); known.lift = null; }
        if (known.lift) continue;
        const long = e.plan.radius * LONG;
        forwardOf(q, _f);
        lines.push([p.x - _f.x * long, p.y - _f.y * long, p.z - _f.z * long, p.x + _f.x * long, p.y + _f.y * long, p.z + _f.z * long, e.plan.radius * WIDE]);
      }
      shade.lines(lines);
      const mesh = meshOf(sim.player);
      shade.ship(mesh, mesh?.position ?? sim.player.flight.position, mesh?.quaternion ?? sim.player.flight.quaternion, sim.player.alive && mesh?.visible !== false);
    },
  };
}
