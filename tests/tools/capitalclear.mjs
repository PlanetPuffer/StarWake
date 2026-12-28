// How near capital ships come to the sector's bodies: every way a sector opens with a capital (a Meridian raid, a
// Bastion raid, a fleet battle, your side's in a squadron sector), 5 environments by `seeds` seeds, placed by the real
// sim and flown on 300 s by stepCapital with the fight's heading and pace (every fourth crippled part way). Prints how
// many placed a capital's solids inside a body, inside a body's harm (a star's heat), with a body's harm within
// CAPITAL_CLEAR along their line, and, flown on, inside a body or within CAPITAL_KEEP of one's harm. See
// docs/superpowers/specs/2026-11-26-capital-ships-design.md "Clear of the bodies".
//
//   node tests/tools/capitalclear.mjs [seeds=20]
import { Vector3 } from 'three';
import { createSim } from '../../src/sim/world.js';
import { BATTLE_ARENA_RADIUS } from '../../src/gen/scene.js';
import { CAPITAL_CLEAR, lineClearance, stepCapital } from '../../src/sim/capital.js';
import { CAPITAL_KEEP, bodyClearance } from '../../src/sim/bodyclear.js';
import { fightHeading, fightPace } from '../../src/sim/capitalfight.js';
import { forwardOf } from '../../src/sim/flight.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const DT = 1 / 60, ENVIRONMENTS = ['belt', 'ringed', 'corona', 'nebula', 'wrecks'];
const seeds = Number(process.argv[2] ?? 20);
const flying = (side) => shipStats({ ...startingProgress(1), side });
const rival = (seed) => (seed % 2 ? 'hegemony' : 'compact');
const SECTORS = {
  meridianRaid: (seed, environment) => createSim({ seed, environment, sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, capital: 'meridian', mix: SOLO, territory: { kind: 'rival', sides: ['compact'] } } }),
  bastionRaid: (seed, environment) => createSim({ seed, environment, sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, capital: 'bastion', mix: SOLO, territory: { kind: 'rival', sides: ['hegemony'] } } }),
  battle: (seed, environment) => createSim({
    seed, environment, loadout: mergeLoadout({}), ship: flying(seed % 2 ? 'compact' : 'hegemony'),
    sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: rival(seed) }, territory: { kind: 'rival', sides: [rival(seed)], wing: 0 } },
  }),
  yours: (seed, environment) => {
    const side = seed % 2 ? 'compact' : 'hegemony';
    const mix = { kind: 'squadron', role: seed % 3 ? 'defence' : 'attack', wing: 3, capital: side === 'compact' ? 'meridian' : 'bastion' };
    const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: 3, planet: false, twist: null, territory: { kind: 'yours', sides: [rival(seed)] }, mix };
    return createSim({ ...sectorOptions(run0), environment, ship: flying(side) });
  },
};
const gap = (c, bodies) => bodyClearance(c.hull, c.flight.position, c.flight.quaternion, bodies);
const inBody = (c, bodies) => gap(c, bodies.map((b) => ({ ...b, harm: b.radius }))) < 0;
const out = {};
for (const [kind, make] of Object.entries(SECTORS)) {
  const n = { sims: 0, placedInBody: 0, placedInHarm: 0, lineShortOfClear: 0, courseInBody: 0, courseWithinKeep: 0 };
  for (const environment of ENVIRONMENTS) for (let seed = 1; seed <= seeds; seed++) {
    const sim = make(seed, environment);
    sim.invincible = true;
    for (let i = 0; i < 2; i++) {
      const f = sim.player.flight;
      sim.step(DT, { aimDir: forwardOf(f.quaternion, new Vector3()), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, fire: false, secondary: false, select: null });
      sim.drainEvents();
    }
    const caps = sim.capitals, bodies = sim.bodies;
    n.sims++;
    if (caps.some((c) => inBody(c, bodies))) n.placedInBody++;
    if (caps.some((c) => gap(c, bodies) < 0)) n.placedInHarm++;
    if (caps.some((c) => lineClearance(c.hull, c.flight.position, c.flight.quaternion, bodies) < CAPITAL_CLEAR)) n.lineShortOfClear++;
    let hit = false, near = false;
    const cripple = 60 + 20 * (seed % 5), v = new Vector3();
    for (const c of caps) c.arrival = 0;
    for (let t = 0; t < 300; t += 0.25) for (const c of caps) {
      if (seed % 4 === 0 && t >= cripple) c.crippled = true;
      stepCapital(c, 0.25, sim.plan.arena, fightHeading(c, caps, v), fightPace(c, caps), bodies);
      hit ||= inBody(c, bodies);
      near ||= gap(c, bodies) < CAPITAL_KEEP;
    }
    if (hit) n.courseInBody++;
    if (near) n.courseWithinKeep++;
  }
  out[kind] = n;
}
console.log(JSON.stringify(out, null, 1));
