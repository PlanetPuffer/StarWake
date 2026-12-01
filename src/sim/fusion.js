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

/**
 * Damage state `d` (see damage.js) grown over as a fusion's is built (see fusionStats), in place: a ship a rider has held
 * for good (see the world's ride). Its hull and shield's total is kept, FLESH_SHARE of it flesh healing at FLESH_HEAL
 * and the rest hull, with no shield; each layer holds the share of itself the ship's toughness had left.
 */
export function fuse(d) {
  const total = d.hullMax + d.shieldMax, left = (d.hull + d.shield) / total;
  d.fleshMax = FLESH_SHARE * total;
  d.fleshRate = FLESH_HEAL * d.fleshMax;
  d.hullMax = total - d.fleshMax;
  d.shield = d.shieldMax = 0;
  d.flesh = left * d.fleshMax;
  d.hull = left * d.hullMax;
}
