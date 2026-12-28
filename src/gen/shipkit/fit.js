// What a ship drawn from the kit (ships.js) is fitted with, as its plan records it (gen/shipplan.js finishPlan), so a
// view can arm its hull from the plan alone: the dock's, your own in flight, a wingman's and a rival's.
import { PRIMARIES, SECONDARIES } from './arsenal.js';
import { MODULES, SHIELDS } from '../hardware.js';

/** The designs drawn from the kit: every ship you can fly, and the Starwake. */
export const KIT_DESIGNS = Object.freeze(['wayfarer', 'ironclad', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock', 'shepherd', 'grafter', 'switchblade', 'starwake']);

const known = (table, id) => (Object.hasOwn(table, id) ? id : null);

/** `loadout` (armed, or null for the stock guns alone) as `{ primary, secondaries, shield, modules, turrets }`: ids, a secondary with its level, one entry an open slot; what is not known is left out, as hardware.js leaves it. */
export function fittedOf(loadout) {
  const slots = (list, n) => Array.from({ length: n ?? 0 }, (_, k) => list?.[k] ?? null);
  return {
    primary: known(PRIMARIES, loadout?.primary?.id) ?? 'pulse',
    secondaries: slots(loadout?.secondaries, loadout?.secondarySlots).map((s) => (known(SECONDARIES, s?.id) ? { id: s.id, level: s.level ?? 1 } : null)),
    shield: known(SHIELDS, loadout?.shield?.id),
    modules: slots(loadout?.modules, loadout?.moduleSlots).map((m) => known(MODULES, m?.id)),
    turrets: loadout?.turrets?.count ?? 2,
  };
}
