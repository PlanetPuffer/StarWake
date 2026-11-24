// A boss's parts: which ships it carries, their plans, and where each is mounted, from its plan and look alone. The
// sim pins these on when a boss arrives; the dock places them at rest to show a boss whole.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { planShip } from '../gen/shipplan.js';
import { SPACING, TRAIL_STEP, createMount, createTrail, pin } from './boss.js';

/**
 * The parts of a boss planned as `hostPlan` with look `look`, in the order the sim adds them: `[{ role, plan,
 * mount }]`. First its plan's mounts (its parts of a kind share a design: its turrets, its bays, its vents; a mount
 * with a `size` is planned at that share of the host's radius: a ringfort's rings), then the mounts of those parts'
 * own plans, each riding its part (`mount.on` is the index of that part: a ringfort's turrets on its rings), then a
 * leviathan's body: its segments one after another down its trail, each SPACING of its own share of the head's radius
 * behind the one before (`mount: { kind: 'coil', dist }`), and a node on the back of each of its plan's `nodes`
 * (`mount.on` is the index of its segment in this list). An ovarch's gland names the plate it lies `under` by its index
 * here too.
 */
export function bossParts(hostPlan, look) {
  const looks = createRng(look).fork('parts');
  const kindLook = {};
  const lookOf = (kind) => (kindLook[kind] ??= looks.int(0, 0xffffffff)); // drawn as each kind first comes
  const partOf = (m) => ({ role: m.kind, plan: planShip(createRng(lookOf(m.kind)), m.kind, m.size ? m.size * hostPlan.radius : null), mount: m });
  const parts = (hostPlan.mounts ?? []).map(partOf);
  for (let i = 0, n = parts.length; i < n; i++) for (const m of parts[i].plan.mounts ?? []) parts.push(partOf({ ...m, on: i }));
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

/** A part's mount (from bossParts) with the parts it names by index (`on`, `under`) as the ships in `ships`. */
export const mountOn = (mount, ships) => ({
  ...mount,
  on: typeof mount.on === 'number' ? ships[mount.on] : null,
  under: typeof mount.under === 'number' ? ships[mount.under] : null,
});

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
    ship.mount = createMount(host, mountOn(p.mount, seated));
    pin(ship);
    seated.push(ship);
  }
  return seated.map((s) => ({ position: s.flight.position.toArray(), quaternion: s.flight.quaternion.toArray() }));
}
