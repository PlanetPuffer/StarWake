// A host's parts (a boss's, a small machine's): which ships it carries, their plans, and where each is mounted, from
// its plan and look alone. The sim pins these on as a host spawns (see the world's mountParts).
import { createRng } from '../core/rng.js';
import { planShip, planWarshipPart } from '../gen/shipplan.js';
import { planHivePart } from '../gen/hiveparts.js';
import { deepTurret } from '../gen/warships/parts.js';
import { SPACING, TRAIL_STEP } from './boss.js';

/** Who plans a part of each `variant`: the Hive-ark's own (gen/hiveparts.js), a warship's (gen/warships/parts.js). */
const VARIANTS = { hiveark: (rng, kind) => planHivePart(rng, kind), warship: planWarshipPart, deepturret: (rng, kind) => planWarshipPart(rng, kind, null, deepTurret) };

/** Whether a ship planned as `plan` hosts parts (see bossParts): it has part mounts, or a body. */
export const hostsParts = (plan) => Boolean(partMounts(plan) || plan.body);

/**
 * A plan's part mounts: a capital ship's `partMounts` (its `mounts` are its guns, drawn on its hull; see
 * gen/capitalplan.js), any other's `mounts`.
 */
const partMounts = (plan) => plan.partMounts ?? plan.mounts;

/**
 * The parts of a host planned as `hostPlan` with look `look`, in the order the sim adds them: `[{ role, plan,
 * mount }]`. First its plan's part mounts (see partMounts) (its parts of a kind share a design: its turrets, its bays, its vents; a mount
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
  const partOf = (m) => {
    const rng = createRng(lookOf(m.kind)), radius = m.size ? m.size * hostPlan.radius : null;
    const plan = VARIANTS[m.variant] ?? planShip; // a mount of a `variant` carries its host's own kind of part
    return { role: m.kind, plan: plan(rng, m.kind, radius), mount: m };
  };
  const parts = (partMounts(hostPlan) ?? []).map(partOf);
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

/**
 * A part's mount (from bossParts) with the parts it names by index (`on`, `under`, and `drives` when a number: a
 * gear's) as the ships in `ships`; a gear's `drives` that names an act stays its name.
 */
export const mountOn = (mount, ships) => ({
  ...mount,
  on: typeof mount.on === 'number' ? ships[mount.on] : null,
  under: typeof mount.under === 'number' ? ships[mount.under] : null,
  drives: typeof mount.drives === 'number' ? ships[mount.drives] : mount.drives ?? null,
});
