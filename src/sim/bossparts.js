// A host's parts (a boss's, a small machine's): which ships it carries, their plans, and where each is mounted, from
// its plan and look alone. The sim pins these on as a host spawns (see the world's mountParts).
import { createRng } from '../core/rng.js';
import { planShip, planWarshipPart } from '../gen/shipplan.js';
import { planHivePart } from '../gen/hiveparts.js';
import { PARTS as GATE_PARTS, gatePart } from '../gen/warships/gate/body.js';
import { rayPart } from '../gen/warships/devilfish.js';
import { deepTurret, gunHouse, mirrorFace } from '../gen/warships/parts.js';

/** A warship's part planned by a design of its own (gen/warships/parts.js) in place of its kind's. */
const drawnAs = (design) => (rng, kind, radius) => planWarshipPart(rng, kind, radius, design);
/** Who plans a part of each `variant`: the Hive-ark's own (gen/hiveparts.js), a warship's (gen/warships/parts.js). */
const VARIANTS = { hiveark: (rng, kind) => planHivePart(rng, kind), warship: planWarshipPart, deepturret: drawnAs(deepTurret), gunhouse: drawnAs(gunHouse), leftmirror: drawnAs(mirrorFace(-1)), rayhornleft: drawnAs(rayPart('rayhorn', -1)), raywingleft: drawnAs(rayPart('raywing', -1)), ...Object.fromEntries(GATE_PARTS.map(({ n }) => [`gate${n}`, drawnAs(gatePart(n))])) };

/** Whether a ship planned as `plan` hosts parts (see bossParts): it has part mounts. */
export const hostsParts = (plan) => Boolean(partMounts(plan));

/**
 * A plan's part mounts: a capital ship's `partMounts` (its `mounts` are its guns, drawn on its hull; see
 * gen/capitalplan.js), any other's `mounts`.
 */
const partMounts = (plan) => plan.partMounts ?? plan.mounts;

/**
 * The parts of a host planned as `hostPlan` with look `look`, in the order the sim adds them: `[{ role, plan,
 * mount }]`. First its plan's part mounts (see partMounts) (its parts of a kind share a design: its turrets, its bays, its vents; a mount
 * with a `size` is planned at that share of the host's radius: an Ironmaw's saws). An ovarch's gland names the plate it lies `under` by its index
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
  return (partMounts(hostPlan) ?? []).map(partOf);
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
