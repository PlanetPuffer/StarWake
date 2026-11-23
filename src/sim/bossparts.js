// A boss's parts: which ships it carries, their plans, and where each is mounted, from its plan and look alone. The
// sim pins these on when a boss arrives; the dock places them at rest to show a boss whole.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { planShip } from '../gen/shipplan.js';
import { SPACING, TRAIL_STEP, createMount, createTrail, pin } from './boss.js';

/**
 * The parts of a boss planned as `hostPlan` with look `look`, in the order the sim adds them: `[{ role, plan,
 * mount }]`. First its plan's mounts (its parts of a kind share a design: its turrets, its bays, its vents), then a
 * leviathan's body: its segments one after another down its trail, each SPACING of its own share of the head's radius
 * behind the one before (`mount: { kind: 'coil', dist }`), and a node on the back of each of its plan's `nodes`
 * (`mount.on` is the index of its segment in this list).
 */
export function bossParts(hostPlan, look) {
  const looks = createRng(look).fork('parts');
  const mounts = hostPlan.mounts ?? [];
  const kindLook = {};
  for (const m of mounts) kindLook[m.kind] ??= looks.int(0, 0xffffffff);
  const parts = mounts.map((m) => ({ role: m.kind, plan: planShip(createRng(kindLook[m.kind]), m.kind), mount: m }));
  if (!hostPlan.body) return parts;
  const coilLook = looks.int(0, 0xffffffff), nodeLook = looks.int(0, 0xffffffff);
  const first = parts.length;
  let dist = 0;
  for (const { size } of hostPlan.body) {
    dist += SPACING * size * hostPlan.radius;
    parts.push({ role: 'coil', plan: planShip(createRng(coilLook), 'coil', size * hostPlan.radius), mount: { kind: 'coil', dist } });
  }
  for (const i of hostPlan.nodes) {
    const seg = parts[first + i];
    parts.push({ role: 'node', plan: planShip(createRng(nodeLook), 'node'), mount: { kind: 'node', on: first + i, pos: [0, seg.plan.radius * 0.8, 0], normal: [0, 1, 0] } });
  }
  return parts;
}

/** How long a trail `parts` (bossParts) need behind their host: past the last segment, or 0 with no body. */
export function trailLength(parts) {
  const last = parts.findLast((p) => p.mount.kind === 'coil');
  return last ? last.mount.dist + TRAIL_STEP : 0;
}

/**
 * Where each of `parts` (bossParts of `hostPlan`) sits on a host at rest at the origin, unturned, its body laid
 * straight behind: `[{ position, quaternion }]` as arrays. The sim's own seating (pin) places them.
 */
export function partPoses(hostPlan, parts) {
  const rest = () => ({ position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() });
  const host = { flight: rest() };
  host.trail = createTrail(host.flight, trailLength(parts));
  const seated = [];
  for (const p of parts) {
    const ship = { radius: p.plan.radius, flight: rest(), ai: {} };
    ship.mount = createMount(host, typeof p.mount.on === 'number' ? { ...p.mount, on: seated[p.mount.on] } : p.mount);
    pin(ship);
    seated.push(ship);
  }
  return seated.map((s) => ({ position: s.flight.position.toArray(), quaternion: s.flight.quaternion.toArray() }));
}
