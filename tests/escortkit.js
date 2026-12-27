// How an escort is measured, whoever is in it (tests/escort.test.js, tests/beacon.test.js, tools/escorts.mjs) and a defend, its station or the story's hull (tests/defend.test.js, tests/wound.test.js): a pilot who
// idles out of the fight, and one who defends by the model's damage.
import { Vector3 } from 'three';
import { DEFEND_TIME } from '../src/sim/defend.js';
import { DT, controls } from './simkit.js';

const DEFEND_TICK = 0.25, DEFEND_SHARE = 0.5;

/** Your controls parked out of the fight: far above the fight, still, nothing pressed. */
export function idle(sim) {
  sim.player.flight.position.set(0, 1500, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
}

/**
 * Fly `sim`'s escort to its end with you idle out of the fight, or, with `defend` (a pilot from curvekit.js), as a
 * stand-in defender: every DEFEND_TICK the attacker nearest the convoy takes the pilot's model damage per second times
 * `share` (on target that share of the time), in its kind. Returns the freighters through.
 */
export function flyEscort(sim, defend = null, share = DEFEND_SHARE) {
  let next = DEFEND_TICK;
  for (let i = 0; i < 60 * 220 /* the beacon's reactor included */ && !sim.mission.done; i++) {
    next -= DT;
    if (defend && next <= 0) {
      next = DEFEND_TICK;
      const fs = sim.freighters.filter((f) => f.alive && f.convoy !== undefined), near = (e) => Math.min(...fs.map((f) => f.flight.position.distanceTo(e.flight.position)));
      const e = sim.enemies.filter((x) => x.alive && x.attacker && !x.arriving).sort((a, b) => near(a) - near(b))[0];
      if (e) {
        sim.projectiles.spawn({
          pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: defend.dps * DEFEND_TICK * share,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: defend.kind,
        });
      }
    }
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  return sim.mission.saved;
}

/**
 * Fly `sim`'s defend to its end with you idle out of the fight, or, with `defender` (a pilot from curvekit.js), as a
 * stand-in defender: every DEFEND_TICK the attacker nearest the station takes the pilot's model damage per second
 * times DEFEND_SHARE (on target that share of the time), in its kind. Returns whether it was won.
 */
export function flyDefend(sim, defender = null, share = DEFEND_SHARE) {
  let next = DEFEND_TICK;
  for (let i = 0; i < 60 * (DEFEND_TIME + 5) && !sim.mission.done; i++) {
    next -= DT;
    if (defender && next <= 0) {
      next = DEFEND_TICK;
      const at = sim.station.flight.position;
      const e = sim.enemies.filter((x) => x.alive && x.attacker && x.arrival <= 0).sort((a, b) => a.flight.position.distanceTo(at) - b.flight.position.distanceTo(at))[0];
      if (e) {
        sim.projectiles.spawn({
          pos: e.flight.position.clone().add(new Vector3(0, e.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: defender.dps * DEFEND_TICK * share,
          owner: 'player', life: 1, radius: 0.6, source: -1, side: null, damageKind: defender.kind,
        });
      }
    }
    sim.step(DT, idle(sim));
    sim.drainEvents();
  }
  return sim.mission.won === true;
}
