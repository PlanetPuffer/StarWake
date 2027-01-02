// Shared set-ups for the capital raid's tests (see capitalcripple.test.js and capitalfighters.test.js).
import { Quaternion, Vector3 } from 'three';
import { hullPoint } from '../src/sim/boss.js';
import { createSim } from '../src/sim/world.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { RAIDED, sectionOf } from '../src/sim/capitalraid.js';
import { DOOR_OPENING } from '../src/sim/capitaldoors.js';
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
 * free ship's from above); returns the step's events. A part's hardening under fire (src/sim/parthold.js) is taken off it
 * first: a test that breaks one by hand asks what follows, not how long it stood.
 */
export function breakPart(sim, part, damage = 1e6) {
  if (part.mount) part.dmg.staying = null;
  const up = part.mount?.up ?? new Vector3(0, 1, 0), from = part.flight.position.clone().addScaledVector(up, part.radius + 4);
  sim.projectiles.spawn({ pos: from, vel: up.clone().multiplyScalar(-400), damage, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  return sim.drainEvents();
}

/** A capital raid sector `number` in `holder`'s space (its capital: the Compact's Meridian carrier, the Hegemony's Bastion, the Bloom's Hive-ark), the player unaligned and unhurt. */
export function raidSector(seed = 3, number = 8, holder = 'compact', foes = null) {
  const sim = createSim({
    seed, environment: 'belt',
    sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, capital: RAIDED[holder], mix: SOLO, territory: { kind: 'rival', sides: [holder] }, foes },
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

/**
 * Break every part of section `s` of `cap` its steps count: what shields it, its batteries (their doors left to swing
 * open), its coolant lines and fire control, then its bays. Returns every event.
 */
export function fell(sim, cap, s) {
  const events = [], mine = (role) => cap.parts.filter((p) => p.alive && p.role === role && sectionOf(p) === s);
  for (const role of ['emitter', 'terracegun', 'coolant', 'firenode']) for (const p of mine(role)) events.push(...breakPart(sim, p));
  for (let t = 0; t < DOOR_OPENING + DT; t += DT) sim.step(DT, controls(sim));
  events.push(...sim.drainEvents());
  for (const p of mine('bay')) if (p.alive) events.push(...breakPart(sim, p));
  return events;
}

/** The part you first attack section `s` of `cap` by: an emitter, a battery or a coolant line of it. */
export const opener = (cap, s) => cap.parts.find((p) => p.alive && ['emitter', 'terracegun', 'coolant'].includes(p.role) && (p.mount.shields ?? p.mount.section) === s);

/** Ring every alarm of `cap`'s: one light hit of yours on each section. */
export const alarmed = (sim, cap) => { for (let s = 0; s < cap.plan.sections.length; s++) breakPart(sim, opener(cap, s), 1); };

/** Put the player, still, at `at` in capital `cap`'s frame. */
export function standAt(sim, cap, at) {
  hullPoint(cap, new Vector3(...at), sim.player.flight.position);
  sim.player.flight.velocity.set(0, 0, 0);
}

/** Shoot out every part of `cap`'s open finisher (its couplings, or its forge from over it): it is done for a few steps on. */
export function shootFinisher(sim, cap) {
  const parts = cap.fall.parts;
  standAt(sim, cap, parts.length > 1 ? [230, 0, 300] : [0, 140, 0]);
  for (const p of parts) {
    const up = p.mount.up.clone(), pos = p.flight.position.clone().addScaledVector(up, p.radius + 4);
    sim.projectiles.spawn({ pos, vel: up.multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  }
}
