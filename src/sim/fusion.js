// Fusions (the creature expansion, §1): how the Bloom fields the raider roles. A fusion is a ship of a shared raider
// role (gen/sidekits.js SIDE_ROLES) its host side built (the Compact, the Hegemony or the rogues) that the Bloom has
// grown over: it flies for the Bloom, but the Bloom wakes its old guns, so they deal its host's kind (the owner's call;
// see world.js fireOf, sides.js fireKind), and only the Bloom's own bodies spit acid; part of its toughness is
// creature-class flesh, a layer over its hull that heals while it is not hit (see damage.js), its total kept and with
// no shield; and it flies its role's way, made erratic from its own stream (erratic.js). Its look is gen/fusion.js's.
import { ROLE_STATS } from './ai.js';
import { leanRole } from './sides.js';

/** The share of a fusion's toughness that is flesh; the rest is its host's hull, of its host's class. */
export const FLESH_SHARE = 0.4;
/** Its flesh heals this share of itself a second, once it has gone its regen delay unhit. */
export const FLESH_HEAL = 0.05;

/**
 * Role `role` as host side `host` builds it (see sides.js leanRole), fused: `{ class, hull, shield, flesh, fleshRate }`,
 * its hull and shield's total kept, FLESH_SHARE of it flesh and the rest hull of the host build's class, with no shield.
 */
export function fusionStats(role, host) {
  const built = leanRole(host, ROLE_STATS[role]);
  const total = built.hull + built.shield, flesh = FLESH_SHARE * total;
  return { class: built.class, hull: total - flesh, shield: 0, flesh, fleshRate: FLESH_HEAL * flesh };
}
