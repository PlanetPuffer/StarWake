// Shared set-ups for the tests of what is bought from your capital's bay (bayorders.test.js, hiring.test.js, rescue.test.js).
import assert from 'node:assert/strict';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { orderPrice } from '../src/sim/landing.js';
import { RANKS, rankPerks } from '../src/sim/ranks.js';
import { newWar } from '../src/sim/campaign.js';
import { TIER_XP } from '../src/sim/pilots.js';
import { mateOf } from '../src/sim/squadron.js';
import { DT, controls, run } from './simkit.js';
import { approach, flyIn } from './landingkit.js';
import { matesAt } from './handskit.js';
import { battleSector, launched } from './battlekit.js';

const HELD = Object.freeze({ compact: 'hegemony', hegemony: 'compact' });
const DESIGN = Object.freeze({ compact: 'meridian', hegemony: 'bastion' });

/** Your ship flying for `side` at rank `rank`. */
export function shipAt(side, rank, seed = 7) {
  const start = startingProgress(seed), points = rank > 0 ? RANKS[rank - 1].at : 0;
  return shipStats({ ...start, side, standing: points ? { ...start.standing, [side]: { points } } : start.standing });
}

/** A squadron defence with your capital, `wing` places, `mates` of your squadron (or `squad`, the pilots themselves) and `hires` to hire, you in `ship`, invincible; its waves held off while `calm`; `broken`, the parts of your capital that are, `levels` those improved. */
export function squadron({ side = 'compact', wing = 2, mates = 0, rank = 3, seed = 2, sector = 8, calm = true, hires = [], broken = [], levels = {}, own = [], squad = matesAt(side, 'regular', mates, seed), ship = shipAt(side, rank, seed) } = {}) {
  const mix = { kind: 'squadron', role: 'defence', wing, capital: DESIGN[side] };
  const run0 = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], squad, '', null, null, hires, { broken, levels, own }),
    sector, planet: false, twist: null, territory: { kind: 'yours', sides: [HELD[side]] }, mix,
  };
  const sim = createSim({ ...sectorOptions(run0), ship }); // seed 2's card brings its wing plain
  sim.invincible = true;
  if (calm) sim.phaseTimer = Infinity;
  run(sim, 3, () => controls(sim));
  sim.drainEvents();
  return sim;
}

/** A fleet battle flown past its opening, `mates` of your squadron with you, you invincible, `broken` parts of your capital so and `levels` improved. */
export function battle({ side = 'compact', mates = 0, rank = 3, number = 8, seed = 3, hires = [], repairs, broken, levels } = {}) {
  const sim = launched(battleSector({ broken, levels, side, rival: HELD[side], rank, number, seed, squadron: matesAt(side, 'regular', mates, 8), hires, repairs }));
  sim.drainEvents();
  return sim;
}

/** A pilot of `side` to hire at each of `tiers`, as a run would offer them (squadron.js hiresFor): none of matesAt's squadron. */
export function toHire(side, tiers, seed = 8) {
  const roster = newWar(seed).campaign.rosters[side];
  return tiers.map((tier, i) => mateOf({ ...roster[4 + i], xp: TIER_XP[tier] ?? 0 }, side, { ...rankPerks(9), mates: tier }, roster));
}

/** You aboard your capital. */
export function land(sim) {
  approach(sim, sim.home.cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  sim.drainEvents();
}

/** Fly on for `seconds`, enemy ships stunned (a capital's guns fire on); every event. */
export function calm(sim, seconds, events = []) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const e of sim.enemies) if (!e.mount && !e.bought) e.stun = 1;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Your capital's shields bombed down: its bays stand open to a bomb. */
export const unshield = (sim, cap) => cap.parts.filter((p) => p.role === 'emitter').forEach((p) => bombed(sim, p));
/** An enemy bomber's overwhelming shot inside `part` of your capital, and the step it lands in: its events. */
export function bombed(sim, part) {
  const source = sim.enemies.find((e) => e.alive && e.bomber && e.side !== sim.ship.side);
  sim.projectiles.spawn({ pos: part.flight.position.clone(), vel: sim.home.cap.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  return calm(sim, DT);
}
export const bought = (sim) => sim.wing.filter((w) => w.bought);
export const boughtShips = (sim) => sim.enemies.filter((e) => e.bought && e.alive);
export const typed = (events, type) => events.filter((e) => e.type === type);
export const status = (sim, id) => sim.orderStatus().orders[id];
/** Run state and saved progress with `credits` in the bank. */
export const bank = (sim, credits = 100000) => [createRun(1, [], 'wayfarer', sim.ship.side), { ...startingProgress(1), side: sim.ship.side, credits }];
/** Place an order the free way (the sim's part). */
export const send = (sim, id, way = 'with', who = null) => sim.send(id, way, orderPrice(sim, id, who), who);
