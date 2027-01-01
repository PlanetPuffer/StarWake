// A boss-less sector of a navy's, flown to its end by one scripted pilot (destroyerduel.js PILOTS), as it is or without its destroyers (src/sim/destroyerwaves.js): what it costs, wave by wave.
// For tests/destroyersectorfights.test.js and tests/tools/destroyersectors.mjs.
import { Vector3 } from 'three';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { createSim } from '../src/sim/world.js';
import { groupCost } from './curvekit.js';
import { PILOTS } from './destroyerduel.js';
import { shooter } from './handskit.js';
import { DT, controls } from './simkit.js';

const DEEP = 1e5; // the hull they fly with, so that one who would have died flies on and the waves after can be compared
const ITS_TRACKS = ['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'];

/** Sector `number` of `navy`'s space from `seed`, for a Wayfarer of `hands`' level with `gun`; `destroyers`: with them. */
export function sectorSim({ navy, number, seed, destroyers, hands = 'average', gun = 'pulse' }) {
  const level = PILOTS[hands].level, item = (id) => ({ id, level }), start = startingProgress(seed), side = navy === 'hegemony' ? 'compact' : 'hegemony';
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, wayfarer: { secondarySlots: 1, moduleSlots: 1, tracks: Object.fromEntries(ITS_TRACKS.map((t) => [t, level])) } } }, 'wayfarer');
  const { sector, ...rest } = sectorOptions({ ...createRun(seed, [], 'wayfarer', side, {}, 0), sector: number, boss: null, planet: false, twist: null, territory: { kind: 'rival', sides: [navy] } });
  return createSim({ ...rest, sector: { ...sector, destroyers }, ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}
/** The waves of it a destroyer comes in. */
export const wavesWithIt = (sim) => sim.waves.flatMap((groups, w) => (groups.some((g) => isDestroyer(g.role)) ? [w] : []));
/** What curvekit.js takes the waves a destroyer comes in for, in the sectors of `seeds`: with it, over the same waves without, `{ work, threat, room }`. */
export function modelCost({ navy, number, seeds }) {
  const all = [true, false].map(() => ({ work: 0, threat: 0, room: 0 }));
  for (const seed of seeds) {
    const both = [true, false].map((destroyers) => sectorSim({ navy, number, seed, destroyers }));
    for (const w of wavesWithIt(both[0])) both.forEach((sim, i) => {
      for (const g of sim.waves[w]) {
        const c = groupCost(g, 'energy');
        all[i].work += c.soak;
        all[i].threat += c.threat;
        all[i].room += c.slots;
      }
    });
  }
  return Object.fromEntries(Object.keys(all[0]).map((k) => [k, all[0][k] / all[1][k]]));
}

const VAIN = 8, OFF = 4; // seconds without a mark made on the destroyer it flies at before it flies straight off for so long and comes at it anew
/**
 * The hand of destroyerduel.js, which makes passes at a destroyer, as its hull was set by (20 to 40 s); at anything else it does what gets a sector done: it runs the last ones down and
 * does not stay on one it cannot hit. (That second hand would hold still behind a destroyer, its nose on it all the while, and have it down in 11 s; the first can come to circle one that
 * lies still, 40 off its middle and never at a shot, for good.)
 */
function flier(hands, seed) {
  const passes = shooter(PILOTS[hands], seed, { hunts: true }), runs = shooter(PILOTS[hands], seed, { hunts: true, tires: true }), far = (e, p) => e.flight.position.distanceToSquared(p);
  let least = Infinity, since = 0, on = null;
  return (sim) => {
    const p = sim.player.flight.position, near = sim.enemies.filter((e) => e.alive && !e.mount).sort((a, b) => far(a, p) - far(b, p))[0];
    if (!near || !isDestroyer(near.role)) return runs(sim);
    const left = near.dmg.hull;
    if (near !== on || left < least) [on, least, since] = [near, left, sim.time];
    const vain = sim.time - since - VAIN;
    if (vain > OFF) since = sim.time;
    return vain > 0 ? controls(sim, { throttle: 1, aimDir: _away.copy(p).sub(near.flight.position).normalize().clone() }) : passes(sim);
  };
}

const _away = new Vector3();
/** One who sits off: flies away from whatever is nearest, and shoots at nobody. */
const sitsOff = () => (sim) => {
  const p = sim.player.flight.position, near = sim.enemies.filter((e) => e.alive && !e.mount).sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0];
  return controls(sim, near && near.flight.position.distanceTo(p) < 700 ? { throttle: 1, aimDir: _away.copy(p).sub(near.flight.position).normalize().clone() } : { throttle: 0.5 });
};

/**
 * One sector flown for at most `limit` seconds: `{ cleared, t, died (whether its own hull would have run out), waves: [{ time, harm }], up (seconds its destroyers stood, each), stands (one still did at the end) }`. `idle`: by one who sits off.
 */
export function flySector({ limit = 900, idle = false, hands = 'average', until = Infinity, ...of }) {
  const sim = sectorSim({ hands, ...of }), me = sim.player, fly = idle ? sitsOff() : flier(hands, of.seed);
  const waves = sim.waves.map(() => ({ time: 0, harm: 0 })), stood = new Map();
  let own = me.dmg.hullMax, t = 0, died = false;
  me.dmg.hull = me.dmg.hullMax = DEEP;
  for (; t < limit && !sim.cleared && sim.waveIndex <= until; t += DT) {
    const was = me.dmg.hull + me.dmg.shield, hull = me.dmg.hull, w = Math.max(0, sim.waveIndex);
    sim.step(DT, fly(sim));
    own -= Math.max(0, hull - me.dmg.hull);
    died ||= own <= 0;
    waves[w].time += DT;
    waves[w].harm += Math.max(0, was - me.dmg.hull - me.dmg.shield);
    me.dmg.hull = DEEP;
    for (const e of sim.enemies) if (e.alive && isDestroyer(e.role)) stood.set(e.id, (stood.get(e.id) ?? 0) + DT);
    sim.drainEvents();
  }
  return { cleared: Boolean(sim.cleared), t, died, waves, up: [...stood.values()], stands: sim.enemies.some((e) => e.alive && isDestroyer(e.role)) };
}
