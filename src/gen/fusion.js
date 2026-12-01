// A fusion's look (the creature expansion, §1; see sim/fusion.js): its host side's build of its role, every part kept so
// the host is still recognisable, with the Bloom's flesh grown over part of it in lumps, each lump crossed by a glowing
// vein (the skimmer's aqua, render/ships.js VEIN_COLOR).
import { part } from './parts.js';
import { planShip } from './shipplan.js';

/** How many of the hull's parts flesh grows over (fewer on a ship with fewer). */
export const GROWTHS = Object.freeze([3, 5]);
/** A lump's size as a share of the part it grows on, and never more than this share of the ship's radius. */
const LUMP = Object.freeze([0.45, 0.7]);
const LUMP_MAX = 0.4;
/** The parts flesh grows on: the painted hull, not its guns, glass or lights. */
const GROWS_ON = new Set(['body', 'accent', 'patch', 'scrap']);

/** Plan `plan` (a host side's build: see sidekits.js planSideShip) overgrown, its lumps drawn from `rng`. */
export function overgrow(plan, rng) {
  const hull = plan.parts.filter((p) => GROWS_ON.has(p.material) && p.shape !== 'plate');
  const grown = [];
  for (let n = Math.min(rng.int(...GROWTHS), hull.length); n > 0; n--) {
    const on = hull.splice(rng.int(0, hull.length - 1), 1)[0];
    const r = Math.min(Math.max(...on.size) * rng.range(...LUMP), plan.radius * LUMP_MAX) / 2;
    // On the part's outer face, pulled in so the lump never stands off the ship.
    const pos = on.pos.map((v, i) => v + (i === 1 ? on.size[1] / 2 : 0));
    const out = Math.hypot(...pos) + r;
    const k = out > plan.radius ? (plan.radius - r) / Math.hypot(...pos) : 1;
    const at = pos.map((v) => v * Math.max(0, k));
    const o = { mirror: on.mirror };
    grown.push(part('flesh', 'sphere', [r * 2, r * 1.2, r * 2.2], at, { ...o, material: 'flesh' }));
    grown.push(part('vein', 'box', [r * 0.12, r * 0.1, r * 2.3], [at[0], at[1] + r * 0.55, at[2]], { ...o, rot: [0, rng.range(-0.6, 0.6), 0], material: 'vein' }));
  }
  return { ...plan, parts: [...plan.parts, ...grown] };
}

/**
 * The Bloom's growth on a wreck it has claimed (the creature expansion, §1: the world's husk), `radius` across, from
 * `rng`: its one design (see shipplan.js growthDesign), sized to the wreck.
 */
export const growthPlan = (rng, radius) => planShip(rng, 'husk', radius);
