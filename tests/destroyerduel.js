// One destroyer alone in open space against one scripted pilot (handskit.js) in a Wayfarer of their gear's level: how long it lasts from the first hit,
// and what comes off it before its end. For tests/destroyerlasts.test.js and tests/tools/destroyerduel.mjs.
import { Vector3 } from 'three';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { difficulty } from '../src/sim/run.js';
import { geared, usesAll } from './gearkit.js';
import { HANDS, shooter } from './handskit.js';
import { DT, arena, openSpace } from './simkit.js';

export const PILOTS = { weak: { ...HANDS.average, level: 1, wander: 2, lag: 0.16, reach: 500 }, ...HANDS };
const START = 350; // how far off it begins
const HELD = 2;    // seconds a second weapon's trigger is held at a time
/** One fight: `gun` alone, or the `second` alone, or all of a whole `gear` (gearkit.js). `drones`: they shoot at whatever is nearest, its drones too, not at it alone. `hull` and `shield`: its own times these. */
export function duel({ navy, hands = 'average', gun = 'pulse', second = null, seed = 1, sector = 8, drones = false, hull = 1, shield = 1, gear = null, limit = 240 }) {
  const level = PILOTS[hands].level, item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  const ship = shipStats({ ...startingProgress(seed), ship: 'wayfarer', fleet: { wayfarer: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, 'wayfarer');
  const own = gear ? geared(gear, { seed, side: navy === 'compact' ? 'hegemony' : 'compact' }) : { ship, loadout: mergeLoadout({ primary: item(gun), secondaries: [item(second ?? 'seeker')], shield: item('standard'), modules: [] }) };
  const sim = openSpace(arena(own.loadout, {}, seed, { ship: own.ship })), me = sim.player;
  sim.sector = sector; // what keeps its hull up is its sector's (parthold.js)
  sim.invincible = false;
  sim.difficulty = { ...sim.difficulty, ...difficulty(sector) };
  sim.waveIndex = 0;
  for (const e of sim.enemies) e.alive = false; // the opening wave is no part of this
  const a = seed * 2.4, foe = sim.spawnEnemy(`destroyer${navy}`, me.flight.position.clone().add(new Vector3(Math.sin(a) * START, 40, Math.cos(a) * START)), undefined, seed, { side: navy });
  foe.dmg.hull = foe.dmg.hullMax *= hull;
  foe.dmg.shield = foe.dmg.shieldMax *= shield;
  const shot = shooter(PILOTS[hands], seed, drones ? {} : { takes: (e) => e === foe }), fly = gear ? usesAll(shot) : shot, off = [];
  let first = null, lost = 0, t = 0;
  for (; t < limit && foe.alive; t += DT) {
    const c = fly(sim), was = me.dmg.hull + me.dmg.shield;
    if (second) [c.fire, c.secondary] = [false, t % HELD > DT]; // held, and let go for a step: most fire as the trigger comes up, or once a press
    else if (!gear) c.secondary = false;
    sim.step(DT, c);
    lost += Math.max(0, was - me.dmg.hull - me.dmg.shield);
    me.dmg.hull = me.dmg.hullMax; // never lost: how long it takes is asked
    for (const e of sim.drainEvents()) {
      if (e.type === 'hit' && e.targetId === foe.id) first ??= t;
      if (e.type === 'pieceOff' && e.id === foe.id) off.push(e.does);
    }
  }
  return { took: t - (first ?? 0), down: !foe.alive, off, lost, t };
}
