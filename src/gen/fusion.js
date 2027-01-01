// How a ship looks that the Bloom has (the creature expansion, §1; see sim/fusion.js). A raider it has captured keeps its
// builder's hull in the Bloom's own paint, laid with shell, one part of it lost and grown again (shipkit/captured.js draws
// it). Your own ships and your wing, under the Bloom, have its flesh grown over them in lumps, each crossed by a glowing vein.
import { createRng } from '../core/rng.js';
import { BLOOM_PAINT, RAIDER_FINISH } from './palettes.js';
import { part } from './parts.js';
import { altOf } from './shipkit/raiders.js';
import { planShip } from './shipplan.js';

const ACID = BLOOM_PAINT.fire, WHOLE = Object.freeze(['none']);
const each = (compact, hegemony = compact, rogue = compact) => ({ compact, hegemony, rogue });
/** What a captured raider may have lost, by its role (and its other layout) and who built it: none that a turret stands on or that moves (captured.js lossesOf), not what it works with (a dish, a saw's guard, a shield's frame), none that costs it too many triangles; 'none': there is nothing else. */
export const LOSSES = Object.freeze({
  dart: each(['wing', 'back'], ['nose', 'back'], ['nose']),
  strafer: each(['nose', 'back'], ['nose', 'back'], ['nose']),
  grazer: each(['nose', 'back'], ['back'], ['nose', 'back']),
  rammer: each(['back'], ['nose', 'back'], ['nose']),
  sniper: each(['wing', 'back'], ['wing', 'back'], ['wing']),
  minelayer: each(['nose'], WHOLE, WHOLE),
  courier: each(['nose'], ['nose', 'back'], ['nose']),
  frigate: each(['nose', 'back'], ['nose', 'back'], ['nose']),
  shielder: each(['back'], ['back'], WHOLE),
  gunboat: each(['back'], ['back'], WHOLE),
  'gunboat other': each(['nose']),
  warden: each(['nose']),
  pulsedrone: each(['back'], ['back'], WHOLE),
  scavenger: each(['nose'], ['nose', 'back'], ['nose']),
  buzzsaw: each(['back'], WHOLE, WHOLE),
  'buzzsaw other': each(['back'], ['back'], WHOLE),
  aegis: { compact: ['wing', 'back'] },
  tether: { hegemony: ['back'] },
  reaver: { rogue: ['wing', 'back'] },
});
/** What `role`'s ship by `side` may have lost, in its other layout if `alt`; null for one that cannot be captured. */
export const lossesFor = (role, side, alt = false) => LOSSES[alt ? `${role} other` : role]?.[side] ?? null;

/** A captured ship's paint: all its light is acid. Its old bone (`primer`, `iron`, `mark`: captured.js OLD) is a little duller than the shell grown on it. */
export const CAPTURED_PALETTE = Object.freeze({
  ...BLOOM_PAINT, ...RAIDER_FINISH, body: 0xd6caa6, patch: 0xe4dabb, accent: 0x6b2c50, metal: 0x8c867c, dark: 0x4e3452, glass: 0x1b1220, soot: 0x0c080e, primer: 0xb5ab92, iron: 0x978c75, mark: 0x5c2a4a, bar: 0x5c2a4a, heat: 0x4e3452, fibre: 0x4e3452, keen: 0xe0d8c2,
  vein: ACID, fire: 0xb4f04a, lamp: ACID, glow: ACID, engine: ACID,
});

/** `plan` and `palette` of a ship of look seed `look`, once the Bloom has it: a raider's build (sidekits.js planSideShip) captured, any other (one of your wing's) overgrown in its own paint. */
export function capture(plan, palette, look) {
  const lost = lossesFor(plan.role, plan.design?.split('-')[0], altOf(plan.role, plan));
  if (!lost) return { plan: overgrow(plan, createRng(look).fork('overgrowth')), palette };
  return { plan: { ...plan, captured: createRng(look).fork('captured').pick(lost) }, palette: { ...CAPTURED_PALETTE } };
}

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
