// The last watch's duel flown (sim/lastwatch.js), for tests/watchduel.test.js and tests/tools/watchduel.mjs: a plain pilot in any
// ship with any gun against the old guard, in his own sector. Not a test file itself.
import { Vector3 } from 'three';
import { upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { WATCH_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

/** Sector `number` of a run by `ship` with every track and item at `level`, its card the last watch's. */
export function watchSim({ number = 7, seed = 7, side = 'compact', ship = 'wayfarer', primary = 'pulse', secondary = null, level = 1 } = {}) {
  const run = { ...createRun(seed, [], ship, side, {}, 0, [], []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null, territory: fillTerritory('open', side), mix: WATCH_MIX };
  const start = startingProgress(seed), own = { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, level])), secondarySlots: 1, moduleSlots: 1 };
  return createSim({
    ...sectorOptions(run), ship: shipStats({ ...start, side, ship, fleet: { ...start.fleet, [ship]: own } }),
    loadout: mergeLoadout({ primary: { id: primary, level }, shield: { id: 'standard', level }, ...(secondary && { secondaries: [{ id: secondary, level }] }) }),
  });
}
export const guardOf = (sim) => sim.enemies.find((e) => e.plan.role === 'oldguard');

/**
 * A plain pilot's fight with him, for at most `seconds`: at half throttle, weaving, the nose on the lead point and firing
 * while on it; `round`, off to the side of his star while it stands. `{ won (seconds to beat him, or null), lands
 * (his harm a second on your hull and shield), share (all of it, as so many of your hulls and shields) }`; you do not die of it.
 */
export function watchDuel({ seconds = 150, fire = true, round = true, ...of } = {}) {
  const sim = watchSim(of), p = sim.player, d = p.dmg, f = p.flight, foe = guardOf(sim), yours = d.hullMax + d.shieldMax, aim = new Vector3(), up = new Vector3();
  const hull = d.hullMax;
  let lost = 0, i = 0;
  for (; i * DT < seconds && !sim.mission.done; i++) {
    d.hull = hull;
    const was = d.hull + d.shield, star = round && foe.guarding.open > 0.5;
    aim.copy(p.hasLead ? p.lead : foe.flight.position).sub(f.position).normalize();
    const c = controls(sim, { aimDir: aim, aimUp: upOf(f.quaternion, up), throttle: star ? 1 : 0.5, fire: fire && p.onTarget && !star });
    c.aimDir.applyAxisAngle(c.aimUp, star ? 0.9 : 0.25 * Math.sin(i * DT * 1.3));
    sim.step(DT, c);
    sim.drainEvents();
    lost += Math.max(0, was - d.hull - d.shield);
    if (!p.alive) break;
  }
  const t = i * DT;
  return { won: sim.mission.done ? t : null, lands: lost / t, share: lost / yours, alive: p.alive };
}
