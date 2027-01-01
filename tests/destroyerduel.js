// One destroyer, or one ship of any other `role`, alone in open space against one scripted pilot (handskit.js) in a Wayfarer of their gear's level: how long it lasts from the first hit,
// and what comes off it before its end. For tests/destroyerlasts.test.js and tests/tools/destroyerduel.mjs.
import { Vector3 } from 'three';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { CRUISER_PLANS } from '../src/gen/cruiserplan.js';
import { targetable } from '../src/sim/ai.js';
import { TOUGH } from '../src/sim/cruiserwave.js';
import { difficulty } from '../src/sim/run.js';
import { shipsOf, soak } from './curvekit.js';
import { HANDS, shooter } from './handskit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

export const PILOTS = { weak: { ...HANDS.average, level: 1, wander: 2, lag: 0.16, reach: 500 }, ...HANDS };
const START = 350; // how far off it begins, unless told
const HELD = 2;    // seconds a second weapon's trigger is held at a time
/** Navy's cruiser `design`, jumped in and here, and you `way` short of its middle as the fight begins. */
function cruiserBy(sim, design, way) {
  const c = sim.callCruiser(design, new Vector3(0, 0, -1)), me = sim.player;
  for (let i = 0; i < 20 / DT && !c.vital.every(targetable); i++) sim.step(DT, controls(sim));
  me.flight.position.copy(c.flight.position).sub(way);
  return c;
}
/** One fight: `gun` alone, or the `second` alone. `drones`: they shoot at whatever is nearest, its drones too, not at it alone. `hull` and `shield`: its own times these.
 * `role`: another ship than its destroyer, built for that navy, or its cruiser (its `vital` parts are what they go for). `hunts`: the hand runs it down and brakes for it (handskit.js). `t`: the whole fight's seconds. */
export function duel({ navy, role = `destroyer${navy}`, hunts = false, start = START, hands = 'average', gun = 'pulse', second = null, seed = 1, sector = 8, drones = false, hull = 1, shield = 1, limit = 240 }) {
  const level = PILOTS[hands].level, item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  const ship = shipStats({ ...startingProgress(seed), ship: 'wayfarer', fleet: { wayfarer: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, 'wayfarer');
  const sim = openSpace(arena(mergeLoadout({ primary: item(gun), secondaries: [item(second ?? 'seeker')], shield: item('standard'), modules: [] }), {}, seed, { ship })), me = sim.player;
  sim.invincible = false;
  sim.difficulty = { ...sim.difficulty, ...difficulty(sector) };
  sim.waveIndex = 0;
  for (const e of sim.enemies) e.alive = false; // the opening wave is no part of this
  const a = seed * 2.4, way = new Vector3(Math.sin(a) * start, 40, Math.cos(a) * start), cruiser = Object.hasOwn(CRUISER_PLANS, role);
  const foe = cruiser ? cruiserBy(sim, role, way) : sim.spawnEnemy(role, me.flight.position.clone().add(way), undefined, seed, { side: navy });
  foe.dmg.hull = foe.dmg.hullMax *= hull;
  foe.dmg.shield = foe.dmg.shieldMax *= shield;
  const its = cruiser ? (e) => foe.vital.includes(e) : (e) => e === foe, fly = shooter(PILOTS[hands], seed, { hunts, tires: hunts, ...(!drones && { takes: its }) }), off = [];
  let first = null, lost = 0, t = 0;
  for (; t < limit && foe.alive; t += DT) {
    const c = fly(sim), was = me.dmg.hull + me.dmg.shield;
    if (second) [c.fire, c.secondary] = [false, t % HELD > DT]; // held, and let go for a step: most fire as the trigger comes up, or once a press
    else c.secondary = false;
    sim.step(DT, c);
    lost += Math.max(0, was - me.dmg.hull - me.dmg.shield);
    me.dmg.hull = me.dmg.hullMax; // never lost: how long it takes is asked
    for (const e of sim.drainEvents()) {
      if (e.type === 'hit' && (e.targetId === foe.id || foe.vital?.some((v) => v.id === e.targetId))) first ??= t;
      if (e.type === 'pieceOff' && e.id === foe.id) off.push(e.does);
    }
  }
  return { took: t - (first ?? 0), down: !foe.alive, off, lost, t };
}

/** The ships curvekit.js's work is held right for, a navy's destroyer's measured against them (its DESTROYER_WORK). */
const KNOWN = { hegemony: ['gunboat', 'frigate', 'bombard'], compact: ['gunboat', 'frigate', 'vigil'] };
/** `navy`'s destroyer's work for what it says it is: `takes`, a whole fight's seconds (its misses before the first hit too) for 100 of soak, of each known ship and it, and `factor`, its over the mean of theirs. */
export function workOf(navy, seeds, { hands = 'average', hunts = false, start } = {}) {
  const takes = Object.fromEntries([...KNOWN[navy], `destroyer${navy}`].map((role) => {
    const t = seeds.reduce((a, seed) => {
      const fight = duel({ navy, role, hands, hunts, start, seed });
      if (!fight.down) throw new Error(`${role} still stands after ${fight.t.toFixed(0)} s (seed ${seed}): its time is not known`);
      return a + fight.t;
    }, 0) / seeds.length;
    return [role, t / (soakOf(role, navy) / 100)];
  }));
  const mean = KNOWN[navy].reduce((a, role) => a + takes[role], 0) / KNOWN[navy].length;
  return { takes, factor: takes[`destroyer${navy}`] / mean };
}
/** All its hull and shield (a cruiser's parts that count, as they are in a wave) in what a pulse gun must do to them. */
const soakOf = (role, navy) => shipsOf({ role, count: 1 }).reduce((a, [r, n]) => a + n * soak(r, 1, 'energy', navy) * (TOUGH[role] ?? 1), 0);
