// Shared set-ups for the capital raid's tests (see capitalcripple.test.js and capitalfighters.test.js).
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { CAPITALS } from '../src/sim/capitalraid.js';
import { SOLO } from '../src/sim/sectormix.js';
import { DT, arena, controls, openSpace, run } from './simkit.js';

export const AT = new Vector3(0, 0, -700);
export const ALONG = new Quaternion();
export const typed = (events, type) => events.filter((e) => e.type === type);
export const partsOf = (cap, role) => cap.parts.filter((p) => p.role === role);

/** An arena in open space (see simkit's openSpace) with a hostile capital of `design` (a Meridian carrier unless named) at AT carrying its parts, arrived; the player unaligned. */
export function withParts(seed = 5, design = 'meridian') {
  const sim = openSpace(arena({}, {}, seed));
  const cap = sim.warpCapital(AT, ALONG, design, { parts: true });
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  return { sim, cap };
}

/**
 * Break `part` (a part, or any ship) with one overwhelming player bolt from just off it, along its mount's normal (a
 * free ship's from above); returns the step's events.
 */
export function breakPart(sim, part, damage = 1e6) {
  const up = part.mount?.up ?? new Vector3(0, 1, 0), from = part.flight.position.clone().addScaledVector(up, part.radius + 4);
  sim.projectiles.spawn({ pos: from, vel: up.clone().multiplyScalar(-400), damage, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  return sim.drainEvents();
}

/** A capital raid sector `number` in `holder`'s space (its capital: the Compact's Meridian carrier, the Hegemony's Bastion), the player unaligned and unhurt. */
export function raidSector(seed = 3, number = 8, holder = 'compact') {
  const sim = createSim({
    seed, environment: 'belt',
    sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, capital: CAPITALS[holder], mix: SOLO, territory: { kind: 'rival', sides: [holder] } },
  });
  sim.invincible = true;
  return sim;
}

/** Step `seconds` holding the player's heading, handing `each` every event as it comes; stops early once `each` returns true. */
export function watch(sim, seconds, each = () => false) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (each(e) === true) return true;
  }
  return false;
}

/** The raid's fighters flying now. */
export const fightersOf = (sim, cap) => sim.enemies.filter((e) => e.alive && e.carrier === cap.id);
