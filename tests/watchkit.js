// The last watch's duel flown (sim/lastwatch.js), for tests/watchduel.test.js, tests/watchhard.test.js and tests/tools/watchduel.mjs: a scripted
// pilot in any ship with any gun against the old guard, in his own sector. Not a test file itself.
import { Vector3 } from 'three';
import { upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { POST } from '../src/sim/oldguard.js';
import { SHIPS, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { WATCH_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { DUEL_HANDS } from './duelkit.js';
import { shooter } from './handskit.js';
import { DT, controls } from './simkit.js';

/** Sector `number` of a run by `ship` with every track and item at `level` (its gun at `gunLevel`) and a `secondary` in each of its first racks, its card the last watch's. */
export function watchSim({ number = 7, seed = 7, side = 'compact', ship = 'wayfarer', primary = 'pulse', secondary = 'seeker', level = 1, gunLevel = level } = {}) {
  const run = { ...createRun(seed, [], ship, side, {}, 0, [], []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null, territory: fillTerritory('open', side), mix: WATCH_MIX };
  const start = startingProgress(seed), own = { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, level])), secondarySlots: SHIPS[ship].slots.secondary[0], moduleSlots: 1 };
  return createSim({
    ...sectorOptions(run), ship: shipStats({ ...start, side, ship, fleet: { ...start.fleet, [ship]: own } }),
    loadout: mergeLoadout({ primary: { id: primary, level: gunLevel }, shield: { id: 'standard', level }, secondaries: Array.from({ length: SHIPS[ship].slots.secondary[0] }, () => ({ id: secondary, level })) }),
  });
}
export const guardOf = (sim) => sim.enemies.find((e) => e.plan.role === 'oldguard');

/** What a pilot makes of his warnings: the share of slugs they break from once his rails light, and how long they take to (s); and whether they fly round his star rather than shoot at it. */
export const WATCH_HANDS = Object.freeze({
  weak: Object.freeze({ ...DUEL_HANDS.weak, breaks: 0.15, late: 0.4, round: false }),
  average: Object.freeze({ ...DUEL_HANDS.average, breaks: 0.4, late: 0.3, round: false }),
  good: Object.freeze({ ...DUEL_HANDS.good, breaks: 0.75, late: 0.2, round: true }),
});
/** They hold a break from a slug this long (s), this far round from their course (radians); and fly this far off his nose to get round his star. */
const BREAK_FOR = 0.8, BREAK_BY = 1.3, ROUND_BY = 1.1;

/** The duel with your own hull, by `hands` of WATCH_HANDS: `{ won, died, seconds, his (the share of his hull and shield left), took (your harm, by blows over 25, `big`, and `small`), yours (your hull and shield) }`. */
export function watchFight({ hands = 'average', seconds = 240, level = 3, seed = 1, ...of } = {}) {
  const h = WATCH_HANDS[hands], sim = watchSim({ ...of, level, seed }), p = sim.player, d = p.dmg, f = p.flight, foe = guardOf(sim);
  const fly = shooter(h, seed, { hunts: true }), rng = createRng(seed).fork('watch hands'), up = new Vector3(), fwd = new Vector3(), took = {};
  let breakAt = -Infinity, sign = 1, i = 0;
  for (; i * DT < seconds && !sim.mission.done && p.alive; i++) {
    const c = fly(sim), t = sim.time;
    if (t >= breakAt && t < breakAt + BREAK_FOR) Object.assign(c, { aimDir: fwd.set(0, 0, -1).applyQuaternion(f.quaternion).clone().applyAxisAngle(upOf(f.quaternion, up), sign * BREAK_BY), throttle: 1, boost: true, fire: false });
    else if (h.round && foe.guarding.open > 0.5) {
      const to = f.position.clone().sub(foe.flight.position);
      if (to.angleTo(fwd.set(0, 0, -1).applyQuaternion(foe.flight.quaternion)) < POST.round) Object.assign(c, { aimDir: to.negate().normalize().applyAxisAngle(upOf(f.quaternion, up), sign * ROUND_BY), throttle: 1, fire: false });
    }
    const was = d.hull + d.shield;
    sim.step(DT, c);
    const lost = was - d.hull - d.shield, events = sim.drainEvents();
    if (lost > 0.5) { const by = lost > 25 ? 'big' : 'small'; took[by] = (took[by] ?? 0) + lost; }
    for (const e of events) if (e.type === 'glint' && e.id === foe.id && t > breakAt + BREAK_FOR && rng.chance(h.breaks)) [breakAt, sign] = [t + h.late, rng.chance(0.5) ? 1 : -1];
  }
  return { won: sim.mission.done, died: !p.alive, seconds: i * DT, took, yours: d.hullMax + d.shieldMax, his: (foe.dmg.hull + foe.dmg.shield) / (foe.dmg.hullMax + foe.dmg.shieldMax) };
}
